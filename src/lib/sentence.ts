import type { SyntacticRole } from '../types';

/**
 * Extracts the sequence of target words that get underlines in Dictation / Blind / Shadow modes.
 * Example: "Don't drop the towel." -> ["Don't", "drop", "the", "towel"] (4 underlines, matching Screenshot 1!)
 */
export function extractTargetWords(sentence: string): string[] {
  const matches = sentence.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
  return matches ? matches : [];
}

/**
 * Normalizes a single word for validation:
 * - Ignores leading/trailing whitespace & punctuation
 * - Case-insensitive
 * - Converts curly apostrophe ’ to '
 * - When ignoreApostrophe=true, "dont" matches "Don't" and "lets" matches "Let's"
 */
export function normalizeForCheck(input: string, ignoreApostrophe: boolean): string {
  let s = input
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '');
  if (ignoreApostrophe) {
    s = s.replace(/'/g, '');
  }
  return s;
}

export function isWordMatch(typed: string, expected: string, ignoreApostrophe: boolean): boolean {
  const normTyped = normalizeForCheck(typed, ignoreApostrophe);
  if (!normTyped) return false;
  const normExpected = normalizeForCheck(expected, ignoreApostrophe);
  return normTyped === normExpected;
}

// Exact syntactic role styling matched from juyouenglish.com + Screenshots 2 & 4
export const SYNTACTIC_ROLE_META: Record<
  SyntacticRole,
  { label: string; bg: string; underline: string; textLight: string }
> = {
  subject: { label: '主语', bg: '#00d4ff', underline: '#00d4ff', textLight: '#cdf4ff' },
  predicate: { label: '谓语', bg: '#10b981', underline: '#10b981', textLight: '#ccffeb' },
  object: { label: '宾语', bg: '#facc15', underline: '#eab308', textLight: '#fff9cc' },
  attributive: { label: '定语', bg: '#a855f7', underline: '#a855f7', textLight: '#f3e6ff' },
  adverbial: { label: '状语', bg: '#f472b6', underline: '#ec4899', textLight: '#ffe6f0' },
  complement: { label: '补语', bg: '#818cf8', underline: '#818cf8', textLight: '#e0e7ff' },
  predicative: { label: '表语', bg: '#38bdf8', underline: '#0ea5e9', textLight: '#e0f2fe' },
  conjunction: { label: '连词', bg: '#94a3b8', underline: '#94a3b8', textLight: '#e2e8f0' },
  interjection: { label: '感叹词', bg: '#fb923c', underline: '#f97316', textLight: '#ffedd5' },
};

// Exact Word View POS colors matched from Screenshot 5
export function getPosStyle(pos: string): { color: string; underline: string } {
  const p = pos.trim();
  if (p.includes('动词') && !p.includes('助') && !p.includes('副')) {
    return { color: '#ef4444', underline: '#dc2626' };
  }
  if (p.includes('助动词')) {
    return { color: '#f97316', underline: '#ea580c' };
  }
  if (p.includes('代词')) {
    return { color: '#38bdf8', underline: '#0284c7' };
  }
  if (p.includes('副词')) {
    return { color: '#f43f5e', underline: '#e11d48' };
  }
  if (p.includes('名词')) {
    return { color: '#f59e0b', underline: '#d97706' };
  }
  if (p.includes('形容词')) {
    return { color: '#c084fc', underline: '#9333ea' };
  }
  if (p.includes('冠词')) {
    return { color: '#34d399', underline: '#059669' };
  }
  if (p.includes('介词')) {
    return { color: '#22d3ee', underline: '#0891b2' };
  }
  if (p.includes('连词')) {
    return { color: '#94a3b8', underline: '#64748b' };
  }
  return { color: '#a78bfa', underline: '#7c3aed' };
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

export function formatShortcutLabel(spec: string): string[] {
  const isMac = isMacPlatform();
  return spec.split('+').map((part) => {
    if (part === 'Mod') return isMac ? '⌘' : 'Ctrl';
    if (part === 'ArrowLeft') return '←';
    if (part === 'ArrowRight') return '→';
    return part.toUpperCase();
  });
}

export function matchesShortcut(e: KeyboardEvent, spec: string): boolean {
  const parts = spec.split('+');
  const keyTarget = parts[parts.length - 1].toLowerCase();
  const needsMod = parts.includes('Mod');
  const needsAlt = parts.includes('Alt');
  const needsShift = parts.includes('Shift');

  // Support BOTH Command (metaKey) and Ctrl (ctrlKey) for Mod so Mac/Win users both feel seamless
  const hasMod = e.metaKey || e.ctrlKey;
  if (needsMod !== hasMod) return false;
  if (needsAlt !== e.altKey) return false;
  if (needsShift !== e.shiftKey) return false;

  const pressedKey = e.key.toLowerCase();
  return pressedKey === keyTarget || e.code.toLowerCase() === `key${keyTarget}`;
}
