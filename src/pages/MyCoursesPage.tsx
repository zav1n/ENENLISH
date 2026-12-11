import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronRight,
  Play,
  Plus,
  Search,
} from 'lucide-react';
import { CourseCover } from '../components/CourseCover';
import { CourseFilterPanel } from '../components/CourseFilterPanel';
import { UnifiedCourseCard } from '../components/UnifiedCourseCard';
import {
  EMPTY_CATALOG_FILTERS,
  matchesCatalogFilters,
  type CatalogFilterState,
  type UnifiedCatalogItem,
} from '../lib/unifiedCatalog';
import type { CourseSummary, DashboardData } from '../types';

interface MyCoursesPageProps {
  items: UnifiedCatalogItem[];
  dashboard: DashboardData | null;
  onStartLesson: (lessonId: string) => void;
  onOpenItem: (item: UnifiedCatalogItem) => void;
  onOpenAICreator: () => void;
  onGoMarket: () => void;
}

const SORTS: Array<{ id: 'joined' | 'recent' | 'progress'; label: string }> = [
  { id: 'joined', label: '加入时间' },
  { id: 'recent', label: '最近练习' },
  { id: 'progress', label: '练习进度' },
];

export const MyCoursesPage: React.FC<MyCoursesPageProps> = ({
  items,
  dashboard,
  onStartLesson,
  onOpenItem,
  onOpenAICreator,
  onGoMarket,
}) => {
  const [filters, setFilters] = useState<CatalogFilterState>(EMPTY_CATALOG_FILTERS);
  const [sortBy, setSortBy] = useState<'joined' | 'recent' | 'progress'>('joined');

  const joinedItems = useMemo(() => items.filter((i) => i.isJoined), [items]);

  const kpis = useMemo(() => {
    const joinedCount = joinedItems.length;
    const totalLessons = joinedItems.reduce((a, i) => a + i.totalUnits, 0);
    const completedLessons = joinedItems.reduce((a, i) => a + i.completedUnits, 0);
    const inProgressCourses = joinedItems.filter(
      (i) => i.progressPercent > 0 && i.progressPercent < 100
    ).length;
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
  }, [joinedItems, dashboard]);

  const filtered = useMemo(() => {
    const list = joinedItems.filter((item) => matchesCatalogFilters(item, filters));
    return [...list].sort((a, b) => {
      if (sortBy === 'progress') return b.progressPercent - a.progressPercent;
      if (sortBy === 'recent') {
        return (b.lastPracticedAt || '').localeCompare(a.lastPracticedAt || '');
      }
      return (b.joinedAt || '').localeCompare(a.joinedAt || '');
    });
  }, [joinedItems, filters, sortBy]);

  const featuredContinue = useMemo(() => {
    const sentenceJoined = joinedItems
      .map((i) => i.sentenceCourse)
      .filter((c): c is CourseSummary => Boolean(c));
    const sorted = [...sentenceJoined].sort((a, b) =>
      (b.lastPracticedAt || b.joinedAt || '').localeCompare(a.lastPracticedAt || a.joinedAt || '')
    );
    return sorted[0] || null;
  }, [joinedItems]);

  return (
    <div className="space-y-5">
      {/* Top White Card: Header + 6 KPIs + Unified 4-Dimension Multi-Select Filter */}
      <div className="rounded-2xl bg-white p-6 shadow-xs border border-slate-100/90 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 flex-1">
            <h1 className="text-[22px] font-extrabold text-slate-900">我的课程</h1>
            <div className="relative flex-1 max-w-md min-w-[220px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                placeholder="搜索已加入的文章、句子或单词课程..."
                className="w-full rounded-xl bg-slate-100/90 pl-10 pr-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 border border-transparent transition outline-none"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAICreator}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50/40 transition cursor-pointer shadow-2xs"
          >
            <Plus className="h-4 w-4" />
            添加课程
          </button>
        </div>

        {/* 6 KPI Stat Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl border border-slate-100 bg-[#f8fafe] py-4 px-3 text-center">
            <div className="text-xs text-slate-500">加入课程</div>
            <div className="mt-1.5 text-2xl font-extrabold text-slate-900">{kpis.joinedCount}</div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-[#f8fafe] py-4 px-3 text-center">
            <div className="text-xs text-slate-500">总章节数</div>
            <div className="mt-1.5 text-2xl font-extrabold text-slate-900">{kpis.totalLessons}</div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-[#f8fafe] py-4 px-3 text-center">
            <div className="text-xs text-slate-500">已完成章节</div>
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

        {/* 4-Dimension Multi-Select Filter + Sort */}
        <CourseFilterPanel
          items={joinedItems}
          filters={filters}
          onChange={setFilters}
          filteredCount={filtered.length}
          extraRight={
            <div className="flex items-center gap-1">
              <span className="inline-flex items-center gap-1 text-slate-400 mr-1">
                <ArrowUpDown className="h-3.5 w-3.5" />
                排序
              </span>
              {SORTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSortBy(s.id)}
                  className={`rounded-lg px-2 py-1 font-semibold transition cursor-pointer ${
                    sortBy === s.id
                      ? 'bg-blue-50 text-blue-600 border border-blue-200/80'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          }
        />
      </div>

      {/* Continue Learning Banner Card */}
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
                type="button"
                onClick={() => {
                  const found = joinedItems.find(
                    (i) => i.kind === 'sentence' && i.id === featuredContinue.id
                  );
                  if (found) onOpenItem(found);
                }}
                className="inline-flex items-center gap-0.5 rounded-lg bg-blue-50 px-2.5 py-1 font-semibold text-blue-600 hover:bg-blue-100 transition cursor-pointer"
              >
                查看课程
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                const found = joinedItems.find(
                  (i) => i.kind === 'sentence' && i.id === featuredContinue.id
                );
                if (found) onOpenItem(found);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  const found = joinedItems.find(
                    (i) => i.kind === 'sentence' && i.id === featuredContinue.id
                  );
                  if (found) onOpenItem(found);
                }
              }}
              className="shrink-0 cursor-pointer"
            >
              <CourseCover
                theme={featuredContinue.coverTheme}
                title={featuredContinue.title}
                compact
                className="h-24 w-44 rounded-xl shadow-xs"
              />
            </div>

            <div className="min-w-0 flex-1 w-full">
              <h2
                onClick={() => {
                  const found = joinedItems.find(
                    (i) => i.kind === 'sentence' && i.id === featuredContinue.id
                  );
                  if (found) onOpenItem(found);
                }}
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

              <div className="mt-3 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all duration-500"
                    style={{ width: `${featuredContinue.progressPercent}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-blue-600 tabular-nums">
                  {featuredContinue.progressPercent}%
                </span>
              </div>
            </div>

            {featuredContinue.activeLesson && (
              <button
                type="button"
                onClick={() => onStartLesson(featuredContinue.activeLesson!.id)}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#2563eb] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#1d4ed8] transition cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                立即开始
              </button>
            )}
          </div>
        </div>
      )}

      {/* Joined Courses Unified Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <UnifiedCourseCard
              key={`${item.kind}:${item.id}`}
              item={item}
              variant="my-courses"
              onOpen={onOpenItem}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-14 px-6 text-center">
          <p className="text-sm font-semibold text-slate-700">
            {joinedItems.length === 0 ? '还没有加入任何课程' : '当前筛选条件下没有匹配的已加入课程'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            前往课程市场探索英文精听精读文章、口语短句与单词辨析专题
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            {joinedItems.length > 0 && (
              <button
                type="button"
                onClick={() => setFilters(EMPTY_CATALOG_FILTERS)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                清空筛选
              </button>
            )}
            <button
              type="button"
              onClick={onGoMarket}
              className="rounded-xl bg-[#2563eb] px-5 py-2 text-xs font-bold text-white hover:bg-[#1d4ed8] transition cursor-pointer"
            >
              浏览课程市场
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
