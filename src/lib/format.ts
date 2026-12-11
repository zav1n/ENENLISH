/** Shared formatting, platform shortcut, and HTML sanitization utilities */

export function formatTimer(sec: number): string {
  const safe = Math.max(0, Math.floor(sec || 0));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return true;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
}

export function getModKeySymbol(): string {
  return isMacPlatform() ? '⌘' : 'Ctrl';
}

export function formatPlatformShortcut(macCombo: string): string {
  if (isMacPlatform()) return macCombo;
  return macCombo.replace(/⌘/g, 'Ctrl').replace(/⌥/g, 'Alt');
}

/**
 * Lightweight, zero-dependency HTML sanitizer for rich reading articles.
 * Removes script/iframe/object/embed tags, inline event handlers (on*=),
 * javascript: URLs, and guarantees rel="noopener noreferrer" on target="_blank".
 */
export function sanitizeArticleHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  if (typeof DOMParser === 'undefined') {
    return rawHtml
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');
  const blockedTags = new Set(['SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'STYLE', 'LINK', 'META']);
  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      if (blockedTags.has(child.tagName)) {
        child.remove();
        continue;
      }
      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim();
        if (name.startsWith('on')) {
          child.removeAttribute(attr.name);
        } else if ((name === 'href' || name === 'src') && /^javascript:/i.test(val)) {
          child.removeAttribute(attr.name);
        }
      }
      if (child.tagName === 'A' && child.getAttribute('target') === '_blank') {
        const existingRel = child.getAttribute('rel') || '';
        const parts = new Set(existingRel.split(/\s+/).filter(Boolean));
        parts.add('noopener');
        parts.add('noreferrer');
        child.setAttribute('rel', Array.from(parts).join(' '));
      }
      walk(child);
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}
