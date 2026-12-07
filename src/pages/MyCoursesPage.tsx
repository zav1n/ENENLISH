import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronRight,
  Folder,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { CourseCover } from '../components/CourseCover';
import { getDeckTotals, type GrammarDeckMeta } from '../data/grammarConfusionData';
import { getCourseLevelMeta } from '../lib/courseLevel';
import type { CourseSummary, DashboardData, GrammarProgressResponse } from '../types';

interface MyCoursesPageProps {
  courses: CourseSummary[];
  joinedGrammarDecks?: GrammarDeckMeta[];
  grammarProgressMap?: Record<string, GrammarProgressResponse>;
  dashboard: DashboardData | null;
  onStartLesson: (lessonId: string) => void;
  onOpenCourse: (courseId: string) => void;
  onOpenGrammarDeck?: (deckId: string) => void;
  onOpenAICreator: () => void;
  onGoMarket: () => void;
}

const CATEGORIES = ['全部', '实用口语', '应试备考', '职场商务', '语法', '我的自建'];
const LEVELS = ['全部', '初级', '中级', '高级'];
const SORTS: Array<{ id: 'joined' | 'recent' | 'progress'; label: string }> = [
  { id: 'joined', label: '加入时间' },
  { id: 'recent', label: '最近练习' },
  { id: 'progress', label: '练习进度' },
];

export const MyCoursesPage: React.FC<MyCoursesPageProps> = ({
  courses,
  joinedGrammarDecks = [],
  grammarProgressMap = {},
  dashboard,
  onStartLesson,
  onOpenCourse,
  onOpenGrammarDeck,
  onOpenAICreator,
  onGoMarket,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('全部');
  const [level, setLevel] = useState('全部');
  const [sortBy, setSortBy] = useState<'joined' | 'recent' | 'progress'>('joined');

  const joinedCourses = useMemo(() => courses.filter((c) => c.isJoined), [courses]);

  const grammarCardItems = useMemo(() => {
    return joinedGrammarDecks.map((deck) => {
      const totals = getDeckTotals(deck);
      const prog = grammarProgressMap[deck.id];
      const completedUnits = prog?.summary.completedGroups || 0;
      const pct =
        totals.totalGroups > 0 ? Math.round((completedUnits / totals.totalGroups) * 100) : 0;
      return {
        deck,
        totals,
        completedUnits,
        pct,
      };
    });
  }, [joinedGrammarDecks, grammarProgressMap]);

  const filteredGrammar = useMemo(() => {
    if (level !== '全部') return [];
    if (category !== '全部' && category !== '语法' && !(category === '我的自建')) {
      return [];
    }
    const q = search.trim().toLowerCase();
    return grammarCardItems.filter(({ deck }) => {
      if (category === '我的自建' && !deck.isCustom) return false;
      if (q && !deck.title.toLowerCase().includes(q) && !deck.subtitle.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [grammarCardItems, category, level, search]);

  // 6 KPI cards matching Screenshot 3 1:1 (includes joined grammar decks!)
  const kpis = useMemo(() => {
    const joinedCount = joinedCourses.length + grammarCardItems.length;
    const totalLessons =
      joinedCourses.reduce((a, c) => a + c.totalLessons, 0) +
      grammarCardItems.reduce((a, g) => a + g.totals.totalChapters, 0);
    const completedLessons = joinedCourses.reduce((a, c) => a + c.completedLessons, 0);
    const inProgressCourses =
      joinedCourses.filter((c) => c.completedSentences > 0 && c.progressPercent < 100).length +
      grammarCardItems.filter((g) => g.completedUnits > 0 && g.pct < 100).length;
    const todayCourses = dashboard?.today.coursesPracticedCount || 0;
    const todayMinutes = dashboard?.today.durationMinutes || 0;
    return {
      joinedCount,
      totalLessons,
      completedLessons,
      inProgressCourses,
      todayCourses,
      todayMinutes,
    };
  }, [joinedCourses, grammarCardItems, dashboard]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = joinedCourses.filter((c) => {
      if (q && !c.title.toLowerCase().includes(q) && !c.subtitle.toLowerCase().includes(q)) {
        return false;
      }
      if (category !== '全部' && c.category !== category) return false;
      if (level !== '全部' && c.level !== level) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'progress') return b.progressPercent - a.progressPercent;
      if (sortBy === 'recent') {
        return (b.lastPracticedAt || '').localeCompare(a.lastPracticedAt || '');
      }
      return (b.joinedAt || '').localeCompare(a.joinedAt || '');
    });
  }, [joinedCourses, search, category, level, sortBy]);

  const featuredContinue = useMemo(() => {
    const sorted = [...joinedCourses].sort((a, b) =>
      (b.lastPracticedAt || b.joinedAt || '').localeCompare(a.lastPracticedAt || a.joinedAt || '')
    );
    return sorted[0] || null;
  }, [joinedCourses]);

  return (
    <div className="space-y-5">
      {/* Top White Card: Header + 6 KPIs + Filter Row (1:1 Screenshot 3!) */}
      <div className="rounded-2xl bg-white p-6 shadow-xs border border-slate-100/90 space-y-5">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 flex-1">
            <h1 className="text-[22px] font-extrabold text-slate-900">我的课程</h1>
            <div className="relative flex-1 max-w-md min-w-[220px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索课程名称..."
                className="w-full rounded-xl bg-slate-100/90 pl-10 pr-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 border border-transparent transition outline-none"
              />
            </div>
          </div>

          <button
            onClick={onOpenAICreator}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50/40 transition cursor-pointer shadow-2xs"
          >
            <Plus className="h-4 w-4" />
            添加课程
          </button>
        </div>

        {/* 6 KPI Stat Cards (1:1 Screenshot 3) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl border border-slate-100 bg-[#f8fafe] py-4 px-3 text-center">
            <div className="text-xs text-slate-500">加入课程</div>
            <div className="mt-1.5 text-2xl font-extrabold text-slate-900">{kpis.joinedCount}</div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-[#f8fafe] py-4 px-3 text-center">
            <div className="text-xs text-slate-500">总课节数</div>
            <div className="mt-1.5 text-2xl font-extrabold text-slate-900">{kpis.totalLessons}</div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-[#f8fafe] py-4 px-3 text-center">
            <div className="text-xs text-slate-500">已完成课节</div>
            <div className="mt-1.5 text-2xl font-extrabold text-emerald-500">{kpis.completedLessons}</div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-[#f8fafe] py-4 px-3 text-center">
            <div className="text-xs text-slate-500">学习中课程</div>
            <div className="mt-1.5 text-2xl font-extrabold text-blue-600">{kpis.inProgressCourses}</div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-[#f8fafe] py-4 px-3 text-center">
            <div className="text-xs text-slate-500">今日练习课程</div>
            <div className="mt-1.5 text-2xl font-extrabold text-purple-600">{kpis.todayCourses}</div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-[#f8fafe] py-4 px-3 text-center">
            <div className="text-xs text-slate-500">今日时长</div>
            <div className="mt-1.5 flex items-baseline justify-center gap-0.5">
              <span className="text-2xl font-extrabold text-amber-600">{kpis.todayMinutes}</span>
              <span className="text-xs font-medium text-slate-500">分钟</span>
            </div>
          </div>
        </div>

        {/* Filter Bar: 类别 / 等级 / 排序 */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-slate-400">
              <Folder className="h-3.5 w-3.5" /> 类别
            </span>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-2.5 py-1 font-medium transition cursor-pointer ${
                  category === cat
                    ? 'bg-blue-50 text-blue-600 font-semibold border border-blue-200/80'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="h-4 w-[1px] bg-slate-200 hidden sm:block" />

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-slate-400">
              <SlidersHorizontal className="h-3.5 w-3.5" /> 等级
            </span>
            {LEVELS.map((lv) => (
              <button
                key={lv}
                onClick={() => setLevel(lv)}
                className={`rounded-lg px-2.5 py-1 font-medium transition cursor-pointer ${
                  level === lv
                    ? 'bg-blue-50 text-blue-600 font-semibold border border-blue-200/80'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {lv}
              </button>
            ))}
          </div>

          <div className="h-4 w-[1px] bg-slate-200 hidden sm:block" />

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-slate-400">
              <ArrowUpDown className="h-3.5 w-3.5" /> 排序
            </span>
            {SORTS.map((s) => (
              <button
                key={s.id}
                onClick={() => setSortBy(s.id)}
                className={`rounded-lg px-2.5 py-1 font-medium transition cursor-pointer ${
                  sortBy === s.id
                    ? 'bg-blue-50 text-blue-600 font-semibold border border-blue-200/80'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Continue Learning Banner Card (1:1 Screenshot 3) */}
      {featuredContinue && (
        <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100/90">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white">
                <Play className="h-2.5 w-2.5 fill-current ml-0.5" />
              </span>
              继续学习
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="text-slate-400">
                {featuredContinue.lastPracticedAt ? '最近练习' : '已加入课程'}
              </span>
              <button
                onClick={() => onOpenCourse(featuredContinue.id)}
                className="inline-flex items-center gap-0.5 rounded-lg bg-blue-50 px-2.5 py-1 font-semibold text-blue-600 hover:bg-blue-100 transition cursor-pointer"
              >
                查看课程
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <CourseCover
              theme={featuredContinue.coverTheme}
              title={featuredContinue.title}
              compact
              className="h-24 w-44 shrink-0 rounded-xl shadow-xs cursor-pointer"
            />

            <div className="min-w-0 flex-1 w-full">
              <h2
                onClick={() => onOpenCourse(featuredContinue.id)}
                className="text-lg font-extrabold text-slate-900 hover:text-blue-600 transition cursor-pointer truncate"
              >
                {featuredContinue.title}
              </h2>

              {featuredContinue.activeLesson && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-blue-100/90 px-2 py-0.5 font-bold text-blue-700">
                    Lesson {featuredContinue.activeLesson.orderIndex}
                  </span>
                  <span className="font-medium text-slate-600">
                    {featuredContinue.activeLesson.title}
                  </span>
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                    ✓ 本节已练 {featuredContinue.activeLesson.completedSentences}/
                    {featuredContinue.activeLesson.totalSentences} 句
                  </span>
                </div>
              )}

              <div className="mt-3.5 max-w-xl">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-500">
                    课程总进度 （已完成 {featuredContinue.completedLessons}/
                    {featuredContinue.totalLessons} 课节）
                  </span>
                  <span className="font-bold text-slate-700">{featuredContinue.progressPercent}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all"
                    style={{ width: `${featuredContinue.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {featuredContinue.activeLesson && (
              <button
                onClick={() => onStartLesson(featuredContinue.activeLesson!.id)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-6 py-3 text-sm font-bold text-white shadow-sm shadow-blue-600/20 hover:bg-[#1d4ed8] transition cursor-pointer shrink-0"
              >
                <Play className="h-4 w-4 fill-current" />
                继续
              </button>
            )}
          </div>
        </div>
      )}

      {/* Course Cards Grid + "+ 发现新课程" Card (1:1 Screenshot 3) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filtered.map((course) => (
          <div
            key={course.id}
            onClick={() => onOpenCourse(course.id)}
            className="group overflow-hidden rounded-2xl bg-white border border-slate-100 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition cursor-pointer"
          >
            <CourseCover
              theme={course.coverTheme}
              title={course.title}
              subtitle={course.subtitle}
              className="aspect-[16/10] w-full"
            />
            <div className="p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  已学 {course.progressPercent}% · {course.completedLessons}/{course.totalLessons} 课节
                </span>
                <span>{course.totalSentences} 句</span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: `${course.progressPercent}%` }}
                />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <h3 className="truncate text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
                  {course.title}
                </h3>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${getCourseLevelMeta(course.level).badgeClass}`}
                >
                  {course.level}
                </span>
              </div>
            </div>
          </div>
        ))}

        {/* Joined Grammar Decks inside 我的课程 */}
        {filteredGrammar.map(({ deck, totals, completedUnits, pct }) => (
          <div
            key={`grammar-${deck.id}`}
            onClick={() => onOpenGrammarDeck?.(deck.id)}
            className="group overflow-hidden rounded-2xl bg-white border border-slate-100 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition cursor-pointer"
          >
            <CourseCover
              theme={deck.coverTheme}
              title={deck.title}
              subtitle={deck.subtitle}
              className="aspect-[16/10] w-full"
            />
            <div className="p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  已学 {pct}% · {completedUnits}/{totals.totalGroups}{' '}
                  {deck.readingLayout === 'article' || deck.readingLayout === 'wordlink'
                    ? '章'
                    : deck.deckType === 'reading'
                      ? '节'
                      : '组'}
                </span>
                <span>{totals.totalChapters} 章节</span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <h3 className="truncate text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
                  {deck.title}
                </h3>
                <span className="shrink-0 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-600 border border-blue-100">
                  {deck.modeTag}
                </span>
              </div>
            </div>
          </div>
        ))}

        {/* Dashed "+ 发现新课程" Card (1:1 Screenshot 3) */}
        <button
          onClick={onGoMarket}
          className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-white/50 text-slate-400 hover:border-blue-400 hover:bg-blue-50/40 hover:text-blue-600 transition cursor-pointer"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-xs border border-slate-100">
            <Plus className="h-6 w-6" />
          </span>
          <span className="text-sm font-semibold">发现新课程</span>
        </button>
      </div>
    </div>
  );
};
