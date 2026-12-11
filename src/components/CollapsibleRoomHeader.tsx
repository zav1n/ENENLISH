import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronUp } from 'lucide-react';

interface CollapsibleRoomHeaderProps {
  collapsed: boolean;
  onToggle: () => void;
  onBack?: () => void;
  backLabel?: string;
  isLight?: boolean;
  children: React.ReactNode;
}

/**
 * Smooth gradient-animated collapsible top navbar wrapper for all 6 Study Rooms on mobile.
 * - Desktop (>= md): completely transparent pass-through (always expanded, overflow visible).
 * - Mobile (< md): smoothly animates height + translateY + opacity via CSS grid-rows (1fr <-> 0fr),
 *   provides a translucent pull-down / pull-up chevron pill to expand or collapse manually,
 *   and pins a bare, background-free back icon at top-left whenever collapsed.
 */
export const CollapsibleRoomHeader: React.FC<CollapsibleRoomHeaderProps> = ({
  collapsed,
  onToggle,
  onBack,
  backLabel = '返回',
  isLight = false,
  children,
}) => {
  // Keep overflow-hidden only while collapsed or animating so header dropdown menus are never clipped when open
  const [allowOverflow, setAllowOverflow] = useState(!collapsed);

  useEffect(() => {
    if (collapsed) {
      setAllowOverflow(false);
      return undefined;
    }
    const t = window.setTimeout(() => setAllowOverflow(true), 310);
    return () => window.clearTimeout(t);
  }, [collapsed]);

  return (
    <div
      className={`relative z-30 shrink-0 transition-[padding] duration-300 md:pt-0 ${
        collapsed ? 'pt-0' : 'pt-[max(0.25rem,env(safe-area-inset-top))]'
      }`}
    >
      {/* Animated collapsible container (smooth on mobile, always open on md+) */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:block ${
          collapsed
            ? 'grid-rows-[0fr] opacity-0 pointer-events-none md:opacity-100 md:pointer-events-auto'
            : 'grid-rows-[1fr] opacity-100'
        }`}
      >
        <div
          className={`min-h-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:overflow-visible md:translate-y-0 ${
            allowOverflow ? 'overflow-visible' : 'overflow-hidden'
          } ${collapsed ? '-translate-y-3' : 'translate-y-0'}`}
        >
          {children}
        </div>
      </div>

      {/* Subtle gradient veil when collapsed so scrolling content fades gracefully under the pull handle */}
      <div
        className={`pointer-events-none md:hidden absolute inset-x-0 top-0 h-12 transition-opacity duration-300 ${
          collapsed ? 'opacity-100' : 'opacity-0'
        } ${
          isLight
            ? 'bg-gradient-to-b from-[#f4f7fb]/95 via-[#f4f7fb]/70 to-transparent'
            : 'bg-gradient-to-b from-[#081020]/95 via-[#081020]/70 to-transparent'
        }`}
      />

      {/* Mobile fixed icon-only back button (transparent, zero background) when navbar is collapsed */}
      {onBack && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onBack();
          }}
          aria-label={backLabel}
          title={backLabel}
          className={`md:hidden absolute left-2 top-[max(0.25rem,env(safe-area-inset-top))] z-40 flex h-9 w-9 items-center justify-center bg-transparent border-0 shadow-none p-0 transition-all duration-300 cursor-pointer active:scale-90 ${
            collapsed
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 -translate-y-2 pointer-events-none'
          } ${
            isLight
              ? 'text-slate-700 hover:text-slate-950'
              : 'text-slate-200 hover:text-white'
          }`}
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.25} />
        </button>
      )}

      {/* Mobile manual collapse / expand pill handle */}
      <div
        className={`md:hidden flex justify-center pointer-events-none transition-all duration-300 ease-out ${
          collapsed
            ? 'absolute inset-x-0 top-[max(0.625rem,env(safe-area-inset-top))] z-40'
            : 'relative -mt-px z-30'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          aria-label={collapsed ? '展开顶部导航栏' : '收起顶部导航栏'}
          title={collapsed ? '展开顶部导航栏' : '收起顶部导航栏'}
          className={`pointer-events-auto inline-flex items-center justify-center gap-1 transition-all duration-300 cursor-pointer backdrop-blur-md shadow-sm active:scale-95 ${
            collapsed
              ? isLight
                ? 'rounded-full border border-slate-200/90 bg-gradient-to-r from-white/95 via-blue-50/95 to-white/95 px-3.5 py-0.5 text-[10px] font-bold text-slate-600 shadow-md'
                : 'rounded-full border border-cyan-400/25 bg-gradient-to-r from-[#0e1b33]/92 via-[#152849]/95 to-[#0e1b33]/92 px-3.5 py-0.5 text-[10px] font-bold text-cyan-200/90 shadow-lg shadow-black/40'
              : isLight
                ? 'rounded-b-xl border border-t-0 border-slate-200/80 bg-gradient-to-b from-white/90 to-slate-50/90 px-4 py-0.5 text-slate-400 hover:text-slate-600'
                : 'rounded-b-xl border border-t-0 border-white/10 bg-gradient-to-b from-[#0b1529]/90 to-[#11203c]/85 px-4 py-0.5 text-slate-400 hover:text-cyan-300'
          }`}
        >
          {collapsed ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronUp className="h-3 w-3" />
          )}
        </button>
      </div>
    </div>
  );
};
