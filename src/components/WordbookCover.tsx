import React from 'react';

interface WordbookCoverProps {
  shortLabel: string;
  subLabel?: string;
  theme?: string;
  size?: 'sm' | 'md' | 'lg';
}

const THEME_STYLES: Record<string, { bg: string; badge: string; accent: string }> = {
  emerald: {
    bg: 'from-emerald-500 via-teal-500 to-emerald-700',
    badge: 'bg-white/20 text-white',
    accent: 'bg-emerald-300/30',
  },
  teal: {
    bg: 'from-teal-500 via-cyan-600 to-teal-700',
    badge: 'bg-white/20 text-white',
    accent: 'bg-cyan-300/30',
  },
  blue: {
    bg: 'from-blue-500 via-blue-600 to-indigo-700',
    badge: 'bg-white/20 text-white',
    accent: 'bg-sky-300/30',
  },
  indigo: {
    bg: 'from-indigo-500 via-indigo-600 to-violet-700',
    badge: 'bg-white/20 text-white',
    accent: 'bg-indigo-300/30',
  },
  sky: {
    bg: 'from-sky-400 via-blue-500 to-blue-700',
    badge: 'bg-white/20 text-white',
    accent: 'bg-sky-200/35',
  },
  violet: {
    bg: 'from-violet-500 via-purple-600 to-indigo-700',
    badge: 'bg-white/20 text-white',
    accent: 'bg-purple-300/30',
  },
  cyan: {
    bg: 'from-cyan-500 via-sky-600 to-blue-700',
    badge: 'bg-white/20 text-white',
    accent: 'bg-cyan-200/35',
  },
  slate: {
    bg: 'from-slate-600 via-slate-700 to-slate-900',
    badge: 'bg-white/20 text-white',
    accent: 'bg-slate-400/25',
  },
  amber: {
    bg: 'from-amber-500 via-orange-500 to-amber-700',
    badge: 'bg-white/20 text-white',
    accent: 'bg-yellow-200/35',
  },
  rose: {
    bg: 'from-rose-500 via-pink-600 to-rose-700',
    badge: 'bg-white/20 text-white',
    accent: 'bg-rose-200/35',
  },
  orange: {
    bg: 'from-orange-500 via-amber-500 to-rose-600',
    badge: 'bg-white/20 text-white',
    accent: 'bg-amber-200/35',
  },
};

export const WordbookCover: React.FC<WordbookCoverProps> = ({
  shortLabel,
  subLabel,
  theme = 'blue',
  size = 'md',
}) => {
  const palette = THEME_STYLES[theme] || THEME_STYLES.blue;

  const sizeClass =
    size === 'sm'
      ? 'h-12 w-10 rounded-lg text-[9px]'
      : size === 'lg'
        ? 'h-20 w-16 rounded-xl text-xs'
        : 'h-16 w-[54px] rounded-xl text-[10px]';

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-gradient-to-br ${palette.bg} ${sizeClass} flex flex-col justify-between p-1.5 shadow-sm select-none`}
    >
      {/* Book spine crease */}
      <div className="pointer-events-none absolute inset-y-0 left-1.5 w-px bg-white/25" />
      <div className={`pointer-events-none absolute -right-3 -top-3 h-9 w-9 rounded-full ${palette.accent}`} />

      <div className="relative z-10 pl-1">
        <span className={`inline-block rounded px-1 py-0.5 font-extrabold leading-none tracking-tight ${palette.badge}`}>
          {shortLabel}
        </span>
      </div>

      <div className="relative z-10 pl-1">
        <div className="font-bold leading-tight text-white/95 line-clamp-2 drop-shadow-xs">
          {subLabel || shortLabel}
        </div>
      </div>
    </div>
  );
};
