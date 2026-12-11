import React, { useMemo, useState } from 'react';
import { BookPlus, Search, Sparkles } from 'lucide-react';
import { CourseFilterPanel } from '../components/CourseFilterPanel';
import { UnifiedCourseCard } from '../components/UnifiedCourseCard';
import {
  EMPTY_CATALOG_FILTERS,
  matchesCatalogFilters,
  type CatalogFilterState,
  type UnifiedCatalogItem,
} from '../lib/unifiedCatalog';

interface CourseMarketPageProps {
  items: UnifiedCatalogItem[];
  onJoinItem: (item: UnifiedCatalogItem) => Promise<void>;
  onOpenItem: (item: UnifiedCatalogItem) => void;
  onOpenAICreator: () => void;
  onOpenGrammarCreator: () => void;
}

export const CourseMarketPage: React.FC<CourseMarketPageProps> = ({
  items,
  onJoinItem,
  onOpenItem,
  onOpenAICreator,
  onOpenGrammarCreator,
}) => {
  const [filters, setFilters] = useState<CatalogFilterState>(EMPTY_CATALOG_FILTERS);
  const [joiningKey, setJoiningKey] = useState<string | null>(null);

  const filtered = useMemo(
    () => items.filter((item) => matchesCatalogFilters(item, filters)),
    [items, filters]
  );

  const handleJoin = async (e: React.MouseEvent, item: UnifiedCatalogItem) => {
    e.stopPropagation();
    const key = `${item.kind}:${item.id}`;
    if (joiningKey) return;
    setJoiningKey(key);
    try {
      await onJoinItem(item);
    } finally {
      setJoiningKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header, Search & 4-Dimension Multi-Select Filter */}
      <div className="rounded-2xl bg-white p-6 shadow-xs border border-slate-100 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-extrabold text-slate-900">课程市场</h1>
            <p className="mt-0.5 text-xs text-slate-500">
              汇聚全部文章精听精读、口语短句与单词辨析资源，按主题、课程类型、学习模式与难度多选筛选
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenGrammarCreator}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50/40 transition cursor-pointer"
            >
              <BookPlus className="h-4 w-4" />
              AI 建单词 / 文章专题
            </button>
            <button
              type="button"
              onClick={onOpenAICreator}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              AI 一键拆句建课
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
            placeholder="搜索文章、口语短句、易混词专题或关键词..."
            className="w-full rounded-xl bg-slate-100/90 pl-11 pr-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 border border-transparent outline-none transition"
          />
        </div>

        <CourseFilterPanel
          items={items}
          filters={filters}
          onChange={setFilters}
          filteredCount={filtered.length}
        />
      </div>

      {/* Unified 3-Column Resource Cards (100% consistent with MyCoursesPage) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((item) => {
          const key = `${item.kind}:${item.id}`;
          return (
            <UnifiedCourseCard
              key={key}
              item={item}
              variant="market"
              joining={joiningKey === key}
              onOpen={onOpenItem}
              onJoin={(e, target) => void handleJoin(e, target)}
            />
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-extrabold text-slate-900">未找到匹配的课程</h3>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              可以尝试减少多选筛选条件、清空搜索关键词，或使用 AI 一键生成专属课程与专题。
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setFilters(EMPTY_CATALOG_FILTERS)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                重置全部筛选
              </button>
              <button
                type="button"
                onClick={onOpenAICreator}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI 一键拆句建课
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
