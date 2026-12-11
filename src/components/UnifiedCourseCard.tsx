import React from 'react';
import { Check, Plus } from 'lucide-react';
import { getCourseLevelMeta } from '../lib/courseLevel';
import type { UnifiedCatalogItem } from '../lib/unifiedCatalog';
import { ContentTypeBadges, RoomModeBadges } from './CourseTagBadges';

interface CourseThemeVisual {
  icon: string;
  accent: string;
  iconGradient: string;
}

const COURSE_THEME_VISUALS: Record<string, CourseThemeVisual> = {
  'morning-996': {
    icon: '☀️',
    accent: '#3b82f6',
    iconGradient: 'linear-gradient(135deg, #0284c7, #4f46e5)',
  },
  'daily-select': {
    icon: '💬',
    accent: '#06b6d4',
    iconGradient: 'linear-gradient(135deg, #2563eb, #0d9488)',
  },
  'business-office': {
    icon: '💼',
    accent: '#38bdf8',
    iconGradient: 'linear-gradient(135deg, #334155, #3730a3)',
  },
  'travel-survival': {
    icon: '✈️',
    accent: '#10b981',
    iconGradient: 'linear-gradient(135deg, #059669, #0891b2)',
  },
  'ielts-core': {
    icon: '🎓',
    accent: '#a855f7',
    iconGradient: 'linear-gradient(135deg, #7c3aed, #4338ca)',
  },
  'custom-ai': {
    icon: '✨',
    accent: '#6366f1',
    iconGradient: 'linear-gradient(135deg, #4f46e5, #06b6d4)',
  },
  'grammar-indigo': {
    icon: '⚖️',
    accent: '#8b5cf6',
    iconGradient: 'linear-gradient(135deg, #4f46e5, #9333ea)',
  },
  'grammar-wordlink': {
    icon: '🔗',
    accent: '#14b8a6',
    iconGradient: 'linear-gradient(135deg, #0d9488, #059669)',
  },
  'grammar-article': {
    icon: '📖',
    accent: '#3b82f6',
    iconGradient: 'linear-gradient(135deg, #1d4ed8, #4338ca)',
  },
  'article-emerald': {
    icon: '🎧',
    accent: '#10b981',
    iconGradient: 'linear-gradient(135deg, #059669, #0d9488)',
  },
  'article-teal': {
    icon: '🎙️',
    accent: '#06b6d4',
    iconGradient: 'linear-gradient(135deg, #0e7490, #4338ca)',
  },
  'article-violet': {
    icon: '📚',
    accent: '#8b5cf6',
    iconGradient: 'linear-gradient(135deg, #4338ca, #7c3aed)',
  },
  'chat-emerald': {
    icon: '💬',
    accent: '#10b981',
    iconGradient: 'linear-gradient(135deg, #10b981, #06b6d4)',
  },
  'chat-sky': {
    icon: '🗣️',
    accent: '#0ea5e9',
    iconGradient: 'linear-gradient(135deg, #0284c7, #4f46e5)',
  },
  'chat-violet': {
    icon: '🌐',
    accent: '#a855f7',
    iconGradient: 'linear-gradient(135deg, #7c3aed, #6366f1)',
  },
  'spoken-phrases': {
    icon: '🔥',
    accent: '#f97316',
    iconGradient: 'linear-gradient(135deg, #f97316, #ec4899)',
  },
};

export function getCourseThemeVisual(theme: string): CourseThemeVisual {
  return COURSE_THEME_VISUALS[theme] || COURSE_THEME_VISUALS['custom-ai'];
}

interface UnifiedCourseCardProps {
  item: UnifiedCatalogItem;
  variant: 'my-courses' | 'market';
  joining?: boolean;
  onOpen: (item: UnifiedCatalogItem) => void;
  onJoin?: (e: React.MouseEvent, item: UnifiedCatalogItem) => void;
}

export const UnifiedCourseCard: React.FC<UnifiedCourseCardProps> = ({
  item,
  variant,
  joining = false,
  onOpen,
  onJoin,
}) => {
  const levelMeta = getCourseLevelMeta(item.level);
  const visual = getCourseThemeVisual(item.coverTheme);
  const descriptionText = (item.description || item.subtitle || '').trim();

  return (
    <div
      onClick={() => onOpen(item)}
      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-white border border-slate-100 p-4 shadow-xs hover:shadow-md hover:border-blue-200 transition duration-200 cursor-pointer"
    >
      {/* Subtle top-right corner ambient glow (Plan D accent, zero wasted layout space) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl opacity-[0.14] group-hover:opacity-[0.24] transition-opacity duration-300"
        style={{ backgroundColor: visual.accent }}
      />

      <div className="relative space-y-3">
        {/* Header: 40x40 Emoji Icon + Row 1 Title + Row 2 Course Type / Difficulty / Category */}
        <div className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center text-2xl leading-none select-none"
          >
            <span>{visual.icon}</span>
          </div>

          <div className="min-w-0 flex-1">
            {/* Row 1: Title */}
            <h3
              title={item.title}
              className="text-[15px] font-extrabold text-slate-900 group-hover:text-blue-600 transition line-clamp-1 leading-snug"
            >
              {item.title}
            </h3>

            {/* Row 2: Course Mode / Type + Difficulty + Category */}
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${levelMeta.badgeClass}`}
                >
                  {levelMeta.label}
                </span>
                <ContentTypeBadges types={item.contentTypes} />
              </div>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 shrink-0">
                {item.category}
              </span>
            </div>
          </div>
        </div>

        {/* Row 3: Description (consistent 2-line preview across My Courses & Course Market) */}
        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed min-h-[2.35rem]">
          {descriptionText || '精选英语情景与实战训练内容，支持多模式沉浸学习。'}
        </p>

        {/* Row 4: Inset Bento Mode Tray (Plan D style) */}
        <div className="course-mode-tray rounded-xl border px-2.5 py-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-400 shrink-0 mr-0.5">模式</span>
          <RoomModeBadges modes={item.roomModes} compact />
        </div>
      </div>

      {/* Unified Footer Slot */}
      {variant === 'my-courses' ? (
        <div className="relative mt-3.5 pt-3 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="truncate">{item.progressText}</span>
            <span className="font-bold text-blue-600 tabular-nums shrink-0 ml-2">
              {item.progressPercent}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${item.progressPercent}%`,
                background: visual.iconGradient,
              }}
            />
          </div>
        </div>
      ) : (
        <div className="relative mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400 truncate">{item.metaText}</span>
          {item.isJoined ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen(item);
              }}
              className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              已加入
            </button>
          ) : (
            <button
              type="button"
              disabled={joining}
              onClick={(e) => {
                e.stopPropagation();
                onJoin?.(e, item);
              }}
              className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg bg-[#2563eb] px-3 py-1 text-xs font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-60 transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {joining ? '加入中...' : '加入课程'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
