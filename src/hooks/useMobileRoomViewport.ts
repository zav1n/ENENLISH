import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';

export interface MobileRoomViewportState {
  isMobile: boolean;
  isKeyboardOpen: boolean;
  viewportHeight: number;
  navCollapsed: boolean;
  setNavCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  toggleNav: () => void;
  handleMainScroll: (e: React.UIEvent<HTMLElement>) => void;
  roomStyle: React.CSSProperties;
}

const MOBILE_BREAKPOINT = 768;

/**
 * Dynamically locks Study Room height to the real live mobile visualViewport (shrinks cleanly when
 * virtual keyboard opens, prevents iOS/Android 100vh outer page drag/overflow), and drives
 * smooth collapsible top-navbar state on scroll & keyboard open.
 */
export function useMobileRoomViewport(options?: {
  autoCollapseOnKeyboard?: boolean;
  autoCollapseOnScroll?: boolean;
}): MobileRoomViewportState {
  const autoCollapseOnKeyboard = options?.autoCollapseOnKeyboard ?? true;
  const autoCollapseOnScroll = options?.autoCollapseOnScroll ?? true;

  const getSnapshot = () => {
    if (typeof window === 'undefined') {
      return { width: 1280, height: 800, offsetTop: 0, innerHeight: 800 };
    }
    const vv = window.visualViewport;
    return {
      width: Math.round(vv?.width ?? window.innerWidth),
      height: Math.round(vv?.height ?? window.innerHeight),
      offsetTop: Math.round(vv?.offsetTop ?? 0),
      innerHeight: Math.round(window.innerHeight),
    };
  };

  const [vp, setVp] = useState(getSnapshot);
  const maxMobileHeightRef = useRef<number>(vp.height);
  const [navCollapsed, setNavCollapsed] = useState(false);
  const scrollAnchorRef = useRef<number | null>(null);
  const ignoreScrollUntilRef = useRef<number>(Date.now() + 500);
  const userPinnedNavRef = useRef<boolean | null>(null);
  const prevKeyboardOpenRef = useRef(false);

  const isMobile = vp.width < MOBILE_BREAKPOINT;

  // Track tallest observed viewport height in current orientation to accurately detect virtual keyboard
  useEffect(() => {
    if (!isMobile) {
      maxMobileHeightRef.current = vp.height;
      return;
    }
    if (vp.height > maxMobileHeightRef.current) {
      maxMobileHeightRef.current = vp.height;
    }
  }, [isMobile, vp.height]);

  const isKeyboardOpen =
    isMobile &&
    (vp.innerHeight - vp.height > 110 || maxMobileHeightRef.current - vp.height > 130);

  // Sync with live window.visualViewport resize + scroll (covers both iOS Safari & Android Chrome)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    let rafId: number | null = null;
    const sync = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const next = getSnapshot();
        setVp((prev) =>
          prev.width === next.width &&
          prev.height === next.height &&
          prev.offsetTop === next.offsetTop &&
          prev.innerHeight === next.innerHeight
            ? prev
            : next
        );
        // Prevent iOS Safari from panning the outer document when an input focuses
        if (next.width < MOBILE_BREAKPOINT && window.scrollY !== 0) {
          window.scrollTo(0, 0);
        }
      });
    };

    const onOrientationChange = () => {
      maxMobileHeightRef.current = 0;
      setTimeout(sync, 120);
    };

    const vv = window.visualViewport;
    window.addEventListener('resize', sync);
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('orientationchange', onOrientationChange);
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);

    sync();

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', sync);
      window.removeEventListener('scroll', sync);
      window.removeEventListener('orientationchange', onOrientationChange);
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
    };
  }, []);

  // Lock outer document scroll while inside ANY Study Room (prevents 1100px body drag on 1000px phone!)
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    document.documentElement.classList.add('room-viewport-locked');
    document.body.classList.add('room-viewport-locked');
    if (window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
    return () => {
      document.documentElement.classList.remove('room-viewport-locked');
      document.body.classList.remove('room-viewport-locked');
    };
  }, []);

  // Auto-collapse top navbar on mobile when soft keyboard opens; gently restore when it closes
  useEffect(() => {
    if (!isMobile) {
      setNavCollapsed(false);
      prevKeyboardOpenRef.current = false;
      return;
    }
    if (autoCollapseOnKeyboard) {
      if (isKeyboardOpen && !prevKeyboardOpenRef.current) {
        userPinnedNavRef.current = null;
        ignoreScrollUntilRef.current = Date.now() + 380;
        scrollAnchorRef.current = null;
        setNavCollapsed(true);
      } else if (!isKeyboardOpen && prevKeyboardOpenRef.current) {
        if (userPinnedNavRef.current !== true && (scrollAnchorRef.current ?? 0) < 24) {
          ignoreScrollUntilRef.current = Date.now() + 420;
          scrollAnchorRef.current = null;
          setNavCollapsed(false);
        }
      }
    }
    prevKeyboardOpenRef.current = isKeyboardOpen;
  }, [isMobile, isKeyboardOpen, autoCollapseOnKeyboard]);

  const toggleNav = useCallback(() => {
    setNavCollapsed((prev) => {
      const next = !prev;
      userPinnedNavRef.current = next;
      // Ignore transient layout-reflow scroll events right after manual expand/collapse
      ignoreScrollUntilRef.current = Date.now() + 450;
      scrollAnchorRef.current = null;
      return next;
    });
  }, []);

  const handleMainScroll = useCallback(
    (e: React.UIEvent<HTMLElement>) => {
      if (!isMobile || !autoCollapseOnScroll) return;
      const el = e.currentTarget;
      const currentTop = Math.max(0, el.scrollTop);

      if (Date.now() < ignoreScrollUntilRef.current) {
        scrollAnchorRef.current = currentTop;
        return;
      }

      if (scrollAnchorRef.current === null) {
        scrollAnchorRef.current = currentTop;
        return;
      }

      // Collapse top navbar on ANY scroll movement (up OR down).
      // Expanding is exclusively manual via the top pull-down handle.
      const travel = Math.abs(currentTop - scrollAnchorRef.current);
      if (travel >= 8) {
        scrollAnchorRef.current = currentTop;
        userPinnedNavRef.current = null;
        setNavCollapsed(true);
      }
    },
    [isMobile, autoCollapseOnScroll]
  );

  const roomStyle = useMemo<React.CSSProperties>(() => {
    if (isMobile) {
      return {
        position: 'fixed',
        left: 0,
        right: 0,
        top: `${vp.offsetTop}px`,
        height: `${vp.height}px`,
        maxHeight: `${vp.height}px`,
        width: '100%',
        overflow: 'hidden',
        overscrollBehavior: 'none',
      };
    }
    return {
      height: '100dvh',
      maxHeight: '100dvh',
    };
  }, [isMobile, vp.height, vp.offsetTop]);

  return {
    isMobile,
    isKeyboardOpen,
    viewportHeight: vp.height,
    navCollapsed: isMobile ? navCollapsed : false,
    setNavCollapsed,
    toggleNav,
    handleMainScroll,
    roomStyle,
  };
}
