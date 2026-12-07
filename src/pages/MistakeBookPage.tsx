import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Play,
  Search,
  Sparkles,
  Star,
  Trash2,
  Volume2,
} from 'lucide-react';
import { api } from '../lib/api';
import { SYNTACTIC_ROLE_META } from '../lib/sentence';
import { playSpeechText } from '../lib/speech';
import type { MistakeItem, SyntacticRole, VocabItem } from '../types';

interface MistakeBookPageProps {
  accent: 'us' | 'uk';
  speed: number;
  onStartReview: (scope: 'mistakes' | 'favorites' | 'all') => void;
  onDataChanged: () => void;
}

export const MistakeBookPage: React.FC<MistakeBookPageProps> = ({
  accent,
  speed,
  onStartReview,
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
  });
  const [items, setItems] = useState<MistakeItem[]>([]);
  const [favoriteWords, setFavoriteWords] = useState<VocabItem[]>([]);

  const [tab, setTab] = useState<'all' | 'mistakes' | 'favorites' | 'words'>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.getMistakes();
      setSummary(res.summary);
      setItems(res.items);
      setFavoriteWords(res.favoriteWords);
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

  const handleClearMistakes = async () => {
    if (!window.confirm('确认清空全部错题记录吗？（收藏句子会保留）')) return;
    await api.clearMistakes();
    await loadData();
    onDataChanged();
  };

  return (
    <div className="space-y-5">
      {/* Two Dark-Navy Hero Summary Cards (1:1 JuYou MistakeBook) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#0f172a] via-[#13203d] to-[#1e293b] p-6 text-white shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-medium text-slate-300">当前收录总数</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold">{summary.totalCollected}</span>
                <span className="text-xs text-slate-400">条（含错题、收藏句与生词）</span>
              </div>
            </div>
            <span className="rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-300 border border-blue-400/30">
              艾宾浩斯智能复习
            </span>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              disabled={summary.mistakeCount === 0 && summary.favoriteSentenceCount === 0}
              onClick={() =>
                onStartReview(summary.mistakeCount > 0 ? 'mistakes' : 'favorites')
              }
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-500 disabled:opacity-45 transition cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              开始智能复习
            </button>
            {summary.favoriteSentenceCount > 0 && (
              <button
                onClick={() => onStartReview('favorites')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition cursor-pointer"
              >
                <Star className="h-3.5 w-3.5 fill-current" />
                专练收藏句 ({summary.favoriteSentenceCount})
              </button>
            )}
            {summary.mistakeCount > 0 && (
              <button
                onClick={() => void handleClearMistakes()}
                className="rounded-xl border border-slate-700 px-3.5 py-2.5 text-xs font-medium text-slate-300 hover:bg-slate-800 transition cursor-pointer"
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
                ['all', `全部 (${items.length})`],
                ['mistakes', `错题 (${items.filter((i) => i.isMistake).length})`],
                ['favorites', `收藏句子 (${summary.favoriteSentenceCount})`],
                ['words', `收藏单词 (${summary.favoriteWordCount})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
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
              还没有收藏单词。在暗黑练句房点击任意单词，或在「查单词」页面即可一键收藏！
            </div>
          ) : (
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
                          className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-100 cursor-pointer"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => void handleRemoveWord(w.id)}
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
          )
        ) : filteredSentences.length === 0 ? (
          <div className="rounded-xl bg-slate-50 py-14 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm text-slate-500">
              当前列表为空。在练句房中按 <kbd className="rounded bg-white px-1.5 py-0.5 border text-xs">⌘+U</kbd>{' '}
              收藏句子，或连续 3 次错题后会自动收录到这里。
            </p>
          </div>
        ) : (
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
      </div>
    </div>
  );
};
