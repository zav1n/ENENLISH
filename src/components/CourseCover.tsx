import React from 'react';

const COVER_THEMES: Record<
  string,
  { gradient: string; accent: string; badge: string; icon: string }
> = {
  'morning-996': {
    gradient: 'from-sky-600 via-blue-700 to-indigo-900',
    accent: 'bg-amber-400',
    badge: '996句场景口语',
    icon: '☀️',
  },
  'daily-select': {
    gradient: 'from-blue-600 via-cyan-600 to-teal-700',
    accent: 'bg-cyan-300',
    badge: '高频地道口语',
    icon: '💬',
  },
  'business-office': {
    gradient: 'from-slate-800 via-indigo-900 to-blue-900',
    accent: 'bg-sky-400',
    badge: '外企职场会议',
    icon: '💼',
  },
  'travel-survival': {
    gradient: 'from-emerald-600 via-teal-700 to-cyan-800',
    accent: 'bg-lime-300',
    badge: '出国自由行',
    icon: '✈️',
  },
  'ielts-core': {
    gradient: 'from-violet-700 via-purple-800 to-indigo-950',
    accent: 'bg-fuchsia-300',
    badge: '雅思托福7+',
    icon: '🎓',
  },
  'custom-ai': {
    gradient: 'from-indigo-600 via-blue-600 to-cyan-600',
    accent: 'bg-yellow-300',
    badge: 'AI 专属定制',
    icon: '✨',
  },
  'grammar-indigo': {
    gradient: 'from-indigo-600 via-violet-600 to-blue-700',
    accent: 'bg-cyan-300',
    badge: '易混词精讲',
    icon: '⚖️',
  },
  'grammar-wordlink': {
    gradient: 'from-teal-600 via-emerald-600 to-cyan-700',
    accent: 'bg-amber-300',
    badge: '形近搭子词典',
    icon: '🔗',
  },
  'grammar-article': {
    gradient: 'from-blue-700 via-indigo-700 to-slate-800',
    accent: 'bg-sky-300',
    badge: '图文攻略精读',
    icon: '📖',
  },
  'article-emerald': {
    gradient: 'from-emerald-600 via-teal-600 to-cyan-700',
    accent: 'bg-amber-300',
    badge: '初级精听精读',
    icon: '🎧',
  },
  'article-teal': {
    gradient: 'from-cyan-700 via-sky-700 to-indigo-800',
    accent: 'bg-emerald-300',
    badge: '中级精听文选',
    icon: '🎙️',
  },
  'article-violet': {
    gradient: 'from-indigo-700 via-violet-800 to-slate-900',
    accent: 'bg-cyan-300',
    badge: '高级学术精听',
    icon: '📚',
  },
  'chat-emerald': {
    gradient: 'from-emerald-500 via-teal-600 to-cyan-700',
    accent: 'bg-lime-300',
    badge: '口语情景畅聊',
    icon: '💬',
  },
  'chat-sky': {
    gradient: 'from-sky-600 via-blue-600 to-indigo-700',
    accent: 'bg-amber-300',
    badge: '职场社交对练',
    icon: '🗣️',
  },
  'chat-violet': {
    gradient: 'from-violet-600 via-purple-700 to-indigo-900',
    accent: 'bg-emerald-300',
    badge: '热点思辨口语',
    icon: '🌐',
  },
  'spoken-phrases': {
    gradient: 'from-orange-500 via-amber-600 to-rose-600',
    accent: 'bg-yellow-300',
    badge: '地道短语500组',
    icon: '🔥',
  },
};

export const CourseCover: React.FC<{
  theme: string;
  title: string;
  subtitle?: string;
  compact?: boolean;
  className?: string;
}> = ({ theme, title, subtitle, compact = false, className = '' }) => {
  const cfg = COVER_THEMES[theme] || COVER_THEMES['custom-ai'];
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${cfg.gradient} text-white select-none ${className}`}
    >
      {/* Decorative soft glowing circles */}
      <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/15 blur-xl" />
      <div className="pointer-events-none absolute -bottom-10 -left-6 h-24 w-24 rounded-full bg-black/20 blur-xl" />
      <div className="relative z-10 flex h-full flex-col justify-between p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
            <span>{cfg.icon}</span>
            <span>{cfg.badge}</span>
          </span>
          <span className={`h-2 w-2 rounded-full ${cfg.accent}`} />
        </div>
        <div className="mt-2">
          <div
            className={`font-extrabold leading-snug tracking-tight drop-shadow-sm line-clamp-2 ${
              compact ? 'text-[13px]' : 'text-[18px]'
            }`}
          >
            {title}
          </div>
          {!compact && subtitle && (
            <p className="mt-1 text-[11px] text-white/80 line-clamp-1">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
};
