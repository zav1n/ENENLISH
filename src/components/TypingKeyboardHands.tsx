import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Palette } from 'lucide-react';
import { formatPlatformShortcut } from '../lib/format';
import '../styles/vkeyboardhand.css';

// Powered by MIT-licensed ayuday/vkeyboardhand (https://github.com/ayuday/vkeyboardhand)
// Self-hosted SVG assets in /public/vkeyboardhand/{keyboard,hand}.svg

export interface KeyFlashEvent {
  char: string;
  wrong: boolean;
  ts: number;
}

type FingerCode = 'lp' | 'lr' | 'lm' | 'li' | 'ri' | 'rm' | 'rr' | 'rp' | 'th';

const FINGER_MAP: Record<string, FingerCode> = {
  tilda: 'lp', '1': 'lp', q: 'lp', a: 'lp', z: 'lp',
  tab: 'lp', capslock: 'lp', 'shift-left': 'lp', control: 'lp',
  '2': 'lr', w: 'lr', s: 'lr', x: 'lr',
  '3': 'lm', e: 'lm', d: 'lm', c: 'lm',
  '4': 'li', '5': 'li', r: 'li', t: 'li', f: 'li', g: 'li', v: 'li', b: 'li',
  '6': 'ri', '7': 'ri', y: 'ri', u: 'ri', h: 'ri', j: 'ri', n: 'ri', m: 'ri',
  '8': 'rm', i: 'rm', k: 'rm', comma: 'rm',
  '9': 'rr', o: 'rr', l: 'rr', dot: 'rr',
  '0': 'rp', minus: 'rp', equal: 'rp', p: 'rp',
  'left-center-bracket': 'rp', 'right-center-bracket': 'rp', backslash: 'rp',
  semicolon: 'rp', quote: 'rp', slash: 'rp',
  enter: 'rp', 'shift-right': 'rp', backspace: 'rp', 'alt-right': 'rp',
  space: 'th',
};

const FINGER_NAMES: Record<FingerCode, string> = {
  lp: '左手小指',
  lr: '左手无名指',
  lm: '左手中指',
  li: '左手食指',
  ri: '右手食指',
  rm: '右手中指',
  rr: '右手无名指',
  rp: '右手小指',
  th: '大拇指',
};

const CHAR_TO_KB_KEY: Record<string, string> = {
  ' ': 'space',
  '`': 'tilda',
  '~': 'tilda',
  '-': 'minus',
  '_': 'minus',
  '=': 'equal',
  '+': 'equal',
  '[': 'left-center-bracket',
  ']': 'right-center-bracket',
  '\\': 'backslash',
  ';': 'semicolon',
  ':': 'semicolon',
  "'": 'quote',
  '’': 'quote',
  '"': 'quote',
  ',': 'comma',
  '.': 'dot',
  '/': 'slash',
  '?': 'slash',
};

const KB_KEY_TO_CHAR: Record<string, string> = {
  space: ' ',
  minus: '-',
  equal: '=',
  semicolon: ';',
  quote: "'",
  comma: ',',
  dot: '.',
  slash: '/',
};

function charToKbKey(rawChar: string): string | null {
  if (!rawChar) return null;
  if (CHAR_TO_KB_KEY[rawChar]) return CHAR_TO_KB_KEY[rawChar];
  const lower = rawChar.toLowerCase();
  if (/^[a-z0-9]$/.test(lower)) return lower;
  return null;
}

function kbKeyToHandId(kbKey: string): string {
  if (kbKey === 'quote') return 'hand-single-quote';
  return `hand-${kbKey}`;
}

function kbKeyToChar(kbKey: string): string | null {
  if (KB_KEY_TO_CHAR[kbKey]) return KB_KEY_TO_CHAR[kbKey];
  if (/^[a-z0-9]$/.test(kbKey)) return kbKey;
  return null;
}

// Module-level cache so SVGs are fetched only once per page load
let cachedSvgsPromise: Promise<{ kbRaw: string; handRaw: string }> | null = null;

function loadVKeyboardHandSvgs(): Promise<{ kbRaw: string; handRaw: string }> {
  if (!cachedSvgsPromise) {
    cachedSvgsPromise = Promise.all([
      fetch('/vkeyboardhand/keyboard.svg').then((r) => {
        if (!r.ok) throw new Error('无法加载键盘 SVG');
        return r.text();
      }),
      fetch('/vkeyboardhand/hand.svg').then((r) => {
        if (!r.ok) throw new Error('无法加载手势 SVG');
        return r.text();
      }),
    ]).then(([kbRaw, handRaw]) => ({ kbRaw, handRaw }));
  }
  return cachedSvgsPromise;
}

// Scope embedded SVG <style> rules to their root SVG class so hand.svg's `.st0 { display:none }`
// NEVER collides with keyboard.svg's `.st0` keycap paths!
function parseAndScopeSvg(raw: string, scopeClass: string): SVGSVGElement | null {
  const doc = new DOMParser().parseFromString(raw.trim(), 'image/svg+xml');
  if (doc.querySelector('parsererror')) return null;
  const svg = doc.documentElement as unknown as SVGSVGElement;
  svg.classList.add(scopeClass);

  const styles = Array.from(svg.getElementsByTagNameNS('http://www.w3.org/2000/svg', 'style'));
  styles.forEach((style) => {
    const css = style.textContent || '';
    if (!css.trim()) return;
    style.textContent = css.replace(/([^{}]+)\{/g, (match, selectors: string) => {
      const trimmed = selectors.trim();
      if (!trimmed || trimmed.startsWith('@')) return match;
      const scoped = trimmed
        .split(',')
        .map((sel) => {
          const t = sel.trim();
          if (!t) return sel;
          if (t.startsWith(`.${scopeClass}`)) return t;
          const m = t.match(/^(\.[A-Za-z_][\w-]*)([\s>+~].*)?$/);
          if (m) {
            return m[2] ? `.${scopeClass}${m[1]}${m[2]}` : `.${scopeClass} ${m[1]}`;
          }
          return `.${scopeClass} ${t}`;
        })
        .join(', ');
      return `${scoped}{`;
    });
  });

  return svg;
}

interface TypingKeyboardHandsProps {
  expectedChar: string;
  isLight: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  lastPressedKey?: KeyFlashEvent | null;
  onKeyClick: (char: string) => void;
}

export const TypingKeyboardHands: React.FC<TypingKeyboardHandsProps> = ({
  expectedChar,
  isLight,
  collapsed = false,
  onToggleCollapse,
  lastPressedKey,
  onKeyClick,
}) => {
  const kbHostRef = useRef<HTMLDivElement | null>(null);
  const handHostRef = useRef<HTMLDivElement | null>(null);
  const keyPathsRef = useRef<Record<string, SVGElement>>({});
  const keyTextsRef = useRef<Record<string, SVGElement[]>>({});
  const handGroupsRef = useRef<Record<string, SVGGElement>>({});
  const onKeyClickRef = useRef(onKeyClick);
  onKeyClickRef.current = onKeyClick;

  const [svgReady, setSvgReady] = useState(false);
  const [rainbowMode, setRainbowMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vkh_rainbow_mode') === '1';
    } catch {
      return false;
    }
  });
  const [flashState, setFlashState] = useState<{ key: string; wrong: boolean } | null>(null);

  const toggleRainbow = () => {
    setRainbowMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vkh_rainbow_mode', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Resolve target key + finger + optional Shift key
  const targetInfo = useMemo(() => {
    const kbKey = charToKbKey(expectedChar);
    if (!kbKey) {
      return { kbKey: null, finger: null as FingerCode | null, shiftKey: null as string | null, displayKey: '' };
    }
    const finger = FINGER_MAP[kbKey] || null;
    const needsShift = /^[A-Z]$/.test(expectedChar);
    const isLeft = finger?.startsWith('l');
    const shiftKey = needsShift ? (isLeft ? 'shift-right' : 'shift-left') : null;
    const displayKey = kbKey === 'space' ? 'Space' : expectedChar.toUpperCase();
    return { kbKey, finger, shiftKey, displayKey };
  }, [expectedChar]);

  // Mount & index the two self-hosted MIT SVGs whenever expanded
  useEffect(() => {
    if (collapsed) return;
    let alive = true;
    let detachClick: (() => void) | null = null;

    loadVKeyboardHandSvgs()
      .then(({ kbRaw, handRaw }) => {
        if (!alive || !kbHostRef.current || !handHostRef.current) return;

        const kbSvg = parseAndScopeSvg(kbRaw, 'vkh-scope-kb');
        const handSvg = parseAndScopeSvg(handRaw, 'vkh-scope-hand');
        if (!kbSvg || !handSvg) return;

        kbSvg.classList.add('standard-kb');
        handSvg.setAttribute('aria-hidden', 'true');

        kbHostRef.current.innerHTML = '';
        kbHostRef.current.appendChild(kbSvg);
        handHostRef.current.innerHTML = '';
        handHostRef.current.appendChild(handSvg);

        // Index keycap paths & attach finger data-attribute + click handler
        const paths: Record<string, SVGElement> = {};
        kbSvg.querySelectorAll('[id^="letter-bg-"]').forEach((el) => {
          const key = el.id.slice('letter-bg-'.length);
          paths[key] = el as SVGElement;
          const f = FINGER_MAP[key];
          if (f) el.setAttribute('data-finger', f);
          const ch = kbKeyToChar(key);
          if (ch !== null) {
            el.classList.add('vk-clickable');
          }
        });
        keyPathsRef.current = paths;

        // Index keycap text elements
        const texts: Record<string, SVGElement[]> = {};
        kbSvg.querySelectorAll('[id^="letter-"]').forEach((el) => {
          if (el.id.startsWith('letter-bg-')) return;
          const key = el.id.slice('letter-'.length).replace(/^(upper|lower)-/, '');
          (texts[key] = texts[key] || []).push(el as SVGElement);
        });
        keyTextsRef.current = texts;

        // Index all 60 anatomical hand pose groups
        const groups: Record<string, SVGGElement> = {};
        handSvg.querySelectorAll('g[id]').forEach((g) => {
          groups[g.id] = g as SVGGElement;
          (g as SVGGElement).style.display = 'none';
        });
        handGroupsRef.current = groups;

        // Delegate click on keyboard SVG
        const handleClick = (e: MouseEvent) => {
          const pathEl = (e.target as Element | null)?.closest?.('[id^="letter-bg-"]');
          if (!pathEl) return;
          const key = pathEl.id.slice('letter-bg-'.length);
          const ch = kbKeyToChar(key);
          if (ch !== null) {
            onKeyClickRef.current(ch);
          }
        };
        kbSvg.addEventListener('click', handleClick);
        detachClick = () => {
          kbSvg.removeEventListener('click', handleClick);
        };

        setSvgReady(true);
      })
      .catch(() => {});

    return () => {
      alive = false;
      detachClick?.();
      detachClick = null;
      setSvgReady(false);
    };
  }, [collapsed]);

  // Brief press / wrong-key flash timer
  useEffect(() => {
    if (!lastPressedKey) return;
    const key = charToKbKey(lastPressedKey.char);
    if (!key) return;
    setFlashState({ key, wrong: lastPressedKey.wrong });
    const t = window.setTimeout(() => setFlashState(null), 260);
    return () => window.clearTimeout(t);
  }, [lastPressedKey]);

  // Synchronize keyboard keycap highlights & 60-pose anatomical hand SVG layers!
  useEffect(() => {
    if (!svgReady || collapsed) return;

    const paths = keyPathsRef.current;
    const texts = keyTextsRef.current;
    const groups = handGroupsRef.current;

    const targetKeys = new Set<string>();
    if (targetInfo.kbKey) targetKeys.add(targetInfo.kbKey);
    if (targetInfo.shiftKey) targetKeys.add(targetInfo.shiftKey);

    // 1. Update keyboard keycaps (target orange + wrong red + hit pink)
    Object.keys(paths).forEach((k) => {
      const el = paths[k];
      const isTarget = targetKeys.has(k);
      const isWrong = flashState?.key === k && flashState.wrong;
      const isHit = flashState?.key === k && !flashState.wrong && !isTarget;

      el.classList.toggle('vkh-target', isTarget);
      el.classList.toggle('vkh-wrong', isWrong);
      el.classList.toggle('vkh-hit', isHit);

      const tEls = texts[k];
      if (tEls) {
        tEls.forEach((t) => {
          t.classList.toggle('vkh-target', isTarget);
          t.classList.toggle('vkh-wrong', isWrong);
          t.classList.toggle('vkh-hit', isHit);
        });
      }
    });

    // 2. Update illustrated hand SVG pose layers
    // Strategy: show the EXACT posed hand for the active key + natural resting pose for the opposite hand!
    const visibleGroups = new Set<string>();

    if (!targetInfo.kbKey) {
      visibleGroups.add('hand-neutral-left');
      visibleGroups.add('hand-neutral-right');
    } else {
      const activeHandId = kbKeyToHandId(targetInfo.kbKey);
      const finger = targetInfo.finger;
      const isLeft = finger?.startsWith('l');
      const isRight = finger?.startsWith('r');
      const isThumb = finger === 'th';

      if (groups[activeHandId]) {
        visibleGroups.add(activeHandId);
      }

      if (targetInfo.shiftKey && groups[kbKeyToHandId(targetInfo.shiftKey)]) {
        visibleGroups.add(kbKeyToHandId(targetInfo.shiftKey));
      } else if (isLeft) {
        visibleGroups.add('hand-neutral-right');
      } else if (isRight || isThumb) {
        // hand-space depicts the right thumb pressing Space -> pair with neutral left hand
        visibleGroups.add('hand-neutral-left');
      } else {
        visibleGroups.add('hand-neutral-left');
        visibleGroups.add('hand-neutral-right');
      }
    }

    Object.keys(groups).forEach((gid) => {
      groups[gid].style.display = visibleGroups.has(gid) ? 'inline' : 'none';
    });
  }, [svgReady, collapsed, targetInfo, flashState]);

  return (
    <div
      className={`hidden md:block w-full max-w-[730px] rounded-2xl border transition-all ${
        isLight
          ? 'border-slate-200 bg-white/95 shadow-sm'
          : 'border-white/10 bg-[#121c2f]/95 shadow-2xl'
      }`}
    >
      {/* Header bar: Keyboard Guide + active finger hint + Rainbow zone toggle + Collapse */}
      <div className="flex items-center justify-between px-4 py-2">
        <div className="flex items-center gap-2.5">
          <span
            className={`text-xs font-semibold tracking-wide ${
              isLight ? 'text-slate-500' : 'text-slate-400'
            }`}
          >
            Keyboard Guide
          </span>
          {!collapsed && targetInfo.finger && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-500/15 border border-pink-500/35 px-2.5 py-0.5 text-[11px] font-bold text-pink-400">
              <span className="h-1.5 w-1.5 rounded-full bg-pink-400 animate-pulse" />
              <span>{FINGER_NAMES[targetInfo.finger]}</span>
              <span className="text-slate-400">→</span>
              <span className="font-mono text-amber-400">{targetInfo.displayKey}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!collapsed && (
            <button
              type="button"
              onClick={toggleRainbow}
              title="切换指法分区彩虹色"
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                rainbowMode
                  ? 'border-blue-500/50 bg-blue-500/20 text-blue-300'
                  : isLight
                    ? 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200'
                    : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/12 hover:text-white'
              }`}
            >
              <Palette className="h-3 w-3" />
              <span>{rainbowMode ? '分区色：开' : '分区色'}</span>
            </button>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={formatPlatformShortcut(collapsed ? '展开键盘指法图 (⌘+K)' : '收起键盘指法图 (⌘+K)')}
              aria-label={collapsed ? '展开键盘指法图' : '收起键盘指法图'}
              className={`flex h-6 w-6 items-center justify-center rounded-full border transition cursor-pointer ${
                isLight
                  ? 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200'
                  : 'border-white/12 bg-white/6 text-slate-400 hover:bg-white/12 hover:text-white'
              }`}
            >
              {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Illustrated SVG Keyboard + 60-Pose Hand Overlay Stage */}
      {!collapsed && (
        <div className="px-3 pb-2 overflow-hidden">
          <div
            className={`vkh-stage ${isLight ? 'vkh-light' : 'vkh-dark'} ${
              rainbowMode ? 'vkh-rainbow' : ''
            }`}
          >
            <div ref={kbHostRef} className="vkh-keyboard" />
            <div ref={handHostRef} className="vkh-hand-layer" />
          </div>
        </div>
      )}
    </div>
  );
};
