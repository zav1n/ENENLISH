import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  MessageCircle,
  Play,
  Search,
  Sparkles,
  Star,
  Trash2,
  Volume2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { api } from '../lib/api';
import { formatPlatformShortcut } from '../lib/format';
import { SYNTACTIC_ROLE_META } from '../lib/sentence';
import { playSpeechText } from '../lib/speech';
import type {
  GrammarMistakeItem,
  MistakeItem,
  SpeakingChatMistakeItem,
  SpeakingChatSavedSession,
  SyntacticRole,
  VocabItem,
} from '../types';

export type MistakeBookTab = 'all' | 'mistakes' | 'favorites' | 'grammar' | 'words' | 'speaking-chat';

interface MistakeBookPageProps {
  accent: 'us' | 'uk';
  speed: number;
  initialTab?: MistakeBookTab;
  onStartReview: (scope: 'mistakes' | 'favorites' | 'all') => void;
  onOpenGrammarMistake?: (deckId: string, chapterId: string) => void;
  onGoVocabBook?: () => void;
  onDataChanged: () => void;
}

export const MistakeBookPage: React.FC<MistakeBookPageProps> = ({
  accent,
  speed,
  initialTab = 'all',
  onStartReview,
  onOpenGrammarMistake,
  onGoVocabBook,
  onDataChanged,
}) => {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    totalCollected: 0,
    dueToday: 0,
    masteredCount: 0,
    masteryRate: 0,
    mistakeCount: 0,
    favoriteSentenceCount: 0,
    favoriteWordCount: 0,
    grammarMistakeCount: 0,
  });
  const [items, setItems] = useState<MistakeItem[]>([]);
  const [favoriteWords, setFavoriteWords] = useState<VocabItem[]>([]);
  const [grammarMistakes, setGrammarMistakes] = useState<GrammarMistakeItem[]>([]);
  const [speakingChatSessions, setSpeakingChatSessions] = useState<SpeakingChatSavedSession[]>([]);
  const [speakingChatMistakes, setSpeakingChatMistakes] = useState<SpeakingChatMistakeItem[]>([]);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearingMistakes, setClearingMistakes] = useState(false);

  const [tab, setTab] = useState<MistakeBookTab>(initialTab);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedChatSessionId, setExpandedChatSessionId] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [res, sessionsRes, chatMistakesRes] = await Promise.all([
        api.getMistakes(),
        api.getSpeakingChatSessions().catch(() => ({ sessions: [] })),
        api.getSpeakingChatMistakes().catch(() => ({ items: [] })),
      ]);
      setSummary({
        ...res.summary,
        grammarMistakeCount: res.summary.grammarMistakeCount ?? (res.grammarMistakes?.length || 0),
      });
      setItems(res.items);
      setFavoriteWords(res.favoriteWords);
      setGrammarMistakes(res.grammarMistakes || []);
      const loadedSessions = sessionsRes.sessions || [];
      setSpeakingChatSessions(loadedSessions);
      setSpeakingChatMistakes(chatMistakesRes.items || []);
      if (loadedSessions.length > 0 && !expandedChatSessionId) {
        setExpandedChatSessionId(loadedSessions[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filteredSentences = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (tab === 'mistakes' && !item.isMistake) return false;
      if (tab === 'favorites' && !item.isFavorite) return false;
      if (
        q &&
        !item.originalText.toLowerCase().includes(q) &&
        !item.translationCN.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, tab, search]);

  const filteredWords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return favoriteWords.filter((w) => {
      if (q && !w.word.toLowerCase().includes(q) && !w.meaningCn.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [favoriteWords, search]);

  const filteredGrammarMistakes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return grammarMistakes.filter((gm) => {
      if (
        q &&
        !gm.groupId.toLowerCase().includes(q) &&
        !gm.deckId.toLowerCase().includes(q) &&
        !gm.chapterId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [grammarMistakes, search]);

  const filteredSpeakingSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return speakingChatSessions.filter((s) => {
      if (!q) return true;
      return (
        s.courseTitle.toLowerCase().includes(q) ||
        s.chapterTitle.toLowerCase().includes(q) ||
        s.messages.some((m) => m.en.toLowerCase().includes(q))
      );
    });
  }, [speakingChatSessions, search]);

  const filteredSpeakingMistakes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return speakingChatMistakes.filter((m) => {
      if (!q) return true;
      return (
        m.userText.toLowerCase().includes(q) ||
        m.naturalText.toLowerCase().includes(q) ||
        m.chapterTitle.toLowerCase().includes(q)
      );
    });
  }, [speakingChatMistakes, search]);

  const speakingChatTotalCount = speakingChatSessions.length + speakingChatMistakes.length;
  const allTabCount =
    items.length + favoriteWords.length + grammarMistakes.length + speakingChatTotalCount;

  const handleDeleteSpeakingSession = async (id: string) => {
    await api.deleteSpeakingChatSession(id);
    if (expandedChatSessionId === id) setExpandedChatSessionId(null);
    await loadData();
    onDataChanged();
  };

  const handleDeleteSpeakingMistake = async (id: string) => {
    await api.deleteSpeakingChatMistake(id);
    await loadData();
    onDataChanged();
  };

  const handleToggleMastered = async (item: MistakeItem) => {
    await api.markMistakeMastered(item.sentenceId, !item.isMastered);
    await loadData();
    onDataChanged();
  };

  const handleRemoveSentence = async (sentenceId: string) => {
    await api.removeMistake(sentenceId);
    await loadData();
    onDataChanged();
  };

  const handleRemoveWord = async (id: string) => {
    await api.deleteVocabWord(id);
    await loadData();
    onDataChanged();
  };

  const handleConfirmClearMistakes = async () => {
    setClearingMistakes(true);
    try {
      await api.clearMistakes();
      setConfirmClearOpen(false);
      await loadData();
      onDataChanged();
    } finally {
      setClearingMistakes(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Two Dark-Navy Hero Summary Cards (1:1 JuYou MistakeBook) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#0f172a] via-[#13203d] to-[#1e293b] p-6 text-white shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-slate-300">当前收录总数</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold">{allTabCount}</span>
                <span className="text-xs text-slate-400">条（含句错题、语法错题、口语对话、收藏句与生词）</span>
              </div>
            </div>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-300 border border-blue-400/30">
              艾宾浩斯智能复习
            </span>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <button
              disabled={summary.mistakeCount === 0 && summary.favoriteSentenceCount === 0}
              onClick={() =>
                onStartReview(summary.mistakeCount > 0 ? 'mistakes' : 'favorites')
              }
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-500 disabled:opacity-45 transition cursor-pointer whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              开始智能复习
            </button>
            {summary.favoriteWordCount > 0 && onGoVocabBook && (
              <button
                type="button"
                onClick={onGoVocabBook}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-4 py-2.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="h-3.5 w-3.5" />
                去背生词本 ({summary.favoriteWordCount})
              </button>
            )}
            {summary.favoriteSentenceCount > 0 && (
              <button
                onClick={() => onStartReview('favorites')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition cursor-pointer whitespace-nowrap"
              >
                <Star className="h-3.5 w-3.5 fill-current" />
                专练收藏句 ({summary.favoriteSentenceCount})
              </button>
            )}
            {summary.mistakeCount > 0 && (
              <button
                onClick={() => setConfirmClearOpen(true)}
                className="rounded-xl border border-slate-700 px-3.5 py-2.5 text-xs font-medium text-slate-300 hover:bg-slate-800 transition cursor-pointer whitespace-nowrap"
              >
                清空错题
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#0f172a] via-[#172554] to-[#1e1b4b] p-6 text-white shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-300">今日需复习</div>
              <div className="mt-1 text-3xl font-extrabold text-cyan-300">{summary.dueToday}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-300">
                已掌握 {summary.masteredCount} · 掌握率{' '}
                <span className="font-bold text-emerald-400">{summary.masteryRate}%</span>
              </div>
              <div className="mt-2 h-2 w-40 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all"
                  style={{ width: `${summary.masteryRate}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-white/8 px-3.5 py-2.5 border border-white/10">
              <div className="text-[11px] text-slate-300">待攻克错题</div>
              <div className="mt-0.5 text-xl font-extrabold text-rose-300">{summary.mistakeCount}</div>
            </div>
            <div className="rounded-xl bg-white/8 px-3.5 py-2.5 border border-white/10">
              <div className="text-[11px] text-slate-300">收藏句子</div>
              <div className="mt-0.5 text-xl font-extrabold text-amber-300">
                {summary.favoriteSentenceCount}
              </div>
            </div>
            <div className="rounded-xl bg-white/8 px-3.5 py-2.5 border border-white/10">
              <div className="text-[11px] text-slate-300">收藏单词</div>
              <div className="mt-0.5 text-xl font-extrabold text-sky-300">
                {summary.favoriteWordCount}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `全部 (${allTabCount})`],
                ['speaking-chat', `口语对话 (${speakingChatTotalCount})`],
                ['mistakes', `句子错题 (${items.filter((i) => i.isMistake).length})`],
                ['grammar', `语法错题 (${grammarMistakes.length})`],
                ['favorites', `收藏句子 (${summary.favoriteSentenceCount})`],
                ['words', `收藏单词 (${summary.favoriteWordCount})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  tab === id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索题目或单词..."
              className="w-full rounded-xl bg-slate-100 pl-9 pr-3 py-2 text-xs text-slate-800 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 border border-transparent focus:border-blue-400"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">加载中...</div>
        ) : tab === 'words' ? (
          filteredWords.length === 0 ? (
            <div className="rounded-xl bg-slate-50 py-14 text-center text-sm text-slate-400">
              还没有收藏单词。在练句房、背词或语法阅读中点击任意单词即可一键收藏！
            </div>
          ) : (
            <div className="space-y-4">
              {onGoVocabBook && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-xs">
                  <span className="font-medium text-blue-800">
                    已收藏 {favoriteWords.length} 个生词，可在「背单词 → 我的生词本」一键创建专属拼写/听写计划
                  </span>
                  <button
                    type="button"
                    onClick={onGoVocabBook}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white hover:bg-blue-700 transition cursor-pointer whitespace-nowrap"
                  >
                    <span>去背生词本</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredWords.map((w) => (
                  <div
                    key={w.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-100 bg-[#f8fafe] p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-lg font-extrabold text-slate-900">{w.word}</span>
                          {w.pos && (
                            <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-600">
                              {w.pos}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => void playSpeechText(w.word, { accent, speed })}
                            aria-label={`朗读 ${w.word}`}
                            className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-100 cursor-pointer"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => void handleRemoveWord(w.id)}
                            aria-label={`删除 ${w.word}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      {w.ipaUs && <div className="mt-0.5 font-mono text-xs text-slate-400">{w.ipaUs}</div>}
                      <div className="mt-2 text-sm font-medium text-slate-700">{w.meaningCn}</div>
                      {w.exampleEn && (
                        <div className="mt-2 rounded-lg bg-white p-2 text-[11px] text-slate-500 border border-slate-100">
                          <div className="font-medium text-slate-700">{w.exampleEn}</div>
                          {w.exampleCn && <div className="mt-0.5">{w.exampleCn}</div>}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        ) : tab === 'grammar' ? (
          filteredGrammarMistakes.length === 0 ? (
            <div className="rounded-xl bg-slate-50 py-14 text-center text-sm text-slate-400">
              暂无语法/形近词错题。在语法辨析或 WordLink 学习模式答错或标记「不认识」时会自动收录到这里！
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredGrammarMistakes.map((gm) => (
                <div
                  key={`${gm.deckId}-${gm.groupId}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#f8fafe] p-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 rounded bg-violet-50 px-2 py-0.5 font-bold text-violet-700 border border-violet-100">
                        <Layers className="h-3 w-3" />
                        {gm.deckId}
                      </span>
                      <span className="rounded bg-rose-100 px-2 py-0.5 font-bold text-rose-700">
                        错题 ×{gm.mistakeCount}
                      </span>
                      {(!gm.nextReviewAt || gm.nextReviewAt <= new Date().toISOString()) && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-2 py-0.5 font-bold text-amber-700">
                          <Clock className="h-3 w-3" />
                          待复习
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-sm font-bold text-slate-900 truncate">
                      词组：{gm.groupId}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 truncate">
                      所属章节：{gm.chapterId}
                    </div>
                  </div>
                  {onOpenGrammarMistake && (
                    <button
                      type="button"
                      onClick={() => onOpenGrammarMistake(gm.deckId, gm.chapterId)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 transition cursor-pointer whitespace-nowrap"
                    >
                      去攻克
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )
        ) : tab === 'speaking-chat' ? (
          filteredSpeakingSessions.length === 0 && filteredSpeakingMistakes.length === 0 ? (
            <div className="rounded-xl bg-slate-50 py-14 text-center space-y-2">
              <MessageCircle className="mx-auto h-8 w-8 text-emerald-400/70" />
              <p className="text-sm text-slate-500">
                还没有保存的口语对话记录。在「口语对话」房间中点击顶部「结束并保存对话」，或在助教检查卡片中点「加入错题本」即可归档到这里！
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Saved Complete Speaking Chat Sessions (Full Left/Right Chat + 助教检查 + 本次总结) */}
              {filteredSpeakingSessions.length > 0 && (
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-slate-600">
                    <MessageCircle className="h-4 w-4 text-emerald-600" />
                    <span>完整对话存档与总结 ({filteredSpeakingSessions.length} 场)</span>
                  </div>

                  {filteredSpeakingSessions.map((sess) => {
                    const isOpen = expandedChatSessionId === sess.id;
                    return (
                      <div
                        key={sess.id}
                        className="rounded-2xl border border-emerald-200/80 bg-gradient-to-b from-emerald-50/40 to-white overflow-hidden shadow-2xs"
                      >
                        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="rounded-md bg-emerald-600 px-2 py-0.5 font-bold text-white">
                                口语对话
                              </span>
                              <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 font-semibold text-slate-600">
                                {sess.courseTitle} · {sess.level}
                              </span>
                              <span className="text-slate-400">
                                伙伴：{sess.partnerName} · {sess.createdAt.slice(0, 16).replace('T', ' ')}
                              </span>
                            </div>
                            <h3 className="text-base font-extrabold text-slate-900">
                              {sess.chapterTitle}
                            </h3>
                            <p className="text-xs text-slate-500">
                              一共练了 {sess.summary.totalTurns} 句 · {sess.summary.clearTurns} 句意思一次传达 · 修正 {sess.summary.correctionCount} 处
                              {sess.matchedPhrases.length > 0 && ` · 点亮词组 ${sess.matchedPhrases.length} 个`}
                              {sess.usedAiLabel && ` · ${sess.usedAiLabel}`}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setExpandedChatSessionId(isOpen ? null : sess.id)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition cursor-pointer"
                            >
                              <span>{isOpen ? '收起回放' : '查看完整对话与总结'}</span>
                              {isOpen ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteSpeakingSession(sess.id)}
                              aria-label="删除对话存档"
                              className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="border-t border-emerald-100 bg-white p-4 sm:p-5 space-y-5">
                            {/* 1. 本次总结 Summary Card — soft, bright eye-friendly light surface */}
                            <div className="rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/90 via-teal-50/45 to-white p-4 sm:p-5 text-slate-800 space-y-3 shadow-2xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 className="text-sm font-extrabold text-slate-900">本次总结</h4>
                                <span className="text-[11px] font-medium text-slate-500">
                                  共练 {sess.summary.totalTurns} 句 · {sess.summary.clearTurns} 句一次传达 · 修正 {sess.summary.correctionCount} 处
                                </span>
                              </div>
                              <p className="text-xs leading-relaxed text-slate-700">
                                <strong className="text-emerald-700">做得好的：</strong>
                                {sess.summary.strengthsCn}
                              </p>
                              <p className="text-xs leading-relaxed text-slate-700">
                                <strong className="text-rose-600">下次改进：</strong>
                                {sess.summary.improvementsCn}
                              </p>

                              {sess.summary.naturalHighlights.length > 0 && (
                                <div className="pt-3 border-t border-emerald-200/70 space-y-2.5">
                                  <div className="text-[11px] font-bold text-slate-500">
                                    这几句的最自然说法，值得再跟读一遍
                                  </div>
                                  {sess.summary.naturalHighlights.map((hl, hi) => (
                                    <div
                                      key={`${hl.en}-${hi}`}
                                      className="flex items-center justify-between gap-3 rounded-xl bg-white/90 border border-emerald-100 px-3.5 py-2.5"
                                    >
                                      <div className="min-w-0">
                                        {hl.cn && (
                                          <div className="text-[11px] text-slate-500">{hl.cn}</div>
                                        )}
                                        <div className="mt-0.5 text-xs sm:text-sm font-bold text-slate-900">
                                          {hl.en}
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void playSpeechText(hl.en, { role: 'primary', speed })
                                        }
                                        aria-label="播放最自然说法"
                                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
                                      >
                                        <Volume2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* 2. Complete Left-Right Transcript + Inline 助教检查 */}
                            <div className="space-y-3">
                              <div className="text-xs font-bold text-slate-500">
                                完整对话与助教检查回放 ({sess.messages.length} 条消息)
                              </div>
                              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 sm:p-4 space-y-3.5">
                                {sess.messages.map((m) =>
                                  m.role === 'partner' ? (
                                    <div key={m.id} className="flex items-start gap-2 max-w-[90%]">
                                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-extrabold text-white">
                                        {sess.partnerName.slice(0, 1).toUpperCase()}
                                      </div>
                                      <div className="rounded-2xl rounded-tl-sm bg-white border border-slate-200 px-3.5 py-2.5 shadow-2xs space-y-1">
                                        <div className="flex items-start gap-2">
                                          <p className="text-xs sm:text-sm font-medium text-slate-800">
                                            {m.en}
                                          </p>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void playSpeechText(m.en, { role: 'primary', speed })
                                            }
                                            className="shrink-0 rounded-full p-1 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 cursor-pointer"
                                          >
                                            <Volume2 className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                        {m.cn && <p className="text-[11px] text-slate-400">{m.cn}</p>}
                                      </div>
                                    </div>
                                  ) : (
                                    <div key={m.id} className="space-y-2">
                                      <div className="flex justify-end">
                                        <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-emerald-600 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-white">
                                          {m.en}
                                        </div>
                                      </div>
                                      {m.tutorCheck && (
                                        <div className="ml-4 sm:ml-9 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2 text-xs">
                                          <div className="flex items-center gap-1 font-extrabold text-emerald-700">
                                            <Check className="h-3.5 w-3.5" />
                                            <span>助教检查：{m.tutorCheck.headline}</span>
                                          </div>
                                          {m.tutorCheck.praise && (
                                            <p className="text-slate-600">{m.tutorCheck.praise}</p>
                                          )}
                                          {m.tutorCheck.corrections.map((c, ci) => (
                                            <div
                                              key={`${c.wrong}-${ci}`}
                                              className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2 space-y-1"
                                            >
                                              <div className="font-mono text-xs flex flex-wrap items-center gap-1.5">
                                                <span className="inline-flex items-center rounded-full border-2 border-rose-400 bg-rose-50 px-2 py-0.5 font-bold text-rose-600">
                                                  {c.wrong}
                                                </span>
                                                <span className="text-slate-400 font-sans font-bold">→</span>
                                                <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
                                                  {c.right}
                                                </span>
                                              </div>
                                              <p className="text-[11px] text-slate-500">
                                                {c.explanation}
                                              </p>
                                            </div>
                                          ))}
                                          {m.tutorCheck.chineseWords && m.tutorCheck.chineseWords.length > 0 && (
                                            <div className="space-y-1.5 pt-1">
                                              <div className="text-[10px] font-bold text-amber-600">
                                                中文词汇英文表达
                                              </div>
                                              {m.tutorCheck.chineseWords.map((cw, wi) => (
                                                <div
                                                  key={`${cw.cn}-${wi}`}
                                                  className="rounded-lg bg-amber-50/70 border border-amber-200/80 px-2.5 py-1.5 space-y-0.5"
                                                >
                                                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                                    <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5 font-bold text-amber-800">
                                                      {cw.cn}
                                                    </span>
                                                    <span className="text-slate-400">→</span>
                                                    <strong className="text-emerald-700">{cw.en}</strong>
                                                    {cw.ipa && (
                                                      <span className="font-mono text-[10px] text-slate-400">
                                                        {cw.ipa}
                                                      </span>
                                                    )}
                                                  </div>
                                                  {cw.explanation && (
                                                    <p className="text-[11px] text-slate-500">
                                                      {cw.explanation}
                                                    </p>
                                                  )}
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                          {m.tutorCheck.naturalExpression && (
                                            <div className="pt-1.5 border-t border-emerald-200/70 flex items-center justify-between gap-2">
                                              <div>
                                                <span className="text-[10px] font-bold text-slate-400 block">
                                                  自然说法
                                                </span>
                                                <span className="font-bold text-slate-800">
                                                  {m.tutorCheck.naturalExpression}
                                                </span>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  void playSpeechText(
                                                    m.tutorCheck!.naturalExpression,
                                                    { role: 'primary', speed }
                                                  )
                                                }
                                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-white text-emerald-600 hover:bg-emerald-100 cursor-pointer"
                                              >
                                                <Volume2 className="h-3.5 w-3.5" />
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Manually Collected Single Speaking Chat Mistakes */}
              {filteredSpeakingMistakes.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-slate-600">
                    <Bookmark className="h-4 w-4 text-amber-500" />
                    <span>手动加入的口语表达错题 ({filteredSpeakingMistakes.length} 条)</span>
                  </div>
                  <div className="space-y-2.5">
                    {filteredSpeakingMistakes.map((sm) => (
                      <div
                        key={sm.id}
                        className="rounded-xl border border-slate-200/80 bg-[#f8fafe] p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1 min-w-0">
                            <span className="inline-block rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                              {sm.chapterTitle}
                            </span>
                            <div className="text-sm text-slate-500">
                              你的表达：<span className="font-semibold text-slate-800">{sm.userText}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                void playSpeechText(sm.naturalText, { role: 'primary', speed })
                              }
                              aria-label="播放自然说法"
                              className="rounded-lg border border-slate-200 bg-white p-2 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                            >
                              <Volume2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteSpeakingMistake(sm.id)}
                              aria-label="删除口语错题"
                              className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {sm.corrections.length > 0 && (
                          <div className="space-y-1.5">
                            {sm.corrections.map((c, ci) => (
                              <div
                                key={`${c.wrong}-${ci}`}
                                className="rounded-lg bg-white border border-slate-200/70 px-3 py-1.5 text-xs"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center rounded-full border-2 border-rose-400 bg-rose-50 px-2 py-0.5 font-mono font-bold text-rose-600">
                                    {c.wrong}
                                  </span>
                                  <span className="text-slate-400 font-bold">→</span>
                                  <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono font-bold text-emerald-700">
                                    {c.right}
                                  </span>
                                  <span className="ml-1 text-slate-500">{c.explanation}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="rounded-lg bg-emerald-50/70 border border-emerald-200/60 px-3 py-2 text-xs">
                          <span className="font-bold text-emerald-700 mr-1.5">自然说法：</span>
                          <span className="font-bold text-slate-900">{sm.naturalText}</span>
                          {sm.naturalCn && <span className="ml-2 text-slate-500">({sm.naturalCn})</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        ) : filteredSentences.length === 0 &&
          (tab !== 'all' ||
            (filteredWords.length === 0 &&
              filteredGrammarMistakes.length === 0 &&
              filteredSpeakingSessions.length === 0 &&
              filteredSpeakingMistakes.length === 0)) ? (
          <div className="rounded-xl bg-slate-50 py-14 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm text-slate-500">
              当前列表为空。在练句房中按{' '}
              <kbd className="rounded bg-white px-1.5 py-0.5 border text-xs">
                {formatPlatformShortcut('⌘+U')}
              </kbd>{' '}
              收藏句子，或连续 3 次错题后会自动收录到这里。
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredSentences.length > 0 && (
              <div className="space-y-3">
                {filteredSentences.map((item) => {
                  const expanded = expandedId === item.sentenceId;
                  return (
                    <div
                      key={item.sentenceId}
                      className="rounded-xl border border-slate-200/80 bg-[#f8fafe] p-4 transition hover:border-blue-200"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] mb-1.5">
                            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 font-medium text-slate-500">
                              {item.courseTitle} · {item.lessonTitle}
                            </span>
                            {item.isMistake && (
                              <span
                                className={`rounded px-2 py-0.5 font-bold ${
                                  item.isMastered
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {item.isMastered ? '已掌握' : `错题 ×${Math.max(1, item.mistakeCount)}`}
                              </span>
                            )}
                            {item.isMistake && !item.isMastered && item.isDue && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-cyan-100 px-2 py-0.5 font-bold text-cyan-800">
                                <Clock className="h-3 w-3" />
                                今日到期
                              </span>
                            )}
                            {item.isMistake && !item.isMastered && (item.reviewStreak || 0) > 0 && (
                              <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                                艾宾浩斯巩固 {item.reviewStreak}/2
                              </span>
                            )}
                            {item.isFavorite && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-2 py-0.5 font-bold text-amber-700">
                                <Bookmark className="h-3 w-3 fill-current" /> 收藏
                              </span>
                            )}
                          </div>
                          <div className="text-base font-bold text-slate-900">{item.originalText}</div>
                          <div className="mt-0.5 text-sm text-slate-600">{item.translationCN}</div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => void playSpeechText(item.originalText, { accent, speed })}
                            title="播放朗读"
                            aria-label="播放朗读"
                            className="rounded-lg border border-slate-200 bg-white p-2 text-blue-600 hover:bg-blue-50 cursor-pointer"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setExpandedId(expanded ? null : item.sentenceId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            语法解析
                            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                          </button>
                          {item.isMistake && (
                            <button
                              onClick={() => void handleToggleMastered(item)}
                              className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                                item.isMastered
                                  ? 'bg-slate-200 text-slate-600'
                                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {item.isMastered ? '取消掌握' : '标记掌握'}
                            </button>
                          )}
                          <button
                            onClick={() => void handleRemoveSentence(item.sentenceId)}
                            title="移除"
                            aria-label="移除"
                            className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Expandable Grammar Breakdown */}
                      {expanded && (
                        <div className="mt-4 rounded-xl bg-slate-950 p-4 text-white">
                          <div className="flex flex-wrap gap-4">
                            {item.fragments.map((frag, idx) => {
                              const role = (frag.roles[0] || 'object') as SyntacticRole;
                              const meta = SYNTACTIC_ROLE_META[role] || SYNTACTIC_ROLE_META.object;
                              return (
                                <div key={idx} className="flex flex-col items-center">
                                  <div className="flex gap-1">
                                    {frag.roles.map((r, ri) => {
                                      const rm = SYNTACTIC_ROLE_META[r] || SYNTACTIC_ROLE_META.object;
                                      return (
                                        <span
                                          key={ri}
                                          className="rounded-full px-2 py-0.5 text-[10px] font-bold text-slate-950"
                                          style={{ backgroundColor: rm.bg }}
                                        >
                                          {rm.label}
                                        </span>
                                      );
                                    })}
                                  </div>
                                  <span
                                    className="mt-1 border-b-2 px-1 text-base font-bold"
                                    style={{ borderColor: meta.underline }}
                                  >
                                    {frag.text}
                                  </span>
                                  <span className="mt-0.5 font-mono text-[10px] text-slate-400">{frag.ipa}</span>
                                  <span className="text-xs text-slate-300">{frag.meaning}</span>
                                </div>
                              );
                            })}
                          </div>
                          {item.grammarNotes?.points?.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-800 pt-2.5">
                              {item.grammarNotes.points.map((p, i) => (
                                <span key={i} className="rounded bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300">
                                  {p}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* In 全部 tab, also show Speaking Chat Archive + Grammar Mistakes + Saved Words so total matches header count! */}
            {tab === 'all' &&
              (filteredSpeakingSessions.length > 0 || filteredSpeakingMistakes.length > 0) && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">
                      口语对话存档与错题 ({filteredSpeakingSessions.length + filteredSpeakingMistakes.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('speaking-chat')}
                      className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
                    >
                      展开全部回放 →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredSpeakingSessions.slice(0, 4).map((sess) => (
                      <button
                        key={`all-scs-${sess.id}`}
                        type="button"
                        onClick={() => {
                          setExpandedChatSessionId(sess.id);
                          setTab('speaking-chat');
                        }}
                        className="text-left rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 hover:border-emerald-400 transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="rounded bg-emerald-600 px-2 py-0.5 font-bold text-white">
                            口语对话存档
                          </span>
                          <span className="text-slate-400">{sess.createdAt.slice(0, 10)}</span>
                        </div>
                        <div className="mt-1.5 text-sm font-extrabold text-slate-900 truncate">
                          {sess.chapterTitle}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {sess.courseTitle} · 练了 {sess.summary.totalTurns} 句 · 修正 {sess.summary.correctionCount} 处
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {tab === 'all' && filteredGrammarMistakes.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-500">
                  语法 / 形近词错题 ({filteredGrammarMistakes.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredGrammarMistakes.map((gm) => (
                    <div
                      key={`all-gm-${gm.deckId}-${gm.groupId}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#f8fafe] p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="rounded bg-violet-50 px-2 py-0.5 font-bold text-violet-700">
                            {gm.deckId}
                          </span>
                          <span className="rounded bg-rose-100 px-2 py-0.5 font-bold text-rose-700">
                            错题 ×{gm.mistakeCount}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-bold text-slate-900 truncate">
                          {gm.groupId}
                        </div>
                      </div>
                      {onOpenGrammarMistake && (
                        <button
                          type="button"
                          onClick={() => onOpenGrammarMistake(gm.deckId, gm.chapterId)}
                          className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                        >
                          去攻克
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'all' && filteredWords.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">
                    收藏单词 ({filteredWords.length})
                  </span>
                  {onGoVocabBook && (
                    <button
                      type="button"
                      onClick={onGoVocabBook}
                      className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      去背生词本 →
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredWords.map((w) => (
                    <div
                      key={`all-word-${w.id}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-[#f8fafe] px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-slate-900 truncate">{w.word}</span>
                          {w.pos && (
                            <span className="rounded bg-blue-50 px-1.5 py-0.2 text-[10px] font-semibold text-blue-600">
                              {w.pos}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-600 truncate">{w.meaningCn}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void playSpeechText(w.word, { accent, speed })}
                        aria-label={`朗读 ${w.word}`}
                        className="shrink-0 rounded-lg p-1.5 text-blue-600 hover:bg-blue-100 cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="确认清空全部错题记录？"
        description="清空后所有待攻克句错题记录将被清除（你手动收藏的句子和生词仍会完整保留）。"
        confirmText="确认清空"
        busy={clearingMistakes}
        onConfirm={() => void handleConfirmClearMistakes()}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
