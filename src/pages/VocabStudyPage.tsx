import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  History,
  Loader2,
  Play,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { VocabPlanModal, type VocabPlanModalTarget } from '../components/VocabPlanModal';
import { VocabRecordView } from '../components/VocabRecordView';
import { WordbookCover } from '../components/WordbookCover';
import { api } from '../lib/api';
import { formatDateKey, getDaysInMonth, getTodayDateKey } from '../lib/date';
import type {
  AppSettingsData,
  VocabDashboardData,
  VocabPlanSummary,
  WordbookCatalogItem,
} from '../types';

interface VocabStudyPageProps {
  settings: AppSettingsData;
  onStartPlanSession: (plan: VocabPlanSummary, bookFile: string) => void;
  onDataChanged: () => void;
}

const WEEK_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

const PLAN_BANNER_GRADIENTS: Record<string, string> = {
  emerald: 'from-[#10b981] via-[#0d9488] to-[#0f766e]',
  teal: 'from-[#0ea5e9] via-[#0284c7] to-[#0f766e]',
  blue: 'from-[#3b82f6] via-[#4f46e5] to-[#4338ca]',
  indigo: 'from-[#4f46e5] via-[#6366f1] to-[#4338ca]',
  sky: 'from-[#2563eb] via-[#3b82f6] to-[#4f46e5]',
  violet: 'from-[#7c3aed] via-[#6366f1] to-[#4f46e5]',
  cyan: 'from-[#0284c7] via-[#2563eb] to-[#4338ca]',
  slate: 'from-[#334155] via-[#475569] to-[#1e293b]',
  amber: 'from-[#f59e0b] via-[#ea580c] to-[#c2410c]',
  rose: 'from-[#e11d48] via-[#db2777] to-[#9d174d]',
  orange: 'from-[#f97316] via-[#ea580c] to-[#e11d48]',
};

export const VocabStudyPage: React.FC<VocabStudyPageProps> = ({
  onStartPlanSession,
  onDataChanged,
}) => {
  const [subView, setSubView] = useState<'hall' | 'records'>('hall');
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<WordbookCatalogItem[]>([]);
  const [dashboard, setDashboard] = useState<VocabDashboardData | null>(null);
  const [savedVocabCount, setSavedVocabCount] = useState(0);
  const [activeCategory, setActiveCategory] = useState<string>('核心口语词表');

  const [modalTarget, setModalTarget] = useState<VocabPlanModalTarget | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Calendar month state (0-based monthIndex0 consistent with src/lib/date.ts)
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth0, setCalMonth0] = useState(now.getMonth());

  const showSuccessToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2400);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cat, dash, savedRes] = await Promise.all([
        api.getWordbookCatalog(),
        api.getVocabDashboard(),
        api.getVocab('my-vocab').catch(() => ({ items: [] })),
      ]);
      setCatalog(cat);
      setDashboard(dash);
      setSavedVocabCount(savedRes.items.length);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Reset scroll container to top whenever switching between vocab hall and records view
  useEffect(() => {
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTop = 0;
    if (typeof window !== 'undefined' && window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
  }, [subView]);

  // Include user's personal saved wordbook (`my-vocab`) whenever saved words exist or plan exists!
  const fullCatalog = useMemo(() => {
    const hasMyVocabPlan = (dashboard?.plans || []).some((p) => p.bookId === 'my-vocab');
    if (savedVocabCount === 0 && !hasMyVocabPlan) return catalog;
    const myVocabBook: WordbookCatalogItem = {
      id: 'my-vocab',
      title: '我的收藏生词本',
      shortLabel: 'MY VOCAB',
      subLabel: '生词精选',
      category: '我的生词本',
      coverTheme: 'amber',
      wordCount: Math.max(1, savedVocabCount),
      description: '你在句子练习、语法查词与错题本中手动收藏的专属生词集合，支持一键跟打与听写巩固。',
      file: '',
    };
    return [myVocabBook, ...catalog];
  }, [catalog, savedVocabCount, dashboard?.plans]);

  const categories = useMemo(() => {
    const base = ['核心口语词表', '日常高频 3000', '四六级'];
    const hasMyVocab = fullCatalog.some((b) => b.id === 'my-vocab');
    return hasMyVocab ? ['我的生词本', ...base] : base;
  }, [fullCatalog]);

  const filteredBooks = useMemo(
    () => fullCatalog.filter((b) => b.category === activeCategory),
    [fullCatalog, activeCategory]
  );

  const planByBookId = useMemo(() => {
    const map = new Map<string, VocabPlanSummary>();
    for (const p of dashboard?.plans || []) {
      map.set(p.bookId, p);
    }
    return map;
  }, [dashboard?.plans]);

  const catalogById = useMemo(() => {
    const map = new Map<string, WordbookCatalogItem>();
    for (const b of fullCatalog) map.set(b.id, b);
    return map;
  }, [fullCatalog]);

  // Calendar map for 学习分布
  const calendarLogMap = useMemo(() => {
    const m = new Map<string, { wordsNew: number; wordsReviewed: number; totalWords: number }>();
    for (const item of dashboard?.calendarLogs || []) {
      m.set(item.date, item);
    }
    return m;
  }, [dashboard?.calendarLogs]);

  const calendarCells = useMemo(() => {
    const firstDow = new Date(calYear, calMonth0, 1).getDay();
    const totalDays = getDaysInMonth(calYear, calMonth0);
    const cells: Array<{ day: number | null; key: string }> = [];
    for (let i = 0; i < firstDow; i++) {
      cells.push({ day: null, key: `pad-${i}` });
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ day: d, key: formatDateKey(calYear, calMonth0, d) });
    }
    return cells;
  }, [calYear, calMonth0]);

  const todayKey = getTodayDateKey();

  const handlePrevMonth = () => {
    if (calMonth0 === 0) {
      setCalYear((y) => y - 1);
      setCalMonth0(11);
    } else {
      setCalMonth0((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth0 === 11) {
      setCalYear((y) => y + 1);
      setCalMonth0(0);
    } else {
      setCalMonth0((m) => m + 1);
    }
  };

  const openCreateModal = (book: WordbookCatalogItem) => {
    const existingPlan = planByBookId.get(book.id);
    if (existingPlan) {
      setModalTarget({
        mode: 'edit',
        planId: existingPlan.id,
        bookId: book.id,
        bookTitle: book.title,
        shortLabel: book.shortLabel,
        subLabel: book.subLabel,
        category: book.category,
        description: book.description,
        coverTheme: book.coverTheme,
        totalWords: book.wordCount,
        learnedWords: existingPlan.learnedCount,
        initialDailyGoal: existingPlan.dailyGoal,
      });
    } else {
      setModalTarget({
        mode: 'create',
        bookId: book.id,
        bookTitle: book.title,
        shortLabel: book.shortLabel,
        subLabel: book.subLabel,
        category: book.category,
        description: book.description,
        coverTheme: book.coverTheme,
        totalWords: book.wordCount,
        initialDailyGoal: 15,
      });
    }
  };

  const openEditModalForPlan = (plan: VocabPlanSummary) => {
    const meta = catalogById.get(plan.bookId);
    setModalTarget({
      mode: 'edit',
      planId: plan.id,
      bookId: plan.bookId,
      bookTitle: plan.bookTitle,
      shortLabel: meta?.shortLabel || 'VOCAB',
      subLabel: meta?.subLabel || plan.category,
      category: plan.category,
      description: meta?.description,
      coverTheme: plan.coverTheme || meta?.coverTheme || 'blue',
      totalWords: plan.totalWords,
      learnedWords: plan.learnedCount,
      initialDailyGoal: plan.dailyGoal,
    });
  };

  const handleConfirmPlanModal = async (dailyGoal: number) => {
    if (!modalTarget) return;
    if (modalTarget.mode === 'edit' && modalTarget.planId) {
      await api.updateVocabPlan(modalTarget.planId, { dailyGoal });
      setModalTarget(null);
      showSuccessToast('修改成功!');
    } else {
      await api.createVocabPlan({
        bookId: modalTarget.bookId,
        bookTitle: modalTarget.bookTitle,
        category: modalTarget.category,
        coverTheme: modalTarget.coverTheme,
        totalWords: modalTarget.totalWords,
        dailyGoal,
      });
      setModalTarget(null);
      showSuccessToast('开启成功!');
    }
    await loadData();
    onDataChanged();
  };

  const handleDeletePlan = async (planId: string) => {
    await api.deleteVocabPlan(planId);
    setModalTarget(null);
    showSuccessToast('已移除学习计划');
    await loadData();
    onDataChanged();
  };

  const handleLaunchPlan = (plan: VocabPlanSummary) => {
    const meta = catalogById.get(plan.bookId);
    const file = meta?.file || (plan.bookId === 'my-vocab' ? '' : `/wordbooks/${plan.bookId}.json`);
    onStartPlanSession(plan, file);
  };

  if (subView === 'records') {
    return <VocabRecordView onBack={() => setSubView('hall')} />;
  }

  if (loading && !dashboard) {
    return (
      <div className="flex items-center justify-center py-28 text-sm text-slate-400 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
        正在加载词书与学习计划...
      </div>
    );
  }

  const plans = dashboard?.plans || [];
  const stats = dashboard?.stats || {
    streakDays: 0,
    totalCheckinDays: 0,
    vocabEstimate: 0,
    todayDone: 0,
    todayGoal: 0,
    totalSessions: 0,
    totalWordsStudied: 0,
    avgAccuracy: 0,
    sessionStudyDays: 0,
  };
  const hasPlans = plans.length > 0;

  return (
    <div className="space-y-7 pb-10">
      {/* Green Floating Success Toast (1:1 "开启成功!") */}
      {toastMsg && (
        <div className="fixed left-1/2 top-6 z-50 -translate-x-1/2 flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-xl shadow-emerald-500/25">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ==================== ACTIVE STUDY DASHBOARD (when user has >= 1 plan) ==================== */}
      {hasPlans && (
        <>
          {/* Top 2-Column Row: Stats Card (Left) + 学习分布 Calendar (Right) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left Stats Card */}
            <div className="lg:col-span-5 flex flex-col justify-between rounded-3xl border border-slate-100 bg-white p-6 shadow-xs">
              <div>
                {/* Top Purple-Blue Checkin Pill */}
                <div className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-100 px-3.5 py-1.5 text-xs font-extrabold text-indigo-600">
                  <Flame className="h-3.5 w-3.5 fill-orange-400 text-orange-500" />
                  <span>已累计打卡 {stats.totalCheckinDays} 天</span>
                </div>

                {/* 2 Big Counters */}
                <div className="mt-6 grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                      {stats.vocabEstimate.toLocaleString()}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-slate-400">词汇量估算</div>
                  </div>
                  <div>
                    <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                      <span className="text-blue-600">{stats.todayDone}</span>
                      <span className="text-slate-300 mx-0.5">/</span>
                      <span className="text-slate-600 text-2xl">{stats.todayGoal}</span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-slate-400">今日总进度</div>
                  </div>
                </div>
              </div>

              {/* Bottom Clickable Row: 浏览练习记录 > */}
              <button
                type="button"
                onClick={() => setSubView('records')}
                className="mt-6 flex w-full items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <History className="h-4 w-4 text-blue-500" />
                  <span>浏览练习记录</span>
                  {stats.totalSessions > 0 && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-500 border border-slate-200">
                      {stats.totalSessions} 次
                    </span>
                  )}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            {/* Right Calendar Card: 学习分布 */}
            <div className="lg:col-span-7 rounded-3xl border border-slate-100 bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <CalendarDays className="h-4 w-4" />
                  </span>
                  <h2 className="text-sm font-extrabold text-slate-900">学习分布</h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    aria-label="上一月"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[88px] text-center text-xs font-extrabold text-slate-700 tabular-nums">
                    {calYear}年{calMonth0 + 1}月
                  </span>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    aria-label="下一月"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Sun - Sat Header */}
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-2">
                {WEEK_LABELS.map((w) => (
                  <div key={w} className="py-1">
                    {w}
                  </div>
                ))}
              </div>

              {/* Day Grid */}
              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((cell) => {
                  if (cell.day === null) {
                    return <div key={cell.key} className="h-9" />;
                  }
                  const log = calendarLogMap.get(cell.key);
                  const isStudied = Boolean(log && log.totalWords > 0);
                  const isToday = cell.key === todayKey;

                  return (
                    <div
                      key={cell.key}
                      title={
                        log
                          ? `${cell.key}：新学 ${log.wordsNew} 词 · 复习 ${log.wordsReviewed} 词`
                          : cell.key
                      }
                      className={`relative flex h-9 flex-col items-center justify-center rounded-xl text-xs font-bold transition ${
                        isStudied
                          ? 'bg-[#eaf2ff] text-blue-600'
                          : isToday
                            ? 'bg-slate-50 text-slate-900 ring-1 ring-blue-400'
                            : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span>{cell.day}</span>
                      {isStudied && (
                        <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-blue-500" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Learning Plans Section */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-extrabold text-slate-900">学习计划</h2>
                <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
                <span className="text-xs text-slate-400">当前的进度管理与学习挑战</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {plans.map((plan) => {
                const meta = catalogById.get(plan.bookId);
                const bannerGrad =
                  PLAN_BANNER_GRADIENTS[plan.coverTheme] || PLAN_BANNER_GRADIENTS.blue;

                return (
                  <div
                    key={plan.id}
                    className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-xs transition hover:shadow-md"
                  >
                    {/* Gradient Header Banner */}
                    <div className={`bg-gradient-to-r ${bannerGrad} p-5 text-white`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <WordbookCover
                            shortLabel={meta?.shortLabel || 'BOOK'}
                            subLabel={meta?.subLabel || plan.category}
                            theme={plan.coverTheme}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <h3 className="line-clamp-2 text-base font-extrabold leading-snug">
                              {plan.bookTitle}
                            </h3>
                            <p className="mt-0.5 text-xs text-white/80">
                              预计 {plan.estimatedFinishDate} 完成
                            </p>
                          </div>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/18 px-3 py-1 text-[11px] font-extrabold backdrop-blur-xs whitespace-nowrap">
                          <Flame className="h-3 w-3 fill-amber-300 text-amber-300" />
                          {Math.max(1, plan.studyDays)} 天
                        </span>
                      </div>
                    </div>

                    {/* Plan Body */}
                    <div className="p-5">
                      {/* Total Progress */}
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-500">总学习进度</span>
                        <span className="font-extrabold text-slate-800 tabular-nums">
                          {plan.progressPercent}%{' '}
                          <span className="font-medium text-slate-400">
                            ({plan.learnedCount}/{plan.totalWords})
                          </span>
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-300"
                          style={{ width: `${Math.min(100, Math.max(0, plan.progressPercent))}%` }}
                        />
                      </div>

                      {/* 3-Column Mini Stats */}
                      <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl bg-slate-50 p-3 text-center">
                        <div>
                          <div className="text-base font-extrabold text-slate-900 tabular-nums">
                            {plan.dailyGoal}
                          </div>
                          <div className="text-[11px] text-slate-400">每日目标</div>
                        </div>
                        <div className="border-x border-slate-200/80">
                          <div className="text-base font-extrabold text-blue-600 tabular-nums">
                            {plan.todayLearnedCount}
                          </div>
                          <div className="text-[11px] text-slate-400">今日已学</div>
                        </div>
                        <div>
                          <div className="text-base font-extrabold text-amber-600 tabular-nums">
                            {plan.dueReviewCount}
                          </div>
                          <div className="text-[11px] text-slate-400">待复习</div>
                        </div>
                      </div>

                      {/* Bottom Action Bar: ▶ 继续背词 + 修改计划 */}
                      <div className="mt-4 flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleLaunchPlan(plan)}
                          className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#0f172a] py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 transition cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5 fill-white" />
                          <span>继续背词</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModalForPlan(plan)}
                          title="修改计划"
                          aria-label="修改计划"
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 transition cursor-pointer"
                        >
                          <SlidersHorizontal className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* ==================== 词书大本营 (Wordbook Camp) ==================== */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className={`${hasPlans ? 'text-lg' : 'text-2xl'} font-extrabold text-slate-900`}>
              {hasPlans ? '词书大本营' : '选择词书开始学习'}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {hasPlans
                ? '挑选适合你的词书，开启针对性提升'
                : '选择适合你的词书，创建第一个背词计划'}
            </p>
          </div>

          {!hasPlans && stats.totalSessions > 0 && (
            <button
              type="button"
              onClick={() => setSubView('records')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <History className="h-3.5 w-3.5 text-blue-500" />
              浏览练习记录
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => {
            const active = activeCategory === cat;
            const countInCat = fullCatalog.filter((b) => b.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300 hover:text-blue-600'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 opacity-80" />
                <span>{cat}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {countInCat}
                </span>
              </button>
            );
          })}
        </div>

        {/* 2-Column Wordbook Cards Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredBooks.map((book) => {
            const activePlan = planByBookId.get(book.id);
            return (
              <div
                key={book.id}
                onClick={() => openCreateModal(book)}
                className="group flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-xs hover:border-blue-200 hover:shadow-md transition cursor-pointer"
              >
                <WordbookCover
                  shortLabel={book.shortLabel}
                  subLabel={book.subLabel}
                  theme={book.coverTheme}
                  size="md"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-2">
                    <h3 className="line-clamp-2 text-sm font-extrabold text-slate-900 group-hover:text-blue-600 transition leading-snug">
                      {book.title}
                    </h3>
                    {activePlan && (
                      <span className="shrink-0 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-600">
                        学习中
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <span className="text-blue-600 font-bold">{book.wordCount.toLocaleString()} 词</span>
                    <span className="text-slate-300">·</span>
                    <span>{book.category}</span>
                  </div>
                  <p title={book.description} className="mt-1 line-clamp-1 text-[11px] text-slate-400">
                    {book.description}
                  </p>
                </div>

                {/* Right Circular + / Check Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openCreateModal(book);
                  }}
                  aria-label={activePlan ? `修改 ${book.title} 计划` : `添加 ${book.title} 计划`}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition cursor-pointer ${
                    activePlan
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                      : 'border-slate-200 bg-slate-50 text-slate-500 group-hover:border-blue-500 group-hover:bg-blue-600 group-hover:text-white'
                  }`}
                >
                  {activePlan ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* ==================== 制定新计划 / 修改计划 MODAL ==================== */}
      <VocabPlanModal
        target={modalTarget}
        onClose={() => setModalTarget(null)}
        onConfirm={handleConfirmPlanModal}
        onDelete={handleDeletePlan}
      />
    </div>
  );
};
