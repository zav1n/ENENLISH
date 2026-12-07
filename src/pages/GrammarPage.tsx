import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Sparkles } from 'lucide-react';
import { AIGrammarModal } from '../components/AIGrammarModal';
import { CourseCover } from '../components/CourseCover';
import { getDeckTotals, type GrammarDeckMeta } from '../data/grammarConfusionData';
import { api } from '../lib/api';
import type { GrammarProgressResponse } from '../types';

interface GrammarPageProps {
  decks: GrammarDeckMeta[];
  onOpenDeck: (deckId: string) => void;
  onJoinDeck: (deckId: string) => Promise<void>;
  onDeckCreated: (deck: GrammarDeckMeta) => void;
}

const GRAMMAR_CATEGORIES = ['全部', '学习', '阅读', '我的自建'] as const;

export const GrammarPage: React.FC<GrammarPageProps> = ({
  decks,
  onOpenDeck,
  onJoinDeck,
  onDeckCreated,
}) => {
  const [category, setCategory] = useState<(typeof GRAMMAR_CATEGORIES)[number]>('全部');
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [progressByDeck, setProgressByDeck] = useState<Record<string, GrammarProgressResponse>>({});

  useEffect(() => {
    let active = true;
    void Promise.all(
      decks.map(async (deck) => {
        try {
          const res = await api.getGrammarProgress(deck.id);
          return [deck.id, res] as const;
        } catch {
          return null;
        }
      })
    ).then((entries) => {
      if (!active) return;
      const next: Record<string, GrammarProgressResponse> = {};
      for (const item of entries) {
        if (item) next[item[0]] = item[1];
      }
      setProgressByDeck(next);
    });
    return () => {
      active = false;
    };
  }, [decks]);

  const matchesCategory = (deck: GrammarDeckMeta, cat: (typeof GRAMMAR_CATEGORIES)[number]) => {
    if (cat === '全部') return true;
    if (cat === '我的自建') return Boolean(deck.isCustom);
    if (cat === '学习') return deck.modeTag.includes('学习');
    if (cat === '阅读') return deck.modeTag.includes('阅读');
    return true;
  };

  const filtered = useMemo(
    () => decks.filter((deck) => matchesCategory(deck, category)),
    [decks, category]
  );

  const handleJoin = async (e: React.MouseEvent, deckId: string) => {
    e.stopPropagation();
    if (joiningId) return;
    setJoiningId(deckId);
    try {
      await onJoinDeck(deckId);
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl bg-white p-6 shadow-xs border border-slate-100 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-extrabold text-slate-900">语法</h1>
            <p className="mt-0.5 text-xs text-slate-500">
              聚焦高频易混词辨析与核心语法精读，支持 AI 智能生成或导入自定义语法资料与 Markdown 笔记
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            AI 一键生成语法专题
          </button>
        </div>

        {/* Tag-based Category Pills + Count */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {GRAMMAR_CATEGORIES.map((cat) => {
              const cnt = decks.filter((d) => matchesCategory(d, cat)).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                    category === cat
                      ? 'bg-[#2563eb] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  }`}
                >
                  <span>{cat}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                      category === cat ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                    }`}
                  >
                    {cnt}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center text-xs">
            <span className="text-slate-400">共 {filtered.length} 个专题</span>
          </div>
        </div>
      </div>

      {/* 2-Column Rich Grammar Cards (aligned 1:1 with CourseMarketPage) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((deck) => {
          const totals = getDeckTotals(deck);
          const prog = progressByDeck[deck.id];
          const doneUnits = prog?.summary.completedGroups || 0;
          const isArticle = deck.readingLayout === 'article';
          const isWordlink = deck.readingLayout === 'wordlink';
          const isReading = deck.deckType === 'reading';
          const unitTotal = isArticle || isWordlink ? totals.totalChapters : totals.totalGroups;
          const pct = unitTotal > 0 ? Math.min(100, Math.round((doneUnits / unitTotal) * 100)) : 0;

          return (
            <div
              key={deck.id}
              onClick={() => onOpenDeck(deck.id)}
              className="group flex flex-col sm:flex-row overflow-hidden rounded-2xl bg-white border border-slate-100 shadow-xs hover:shadow-md hover:border-blue-200 transition cursor-pointer"
            >
              <CourseCover
                theme={deck.coverTheme}
                title={deck.title}
                compact
                className="aspect-[16/10] sm:aspect-auto sm:w-52 shrink-0"
              />
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold border ${
                        deck.isCustom
                          ? 'bg-violet-50 text-violet-700 border-violet-200/70'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                      }`}
                    >
                      {deck.isCustom ? 'AI / 自建' : '核心语法'}
                    </span>
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-600 border border-blue-100">
                      {deck.modeTag}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-extrabold text-slate-900 group-hover:text-blue-600 transition line-clamp-1">
                    {deck.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {deck.description}
                  </p>

                  {/* Compact progress bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                      <span>
                        {isArticle || isWordlink
                          ? `已读 ${doneUnits}/${totals.totalChapters} 章`
                          : isReading
                            ? `已读 ${doneUnits}/${totals.totalGroups} 节`
                            : `已掌握 ${doneUnits}/${totals.totalGroups} 组`}
                      </span>
                      <span className="font-semibold text-blue-600">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between pt-2.5 border-t border-slate-100">
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    {isArticle
                      ? `${totals.totalChapters} 章节 · 图文攻略`
                      : isWordlink
                        ? `${totals.totalChapters} 章节 · ${(totals.totalWords || 25308).toLocaleString()} 词`
                        : `${totals.totalChapters} 章节 · ${totals.totalSentences} 句`}
                  </span>
                  {deck.isJoined ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenDeck(deck.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      已加入
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={joiningId === deck.id}
                      onClick={(e) => void handleJoin(e, deck.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#2563eb] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1d4ed8] transition cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {joiningId === deck.id ? '加入中...' : '加入课程'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full rounded-2xl bg-white p-12 text-center text-sm text-slate-400 border border-slate-100">
            该分类下暂无语法专题，点击右上角「AI 一键生成语法专题」即可快速创建
          </div>
        )}
      </div>

      <AIGrammarModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        onCreated={(deck) => {
          onDeckCreated(deck);
        }}
      />
    </div>
  );
};
