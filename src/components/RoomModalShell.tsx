import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export interface RoomModalShellProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  icon?: React.ReactNode;
  roomBadge?: string;
  isLight?: boolean;
  maxWidthClass?: string;
  closeOnBackdrop?: boolean;
  zIndexClass?: string;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  closeAriaLabel?: string;
  children: React.ReactNode;
}

interface ViewportBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

function readVisualViewportBox(): ViewportBox {
  if (typeof window === 'undefined') {
    return { left: 0, top: 0, width: 1280, height: 800 };
  }
  const vv = window.visualViewport;
  return {
    left: Math.round(vv?.offsetLeft ?? 0),
    top: Math.round(vv?.offsetTop ?? 0),
    width: Math.round(vv?.width ?? window.innerWidth),
    height: Math.round(vv?.height ?? window.innerHeight),
  };
}

/**
 * Portal-based centered modal shell anchored to the live visualViewport.
 * Eliminates all mobile misalignment caused by Room overflow:hidden, header transforms,
 * wrapped mobile navbars, browser address bars, and virtual keyboards.
 */
export const RoomModalShell: React.FC<RoomModalShellProps> = ({
  open,
  onClose,
  title,
  icon,
  roomBadge,
  isLight = false,
  maxWidthClass = 'max-w-md',
  closeOnBackdrop = false,
  zIndexClass = 'z-[70]',
  headerExtra,
  footer,
  closeAriaLabel = '关闭设置',
  children,
}) => {
  const [vp, setVp] = useState<ViewportBox>(readVisualViewportBox);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;

    // Dismiss mobile virtual keyboard cleanly so settings never fight with soft keyboard space
    if (window.innerWidth < 768) {
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')
      ) {
        active.blur();
      }
    }

    let rafId: number | null = null;
    const sync = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const next = readVisualViewportBox();
        setVp((prev) =>
          prev.left === next.left &&
          prev.top === next.top &&
          prev.width === next.width &&
          prev.height === next.height
            ? prev
            : next
        );
      });
    };

    sync();
    const vv = window.visualViewport;
    window.addEventListener('resize', sync);
    window.addEventListener('scroll', sync, { passive: true });
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', sync);
      window.removeEventListener('scroll', sync);
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        left: `${vp.left}px`,
        top: `${vp.top}px`,
        width: `${vp.width}px`,
        height: `${vp.height}px`,
      }}
      onClick={closeOnBackdrop ? onClose : undefined}
      className={`${zIndexClass} flex items-center justify-center bg-black/55 backdrop-blur-xs select-text px-3 sm:px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]`}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidthClass} max-h-full flex flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          isLight
            ? 'border-slate-200 bg-white text-slate-900'
            : 'border-white/12 bg-[#0d182d] text-slate-100'
        }`}
      >
        {/* Fixed Modal Header */}
        <div
          className={`shrink-0 flex items-start justify-between gap-3 px-4 sm:px-5 pt-4 pb-3 border-b ${
            isLight ? 'border-slate-200/80' : 'border-white/10'
          }`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              {icon}
              <h3 className="text-base font-extrabold truncate">{title}</h3>
            </div>
            {roomBadge && (
              <div
                className={`mt-1.5 inline-flex max-w-full items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  isLight
                    ? 'border-blue-200/80 bg-blue-50/80 text-blue-700'
                    : 'border-cyan-400/25 bg-cyan-500/10 text-cyan-300'
                }`}
              >
                <span className="truncate">当前Room模式: {roomBadge}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {headerExtra}
            <button
              type="button"
              onClick={onClose}
              aria-label={closeAriaLabel}
              className={`rounded-lg p-1.5 transition cursor-pointer ${
                isLight
                  ? 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                  : 'text-slate-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-5 py-3.5">
          {children}
        </div>

        {/* Optional Fixed Modal Footer */}
        {footer && (
          <div
            className={`shrink-0 px-4 sm:px-5 py-3 border-t ${
              isLight ? 'border-slate-200/80 bg-slate-50/60' : 'border-white/10 bg-[#0a1324]/70'
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
