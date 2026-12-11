import React from 'react';
import { Check, Folder, Layers, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import {
  ALL_CONTENT_TYPES,
  ALL_ROOM_MODES,
  CONTENT_TYPE_META,
  COURSE_LEVELS,
  ROOM_MODE_META,
} from '../lib/courseTaxonomy';
import {
  matchesCatalogFilters,
  toggleMultiSelectValue,
  TOPIC_CATEGORIES,
  type CatalogFilterState,
  type UnifiedCatalogItem,
} from '../lib/unifiedCatalog';
import type { CourseContentType, RoomModeId } from '../types';
import { getContentTypeIcon, getRoomModeIcon } from './CourseTagBadges';

interface CourseFilterPanelProps {
  items: UnifiedCatalogItem[];
  filters: CatalogFilterState;
  onChange: (next: CatalogFilterState) => void;
  filteredCount: number;
  extraRight?: React.ReactNode;
}

export const CourseFilterPanel: React.FC<CourseFilterPanelProps> = ({
  items,
  filters,
  onChange,
  filteredCount,
  extraRight,
}) => {
  const activeFilterCount =
    filters.categories.length +
    filters.contentTypes.length +
    filters.roomModes.length +
    filters.levels.length;

  const pillClass = (selected: boolean) =>
    `inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
      selected
        ? 'bg-[#2563eb] text-white shadow-2xs'
        : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
    }`;

  const countPillClass = (selected: boolean) =>
    `rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
      selected ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
    }`;

  return (
    <div className="space-y-3 pt-1">
      {/* Row 1: 主题分类 (Multi-select) */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-[78px] shrink-0 inline-flex items-center gap-1 text-xs font-bold text-slate-400">
          <Folder className="h-3.5 w-3.5" />
          主题分类
        </span>
        <div className="flex flex-1 flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ ...filters, categories: [] })}
            className={pillClass(filters.categories.length === 0)}
          >
            <span>全部</span>
            <span className={countPillClass(filters.categories.length === 0)}>
              {items.filter((i) => matchesCatalogFilters(i, filters, 'category')).length}
            </span>
          </button>
          {TOPIC_CATEGORIES.map((cat) => {
            const selected = filters.categories.includes(cat);
            const cnt = items.filter(
              (i) =>
                matchesCatalogFilters(i, filters, 'category') &&
                (cat === '我的自建' ? i.isCustom || i.category === '我的自建' : i.category === cat)
            ).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() =>
                  onChange({ ...filters, categories: toggleMultiSelectValue(filters.categories, cat) })
                }
                className={pillClass(selected)}
              >
                {selected && <Check className="h-3 w-3" />}
                <span>{cat}</span>
                <span className={countPillClass(selected)}>{cnt}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: 课程类型 / 课程标识 (Multi-select) */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-[78px] shrink-0 inline-flex items-center gap-1 text-xs font-bold text-slate-400">
          <Layers className="h-3.5 w-3.5" />
          课程类型
        </span>
        <div className="flex flex-1 flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ ...filters, contentTypes: [] })}
            className={pillClass(filters.contentTypes.length === 0)}
          >
            <span>全部</span>
          </button>
          {ALL_CONTENT_TYPES.map((ct: CourseContentType) => {
            const meta = CONTENT_TYPE_META[ct];
            const selected = filters.contentTypes.includes(ct);
            const cnt = items.filter(
              (i) =>
                matchesCatalogFilters(i, filters, 'contentType') && i.contentTypes.includes(ct)
            ).length;
            return (
              <button
                key={ct}
                type="button"
                onClick={() =>
                  onChange({
                    ...filters,
                    contentTypes: toggleMultiSelectValue(filters.contentTypes, ct),
                  })
                }
                className={pillClass(selected)}
              >
                {selected ? <Check className="h-3 w-3" /> : getContentTypeIcon(ct, 'h-3 w-3')}
                <span>{meta.label}</span>
                <span className={countPillClass(selected)}>{cnt}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: 学习模式 / Room 模式标识 (Flat list, Multi-select) */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-[78px] shrink-0 inline-flex items-center gap-1 text-xs font-bold text-slate-400">
          <Sparkles className="h-3.5 w-3.5" />
          学习模式
        </span>
        <div className="flex flex-1 flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ ...filters, roomModes: [] })}
            className={pillClass(filters.roomModes.length === 0)}
          >
            <span>全部</span>
          </button>
          {ALL_ROOM_MODES.map((modeId: RoomModeId) => {
            const meta = ROOM_MODE_META[modeId];
            const selected = filters.roomModes.includes(modeId);
            const cnt = items.filter(
              (i) =>
                matchesCatalogFilters(i, filters, 'roomMode') && i.roomModes.includes(modeId)
            ).length;
            return (
              <button
                key={modeId}
                type="button"
                onClick={() =>
                  onChange({
                    ...filters,
                    roomModes: toggleMultiSelectValue(filters.roomModes, modeId),
                  })
                }
                className={pillClass(selected)}
              >
                {selected ? <Check className="h-3 w-3" /> : getRoomModeIcon(modeId, 'h-3 w-3')}
                <span>{meta.label}</span>
                <span className={countPillClass(selected)}>{cnt}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 4: 难度 (Multi-select) + Result count + Clear */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-[78px] shrink-0 inline-flex items-center gap-1 text-xs font-bold text-slate-400">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            难度
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChange({ ...filters, levels: [] })}
              className={pillClass(filters.levels.length === 0)}
            >
              <span>全部</span>
            </button>
            {COURSE_LEVELS.map((lv) => {
              const selected = filters.levels.includes(lv);
              const cnt = items.filter(
                (i) => matchesCatalogFilters(i, filters, 'level') && i.level === lv
              ).length;
              return (
                <button
                  key={lv}
                  type="button"
                  onClick={() =>
                    onChange({ ...filters, levels: toggleMultiSelectValue(filters.levels, lv) })
                  }
                  className={pillClass(selected)}
                >
                  {selected && <Check className="h-3 w-3" />}
                  <span>{lv}</span>
                  <span className={countPillClass(selected)}>{cnt}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {extraRight}
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...filters,
                  categories: [],
                  contentTypes: [],
                  roomModes: [],
                  levels: [],
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-600 hover:border-blue-300 hover:text-blue-600 transition cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              清空筛选 ({activeFilterCount})
            </button>
          )}
          <span className="text-slate-400 tabular-nums">共 {filteredCount} 门课程 · 支持多选</span>
        </div>
      </div>
    </div>
  );
};
