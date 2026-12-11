import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  GraduationCap,
  Lightbulb,
  Link2,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Sun,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { CollapsibleRoomHeader } from '../components/CollapsibleRoomHeader';
import { IdlePauseSettingControl } from '../components/IdlePauseSettingControl';
import { IdleReminderModal } from '../components/IdleReminderModal';
import { RoomModalShell } from '../components/RoomModalShell';
import { RoomModeSwitcher } from '../components/RoomModeSwitcher';
import { WordDetailPopover, type WordPopoverData } from '../components/WordDetailPopover';
import {
  getGrammarDeckById,
  type GrammarDeckMeta,
  type GrammarReadingSection,
} from '../data/grammarConfusionData';
import { useFullscreen } from '../hooks/useFullscreen';
import { useMobileRoomViewport } from '../hooks/useMobileRoomViewport';
import { api } from '../lib/api';
import { formatTimer, sanitizeArticleHtml } from '../lib/format';
import { saveGrammarLastPos } from '../lib/lastStudyPosition';
import { soundEngine } from '../lib/sound';
import {
  playSpeechText,
  prefetchSpeech,
  stopCurrentSpeech,
  warmActiveTtsIfNeeded,
} from '../lib/speech';
import type { AppSettingsData, GrammarGroupProgressItem } from '../types';

interface GrammarReadingRoomProps {
  deckId: string;
  customDecks?: GrammarDeckMeta[];
  initialChapterId: string;
  initialMode?: 'learn' | 'read';
  initialGroupIndex?: number;
  settings: AppSettingsData;
  onUpdateSettings: (patch: Partial<AppSettingsData>) => Promise<void>;
  onOpenVoiceSettings?: () => void;
  onProgressChanged: () => void;
  onExit: () => void;
}

interface WordLinkDefinition {
  pos?: string;
  explanation_en?: string;
  explanation_cn?: string;
  example_en?: string;
  example_cn?: string;
}

interface WordLinkComparison {
  word_to_compare?: string;
  analysis?: string;
}

interface WordLinkWordEntry {
  id: string;
  word: string;
  pronunciation?: string;
  concise_definition?: string;
  forms?: Record<string, string | string[]>;
  definitions: WordLinkDefinition[];
  comparison: WordLinkComparison[];
}

interface WordLinkGroupData {
  id: string;
  orderIndex: number;
  isPaired: boolean;
  title: string;
  words: WordLinkWordEntry[];
}

interface WordLinkChapterData {
  id: string;
  orderIndex: number;
  title: string;
  subtitle: string;
  groupCount: number;
  pairedCount: number;
  standaloneCount: number;
  wordCount: number;
  groups: WordLinkGroupData[];
}

interface WordLinkManifest {
  totalWords: number;
  totalGroups: number;
  pairedGroups: number;
  standaloneGroups: number;
  totalChapters: number;
  chapters: Array<{
    id: string;
    orderIndex: number;
    title: string;
    subtitle: string;
    file: string;
  }>;
}

interface ArticleGuideData {
  id: string;
  title: string;
  sourceUrl: string;
  imageCount: number;
  tableCount: number;
  chapters: Array<{
    id: string;
    orderIndex: number;
    title: string;
    subtitle: string;
    html: string;
  }>;
}

type ReaderFontId = 'default' | 'sans' | 'serif' | 'kaiti' | 'rounded' | 'mono';

interface ReaderTypographyPrefs {
  fontSize: number;
  fontFamily: ReaderFontId;
}

const TYPO_STORAGE_KEY = 'grammar_reader_typography_v1';
const DEFAULT_TYPO: ReaderTypographyPrefs = { fontSize: 16, fontFamily: 'default' };

const READER_FONT_OPTIONS: Array<{ id: ReaderFontId; label: string; sample: string; stack: string }> = [
  {
    id: 'default',
    label: '默认黑体',
    sample: '清晰均衡 Aa',
    stack: "'Plus Jakarta Sans', 'Noto Sans SC', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  {
    id: 'sans',
    label: '苹方无衬线',
    sample: '现代清爽 Aa',
    stack: "-apple-system, 'PingFang SC', 'Hiragino Sans GB', 'Helvetica Neue', Arial, sans-serif",
  },
  {
    id: 'serif',
    label: '经典宋体',
    sample: '长文护眼 Aa',
    stack: "Georgia, 'Songti SC', 'Noto Serif SC', 'Times New Roman', serif",
  },
  {
    id: 'kaiti',
    label: '温润楷体',
    sample: '纸书质感 Aa',
    stack: "'Kaiti SC', 'STKaiti', 'BiauKai', Georgia, serif",
  },
  {
    id: 'rounded',
    label: '柔和圆体',
    sample: '轻松柔和 Aa',
    stack: "'SF Pro Rounded', 'PingFang SC', 'Nunito', ui-rounded, sans-serif",
  },
  {
    id: 'mono',
    label: '等宽字体',
    sample: '表格对齐 Aa',
    stack: "'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace",
  },
];

const FONT_SIZE_PRESETS = [
  { label: '紧凑', size: 14 },
  { label: '标准', size: 16 },
  { label: '舒适', size: 18 },
  { label: '大号', size: 20 },
  { label: '特大', size: 22 },
];

function loadTypographyPrefs(): ReaderTypographyPrefs {
  try {
    const raw = localStorage.getItem(TYPO_STORAGE_KEY);
    if (!raw) return DEFAULT_TYPO;
    const parsed = JSON.parse(raw) as Partial<ReaderTypographyPrefs>;
    const size = Number(parsed.fontSize);
    const validFont = READER_FONT_OPTIONS.some((f) => f.id === parsed.fontFamily)
      ? (parsed.fontFamily as ReaderFontId)
      : 'default';
    return {
      fontSize: Number.isFinite(size) && size >= 12 && size <= 26 ? Math.round(size) : 16,
      fontFamily: validFont,
    };
  } catch {
    return DEFAULT_TYPO;
  }
}

function saveTypographyPrefs(prefs: ReaderTypographyPrefs): void {
  try {
    localStorage.setItem(TYPO_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

const FORM_LABEL_MAP: Record<string, string> = {
  plural: '复数',
  third_person_singular: '第三人称单数',
  past_tense: '过去式',
  past_participle: '过去分词',
  present_participle: '现在分词',
  comparative: '比较级',
  superlative: '最高级',
  variant: '变体',
  abbreviation_of: '缩写自',
  full_form: '全称',
  symbol_alternative: '符号形式',
  adverb: '副词',
  noun: '名词',
  adjective: '形容词',
  verb: '动词',
  contraction_of: '缩略自',
};

function formatFormValue(val: unknown): string {
  if (Array.isArray(val)) return val.filter(Boolean).join(' / ');
  if (val && typeof val === 'object') return JSON.stringify(val);
  return String(val ?? '').trim();
}

function extractWordAtClick(e: React.MouseEvent): string {
  const sel = window.getSelection()?.toString().trim();
  if (sel) return '';
  const doc = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };
  let node: Node | null = null;
  let offset = 0;
  if (doc.caretRangeFromPoint) {
    const range = doc.caretRangeFromPoint(e.clientX, e.clientY);
    node = range?.startContainer || null;
    offset = range?.startOffset || 0;
  } else if (doc.caretPositionFromPoint) {
    const pos = doc.caretPositionFromPoint(e.clientX, e.clientY);
    node = pos?.offsetNode || null;
    offset = pos?.offset || 0;
  }
  if (!node || node.nodeType !== Node.TEXT_NODE || !node.textContent) return '';
  const txt = node.textContent;
  let start = offset;
  let end = offset;
  while (start > 0 && /[A-Za-z'-]/.test(txt[start - 1])) start--;
  while (end < txt.length && /[A-Za-z'-]/.test(txt[end])) end++;
  return txt.slice(start, end).replace(/^['-]+|['-]+$/g, '');
}

interface WordLinkLearnPrefs {
  showWordSummary: boolean;
  showChinese: boolean;
  showExplanation: boolean;
  autoPlayOnCorrect: boolean;
  autoCollapseCompleted: boolean;
  nextSentenceWaitSec: number;
  autoNextGroup: boolean;
}

const WL_PREFS_STORAGE_KEY = 'wordlink_learn_prefs_v1';

const DEFAULT_WL_PREFS: WordLinkLearnPrefs = {
  showWordSummary: true,
  showChinese: true,
  showExplanation: false,
  autoPlayOnCorrect: true,
  autoCollapseCompleted: false,
  nextSentenceWaitSec: 2,
  autoNextGroup: false,
};

function loadWlLearnPrefs(): WordLinkLearnPrefs {
  try {
    const raw = localStorage.getItem(WL_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_WL_PREFS };
    const p = JSON.parse(raw) as Partial<WordLinkLearnPrefs>;
    const waitSec = Number(p.nextSentenceWaitSec);
    return {
      showWordSummary: typeof p.showWordSummary === 'boolean' ? p.showWordSummary : true,
      showChinese: typeof p.showChinese === 'boolean' ? p.showChinese : true,
      showExplanation: typeof p.showExplanation === 'boolean' ? p.showExplanation : false,
      autoPlayOnCorrect: typeof p.autoPlayOnCorrect === 'boolean' ? p.autoPlayOnCorrect : true,
      autoCollapseCompleted:
        typeof p.autoCollapseCompleted === 'boolean' ? p.autoCollapseCompleted : false,
      nextSentenceWaitSec: Number.isFinite(waitSec) && waitSec >= 1 && waitSec <= 10 ? waitSec : 2,
      autoNextGroup: typeof p.autoNextGroup === 'boolean' ? p.autoNextGroup : false,
    };
  } catch {
    return { ...DEFAULT_WL_PREFS };
  }
}

function saveWlLearnPrefs(prefs: WordLinkLearnPrefs): void {
  try {
    localStorage.setItem(WL_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

interface WordLinkChallengeItem {
  id: string;
  wordEntry: WordLinkWordEntry;
  answerWord: string;
  /** Blanked original JSON sentence (if the word or one of its JSON forms appears verbatim in example_en) */
  blankedTemplate: string | null;
  matchedSurface: string;
  originalExampleEn: string;
  originalExampleCn: string;
  promptCn: string;
  explanationCn: string;
  explanationEn: string;
  pos: string;
}

/** Build interactive challenge strictly from each word's verbatim JSON (ZERO invented sentences!)
 *  Deterministically shuffles question order by group ID so Q1/Q2 never always match Option 1/2! */
function buildWordLinkChallenges(grp: WordLinkGroupData): WordLinkChallengeItem[] {
  const raw: WordLinkChallengeItem[] = grp.words.map((w, idx) => {
    // Collect candidate surface forms strictly from w.word and w.forms
    const formCandidates = new Set<string>([w.word]);
    if (w.forms && typeof w.forms === 'object') {
      for (const v of Object.values(w.forms)) {
        const str = formatFormValue(v);
        for (const p of str.split(/[,;/]+/)) {
          const clean = p.trim();
          if (clean && /^[A-Za-z'-]+$/.test(clean)) formCandidates.add(clean);
        }
      }
    }
    const sortedCandidates = Array.from(formCandidates).sort((a, b) => b.length - a.length);

    let blankedTemplate: string | null = null;
    let matchedSurface = w.word;
    let chosenDef: WordLinkDefinition | null = null;

    for (const def of w.definitions) {
      if (!def.example_en) continue;
      for (const cand of sortedCandidates) {
        const esc = cand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(?<![A-Za-z'])${esc}(?![A-Za-z'])`, 'i');
        const m = def.example_en.match(re);
        if (m && typeof m.index === 'number') {
          matchedSurface = m[0];
          blankedTemplate =
            def.example_en.slice(0, m.index) +
            '___' +
            def.example_en.slice(m.index + matchedSurface.length);
          chosenDef = def;
          break;
        }
      }
      if (blankedTemplate) break;
    }

    const fallbackDef = chosenDef || w.definitions[0] || {};
    return {
      id: `${grp.id}-q${idx + 1}`,
      wordEntry: w,
      answerWord: w.word,
      blankedTemplate,
      matchedSurface,
      originalExampleEn: fallbackDef.example_en || '',
      originalExampleCn: fallbackDef.example_cn || '',
      promptCn: w.concise_definition || fallbackDef.explanation_cn || '',
      explanationCn: fallbackDef.explanation_cn || w.concise_definition || '',
      explanationEn: fallbackDef.explanation_en || '',
      pos: fallbackDef.pos || '',
    };
  });

  if (raw.length <= 1) return raw;

  // Deterministic FNV-1a hash seed from grp.id
  let seed = 2166136261;
  for (let i = 0; i < grp.id.length; i++) {
    seed = Math.imul(seed ^ grp.id.charCodeAt(i), 16777619) >>> 0;
  }

  if (raw.length === 2) {
    return (seed & 1) === 1 ? [raw[1], raw[0]] : raw;
  }

  const shuffled = [...raw];
  let s = seed || 1337;
  for (let i = shuffled.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const isIdentity = shuffled.every((item, i) => item.id === raw[i].id);
  if (isIdentity) {
    const first = shuffled.shift()!;
    shuffled.push(first);
  }
  return shuffled;
}

export const GrammarReadingRoom: React.FC<GrammarReadingRoomProps> = ({
  deckId,
  customDecks = [],
  initialChapterId,
  initialMode = 'read',
  initialGroupIndex,
  settings,
  onUpdateSettings,
  onOpenVoiceSettings,
  onProgressChanged,
  onExit,
}) => {
  const deck = getGrammarDeckById(deckId, customDecks);
  const isArticle = deck?.readingLayout === 'article';
  const isWordlink = deck?.readingLayout === 'wordlink';

  const [chapterId, setChapterId] = useState(initialChapterId);
  const [mode, setMode] = useState<'learn' | 'read'>(isWordlink ? initialMode : 'read');
  const [progressMap, setProgressMap] = useState<Record<string, GrammarGroupProgressItem>>({});
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [wordPopover, setWordPopover] = useState<WordPopoverData | null>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const {
    navCollapsed,
    toggleNav,
    handleMainScroll,
    roomStyle,
  } = useMobileRoomViewport();
  const [wlDeferredGroups, setWlDeferredGroups] = useState<WordLinkGroupData[]>([]);
  const [wlSavedVocabMap, setWlSavedVocabMap] = useState<Record<string, boolean>>({});
  const [wlSavingVocab, setWlSavingVocab] = useState(false);

  // Reading Typography Preferences (Font Size + Font Family)
  const [typo, setTypo] = useState<ReaderTypographyPrefs>(() => loadTypographyPrefs());
  const [typoOpen, setTypoOpen] = useState(false);

  // Live Reading / Study Timer + Idle Auto-Pause (active in WordLink Learn Mode only; NEVER in Reading Mode!)
  const [elapsedSec, setElapsedSec] = useState(0);
  const [idlePaused, setIdlePaused] = useState(false);
  const elapsedSecRef = useRef(0);
  const lastFlushedSecRef = useRef(0);
  const lastActivityRef = useRef(Date.now());
  const modeRef = useRef<'learn' | 'read'>(mode);
  modeRef.current = mode;
  const idleReminderEnabled = settings.idleReminderEnabled ?? true;
  const idleReminderMinutes = Math.max(1, settings.idleReminderMinutes || 5);

  // Article layout state (PrepEdu verbatim rich HTML + local images)
  const [articleData, setArticleData] = useState<ArticleGuideData | null>(null);
  const [articleLoading, setArticleLoading] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<{ src: string; alt: string } | null>(null);

  // WordLink layout state (25,308-word companion JSON chapters)
  const [wlManifest, setWlManifest] = useState<WordLinkManifest | null>(null);
  const [wlChapter, setWlChapter] = useState<WordLinkChapterData | null>(null);
  const [wlLoading, setWlLoading] = useState(false);
  const [wlFilterMode, setWlFilterMode] = useState<'all' | 'paired' | 'standalone'>('all');
  const [wlLocalFilter, setWlLocalFilter] = useState('');
  const [wlGlobalSearch, setWlGlobalSearch] = useState('');
  const [wlWordIndex, setWlWordIndex] = useState<Record<string, number> | null>(null);
  const [wlHighlightWord, setWlHighlightWord] = useState<string | null>(null);
  const [wlJumpInput, setWlJumpInput] = useState('');

  // WordLink Learn Mode interactive state (1 group at a time out of 50, synced with GrammarConfusionRoom!)
  const [wlPrefs, setWlPrefs] = useState<WordLinkLearnPrefs>(() => loadWlLearnPrefs());
  const [wlSettingsOpen, setWlSettingsOpen] = useState(false);
  const [wlSummaryRevealed, setWlSummaryRevealed] = useState(false);
  const [wlLearnGroupIdx, setWlLearnGroupIdx] = useState(
    typeof initialGroupIndex === 'number' && initialGroupIndex >= 0 ? initialGroupIndex : 0
  );
  const [wlLearnSolved, setWlLearnSolved] = useState<Record<string, boolean>>({});
  const [wlLearnFilled, setWlLearnFilled] = useState<Record<string, string>>({});
  const [wlLearnWrong, setWlLearnWrong] = useState<Record<string, boolean>>({});
  const [wlLearnShake, setWlLearnShake] = useState<Record<string, number>>({});
  const [wlLearnFocusQ, setWlLearnFocusQ] = useState(0);
  const [wlReExpanded, setWlReExpanded] = useState<Record<string, boolean>>({});
  const [wlRevealedExp, setWlRevealedExp] = useState<Record<string, boolean>>({});
  const [wlCollapseCountdown, setWlCollapseCountdown] = useState<{
    qId: string;
    remainingMs: number;
    totalMs: number;
  } | null>(null);
  const [wlStandaloneRevealed, setWlStandaloneRevealed] = useState(false);
  const [wlShowFullDetails, setWlShowFullDetails] = useState(false);

  const wlActionTokenRef = useRef<number>(0);
  const wlCountdownIntervalRef = useRef<number | null>(null);
  const wlAutoNextTimerRef = useRef<number | null>(null);
  const wlAllFinishedRef = useRef<boolean>(false);

  const clearWlTimers = useCallback(() => {
    if (wlCountdownIntervalRef.current !== null) {
      window.clearInterval(wlCountdownIntervalRef.current);
      wlCountdownIntervalRef.current = null;
    }
    if (wlAutoNextTimerRef.current !== null) {
      window.clearTimeout(wlAutoNextTimerRef.current);
      wlAutoNextTimerRef.current = null;
    }
    setWlCollapseCountdown(null);
  }, []);

  const updateWlPref = useCallback(
    <K extends keyof WordLinkLearnPrefs>(key: K, val: WordLinkLearnPrefs[K]) => {
      setWlPrefs((prev) => {
        const next = { ...prev, [key]: val };
        saveWlLearnPrefs(next);
        return next;
      });
      if (key === 'showWordSummary' && val === false) {
        setWlSummaryRevealed(false);
      }
    },
    []
  );

  const loadedWlChapterIdRef = useRef<string>('');
  const consumedInitialGroupRef = useRef<boolean>(false);
  const progressMapRef = useRef<Record<string, GrammarGroupProgressItem>>(progressMap);
  progressMapRef.current = progressMap;

  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const isLight = settings.theme === 'light';

  const currentFontStack = useMemo(() => {
    return (
      READER_FONT_OPTIONS.find((f) => f.id === typo.fontFamily)?.stack ||
      READER_FONT_OPTIONS[0].stack
    );
  }, [typo.fontFamily]);

  const updateTypo = useCallback((patch: Partial<ReaderTypographyPrefs>) => {
    setTypo((prev) => {
      const next: ReaderTypographyPrefs = {
        fontSize:
          typeof patch.fontSize === 'number'
            ? Math.max(12, Math.min(26, Math.round(patch.fontSize)))
            : prev.fontSize,
        fontFamily: patch.fontFamily || prev.fontFamily,
      };
      saveTypographyPrefs(next);
      return next;
    });
  }, []);

  // Flush reading / study seconds cleanly into D1 study_logs (credits reading_seconds in Reading mode, never pollutes coursesPracticedCount!)
  const flushTimeDelta = useCallback(
    async (minThreshold = 2, keepalive = false) => {
      const delta = Math.max(0, elapsedSecRef.current - lastFlushedSecRef.current);
      if (delta < minThreshold) return;
      lastFlushedSecRef.current = elapsedSecRef.current;
      const isReadingNow = modeRef.current === 'read';
      const chunk = Math.min(600, delta);
      await api
        .pingStudyDuration(chunk, deckId, isReadingNow ? chunk : 0, {
          isGrammar: true,
          keepalive,
        })
        .catch(() => undefined);
    },
    [deckId]
  );

  // Reset idle pause whenever switching into/out of reading mode
  useEffect(() => {
    lastActivityRef.current = Date.now();
    if (mode === 'read') setIdlePaused(false);
  }, [mode]);

  // Activity tracker (covers keyboard, pointer, wheel, and scroll for both learn idle-pause & read passive cap)
  useEffect(() => {
    const bump = () => {
      if (!idlePaused) lastActivityRef.current = Date.now();
    };
    window.addEventListener('keydown', bump, true);
    window.addEventListener('pointerdown', bump, true);
    window.addEventListener('wheel', bump, { capture: true, passive: true });
    window.addEventListener('scroll', bump, { capture: true, passive: true });
    return () => {
      window.removeEventListener('keydown', bump, true);
      window.removeEventListener('pointerdown', bump, true);
      window.removeEventListener('wheel', bump, true);
      window.removeEventListener('scroll', bump, true);
    };
  }, [idlePaused]);

  // Live 1s timer (pauses on hidden tab / finished / idle in WordLink learn mode; silently caps passive reading after 5m inactivity with NO popup)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'hidden' || wlAllFinishedRef.current) return;
      const idleApplies = isWordlink && modeRef.current === 'learn';
      if (idleApplies && idlePaused) return;
      if (
        idleApplies &&
        idleReminderEnabled &&
        Date.now() - lastActivityRef.current >= idleReminderMinutes * 60 * 1000
      ) {
        setIdlePaused(true);
        return;
      }
      if (!idleApplies && Date.now() - lastActivityRef.current >= 5 * 60 * 1000) {
        return;
      }
      setElapsedSec((prev) => {
        const next = prev + 1;
        elapsedSecRef.current = next;
        return next;
      });
      if (elapsedSecRef.current - lastFlushedSecRef.current >= 20) {
        void flushTimeDelta(20, false);
      }
    }, 1000);

    const onPageHide = () => {
      void flushTimeDelta(1, true);
    };
    window.addEventListener('pagehide', onPageHide);

    return () => {
      window.clearInterval(id);
      window.removeEventListener('pagehide', onPageHide);
      void flushTimeDelta(2, true);
    };
  }, [flushTimeDelta, isWordlink, idlePaused, idleReminderEnabled, idleReminderMinutes]);

  // Flush pending seconds when switching between learn <-> read modes so attribution stays exact
  const handleSwitchMode = (nextMode: 'learn' | 'read') => {
    if (nextMode === mode) return;
    void flushTimeDelta(1);
    setMode(nextMode);
  };

  // Read any initial focus word hint from sessionStorage (set by Detail page search)
  useEffect(() => {
    if (!isWordlink) return;
    try {
      const w = sessionStorage.getItem('wordlink_focus_word');
      if (w) {
        setWlHighlightWord(w.toLowerCase());
        sessionStorage.removeItem('wordlink_focus_word');
      }
    } catch {
      // ignore
    }
  }, [isWordlink, chapterId]);

  // Load persisted progress
  useEffect(() => {
    let active = true;
    void api
      .getGrammarProgress(deckId)
      .then((res) => {
        if (active) setProgressMap(res.progress || {});
      })
      .catch(() => undefined);
    return () => {
      active = false;
      stopCurrentSpeech();
    };
  }, [deckId]);

  // Load PrepEdu verbatim article JSON
  useEffect(() => {
    if (!isArticle || !deck?.manifestUrl) return;
    let active = true;
    setArticleLoading(true);
    void fetch(deck.manifestUrl)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setArticleData(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setArticleLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isArticle, deck?.manifestUrl]);

  // Load WordLink manifest
  useEffect(() => {
    if (!isWordlink || !deck?.manifestUrl) return;
    let active = true;
    void fetch(deck.manifestUrl)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setWlManifest(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isWordlink, deck?.manifestUrl]);

  // Load WordLink active chapter JSON on demand (NEVER reloads or resets wlLearnGroupIdx on parent state refresh!)
  const isStaticWlChapter = Boolean(
    isWordlink && wlManifest && wlManifest.chapters.some((c) => c.id === chapterId)
  );
  useEffect(() => {
    if (!isWordlink || !wlManifest) return;
    if (!isStaticWlChapter && chapterId && !chapterId.startsWith('wl-ch-')) {
      loadedWlChapterIdRef.current = '';
      setWlChapter(null);
      setWlLoading(false);
      return;
    }
    const meta = wlManifest.chapters.find((c) => c.id === chapterId) || wlManifest.chapters[0];
    if (!meta) return;
    if (meta.id !== chapterId) {
      setChapterId(meta.id);
      return;
    }
    // Already loaded this chapter — DO NOT refetch or reset wlLearnGroupIdx!
    if (loadedWlChapterIdRef.current === meta.id) return;

    let active = true;
    setWlLoading(true);
    setWlLocalFilter('');
    void fetch(meta.file)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: WordLinkChapterData | null) => {
        if (active && data) {
          loadedWlChapterIdRef.current = meta.id;
          setWlChapter(data);
          setWlDeferredGroups([]);
          // Pick initial group cleanly: explicit initialGroupIndex on first learn open, else first unfinished group in chapter!
          let startIdx = 0;
          if (
            !consumedInitialGroupRef.current &&
            modeRef.current === 'learn' &&
            typeof initialGroupIndex === 'number' &&
            initialGroupIndex >= 0 &&
            initialGroupIndex < data.groups.length
          ) {
            startIdx = initialGroupIndex;
            consumedInitialGroupRef.current = true;
          } else {
            consumedInitialGroupRef.current = true;
            const firstIncomplete = data.groups.findIndex(
              (g) => !progressMapRef.current[g.id]?.isCompleted
            );
            startIdx = firstIncomplete >= 0 ? firstIncomplete : 0;
          }
          setWlLearnGroupIdx(startIdx);
          mainScrollRef.current?.scrollTo({ top: 0 });
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setWlLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isWordlink, wlManifest, chapterId, isStaticWlChapter, initialGroupIndex]);

  // Remember exact last-studied WordLink chapter & group ONLY in learn mode (peeking at Read Mode must never overwrite learning cursor!)
  useEffect(() => {
    if (!isWordlink || !wlChapter || mode !== 'learn') return;
    saveGrammarLastPos(deckId, {
      chapterId: wlChapter.id,
      chapterOrderIndex: wlChapter.orderIndex,
      groupIndex: Math.min(wlLearnGroupIdx, Math.max(0, wlChapter.groups.length - 1)),
    });
  }, [isWordlink, deckId, wlChapter, wlLearnGroupIdx, mode]);

  // Reset WordLink Learn Mode per-group state whenever group or chapter changes
  useEffect(() => {
    clearWlTimers();
    wlActionTokenRef.current += 1;
    setWlLearnSolved({});
    setWlLearnFilled({});
    setWlLearnWrong({});
    setWlLearnShake({});
    setWlLearnFocusQ(0);
    setWlReExpanded({});
    setWlRevealedExp({});
    setWlSummaryRevealed(false);
    setWlStandaloneRevealed(false);
    setWlShowFullDetails(false);
  }, [wlChapter?.id, wlLearnGroupIdx, clearWlTimers]);

  useEffect(() => {
    return () => {
      clearWlTimers();
      wlActionTokenRef.current += 1;
    };
  }, [clearWlTimers]);

  useEffect(() => {
    if (!wlSettingsOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setWlSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [wlSettingsOpen]);

  // Auto-scroll to highlighted word once WordLink chapter renders in reading mode
  useEffect(() => {
    if (!isWordlink || mode !== 'read' || !wlHighlightWord || !wlChapter) return;
    const timer = window.setTimeout(() => {
      const el = document.querySelector(`[data-wl-word="${CSS.escape(wlHighlightWord)}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [isWordlink, mode, wlHighlightWord, wlChapter]);

  // Lazy load WordLink word-index.json on first global search (never cancelled while typing!)
  const hasWlGlobalQuery = wlGlobalSearch.trim().length > 0;
  useEffect(() => {
    if (!isWordlink || !hasWlGlobalQuery || wlWordIndex) return;
    let cancelled = false;
    void fetch('/data/wordlink/word-index.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setWlWordIndex(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isWordlink, hasWlGlobalQuery, wlWordIndex]);

  const wlGlobalMatches = useMemo(() => {
    const q = wlGlobalSearch.trim().toLowerCase();
    if (!q || !wlWordIndex) return [];
    const exact: Array<[string, number]> = [];
    const prefix: Array<[string, number]> = [];
    for (const [w, chOrder] of Object.entries(wlWordIndex)) {
      if (w === q) exact.push([w, chOrder]);
      else if (w.startsWith(q) && prefix.length < 12) prefix.push([w, chOrder]);
      if (exact.length + prefix.length >= 12) break;
    }
    return [...exact, ...prefix].slice(0, 12);
  }, [wlGlobalSearch, wlWordIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxImg) setLightboxImg(null);
        else if (wordPopover) setWordPopover(null);
        else if (wlSettingsOpen) setWlSettingsOpen(false);
        else if (typoOpen) setTypoOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [lightboxImg, wordPopover, wlSettingsOpen, typoOpen]);

  // Unified chapter list (static archive chapters + any AI/MD user-added chapters!)
  const navChapters = useMemo(() => {
    if (isWordlink && wlManifest) {
      const staticList = wlManifest.chapters.map((c) => ({
        id: c.id,
        orderIndex: c.orderIndex,
        title: c.title,
        subtitle: c.subtitle,
        kind: 'wordlink' as const,
      }));
      const extraList = (deck?.chapters || []).map((c, idx) => ({
        id: c.id,
        orderIndex: staticList.length + idx + 1,
        title: c.title,
        subtitle: c.subtitle,
        kind: 'sections' as const,
      }));
      return [...staticList, ...extraList];
    }
    if (isArticle && articleData) {
      const staticIds = new Set(articleData.chapters.map((c) => c.id));
      const staticList = articleData.chapters.map((c) => ({
        id: c.id,
        orderIndex: c.orderIndex,
        title: c.title,
        subtitle: c.subtitle,
        kind: 'article' as const,
      }));
      const extraList = (deck?.chapters || [])
        .filter((c) => !staticIds.has(c.id))
        .map((c, idx) => ({
          id: c.id,
          orderIndex: staticList.length + idx + 1,
          title: c.title,
          subtitle: c.subtitle,
          kind: 'sections' as const,
        }));
      return [...staticList, ...extraList];
    }
    return (deck?.chapters || []).map((c) => ({
      id: c.id,
      orderIndex: c.orderIndex,
      title: c.title,
      subtitle: c.subtitle,
      kind: 'sections' as const,
    }));
  }, [isWordlink, wlManifest, isArticle, articleData, deck?.chapters]);

  const chapterIndex = useMemo(() => {
    const idx = navChapters.findIndex((c) => c.id === chapterId);
    return idx >= 0 ? idx : 0;
  }, [navChapters, chapterId]);

  const currentNavChapter = navChapters[chapterIndex] || null;
  const activeKind = currentNavChapter?.kind || (isArticle ? 'article' : isWordlink ? 'wordlink' : 'sections');

  const standardChapter = useMemo(() => {
    if (activeKind !== 'sections' || !deck) return null;
    return deck.chapters.find((c) => c.id === currentNavChapter?.id) || deck.chapters[0] || null;
  }, [activeKind, deck, currentNavChapter?.id]);

  const sections: GrammarReadingSection[] = standardChapter?.readingSections || [];
  const activeArticleChapter = useMemo(() => {
    if (activeKind !== 'article' || !articleData) return null;
    return articleData.chapters.find((c) => c.id === currentNavChapter?.id) || articleData.chapters[0] || null;
  }, [activeKind, articleData, currentNavChapter?.id]);

  const sanitizedArticleHtml = useMemo(
    () => (activeArticleChapter?.html ? sanitizeArticleHtml(activeArticleChapter.html) : ''),
    [activeArticleChapter?.html]
  );

  const handleExit = useCallback(async () => {
    stopCurrentSpeech();
    await flushTimeDelta(1);
    onProgressChanged();
    onExit();
  }, [flushTimeDelta, onProgressChanged, onExit]);

  const handleMarkUnitRead = useCallback(
    async (targetChapterId: string, unitId: string, durationSec = 0) => {
      if (progressMap[unitId]?.isCompleted) return;
      try {
        const res = await api.recordGrammarProgress({
          deckId,
          chapterId: targetChapterId,
          groupId: unitId,
          completedSentenceIds: [unitId],
          isGroupCompleted: true,
          incrementGroupCompletion: true,
          durationSeconds: durationSec,
        });
        setProgressMap((prev) => ({
          ...prev,
          [unitId]: {
            chapterId: targetChapterId,
            groupId: unitId,
            completedSentenceIds: res.completedSentenceIds,
            isCompleted: res.isCompleted,
            completedCount: res.completedCount,
            mistakeCount: res.mistakeCount,
            lastPracticedAt: new Date().toISOString(),
          },
        }));
        onProgressChanged();
      } catch {
        // ignore
      }
    },
    [deckId, progressMap, onProgressChanged]
  );

  const handleSpeak = useCallback(
    async (key: string, text: string) => {
      setSpeakingKey(key);
      try {
        await playSpeechText(text, { accent: settings.accent, speed: settings.ttsSpeed });
      } finally {
        setSpeakingKey((curr) => (curr === key ? null : curr));
      }
    },
    [settings.accent, settings.ttsSpeed]
  );

  const wlWordEntryMap = useMemo(() => {
    const map = new Map<string, WordLinkWordEntry>();
    if (!wlChapter) return map;
    for (const grp of wlChapter.groups) {
      for (const w of grp.words) {
        map.set(w.word.toLowerCase(), w);
      }
    }
    return map;
  }, [wlChapter]);

  const handleLookupWord = useCallback(
    async (rawWord: string, sentenceEn: string, sentenceCn: string) => {
      const clean = rawWord.replace(/^[^A-Za-z'-]+|[^A-Za-z'-]+$/g, '');
      if (!clean) return;
      const wlLocal = wlWordEntryMap.get(clean.toLowerCase());
      const localIpa = wlLocal?.pronunciation
        ? wlLocal.pronunciation.startsWith('/')
          ? wlLocal.pronunciation
          : `/${wlLocal.pronunciation}/`
        : '';
      const localPos = wlLocal?.definitions?.[0]?.pos || '';
      const localMeaning =
        wlLocal?.concise_definition || wlLocal?.definitions?.[0]?.explanation_cn || '';

      setWordPopover({
        word: clean,
        ipa: localIpa,
        pos: localPos,
        meaning: localMeaning,
        loading: true,
        sentenceEn,
        sentenceCn,
      });
      try {
        const res = await api.lookupWord(clean);
        const dictMeaning =
          (res.meaningCn && res.meaningCn !== '暂无释义' ? res.meaningCn : '') ||
          res.definitions?.[0]?.cn ||
          '';
        setWordPopover({
          word: res.word || clean,
          ipa: res.ipaUs || res.ipaUk || localIpa,
          ipaUk: res.ipaUk || '',
          pos: res.definitions?.[0]?.pos || localPos,
          meaning: dictMeaning || localMeaning || res.definitions?.[0]?.en || '暂无释义',
          loading: false,
          sentenceEn,
          sentenceCn,
        });
      } catch {
        setWordPopover({
          word: clean,
          ipa: localIpa,
          pos: localPos,
          meaning: localMeaning || '查询失败，请稍后重试',
          loading: false,
          sentenceEn,
          sentenceCn,
        });
      }
    },
    [wlWordEntryMap]
  );

  const renderClickableSentence = (
    en: string,
    cn: string,
    contextEn?: string,
    stopProp = false
  ) => {
    const tokens = en.split(/(\s+)/);
    return tokens.map((tok, i) => {
      if (!tok || /^\s+$/.test(tok) || !/[A-Za-z]/.test(tok)) {
        return <React.Fragment key={i}>{tok}</React.Fragment>;
      }
      return (
        <span
          key={i}
          role="button"
          tabIndex={-1}
          title="点击查词与发音"
          onClick={(e) => {
            if (stopProp) e.stopPropagation();
            void handleLookupWord(tok, contextEn ?? en, cn);
          }}
          className={`rounded px-0.5 transition cursor-pointer ${
            isLight
              ? 'hover:bg-blue-100 hover:text-blue-700'
              : 'hover:bg-cyan-500/20 hover:text-cyan-300'
          }`}
        >
          {tok}
        </span>
      );
    });
  };

  const switchChapterByIndex = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= navChapters.length) return;
      void flushTimeDelta(3);
      setChapterId(navChapters[nextIdx].id);
      mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [navChapters, flushTimeDelta]
  );

  const filteredWlGroups = useMemo(() => {
    if (!wlChapter) return [];
    const q = wlLocalFilter.trim().toLowerCase();
    return wlChapter.groups.filter((grp) => {
      if (wlFilterMode === 'paired' && !grp.isPaired) return false;
      if (wlFilterMode === 'standalone' && grp.isPaired) return false;
      if (!q) return true;
      return grp.words.some(
        (w) =>
          w.word.toLowerCase().includes(q) ||
          (w.concise_definition || '').toLowerCase().includes(q)
      );
    });
  }, [wlChapter, wlFilterMode, wlLocalFilter]);

  // Active group & challenges for WordLink Learn Mode (includes deferred standalone retry cards)
  const effectiveLearnGroups = useMemo(() => {
    if (!wlChapter) return [];
    return [...wlChapter.groups, ...wlDeferredGroups];
  }, [wlChapter, wlDeferredGroups]);

  const activeLearnGroup = useMemo(() => {
    if (effectiveLearnGroups.length === 0) return null;
    const safeIdx = Math.max(0, Math.min(effectiveLearnGroups.length - 1, wlLearnGroupIdx));
    return effectiveLearnGroups[safeIdx];
  }, [effectiveLearnGroups, wlLearnGroupIdx]);

  const activeLearnChallenges = useMemo(() => {
    if (!activeLearnGroup || !activeLearnGroup.isPaired) return [];
    return buildWordLinkChallenges(activeLearnGroup);
  }, [activeLearnGroup]);

  // Warm remote TTS & prefetch WordLink group sentences/words so audio plays instantly
  useEffect(() => {
    warmActiveTtsIfNeeded();
    if (activeKind !== 'wordlink' || !activeLearnGroup) return;
    if (activeLearnGroup.isPaired) {
      for (const q of activeLearnChallenges.slice(0, 3)) {
        const txt = q.originalExampleEn || q.answerWord;
        if (txt) prefetchSpeech(txt, settings.accent);
      }
    } else if (activeLearnGroup.words[0]) {
      const w = activeLearnGroup.words[0];
      prefetchSpeech(w.word, settings.accent);
      const ex = w.definitions[0]?.example_en;
      if (ex) prefetchSpeech(ex, settings.accent);
    }
  }, [activeKind, activeLearnGroup, activeLearnChallenges, settings.accent]);

  const activeLearnAllSolved = useMemo(() => {
    if (!activeLearnGroup) return false;
    if (!activeLearnGroup.isPaired) return wlStandaloneRevealed;
    return (
      activeLearnChallenges.length > 0 &&
      activeLearnChallenges.every((q) => Boolean(wlLearnSolved[q.id]))
    );
  }, [activeLearnGroup, activeLearnChallenges, wlLearnSolved, wlStandaloneRevealed]);

  const handleWlGoNextGroup = useCallback(() => {
    if (!wlChapter) return;
    clearWlTimers();
    wlActionTokenRef.current += 1;
    if (wlLearnGroupIdx < effectiveLearnGroups.length - 1) {
      setWlLearnGroupIdx((i) => i + 1);
      mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      // Finished last group in chapter -> mark chapter completed and move to next chapter or exit on very last chapter
      void handleMarkUnitRead(wlChapter.id, wlChapter.id, 0);
      if (chapterIndex < navChapters.length - 1) {
        switchChapterByIndex(chapterIndex + 1);
      } else {
        void handleExit();
      }
    }
  }, [
    wlChapter,
    wlLearnGroupIdx,
    effectiveLearnGroups.length,
    clearWlTimers,
    handleMarkUnitRead,
    chapterIndex,
    navChapters.length,
    switchChapterByIndex,
    handleExit,
  ]);

  const handleWlDeferStandalone = useCallback(() => {
    if (!activeLearnGroup || !wlChapter) return;
    clearWlTimers();
    wlActionTokenRef.current += 1;
    void api
      .recordGrammarProgress({
        deckId,
        chapterId: wlChapter.id,
        groupId: activeLearnGroup.id,
        completedSentenceIds: [],
        isGroupCompleted: false,
        mistakeDelta: 1,
        durationSeconds: 0,
      })
      .catch(() => undefined);

    setWlDeferredGroups((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.id === activeLearnGroup.id) return prev;
      return [...prev, activeLearnGroup];
    });
    setWlLearnGroupIdx((i) => i + 1);
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeLearnGroup, wlChapter, clearWlTimers, deckId]);

  const handleWlSaveStandaloneVocab = useCallback(async () => {
    if (!activeLearnGroup || wlSavingVocab) return;
    const w = activeLearnGroup.words[0];
    if (!w) return;
    const key = w.word.toLowerCase();
    if (wlSavedVocabMap[key]) return;
    setWlSavingVocab(true);
    try {
      const def0 = w.definitions[0];
      await api.saveVocabWord({
        word: w.word,
        ipaUs: w.pronunciation || '',
        ipaUk: w.pronunciation || '',
        pos: def0?.pos || '',
        meaningCn: w.concise_definition || def0?.explanation_cn || '',
        exampleEn: def0?.example_en || '',
        exampleCn: def0?.example_cn || '',
      });
      setWlSavedVocabMap((prev) => ({ ...prev, [key]: true }));
    } catch {
      // ignore
    } finally {
      setWlSavingVocab(false);
    }
  }, [activeLearnGroup, wlSavingVocab, wlSavedVocabMap]);

  const handleWlPickOption = useCallback(
    (pickedWord: string) => {
      if (!activeLearnGroup || !activeLearnGroup.isPaired || !wlChapter) return;
      const targetQ =
        activeLearnChallenges[wlLearnFocusQ] ||
        activeLearnChallenges.find((q) => !wlLearnSolved[q.id]);
      if (!targetQ || wlLearnSolved[targetQ.id]) return;

      const isCorrect = pickedWord.toLowerCase() === targetQ.answerWord.toLowerCase();
      if (!isCorrect) {
        soundEngine.playError(settings.sfxVolume);
        setWlLearnFilled((prev) => ({ ...prev, [targetQ.id]: pickedWord }));
        setWlLearnWrong((prev) => ({ ...prev, [targetQ.id]: true }));
        setWlLearnShake((prev) => ({ ...prev, [targetQ.id]: (prev[targetQ.id] || 0) + 1 }));
        setWlRevealedExp((prev) => ({ ...prev, [targetQ.id]: true }));
        void api
          .recordGrammarProgress({
            deckId,
            chapterId: wlChapter.id,
            groupId: activeLearnGroup.id,
            completedSentenceIds: Object.keys(wlLearnSolved).filter((k) => wlLearnSolved[k]),
            isGroupCompleted: false,
            mistakeDelta: 1,
            durationSeconds: 0,
          })
          .catch(() => undefined);
        return;
      }

      clearWlTimers();
      const token = ++wlActionTokenRef.current;

      soundEngine.playSuccess(settings.sfxVolume);
      const nextSolved = { ...wlLearnSolved, [targetQ.id]: true };
      setWlLearnSolved(nextSolved);
      setWlLearnFilled((prev) => ({
        ...prev,
        [targetQ.id]: targetQ.matchedSurface || targetQ.answerWord,
      }));
      setWlLearnWrong((prev) => ({ ...prev, [targetQ.id]: false }));
      setWlRevealedExp((prev) => ({ ...prev, [targetQ.id]: true }));

      const nextUnsolvedIdx = activeLearnChallenges.findIndex((q) => !nextSolved[q.id]);
      const isNowAllSolved = nextUnsolvedIdx < 0;

      if (isNowAllSolved) {
        confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
        setWlShowFullDetails(true);
        void handleMarkUnitRead(wlChapter.id, activeLearnGroup.id, 0);
        const nextIdx = Math.min(wlChapter.groups.length - 1, wlLearnGroupIdx + 1);
        saveGrammarLastPos(deckId, {
          chapterId: wlChapter.id,
          chapterOrderIndex: wlChapter.orderIndex,
          groupIndex: nextIdx,
        });
        const completedNow = wlChapter.groups.filter(
          (g) => g.id === activeLearnGroup.id || Boolean(progressMapRef.current[g.id]?.isCompleted)
        ).length;
        if (completedNow >= wlChapter.groups.length) {
          void handleMarkUnitRead(wlChapter.id, wlChapter.id, 0);
        }
      }

      const speakTarget = targetQ.originalExampleEn || targetQ.answerWord;
      const speechDone = wlPrefs.autoPlayOnCorrect
        ? handleSpeak(`wl-learn-${targetQ.id}`, speakTarget)
        : Promise.resolve();

      const hasNextTarget =
        wlLearnGroupIdx < wlChapter.groups.length - 1 || chapterIndex < navChapters.length - 1;

      if (!wlPrefs.autoCollapseCompleted) {
        // Default OFF: keep solved sentence expanded and simultaneously open the next unsolved sentence
        setWlReExpanded((prev) => ({ ...prev, [targetQ.id]: true }));
        if (!isNowAllSolved) {
          setWlLearnFocusQ(nextUnsolvedIdx);
        } else if (wlPrefs.autoNextGroup && hasNextTarget) {
          void speechDone.then(() => {
            if (wlActionTokenRef.current !== token) return;
            wlAutoNextTimerRef.current = window.setTimeout(() => {
              if (wlActionTokenRef.current !== token) return;
              wlAutoNextTimerRef.current = null;
              handleWlGoNextGroup();
            }, 350);
          });
        }
        return;
      }

      // Auto-collapse ON: wait for TTS to finish, then run circular countdown ring, then collapse & advance
      const waitMs = Math.max(1, wlPrefs.nextSentenceWaitSec || 2) * 1000;
      void speechDone.then(() => {
        if (wlActionTokenRef.current !== token) return;
        const startedAt = Date.now();
        setWlCollapseCountdown({ qId: targetQ.id, remainingMs: waitMs, totalMs: waitMs });
        wlCountdownIntervalRef.current = window.setInterval(() => {
          if (wlActionTokenRef.current !== token) {
            clearWlTimers();
            return;
          }
          const remaining = Math.max(0, waitMs - (Date.now() - startedAt));
          if (remaining <= 0) {
            clearWlTimers();
            setWlReExpanded((prev) => ({ ...prev, [targetQ.id]: false }));
            if (!isNowAllSolved) {
              setWlLearnFocusQ(nextUnsolvedIdx);
            } else {
              setWlLearnFocusQ(-1);
              if (wlPrefs.autoNextGroup && hasNextTarget) {
                wlAutoNextTimerRef.current = window.setTimeout(() => {
                  if (wlActionTokenRef.current !== token) return;
                  wlAutoNextTimerRef.current = null;
                  handleWlGoNextGroup();
                }, 220);
              }
            }
          } else {
            setWlCollapseCountdown({ qId: targetQ.id, remainingMs: remaining, totalMs: waitMs });
          }
        }, 50);
      });
    },
    [
      activeLearnGroup,
      activeLearnChallenges,
      wlLearnFocusQ,
      wlLearnSolved,
      wlChapter,
      wlLearnGroupIdx,
      chapterIndex,
      navChapters.length,
      deckId,
      settings.sfxVolume,
      wlPrefs.autoPlayOnCorrect,
      wlPrefs.autoCollapseCompleted,
      wlPrefs.nextSentenceWaitSec,
      wlPrefs.autoNextGroup,
      clearWlTimers,
      handleSpeak,
      handleMarkUnitRead,
      handleWlGoNextGroup,
    ]
  );

  // Keyboard shortcuts for WordLink Learn Mode (1..4 options, Space reveal standalone, Enter next group)
  useEffect(() => {
    if (
      activeKind !== 'wordlink' ||
      mode !== 'learn' ||
      !activeLearnGroup ||
      typoOpen ||
      wlSettingsOpen ||
      wordPopover ||
      idlePaused
    ) {
      return undefined;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (!activeLearnGroup.isPaired) {
        if ((e.key === ' ' || e.key === 'Enter') && !wlStandaloneRevealed) {
          e.preventDefault();
          setWlStandaloneRevealed(true);
          const w = activeLearnGroup.words[0];
          if (w) void handleSpeak(`wl-sa-${w.id}`, w.word);
          return;
        }
        if (e.key === 'Enter' && wlStandaloneRevealed) {
          e.preventDefault();
          if (wlChapter) void handleMarkUnitRead(wlChapter.id, activeLearnGroup.id, 0);
          handleWlGoNextGroup();
          return;
        }
        return;
      }

      if (e.key === 'Enter' && activeLearnAllSolved) {
        e.preventDefault();
        handleWlGoNextGroup();
        return;
      }

      const num = Number(e.key);
      if (num >= 1 && num <= activeLearnGroup.words.length) {
        e.preventDefault();
        handleWlPickOption(activeLearnGroup.words[num - 1].word);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeKind,
    mode,
    activeLearnGroup,
    typoOpen,
    wlSettingsOpen,
    wordPopover,
    idlePaused,
    wlStandaloneRevealed,
    activeLearnAllSolved,
    wlChapter,
    handleSpeak,
    handleMarkUnitRead,
    handleWlGoNextGroup,
    handleWlPickOption,
  ]);

  // Shared renderer for a full verbatim WordLink Word Card (used in BOTH Read mode & Learn mode reveal!)
  const renderVerbatimWordCard = (w: WordLinkWordEntry, isHighlighted = false) => {
    const formEntries = Object.entries(w.forms || {}).filter(
      ([, v]) => formatFormValue(v).length > 0
    );
    const wordSpeakKey = `wl-word-${w.id}`;
    return (
      <div
        key={w.id}
        data-wl-word={w.word.toLowerCase()}
        className={`rounded-xl border p-4 space-y-3 ${
          isHighlighted
            ? isLight
              ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-500/20'
              : 'border-cyan-400 bg-cyan-950/35 ring-2 ring-cyan-400/25'
            : isLight
              ? 'border-slate-100 bg-slate-50/70'
              : 'border-white/8 bg-white/[0.03]'
        }`}
      >
        {/* Word + Pronunciation + Speaker */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-2">
              <span
                role="button"
                tabIndex={-1}
                title="点击查词与发音"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleLookupWord(
                    w.word,
                    w.definitions[0]?.example_en || '',
                    w.concise_definition || ''
                  );
                }}
                className={`text-[1.18em] font-extrabold rounded px-1 -mx-1 transition cursor-pointer ${
                  isLight
                    ? 'hover:bg-blue-100 hover:text-blue-700'
                    : 'hover:bg-cyan-500/20 hover:text-cyan-300'
                }`}
              >
                {w.word}
              </span>
              {w.pronunciation && (
                <span className="font-mono text-[0.8em] text-slate-400">
                  /{w.pronunciation}/
                </span>
              )}
            </div>
            {w.concise_definition && (
              <p
                className={`mt-1 text-[0.95em] font-bold ${
                  isLight ? 'text-blue-700' : 'text-amber-300'
                }`}
              >
                {w.concise_definition}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleSpeak(wordSpeakKey, w.word)}
            title="朗读单词"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition cursor-pointer ${
              speakingKey === wordSpeakKey
                ? 'bg-cyan-500/20 text-cyan-300 animate-pulse'
                : isLight
                  ? 'bg-white text-slate-600 hover:text-blue-600 border border-slate-200'
                  : 'bg-white/8 text-slate-300 hover:text-cyan-300'
            }`}
          >
            <Volume2 className="h-4 w-4" />
          </button>
        </div>

        {/* Forms */}
        {formEntries.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {formEntries.map(([fk, fv]) => (
              <span
                key={fk}
                className={`rounded-md px-2 py-0.5 text-[0.76em] ${
                  isLight
                    ? 'bg-white border border-slate-200 text-slate-600'
                    : 'bg-white/8 text-slate-300'
                }`}
              >
                <span className="opacity-65">{FORM_LABEL_MAP[fk] || fk}:</span>{' '}
                <span
                  title="点击查词与发音"
                  onClick={(e) => {
                    const picked = extractWordAtClick(e) || formatFormValue(fv).split('/')[0]?.trim();
                    if (picked) void handleLookupWord(picked, '', w.concise_definition || '');
                  }}
                  className="font-semibold cursor-pointer hover:underline"
                >
                  {formatFormValue(fv)}
                </span>
              </span>
            ))}
          </div>
        )}

        {/* Priority First: All JSON comparison entries preserved 100% verbatim at the TOP of both left/right cards */}
        {w.comparison.length > 0 && (
          <div
            className={`rounded-lg p-3 space-y-2 text-[0.85em] leading-relaxed ${
              isLight
                ? 'bg-amber-50/70 border border-amber-100 text-slate-700'
                : 'bg-amber-500/[0.07] border border-amber-500/15 text-slate-300'
            }`}
          >
            <div
              className={`text-[0.82em] font-extrabold ${
                isLight ? 'text-amber-800' : 'text-amber-300'
              }`}
            >
              词义辨析对比（原 JSON comparison）
            </div>
            {w.comparison.map((cmp, cIdx) => (
              <div key={cIdx} className="space-y-0.5">
                {cmp.word_to_compare && (
                  <span
                    role="button"
                    tabIndex={-1}
                    title="点击查词与发音"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleLookupWord(cmp.word_to_compare!, '', cmp.analysis || '');
                    }}
                    className={`mr-1.5 inline-block rounded px-1.5 py-0.2 font-bold text-[0.82em] transition cursor-pointer ${
                      isLight
                        ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                        : 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/35'
                    }`}
                  >
                    vs {cmp.word_to_compare}
                  </span>
                )}
                <span
                  title="点击英文单词查词与发音"
                  onClick={(e) => {
                    const picked = extractWordAtClick(e);
                    if (picked) void handleLookupWord(picked, '', cmp.analysis || '');
                  }}
                  className="cursor-pointer"
                >
                  {cmp.analysis}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* All Definitions */}
        {w.definitions.length > 0 && (
          <div className="space-y-2.5">
            {w.definitions.map((def, dIdx) => {
              const exKey = `wl-ex-${w.id}-${dIdx}`;
              return (
                <div
                  key={exKey}
                  className={`rounded-lg p-3 space-y-1.5 text-[0.88em] leading-relaxed ${
                    isLight ? 'bg-white border border-slate-100' : 'bg-[#091325]/80'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    {def.pos && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[0.75em] font-bold ${
                          isLight
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-indigo-500/20 text-indigo-300'
                        }`}
                      >
                        {def.pos}
                      </span>
                    )}
                    {def.explanation_cn && (
                      <span
                        className={`font-medium ${isLight ? 'text-slate-800' : 'text-slate-100'}`}
                      >
                        {def.explanation_cn}
                      </span>
                    )}
                  </div>
                  {def.explanation_en && (
                    <p
                      title="点击英文单词查词与发音"
                      onClick={(e) => {
                        const picked = extractWordAtClick(e);
                        if (picked) {
                          void handleLookupWord(picked, def.explanation_en!, def.explanation_cn || '');
                        }
                      }}
                      className="text-[0.84em] text-slate-400 cursor-pointer"
                    >
                      {def.explanation_en}
                    </p>
                  )}
                  {def.example_en && (
                    <div
                      className={`mt-1.5 flex items-start justify-between gap-2 rounded-lg px-2.5 py-2 ${
                        isLight ? 'bg-slate-50' : 'bg-white/[0.04]'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div
                          title="点击例句中任意单词查词与发音"
                          onClick={(e) => {
                            const picked = extractWordAtClick(e);
                            if (picked) {
                              void handleLookupWord(picked, def.example_en!, def.example_cn || '');
                            }
                          }}
                          className="text-[0.94em] font-semibold cursor-pointer"
                        >
                          {def.example_en}
                        </div>
                        {def.example_cn && (
                          <div className="text-[0.84em] text-slate-400">{def.example_cn}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleSpeak(exKey, def.example_en!)}
                        title="朗读原配例句"
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition cursor-pointer ${
                          speakingKey === exKey
                            ? 'bg-cyan-500/20 text-cyan-300 animate-pulse'
                            : isLight
                              ? 'bg-white text-slate-500 hover:text-blue-600'
                              : 'bg-white/8 text-slate-300 hover:text-cyan-300'
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  if (!deck) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center bg-[#081020] text-slate-300">
        <p className="text-sm">未找到该语法阅读专题</p>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white cursor-pointer"
        >
          返回
        </button>
      </div>
    );
  }

  const readChaptersCount = navChapters.filter((c) => progressMap[c.id]?.isCompleted).length;
  const readSectionsCount = sections.filter((s) => progressMap[s.id]?.isCompleted).length;
  const wlChapterCompletedGroups = wlChapter
    ? wlChapter.groups.filter((g) => Boolean(progressMap[g.id]?.isCompleted)).length
    : 0;
  const pct =
    activeKind === 'wordlink' && wlChapter
      ? Math.round((wlChapterCompletedGroups / Math.max(1, wlChapter.groups.length)) * 100)
      : isArticle || isWordlink
        ? navChapters.length > 0
          ? Math.round((readChaptersCount / navChapters.length) * 100)
          : 0
        : sections.length > 0
          ? Math.round((readSectionsCount / sections.length) * 100)
          : 0;

  const isCurrentChapterRead = currentNavChapter
    ? Boolean(progressMap[currentNavChapter.id]?.isCompleted)
    : false;

  wlAllFinishedRef.current =
    activeKind === 'wordlink' &&
    mode === 'learn' &&
    activeLearnAllSolved &&
    Boolean(wlChapter) &&
    wlLearnGroupIdx >= (wlChapter?.groups.length || 1) - 1 &&
    chapterIndex >= navChapters.length - 1;

  const readerStyle = {
    '--reader-font-size': `${typo.fontSize}px`,
    '--reader-font-family': currentFontStack,
    fontSize: `${typo.fontSize}px`,
    fontFamily: currentFontStack,
  } as React.CSSProperties;

  return (
    <div
      style={roomStyle}
      className={`relative flex w-full flex-col overflow-hidden transition-colors duration-300 select-text ${
        isLight ? 'bg-[#f4f7fb] text-slate-900' : 'bg-[#081020] text-slate-100'
      }`}
    >
      <div className={`h-[3px] w-full shrink-0 ${isLight ? 'bg-slate-200' : 'bg-slate-800/80'}`}>
        <div
          className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Animated Collapsible Top Header */}
      <CollapsibleRoomHeader
        collapsed={navCollapsed}
        onToggle={toggleNav}
        onBack={() => void handleExit()}
        backLabel="返回专题目录"
        isLight={isLight}
      >
      <header
        className={`relative z-30 flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 py-2.5 sm:py-3 border-b shrink-0 ${
          isLight ? 'border-slate-200 bg-white/90' : 'border-white/8 bg-[#0b1529]/85'
        } backdrop-blur-md`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => void handleExit()}
            aria-label="返回专题目录"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition cursor-pointer ${
              isLight
                ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-cyan-400 shrink-0" />
              <span className="truncate text-sm font-extrabold max-w-[180px] sm:max-w-[260px]">
                {deck.title}
                {currentNavChapter ? ` · 第 ${currentNavChapter.orderIndex} 章` : ''}
              </span>
              <span
                className={`text-xs font-bold shrink-0 tabular-nums ${
                  isLight ? 'text-blue-600' : 'text-cyan-400'
                }`}
              >
                {activeKind === 'wordlink' && wlChapter
                  ? `本章 ${wlChapterCompletedGroups}/${wlChapter.groups.length} 组`
                  : isArticle || isWordlink
                    ? `已读 ${readChaptersCount}/${navChapters.length || deck.statsSummary?.totalChapters || 0} 章`
                    : `已读 ${readSectionsCount}/${sections.length} 节`}
              </span>
            </div>
            {currentNavChapter && (
              <p
                className={`truncate text-[11px] ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                {currentNavChapter.title}
              </p>
            )}
          </div>
        </div>

        {/* Center: Chapter Nav + Live Reading Timer */}
        <div className="flex items-center gap-2 sm:gap-3">
          {navChapters.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={chapterIndex <= 0}
                onClick={() => switchChapterByIndex(chapterIndex - 1)}
                title="上一章"
                className={`flex h-8 w-8 items-center justify-center rounded-lg border disabled:opacity-30 cursor-pointer ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-700'
                    : 'border-white/10 text-slate-200'
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-bold px-1.5 tabular-nums">
                {chapterIndex + 1} / {navChapters.length}
              </span>
              <button
                type="button"
                disabled={chapterIndex >= navChapters.length - 1}
                onClick={() => switchChapterByIndex(chapterIndex + 1)}
                title="下一章"
                className={`flex h-8 w-8 items-center justify-center rounded-lg border disabled:opacity-30 cursor-pointer ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-700'
                    : 'border-white/10 text-slate-200'
                }`}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Live Reading / Study Timer (syncs reading time to HomePage 练习趋势!) */}
          <div
            title={mode === 'read' ? '纯阅读实时计时，自动同步到首页练习趋势「阅读时间」' : '学习实时计时'}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold ${
              isLight
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700'
                : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline opacity-75">
              {mode === 'read' ? '阅读计时' : '学习计时'}
            </span>
            <span className="tabular-nums font-mono">{formatTimer(elapsedSec)}</span>
          </div>
        </div>

        {/* Right: Adaptive RoomModeSwitcher + Typography + Theme + Fullscreen */}
        <div className="flex items-center gap-2">
          {isWordlink && activeKind === 'wordlink' ? (
            <RoomModeSwitcher
              modes={deck.roomModes?.length ? deck.roomModes : ['fill', 'read']}
              activeMode={mode === 'read' ? 'read' : 'fill'}
              onChange={(nextMode) => handleSwitchMode(nextMode === 'read' ? 'read' : 'learn')}
              isLight={isLight}
            />
          ) : (
            <RoomModeSwitcher
              modes={deck.roomModes?.length ? deck.roomModes : ['read']}
              activeMode="read"
              onChange={() => {}}
              isLight={isLight}
            />
          )}

          {/* Typography Controls Button (Opens Centered RoomModalShell — never clips off mobile edges!) */}
          <button
            type="button"
            onClick={() => {
              setWlSettingsOpen(false);
              setTypoOpen(true);
            }}
            title="阅读排版：调整字体大小与字体"
            aria-label="阅读排版设置"
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition cursor-pointer ${
              typoOpen
                ? 'border-blue-500 bg-blue-600 text-white'
                : isLight
                  ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Type className="h-4 w-4" />
            <span className="hidden sm:inline">排版</span>
            <span className="font-mono text-[10px] opacity-80">{typo.fontSize}px</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTypoOpen(false);
              setWlSettingsOpen(true);
            }}
            title="房间设置"
            aria-label="学习模式设置"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
              wlSettingsOpen
                ? 'border-blue-500 bg-blue-600 text-white'
                : isLight
                  ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => void onUpdateSettings({ theme: isLight ? 'dark' : 'light' })}
            title="切换深浅主题"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
              isLight
                ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="切换全屏"
            title="切换全屏"
            className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
              isLight
                ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>
      </CollapsibleRoomHeader>

      {/* Main Content */}
      <main
        ref={mainScrollRef}
        onScroll={handleMainScroll}
        style={readerStyle}
        className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-6 pb-8 md:py-7 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          navCollapsed ? 'pt-[calc(3.5rem+env(safe-area-inset-top))]' : 'pt-5'
        }`}
      >
        {/* ==================== LAYOUT 1: VERBATIM ARTICLE READER (PrepEdu) ==================== */}
        {activeKind === 'article' && (
          <div className="mx-auto max-w-4xl space-y-6 pb-12">
            {articleLoading || !activeArticleChapter ? (
              <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                正在加载原版图文内容...
              </div>
            ) : (
              <>
                <div className="space-y-2 text-center">
                  <h1
                    className={`text-[1.65em] font-extrabold tracking-tight leading-snug ${
                      isLight ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    {activeArticleChapter.title}
                  </h1>
                  <p
                    className={`text-[0.86em] font-medium ${
                      isLight ? 'text-slate-700' : 'text-slate-300'
                    }`}
                  >
                    {activeArticleChapter.subtitle}
                  </p>
                  {articleData?.sourceUrl && (
                    <a
                      href={articleData.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline ${
                        isLight ? 'text-blue-700' : 'text-cyan-400'
                      }`}
                    >
                      <span>原文出处：PrepEdu（点击正文任意英文单词可查词发音）</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <article
                  onClick={(e) => {
                    const target = e.target as HTMLElement;
                    if (target.tagName === 'IMG') {
                      const img = target as HTMLImageElement;
                      setLightboxImg({ src: img.src, alt: img.alt || '' });
                      return;
                    }
                    if (target.closest('a, button')) return;
                    const picked = extractWordAtClick(e);
                    if (picked && /^[A-Za-z][A-Za-z'-]{1,}$/.test(picked)) {
                      void handleLookupWord(picked, '', '');
                    }
                  }}
                  className={`rounded-2xl border p-5 sm:p-8 ${
                    isLight
                      ? 'border-slate-200 bg-white shadow-xs'
                      : 'border-white/10 bg-[#0d1930]/90 shadow-lg shadow-black/20'
                  }`}
                >
                  <div
                    className={`prepedu-article ${
                      isLight ? 'prepedu-light text-slate-800' : 'prepedu-dark text-slate-200'
                    } [&_img]:cursor-zoom-in`}
                    dangerouslySetInnerHTML={{ __html: sanitizedArticleHtml }}
                  />
                </article>

                {/* Chapter Footer Nav & Mark Read */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    disabled={chapterIndex <= 0}
                    onClick={() => switchChapterByIndex(chapterIndex - 1)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold transition disabled:opacity-35 cursor-pointer ${
                      isLight
                        ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    上一章
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void handleMarkUnitRead(activeArticleChapter.id, activeArticleChapter.id, 0)
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold transition cursor-pointer ${
                      isCurrentChapterRead
                        ? isLight
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-blue-600 text-white hover:bg-blue-500'
                    }`}
                  >
                    {isCurrentChapterRead ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    <span>{isCurrentChapterRead ? '本章已读掌握' : '标记本章已读'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={chapterIndex >= navChapters.length - 1}
                    onClick={() => switchChapterByIndex(chapterIndex + 1)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition disabled:opacity-35 cursor-pointer ${
                      chapterIndex < navChapters.length - 1
                        ? 'bg-blue-600 text-white hover:bg-blue-500'
                        : isLight
                          ? 'border border-slate-200 bg-white text-slate-400'
                          : 'border border-white/10 bg-white/5 text-slate-500'
                    }`}
                  >
                    下一章
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ==================== LAYOUT 2A: WORDLINK INTERACTIVE LEARN MODE ==================== */}
        {activeKind === 'wordlink' && mode === 'learn' && (
          <div className="mx-auto max-w-3xl space-y-6 pb-28">
            {wlLoading || !wlChapter || !activeLearnGroup ? (
              <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                正在加载本章学习数据...
              </div>
            ) : (
              <>
                {/* Group Switcher Row inside Learn Mode */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={wlLearnGroupIdx <= 0}
                      onClick={() => setWlLearnGroupIdx((i) => Math.max(0, i - 1))}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold disabled:opacity-35 cursor-pointer ${
                        isLight
                          ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      上一组
                    </button>
                    <span className="font-mono font-bold tabular-nums opacity-80">
                      第 {wlLearnGroupIdx + 1} / {wlChapter.groups.length} 组
                    </span>
                    <button
                      type="button"
                      disabled={wlLearnGroupIdx >= wlChapter.groups.length - 1}
                      onClick={() =>
                        setWlLearnGroupIdx((i) => Math.min(wlChapter.groups.length - 1, i + 1))
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold disabled:opacity-35 cursor-pointer ${
                        isLight
                          ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      下一组
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      activeLearnGroup.isPaired
                        ? isLight
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : isLight
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-white/8 text-slate-300'
                    }`}
                  >
                    {activeLearnGroup.isPaired && <Link2 className="h-3 w-3" />}
                    {activeLearnGroup.isPaired
                      ? `形近搭子辨析 · ${activeLearnGroup.words.length} 词`
                      : '独立词条 · 主动回忆'}
                  </span>
                </div>

                {/* Case 1: Paired 搭子 Group — Synced with GrammarConfusionRoom (Per-word summary + 3-layer accordion + JSON comparison on completion) */}
                {activeLearnGroup.isPaired ? (
                  <>
                    {(() => {
                      const solvedCountInGrp = activeLearnChallenges.filter((q) =>
                        Boolean(wlLearnSolved[q.id])
                      ).length;
                      const totalInGrp = activeLearnChallenges.length;
                      const groupProgressText = activeLearnAllSolved
                        ? `${totalInGrp} / ${totalInGrp}`
                        : `${Math.min(totalInGrp, Math.max(1, (wlLearnFocusQ >= 0 ? wlLearnFocusQ : solvedCountInGrp) + 1))} / ${totalInGrp}`;
                      const showSummaryHere = wlPrefs.showWordSummary || wlSummaryRevealed;

                      return (
                        <section className="flex flex-col items-center text-center space-y-2.5">
                          {/* Row 1: Big borderless contrast words + small vs + small tabular progress */}
                          <div className="flex flex-wrap items-baseline justify-center gap-x-2.5 gap-y-1">
                            {activeLearnGroup.words.map((w, idx) => (
                              <React.Fragment key={w.id}>
                                <span
                                  role="button"
                                  tabIndex={-1}
                                  title="点击查词与发音"
                                  onClick={() => void handleLookupWord(w.word, '', '')}
                                  className={`rounded-lg px-1.5 py-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight transition cursor-pointer ${
                                    isLight
                                      ? 'text-blue-700 hover:bg-blue-100/70'
                                      : 'text-cyan-200 hover:bg-cyan-500/20'
                                  }`}
                                >
                                  {w.word}
                                </span>
                                {idx < activeLearnGroup.words.length - 1 && (
                                  <span
                                    className={`text-[11px] font-bold uppercase tracking-widest ${
                                      isLight ? 'text-slate-400' : 'text-slate-500'
                                    }`}
                                  >
                                    vs
                                  </span>
                                )}
                              </React.Fragment>
                            ))}

                            <span
                              className={`ml-1.5 inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums ${
                                activeLearnAllSolved
                                  ? isLight
                                    ? 'text-emerald-600'
                                    : 'text-emerald-400'
                                  : 'text-slate-400'
                              }`}
                            >
                              {activeLearnAllSolved && <Check className="h-3 w-3" />}
                              <span>{groupProgressText}</span>
                            </span>
                          </div>

                          {/* Row 2: Per-word concise interpretation directly under the contrast words */}
                          {showSummaryHere ? (
                            <div className="max-w-2xl px-2 py-0.5 select-text">
                              <div
                                className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs sm:text-sm font-semibold leading-relaxed ${
                                  isLight ? 'text-amber-700' : 'text-amber-300/90'
                                }`}
                              >
                                {activeLearnGroup.words.map((w, idx) => {
                                  const gloss =
                                    w.concise_definition ||
                                    w.definitions[0]?.explanation_cn ||
                                    '';
                                  return (
                                    <React.Fragment key={`sum-${w.id}`}>
                                      <span className="inline-flex flex-wrap items-baseline justify-center gap-1">
                                        <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                                          <span
                                            role="button"
                                            tabIndex={-1}
                                            title="点击查词与发音"
                                            onClick={() => void handleLookupWord(w.word, '', gloss)}
                                            className="font-extrabold cursor-pointer hover:underline underline-offset-2"
                                          >
                                            {w.word}
                                          </span>
                                          <span className="opacity-70">➡️</span>
                                        </span>
                                        <span>{gloss}</span>
                                      </span>
                                      {idx < activeLearnGroup.words.length - 1 && (
                                        <span className="hidden sm:inline opacity-40 select-none">｜</span>
                                      )}
                                    </React.Fragment>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setWlSummaryRevealed(true)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                                isLight
                                  ? 'text-slate-400 hover:text-blue-600'
                                  : 'text-slate-400 hover:text-cyan-300'
                              }`}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>点击查看词义解读</span>
                            </button>
                          )}

                          <p className="text-xs text-slate-400">
                            根据句子推断语境例句或中文释义，选择正确的单词
                          </p>
                        </section>
                      );
                    })()}

                    <section className="space-y-3">
                      {activeLearnChallenges.map((q, qIdx) => {
                        const solved = Boolean(wlLearnSolved[q.id]);
                        const wrong = Boolean(wlLearnWrong[q.id]);
                        const filled = wlLearnFilled[q.id];
                        const isReExpanded = Boolean(wlReExpanded[q.id]);
                        const isExpanded = wlLearnFocusQ === qIdx || isReExpanded;
                        const isSpeakingThis = speakingKey === `wl-learn-${q.id}` || speakingKey === `wl-q-${q.id}`;

                        // State A: Completed & Collapsed (收起态：完整英文句高亮答案 + 右侧朗读喇叭，点击重新展开)
                        if (solved && !isExpanded) {
                          return (
                            <div
                              key={q.id}
                              role="button"
                              tabIndex={0}
                              onClick={() =>
                                setWlReExpanded((prev) => ({ ...prev, [q.id]: true }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setWlReExpanded((prev) => ({ ...prev, [q.id]: true }));
                                }
                              }}
                              className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 transition cursor-pointer ${
                                isLight
                                  ? 'border-emerald-200/80 bg-white/95 hover:border-emerald-300 shadow-2xs'
                                  : 'border-emerald-500/25 bg-[#0c1a2a]/85 hover:border-emerald-400/45'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                                <div className="min-w-0 flex-1 text-[1.02em] font-semibold leading-relaxed">
                                  {q.blankedTemplate ? (
                                    (() => {
                                      const parts = q.blankedTemplate.split('___');
                                      return (
                                        <>
                                          <span>
                                            {renderClickableSentence(
                                              parts[0],
                                              q.originalExampleCn,
                                              q.originalExampleEn,
                                              true
                                            )}
                                          </span>
                                          <span
                                            role="button"
                                            tabIndex={-1}
                                            title="点击查词与发音"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              void handleLookupWord(
                                                filled || q.matchedSurface,
                                                q.originalExampleEn,
                                                q.originalExampleCn
                                              );
                                            }}
                                            className={`mx-1 inline-flex rounded-md px-1.5 py-0.5 font-extrabold ${
                                              isLight
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : 'bg-emerald-500/20 text-emerald-300'
                                            }`}
                                          >
                                            {filled || q.matchedSurface}
                                          </span>
                                          <span>
                                            {renderClickableSentence(
                                              parts.slice(1).join('___'),
                                              q.originalExampleCn,
                                              q.originalExampleEn,
                                              true
                                            )}
                                          </span>
                                        </>
                                      );
                                    })()
                                  ) : (
                                    <span>
                                      <span className="font-extrabold text-emerald-500 mr-2">
                                        {q.answerWord}
                                      </span>
                                      <span className="text-slate-400 text-sm">{q.promptCn}</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleSpeak(
                                    `wl-q-${q.id}`,
                                    q.originalExampleEn || q.answerWord
                                  );
                                }}
                                title="朗读整句"
                                aria-label="朗读整句"
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
                                  isSpeakingThis
                                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300 animate-pulse'
                                    : isLight
                                      ? 'border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600'
                                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-cyan-400/50 hover:bg-cyan-500/15 hover:text-cyan-300'
                                }`}
                              >
                                <Volume2 className="h-4 w-4" />
                              </button>
                            </div>
                          );
                        }

                        // State B: Unstarted & Folded (折叠态：紧凑显示 第 N 句 · 待完成)
                        if (!solved && !isExpanded) {
                          return (
                            <button
                              key={q.id}
                              type="button"
                              onClick={() => setWlLearnFocusQ(qIdx)}
                              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition cursor-pointer ${
                                isLight
                                  ? 'border-slate-200/80 bg-white/70 text-slate-400 hover:border-blue-200 hover:text-slate-600'
                                  : 'border-white/8 bg-white/[0.03] text-slate-500 hover:border-white/15 hover:text-slate-300'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <span
                                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                                    isLight
                                      ? 'bg-slate-100 text-slate-400'
                                      : 'bg-white/6 text-slate-500'
                                  }`}
                                >
                                  {qIdx + 1}
                                </span>
                                <span className="text-xs sm:text-sm font-semibold">
                                  第 {qIdx + 1} 句 · 待完成
                                </span>
                              </div>
                              <ChevronDown className="h-4 w-4 opacity-50" />
                            </button>
                          );
                        }

                        // State C: Expanded (当前聚焦句 或 已完成展开复盘) — strictly 3 layers matching GrammarConfusionRoom!
                        const showExpHere =
                          wlPrefs.showExplanation ||
                          Boolean(wlRevealedExp[q.id]) ||
                          solved ||
                          wrong;
                        const expBodyText = q.blankedTemplate
                          ? q.explanationCn || q.promptCn
                          : q.explanationEn || q.explanationCn || q.promptCn;

                        return (
                          <div
                            key={q.id}
                            onClick={() => {
                              if (!solved) setWlLearnFocusQ(qIdx);
                            }}
                            className={`rounded-2xl border-2 p-5 sm:p-6 transition-all select-text ${
                              solved
                                ? isLight
                                  ? 'border-emerald-300 bg-white shadow-md shadow-emerald-500/5'
                                  : 'border-emerald-400/50 bg-[#0d1c30] shadow-xl shadow-emerald-500/10'
                                : wrong
                                  ? isLight
                                    ? 'border-rose-300 bg-white shadow-md shadow-rose-500/10'
                                    : 'border-rose-500/50 bg-[#181326] shadow-xl shadow-rose-500/10'
                                  : isLight
                                    ? 'border-blue-500/70 bg-white shadow-md shadow-blue-500/10'
                                    : 'border-cyan-400/50 bg-[#0d1930] shadow-xl shadow-cyan-500/10'
                            }`}
                          >
                            {/* Layer 1: English Sentence (blanked, clickable words) + right speaker/collapse */}
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <span
                                  className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                                    solved
                                      ? 'bg-emerald-500 text-white'
                                      : isLight
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-cyan-400 text-slate-950'
                                  }`}
                                >
                                  {solved ? <Check className="h-3.5 w-3.5" /> : qIdx + 1}
                                </span>

                                <div className="min-w-0 flex-1">
                                  {q.blankedTemplate ? (
                                    <div className="text-[1.12em] font-semibold leading-relaxed">
                                      {(() => {
                                        const parts = q.blankedTemplate.split('___');
                                        const ctxEn = solved ? q.originalExampleEn : q.blankedTemplate;
                                        return (
                                          <>
                                            <span>
                                              {renderClickableSentence(
                                                parts[0],
                                                q.originalExampleCn,
                                                ctxEn,
                                                true
                                              )}
                                            </span>
                                            {solved ? (
                                              <span
                                                role="button"
                                                tabIndex={-1}
                                                title="点击查词与发音"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  void handleLookupWord(
                                                    filled || q.matchedSurface,
                                                    q.originalExampleEn,
                                                    q.originalExampleCn
                                                  );
                                                }}
                                                className={`mx-1 inline-flex rounded-lg border px-2.5 py-0.5 font-extrabold transition cursor-pointer hover:brightness-110 ${
                                                  isLight
                                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                                    : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                                                }`}
                                              >
                                                {filled || q.matchedSurface}
                                              </span>
                                            ) : wrong && filled ? (
                                              <button
                                                key={`w-${wlLearnShake[q.id] || 0}`}
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  setWlLearnFilled((p) => ({ ...p, [q.id]: '' }));
                                                  setWlLearnWrong((p) => ({ ...p, [q.id]: false }));
                                                  setWlLearnFocusQ(qIdx);
                                                }}
                                                className={`mx-1 inline-flex items-center gap-1 rounded-lg border-2 px-2.5 py-0.5 font-extrabold animate-shake cursor-pointer ${
                                                  isLight
                                                    ? 'border-rose-500 bg-rose-50 text-rose-600'
                                                    : 'border-rose-500 bg-rose-500/20 text-rose-300'
                                                }`}
                                              >
                                                <span>{filled}</span>
                                                <X className="h-3.5 w-3.5" />
                                              </button>
                                            ) : (
                                              <span
                                                className={`mx-1 inline-flex min-w-[72px] justify-center rounded-lg border-2 border-dashed px-3 py-0.5 text-sm font-bold ${
                                                  isLight
                                                    ? 'border-blue-400 bg-blue-50/70 text-blue-500'
                                                    : 'border-cyan-400/70 bg-cyan-400/10 text-cyan-300'
                                                }`}
                                              >
                                                ?
                                              </span>
                                            )}
                                            <span>
                                              {renderClickableSentence(
                                                parts.slice(1).join('___'),
                                                q.originalExampleCn,
                                                ctxEn,
                                                true
                                              )}
                                            </span>
                                          </>
                                        );
                                      })()}
                                    </div>
                                  ) : (
                                    <div className="text-[1.05em] font-bold">
                                      请选择对应此释义的单词：
                                      {solved && (
                                        <span
                                          role="button"
                                          tabIndex={-1}
                                          title="点击查词与发音"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            void handleLookupWord(
                                              q.answerWord,
                                              q.originalExampleEn,
                                              q.originalExampleCn
                                            );
                                          }}
                                          className="ml-2 text-emerald-500 font-extrabold cursor-pointer hover:underline"
                                        >
                                          {q.answerWord}
                                        </span>
                                      )}
                                      {wrong && filled && (
                                        <span className="ml-2 text-rose-500 line-through">
                                          {filled}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {solved && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handleSpeak(
                                        `wl-q-${q.id}`,
                                        q.originalExampleEn || q.answerWord
                                      );
                                    }}
                                    title="朗读整句"
                                    aria-label="朗读整句"
                                    className={`flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
                                      isSpeakingThis
                                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300 animate-pulse'
                                        : isLight
                                          ? 'border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600'
                                          : 'border-white/10 bg-white/5 text-slate-300 hover:border-cyan-400/50 hover:bg-cyan-500/15 hover:text-cyan-300'
                                    }`}
                                  >
                                    <Volume2 className="h-4 w-4" />
                                  </button>
                                )}
                                {solved && isReExpanded && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setWlReExpanded((prev) => ({ ...prev, [q.id]: false }));
                                      if (wlLearnFocusQ === qIdx) setWlLearnFocusQ(-1);
                                    }}
                                    title="收起本句"
                                    aria-label="收起本句"
                                    className={`flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
                                      isLight
                                        ? 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                                        : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                                    }`}
                                  >
                                    <ChevronDown className="h-4 w-4 rotate-180" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Layer 2: Chinese Translation (controlled by wlPrefs.showChinese, default ON) */}
                            {q.blankedTemplate
                              ? wlPrefs.showChinese &&
                                q.originalExampleCn && (
                                  <p
                                    className={`mt-3 pl-9 text-sm sm:text-[15px] font-medium ${
                                      isLight ? 'text-slate-600' : 'text-slate-300'
                                    }`}
                                  >
                                    {q.originalExampleCn}
                                  </p>
                                )
                              : q.promptCn && (
                                  <p
                                    className={`mt-3 pl-9 text-sm sm:text-[15px] font-medium ${
                                      isLight ? 'text-slate-600' : 'text-slate-300'
                                    }`}
                                  >
                                    {q.promptCn}
                                  </p>
                                )}

                            {/* Layer 3: Context & Explanation (default hidden; expands on answer right/wrong or manual click — synced with GrammarConfusionRoom!) */}
                            {expBodyText && (
                              <div className="mt-3.5 pl-9">
                                {showExpHere ? (
                                  <div
                                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed animate-fade-up ${
                                      wrong
                                        ? isLight
                                          ? 'border-rose-200 bg-rose-50/70 text-rose-800'
                                          : 'border-rose-500/30 bg-rose-950/35 text-rose-200'
                                        : isLight
                                          ? 'border-blue-100 bg-blue-50/70 text-slate-700'
                                          : 'border-cyan-500/25 bg-cyan-950/35 text-slate-200'
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                                      <Lightbulb
                                        className={`h-3.5 w-3.5 shrink-0 ${
                                          wrong
                                            ? 'text-rose-400'
                                            : isLight
                                              ? 'text-blue-600'
                                              : 'text-cyan-400'
                                        }`}
                                      />
                                      {q.pos && (
                                        <span
                                          className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                                            wrong
                                              ? isLight
                                                ? 'bg-rose-100 text-rose-700'
                                                : 'bg-rose-500/20 text-rose-300'
                                              : isLight
                                                ? 'bg-blue-100 text-blue-700'
                                                : 'bg-cyan-500/20 text-cyan-300'
                                          }`}
                                        >
                                          {q.pos}
                                        </span>
                                      )}
                                      <span
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const picked = extractWordAtClick(e);
                                          if (picked) {
                                            void handleLookupWord(picked, q.originalExampleEn, expBodyText);
                                          }
                                        }}
                                        className="cursor-pointer"
                                      >
                                        {expBodyText}
                                      </span>
                                    </div>

                                    {/* Circular Countdown Ring right after Explanation (auto-disappears at 0) */}
                                    {wlCollapseCountdown && wlCollapseCountdown.qId === q.id && (
                                      <div
                                        title="倒计时结束后自动收起本句"
                                        aria-label={`自动收起倒计时 ${Math.ceil(wlCollapseCountdown.remainingMs / 1000)} 秒`}
                                        className="relative flex h-7 w-7 shrink-0 items-center justify-center"
                                      >
                                        <svg className="h-7 w-7 -rotate-90" viewBox="0 0 28 28">
                                          <circle
                                            cx="14"
                                            cy="14"
                                            r="11"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2.5"
                                            className={isLight ? 'text-blue-200' : 'text-cyan-500/25'}
                                          />
                                          <circle
                                            cx="14"
                                            cy="14"
                                            r="11"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2.5"
                                            strokeLinecap="round"
                                            strokeDasharray={2 * Math.PI * 11}
                                            strokeDashoffset={
                                              2 *
                                              Math.PI *
                                              11 *
                                              (1 -
                                                wlCollapseCountdown.remainingMs /
                                                  wlCollapseCountdown.totalMs)
                                            }
                                            className={isLight ? 'text-blue-600' : 'text-cyan-400'}
                                          />
                                        </svg>
                                        <span
                                          className={`absolute text-[11px] font-extrabold tabular-nums ${
                                            isLight ? 'text-blue-700' : 'text-cyan-300'
                                          }`}
                                        >
                                          {Math.ceil(wlCollapseCountdown.remainingMs / 1000)}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setWlRevealedExp((prev) => ({ ...prev, [q.id]: true }));
                                    }}
                                    className={`inline-flex items-center gap-1.5 text-xs font-medium transition cursor-pointer ${
                                      isLight
                                        ? 'text-slate-400 hover:text-blue-600'
                                        : 'text-slate-500 hover:text-cyan-300'
                                    }`}
                                  >
                                    <Lightbulb className="h-3.5 w-3.5" />
                                    <span>点击查看语境与解析</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </section>

                    {/* Verbatim Left/Right JSON Cards (Word comparison preserved on completion!) */}
                    {activeLearnAllSolved && wlShowFullDetails && (
                      <div className="space-y-4 pt-2 pb-6 animate-fade-up">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          {activeLearnGroup.words.map((w) => renderVerbatimWordCard(w, false))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  /* Case 2: Standalone Word — Active Recall Flashcard Learning */
                  (() => {
                    const w = activeLearnGroup.words[0];
                    if (!w) return null;
                    const firstEx = w.definitions.find((d) => d.example_en)?.example_en;
                    return (
                      <div className="space-y-5">
                        <div
                          className={`rounded-2xl border p-6 sm:p-8 text-center space-y-4 ${
                            isLight
                              ? 'border-slate-200 bg-white shadow-xs'
                              : 'border-white/10 bg-[#0d1930]/90 shadow-xl shadow-black/20'
                          }`}
                        >
                          <div className="flex items-center justify-center gap-3">
                            <h2
                              role="button"
                              tabIndex={-1}
                              title="点击查词与发音"
                              onClick={() =>
                                void handleLookupWord(
                                  w.word,
                                  firstEx || '',
                                  wlStandaloneRevealed ? w.concise_definition || '' : ''
                                )
                              }
                              className={`rounded-xl px-2 py-0.5 text-3xl sm:text-4xl font-extrabold tracking-tight transition cursor-pointer ${
                                isLight
                                  ? 'hover:bg-blue-50 hover:text-blue-700'
                                  : 'hover:bg-cyan-500/15 hover:text-cyan-300'
                              }`}
                            >
                              {w.word}
                            </h2>
                            <button
                              type="button"
                              onClick={() => void handleSpeak(`wl-sa-${w.id}`, w.word)}
                              title="朗读单词"
                              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer ${
                                isLight
                                  ? 'border-slate-200 bg-slate-50 text-slate-600 hover:text-blue-600'
                                  : 'border-white/10 bg-white/5 text-slate-200 hover:text-cyan-300'
                              }`}
                            >
                              <Volume2 className="h-5 w-5" />
                            </button>
                          </div>
                          {w.pronunciation && (
                            <div className="font-mono text-sm text-slate-400">
                              /{w.pronunciation}/
                            </div>
                          )}
                          {!wlStandaloneRevealed && firstEx && (
                            <p
                              className={`mx-auto max-w-xl text-[0.95em] italic ${
                                isLight ? 'text-slate-500' : 'text-slate-400'
                              }`}
                            >
                              “{renderClickableSentence(firstEx, '', firstEx, true)}”
                            </p>
                          )}

                          {!wlStandaloneRevealed && (
                            <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setWlStandaloneRevealed(true);
                                  void handleSpeak(`wl-sa-${w.id}`, w.word);
                                }}
                                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-blue-500 transition cursor-pointer"
                              >
                                <Eye className="h-4 w-4" />
                                <span>查看完整释义与辨析</span>
                                <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono">
                                  Space
                                </span>
                              </button>
                            </div>
                          )}
                        </div>

                        {wlStandaloneRevealed && (
                          <div className="pb-6 animate-fade-up">{renderVerbatimWordCard(w, false)}</div>
                        )}
                      </div>
                    );
                  })()
                )}
              </>
            )}
          </div>
        )}

        {/* ==================== LAYOUT 2B: WORDLINK 50-GROUP READING MODE ==================== */}
        {activeKind === 'wordlink' && mode === 'read' && (
          <div className="mx-auto max-w-4xl space-y-5 pb-12">
            {/* Chapter Title */}
            <div className="text-center space-y-1.5">
              <h1 className="text-[1.6em] font-extrabold tracking-tight">
                {wlChapter?.title || currentNavChapter?.title || deck.title}
              </h1>
              <p className={`text-[0.86em] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {wlChapter?.subtitle || currentNavChapter?.subtitle}
              </p>
            </div>

            {/* Utility Bar */}
            <div
              className={`rounded-2xl border p-4 space-y-3 ${
                isLight
                  ? 'border-slate-200 bg-white shadow-xs'
                  : 'border-white/10 bg-[#0d1930]/90'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', `全部 (${wlChapter?.groupCount || 0} 组)`],
                      ['paired', `形近搭子 (${wlChapter?.pairedCount || 0})`],
                      ['standalone', `独立词条 (${wlChapter?.standaloneCount || 0})`],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setWlFilterMode(k)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                        wlFilterMode === k
                          ? 'bg-blue-600 text-white'
                          : isLight
                            ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            : 'bg-white/8 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const n = Number(wlJumpInput);
                    if (Number.isFinite(n) && n >= 1 && n <= navChapters.length) {
                      switchChapterByIndex(n - 1);
                      setWlJumpInput('');
                    }
                  }}
                  className="flex items-center gap-1.5 text-xs"
                >
                  <span className="text-slate-400">跳至第</span>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, navChapters.length)}
                    value={wlJumpInput}
                    onChange={(e) => setWlJumpInput(e.target.value)}
                    placeholder={String(chapterIndex + 1)}
                    className={`w-14 rounded-lg border px-2 py-1 text-center text-xs font-bold outline-none ${
                      isLight
                        ? 'border-slate-200 bg-slate-50 text-slate-800 focus:border-blue-500'
                        : 'border-white/15 bg-white/5 text-white focus:border-cyan-400'
                    }`}
                  />
                  <span className="text-slate-400">章</span>
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
                  >
                    跳转
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={wlLocalFilter}
                    onChange={(e) => setWlLocalFilter(e.target.value)}
                    placeholder="筛选本章内的单词或中文释义..."
                    className={`w-full rounded-xl border pl-8 pr-3 py-1.5 text-xs outline-none ${
                      isLight
                        ? 'border-slate-200 bg-slate-50 text-slate-800 focus:border-blue-500 focus:bg-white'
                        : 'border-white/10 bg-white/5 text-slate-100 focus:border-cyan-400'
                    }`}
                  />
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-cyan-400" />
                  <input
                    type="text"
                    value={wlGlobalSearch}
                    onChange={(e) => setWlGlobalSearch(e.target.value)}
                    placeholder="全库 25,308 词秒查直达对应章节..."
                    className={`w-full rounded-xl border pl-8 pr-3 py-1.5 text-xs outline-none ${
                      isLight
                        ? 'border-blue-200 bg-blue-50/40 text-slate-800 focus:border-blue-500 focus:bg-white'
                        : 'border-cyan-500/25 bg-cyan-950/20 text-slate-100 focus:border-cyan-400'
                    }`}
                  />
                </div>
              </div>

              {wlGlobalSearch.trim() && wlGlobalMatches.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {wlGlobalMatches.map(([word, chOrder]) => (
                    <button
                      key={`${word}-${chOrder}`}
                      type="button"
                      onClick={() => {
                        setWlHighlightWord(word);
                        setWlGlobalSearch('');
                        setWlFilterMode('all');
                        setChapterId(`wl-ch-${String(chOrder).padStart(3, '0')}`);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition cursor-pointer ${
                        isLight
                          ? 'border-blue-200 bg-white text-slate-800 hover:bg-blue-50'
                          : 'border-cyan-500/30 bg-white/5 text-slate-100 hover:bg-cyan-500/15'
                      }`}
                    >
                      <span>{word}</span>
                      <span className="text-[10px] text-blue-500 font-bold">第 {chOrder} 章</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {wlLoading || !wlChapter ? (
              <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                正在加载本章 50 组完整 JSON 释义...
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {filteredWlGroups.map((grp) => (
                    <section
                      key={grp.id}
                      className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
                        isLight
                          ? 'border-slate-200 bg-white shadow-xs'
                          : 'border-white/10 bg-[#0d1930]/90 shadow-lg shadow-black/20'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/15">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="flex h-6 min-w-6 items-center justify-center rounded-lg bg-blue-600 px-1.5 font-mono text-[11px] font-extrabold text-white">
                            {String(grp.orderIndex).padStart(2, '0')}
                          </span>
                          <h2 className="text-[1.12em] font-extrabold tracking-tight">
                            {grp.words.map((w, wIdx) => (
                              <React.Fragment key={`${w.id}-${wIdx}`}>
                                <span
                                  role="button"
                                  tabIndex={-1}
                                  title="点击查词与发音"
                                  onClick={() =>
                                    void handleLookupWord(
                                      w.word,
                                      w.definitions[0]?.example_en || '',
                                      w.concise_definition || ''
                                    )
                                  }
                                  className={`rounded px-1 -mx-1 transition cursor-pointer ${
                                    isLight
                                      ? 'text-blue-700 hover:bg-blue-100'
                                      : 'text-cyan-300 hover:bg-cyan-500/20'
                                  }`}
                                >
                                  {w.word}
                                </span>
                                {wIdx < grp.words.length - 1 && (
                                  <span className="mx-2 text-xs font-bold uppercase text-slate-400">
                                    vs
                                  </span>
                                )}
                              </React.Fragment>
                            ))}
                          </h2>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setWlLearnGroupIdx(grp.orderIndex - 1);
                              handleSwitchMode('learn');
                            }}
                            title="直接进入本组互动学习"
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                              isLight
                                ? 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                                : 'bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
                            }`}
                          >
                            <GraduationCap className="h-3 w-3" />
                            测验本组
                          </button>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              grp.isPaired
                                ? isLight
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : isLight
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-white/8 text-slate-300'
                            }`}
                          >
                            {grp.isPaired && <Link2 className="h-3 w-3" />}
                            {grp.isPaired ? `形近搭子 · ${grp.words.length} 词对比` : '独立词条'}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`grid gap-4 ${
                          grp.words.length === 2 ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
                        }`}
                      >
                        {grp.words.map((w) =>
                          renderVerbatimWordCard(w, wlHighlightWord === w.word.toLowerCase())
                        )}
                      </div>
                    </section>
                  ))}
                </div>

                {/* Chapter Footer Nav & Mark Read */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    disabled={chapterIndex <= 0}
                    onClick={() => switchChapterByIndex(chapterIndex - 1)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold transition disabled:opacity-35 cursor-pointer ${
                      isLight
                        ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    上一章
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleMarkUnitRead(wlChapter.id, wlChapter.id, 0)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold transition cursor-pointer ${
                      isCurrentChapterRead
                        ? isLight
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-blue-600 text-white hover:bg-blue-500'
                    }`}
                  >
                    {isCurrentChapterRead ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    <span>{isCurrentChapterRead ? '本章已读掌握' : '标记本章已读'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={chapterIndex >= navChapters.length - 1}
                    onClick={() => switchChapterByIndex(chapterIndex + 1)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition disabled:opacity-35 cursor-pointer ${
                      chapterIndex < navChapters.length - 1
                        ? 'bg-blue-600 text-white hover:bg-blue-500'
                        : isLight
                          ? 'border border-slate-200 bg-white text-slate-400'
                          : 'border border-white/10 bg-white/5 text-slate-500'
                    }`}
                  >
                    下一章
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ==================== LAYOUT 3: STANDARD & AI-ADDED STRUCTURED READING SECTIONS ==================== */}
        {activeKind === 'sections' && standardChapter && (
          <div className="mx-auto max-w-3xl space-y-6 pb-10">
            <div className="text-center space-y-1.5">
              <h1 className="text-[1.6em] font-extrabold tracking-tight">
                {standardChapter.title}
              </h1>
              {standardChapter.subtitle && (
                <p className={`text-[0.86em] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  {standardChapter.subtitle}
                </p>
              )}
            </div>

            {sections.map((sec, idx) => {
              const isRead = Boolean(progressMap[sec.id]?.isCompleted);
              return (
                <article
                  key={sec.id}
                  className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${
                    isLight
                      ? 'border-slate-200 bg-white shadow-xs'
                      : 'border-white/10 bg-[#0d1930]/90 shadow-lg shadow-black/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-xs font-extrabold text-white">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <h2 className="text-[1.15em] font-extrabold">{sec.title}</h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleMarkUnitRead(standardChapter.id, sec.id, 0)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        isRead
                          ? isLight
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-blue-600 text-white hover:bg-blue-500'
                      }`}
                    >
                      {isRead ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      <span>{isRead ? '已读掌握' : '标记已读'}</span>
                    </button>
                  </div>

                  {sec.formula && (
                    <div
                      className={`text-[0.95em] font-bold leading-relaxed ${
                        isLight ? 'text-amber-700' : 'text-amber-300'
                      }`}
                    >
                      {sec.formula}
                    </div>
                  )}

                  {sec.summary && (
                    <p
                      className={`text-[0.95em] leading-relaxed ${
                        isLight ? 'text-slate-600' : 'text-slate-300'
                      }`}
                    >
                      {sec.summary}
                    </p>
                  )}

                  {sec.keyPoints.length > 0 && (
                    <ul className="space-y-1.5">
                      {sec.keyPoints.map((kp, kIdx) => (
                        <li
                          key={kIdx}
                          className={`flex items-start gap-2 text-[0.9em] ${
                            isLight ? 'text-slate-700' : 'text-slate-200'
                          }`}
                        >
                          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                          <span>{kp}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {sec.examples.length > 0 && (
                    <div className="space-y-2.5 pt-1">
                      {sec.examples.map((ex, eIdx) => {
                        const sKey = `${sec.id}-ex-${eIdx}`;
                        return (
                          <div
                            key={sKey}
                            className={`flex items-start justify-between gap-3 rounded-xl p-3.5 ${
                              isLight ? 'bg-slate-50' : 'bg-white/[0.04]'
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="text-[1.02em] font-semibold leading-relaxed">
                                {renderClickableSentence(ex.en, ex.cn)}
                              </div>
                              {ex.cn && (
                                <div
                                  className={`text-[0.88em] ${
                                    isLight ? 'text-slate-500' : 'text-slate-400'
                                  }`}
                                >
                                  {ex.cn}
                                </div>
                              )}
                              {ex.note && (
                                <div
                                  className={`text-[0.82em] font-medium ${
                                    isLight ? 'text-blue-600' : 'text-cyan-300/90'
                                  }`}
                                >
                                  {ex.note}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleSpeak(sKey, ex.en)}
                              title="朗读例句"
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition cursor-pointer ${
                                speakingKey === sKey
                                  ? 'bg-cyan-500/20 text-cyan-300 animate-pulse'
                                  : isLight
                                    ? 'bg-white text-slate-600 hover:text-blue-600'
                                    : 'bg-white/8 text-slate-300 hover:text-cyan-300'
                              }`}
                            >
                              <Volume2 className="h-4 w-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {sec.pitfall && (
                    <div
                      className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-[0.86em] leading-relaxed ${
                        isLight
                          ? 'bg-rose-50 text-rose-800'
                          : 'bg-rose-500/12 text-rose-200'
                      }`}
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                      <span>
                        <strong>易错警示：</strong>
                        {sec.pitfall}
                      </span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Fixed Bottom Bar for WordLink Learn Mode: Word Bank while answering, TRANSPARENT Floating Action Bar once solved! */}
      {activeKind === 'wordlink' &&
        mode === 'learn' &&
        activeLearnGroup &&
        wlChapter &&
        (activeLearnGroup.isPaired || wlStandaloneRevealed) &&
        (activeLearnGroup.isPaired && !activeLearnAllSolved ? (
          <footer
            className={`relative z-30 shrink-0 border-t px-4 py-3.5 backdrop-blur-md ${
              isLight ? 'border-slate-200 bg-white/95' : 'border-white/10 bg-[#0b1529]/92'
            }`}
          >
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              {activeLearnGroup.words.map((w, idx) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => handleWlPickOption(w.word)}
                  className={`group relative inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-sm sm:text-base font-extrabold transition cursor-pointer ${
                    isLight
                      ? 'border-slate-200 bg-white text-slate-800 shadow-xs hover:-translate-y-0.5 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 active:translate-y-0'
                      : 'border-white/15 bg-white/[0.07] text-slate-100 shadow-md hover:-translate-y-0.5 hover:border-cyan-400/70 hover:bg-cyan-500/18 hover:text-cyan-200 active:translate-y-0'
                  }`}
                >
                  {settings.showShortcutHints && (
                    <span
                      className={`hidden sm:inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-mono font-bold ${
                        isLight
                          ? 'bg-slate-100 text-slate-400 group-hover:bg-blue-100 group-hover:text-blue-600'
                          : 'bg-white/8 text-slate-400 group-hover:bg-cyan-500/20 group-hover:text-cyan-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  )}
                  <span>{w.word}</span>
                </button>
              ))}
            </div>
          </footer>
        ) : (
          <footer
            className={`relative z-20 shrink-0 border-t px-3 sm:px-6 py-2.5 sm:py-3.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-md flex justify-center ${
              isLight ? 'border-slate-200 bg-white/95' : 'border-white/10 bg-[#0b1529]/92'
            }`}
          >
            {activeLearnGroup.isPaired && activeLearnAllSolved ? (
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={handleWlGoNextGroup}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 hover:bg-blue-500 transition cursor-pointer"
                >
                  <span>
                    {wlLearnGroupIdx < effectiveLearnGroups.length - 1
                      ? '恭喜通关，下一组'
                      : chapterIndex < navChapters.length - 1
                        ? '恭喜通关，继续下一章'
                        : '恭喜通关，返回课程'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                  <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono">
                    Enter
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setWlShowFullDetails((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold shadow-lg backdrop-blur-md transition cursor-pointer ${
                    isLight
                      ? 'border-slate-200/90 bg-white/90 text-slate-700 hover:bg-white'
                      : 'border-white/15 bg-[#0d1930]/85 text-slate-200 hover:bg-[#132240]'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  {wlShowFullDetails ? '收起完整 JSON 详解' : '展开完整 JSON 详解'}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={handleWlDeferStandalone}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold shadow-lg backdrop-blur-md transition cursor-pointer ${
                    isLight
                      ? 'border-amber-300 bg-amber-50/95 text-amber-800 hover:bg-amber-100'
                      : 'border-amber-400/40 bg-[#1f160c]/90 text-amber-300 hover:bg-amber-500/20'
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>不认识，稍后重练</span>
                </button>

                {(() => {
                  const standaloneWord = activeLearnGroup.words[0];
                  const isSaved = standaloneWord
                    ? Boolean(wlSavedVocabMap[standaloneWord.word.toLowerCase()])
                    : false;
                  return (
                    <button
                      type="button"
                      disabled={wlSavingVocab || isSaved}
                      onClick={() => void handleWlSaveStandaloneVocab()}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold shadow-lg backdrop-blur-md transition cursor-pointer disabled:opacity-75 ${
                        isSaved
                          ? isLight
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : 'border-emerald-400/40 bg-emerald-500/20 text-emerald-300'
                          : isLight
                            ? 'border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-50'
                            : 'border-white/15 bg-[#0d1930]/90 text-slate-200 hover:bg-[#132240]'
                      }`}
                    >
                      {isSaved ? (
                        <BookmarkCheck className="h-4 w-4" />
                      ) : (
                        <Bookmark className="h-4 w-4" />
                      )}
                      <span>{isSaved ? '已收藏生词' : '收藏生词'}</span>
                    </button>
                  );
                })()}

                <button
                  type="button"
                  onClick={() => {
                    void handleMarkUnitRead(wlChapter.id, activeLearnGroup.id, 0);
                    handleWlGoNextGroup();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 sm:px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-emerald-600/30 hover:bg-emerald-500 transition cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  <span>
                    {wlLearnGroupIdx < effectiveLearnGroups.length - 1
                      ? '掌握，下一组'
                      : chapterIndex < navChapters.length - 1
                        ? '掌握，继续下一章'
                        : '掌握，返回课程'}
                  </span>
                  <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono">
                    Enter
                  </span>
                </button>
              </div>
            )}
          </footer>
        ))}

      {/* Reader Typography Modal (Portal + VisualViewport Aligned) */}
      <RoomModalShell
        open={typoOpen}
        onClose={() => setTypoOpen(false)}
        title="阅读排版设置"
        icon={<Type className="h-4 w-4 text-blue-500" />}
        roomBadge="GrammarReadingRoom（词典与攻略阅读房）"
        isLight={isLight}
        closeOnBackdrop
        closeAriaLabel="关闭排版设置"
        headerExtra={
          <button
            type="button"
            onClick={() => updateTypo(DEFAULT_TYPO)}
            title="恢复默认排版"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-100/10 hover:text-blue-500 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            重置
          </button>
        }
      >
        <div className="space-y-4">
          {/* Font Size Controls */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold">字体大小</span>
              <span className="font-mono font-bold text-blue-500">{typo.fontSize}px</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateTypo({ fontSize: typo.fontSize - 1 })}
                disabled={typo.fontSize <= 12}
                aria-label="减小字号"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border disabled:opacity-35 cursor-pointer ${
                  isLight
                    ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min={12}
                max={26}
                step={1}
                aria-label="字体大小滑块"
                value={typo.fontSize}
                onChange={(e) => updateTypo({ fontSize: Number(e.target.value) })}
                className="flex-1 accent-blue-600 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => updateTypo({ fontSize: typo.fontSize + 1 })}
                disabled={typo.fontSize >= 26}
                aria-label="增大字号"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border disabled:opacity-35 cursor-pointer ${
                  isLight
                    ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {FONT_SIZE_PRESETS.map((p) => (
                <button
                  key={p.size}
                  type="button"
                  onClick={() => updateTypo({ fontSize: p.size })}
                  className={`rounded-lg py-1 text-[11px] font-bold transition cursor-pointer ${
                    typo.fontSize === p.size
                      ? 'bg-blue-600 text-white'
                      : isLight
                        ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        : 'bg-white/6 text-slate-300 hover:bg-white/12'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font Family Controls */}
          <div className="space-y-2">
            <div className="text-xs font-bold">阅读字体</div>
            <div className="grid grid-cols-2 gap-1.5">
              {READER_FONT_OPTIONS.map((opt) => {
                const active = typo.fontFamily === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateTypo({ fontFamily: opt.id })}
                    style={{ fontFamily: opt.stack }}
                    className={`flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition cursor-pointer ${
                      active
                        ? 'border-blue-500 bg-blue-600/12 text-blue-600 ring-1 ring-blue-500/30'
                        : isLight
                          ? 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-blue-300'
                          : 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-white/25'
                    }`}
                  >
                    <span className="text-xs font-bold">{opt.label}</span>
                    <span className="text-[10px] opacity-65">{opt.sample}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </RoomModalShell>

      {/* Room Settings Modal (Portal + VisualViewport Aligned + Room ID Badge) */}
      <RoomModalShell
        open={wlSettingsOpen}
        onClose={() => setWlSettingsOpen(false)}
        title={activeKind === 'wordlink' ? '形近搭子学习设置' : '阅读室设置'}
        icon={<Settings className="h-4 w-4 text-blue-500" />}
        roomBadge="GrammarReadingRoom（词典与攻略阅读房）"
        isLight={isLight}
        closeAriaLabel="关闭设置"
        footer={
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setWlSettingsOpen(false)}
              className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-500 transition cursor-pointer"
            >
              完成
            </button>
          </div>
        }
      >
        <div className="space-y-2.5">
          {activeKind === 'wordlink' && (
            <>
              {(
                [
                  {
                    key: 'showWordSummary',
                    label: '显示词义解读',
                    desc: '关闭后顶部词义解读收起为“点击查看词义解读”',
                  },
                  {
                    key: 'showChinese',
                    label: '显示句子中文',
                    desc: '展开句下方是否默认显示中文释义',
                  },
                  {
                    key: 'showExplanation',
                    label: '显示语境与解析',
                    desc: '默认隐藏，答对/答错或手动点击后展开',
                  },
                  {
                    key: 'autoPlayOnCorrect',
                    label: '完成后自动朗读',
                    desc: '每答对一句自动朗读完整英文句子',
                  },
                  {
                    key: 'autoCollapseCompleted',
                    label: '完成句子自动收起',
                    desc: '默认不收起；开启后语音播完按等待时间倒计时收起',
                  },
                ] as const
              ).map((item) => {
                const checked = wlPrefs[item.key];
                return (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-4 rounded-xl border px-3.5 py-2.5 ${
                      isLight
                        ? 'border-slate-100 bg-slate-50/80'
                        : 'border-white/8 bg-white/[0.04]'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold">{item.label}</div>
                      <div className="text-[11px] text-slate-400">{item.desc}</div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      aria-label={item.label}
                      onClick={() => updateWlPref(item.key, !checked)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                        checked
                          ? 'bg-blue-600'
                          : isLight
                            ? 'bg-slate-300'
                            : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
                          checked ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}

              {/* 下一句等待时间（联动「完成句子自动收起」） */}
              <div
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                  !wlPrefs.autoCollapseCompleted
                    ? isLight
                      ? 'border-slate-100 bg-slate-100/80 text-slate-400'
                      : 'border-white/5 bg-white/[0.02] text-slate-500'
                    : isLight
                      ? 'border-slate-100 bg-slate-50/80'
                      : 'border-white/8 bg-white/[0.04]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold">下一句等待时间</span>
                    {!wlPrefs.autoCollapseCompleted && (
                      <span
                        className="group/tip relative inline-flex items-center"
                        title="此功能需要打开自动收起"
                      >
                        <AlertCircle className="h-3.5 w-3.5 text-amber-400 cursor-help" />
                        <span className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover/tip:opacity-100 border border-white/10">
                          此功能需要打开自动收起
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    语音播放完后倒计时几秒自动收起（默认 2 秒）
                  </div>
                </div>
                <div
                  className={`flex items-center gap-1 shrink-0 ${
                    !wlPrefs.autoCollapseCompleted ? 'opacity-45 pointer-events-none' : ''
                  }`}
                >
                  {[1, 2, 3, 5].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={!wlPrefs.autoCollapseCompleted}
                      onClick={() => updateWlPref('nextSentenceWaitSec', sec)}
                      className={`rounded-lg px-2 py-1 text-xs font-bold transition ${
                        wlPrefs.nextSentenceWaitSec === sec
                          ? 'bg-blue-600 text-white'
                          : isLight
                            ? 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                            : 'bg-white/8 text-slate-300 hover:bg-white/15'
                      } ${wlPrefs.autoCollapseCompleted ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              {/* 本组完成自动下一组 */}
              <div
                className={`flex items-center justify-between gap-4 rounded-xl border px-3.5 py-2.5 ${
                  isLight
                    ? 'border-slate-100 bg-slate-50/80'
                    : 'border-white/8 bg-white/[0.04]'
                }`}
              >
                <div>
                  <div className="text-sm font-bold">本组完成自动下一组</div>
                  <div className="text-[11px] text-slate-400">
                    完成最后一句并播放完语音后自动切换至下一组
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={wlPrefs.autoNextGroup}
                  aria-label="本组完成自动下一组"
                  onClick={() => updateWlPref('autoNextGroup', !wlPrefs.autoNextGroup)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                    wlPrefs.autoNextGroup
                      ? 'bg-blue-600'
                      : isLight
                        ? 'bg-slate-300'
                        : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
                      wlPrefs.autoNextGroup ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* 无操作弹窗暂停（复用共享控件；阅读/查看模式下置灰禁用并悬浮提示） */}
            </>
          )}
              <IdlePauseSettingControl
                enabled={idleReminderEnabled}
                minutes={idleReminderMinutes}
                isLight={isLight}
                disabledInReadMode={mode === 'read'}
                onToggle={(nextEnabled) => {
                  lastActivityRef.current = Date.now();
                  void onUpdateSettings({ idleReminderEnabled: nextEnabled });
                }}
                onChangeMinutes={(min) => {
                  lastActivityRef.current = Date.now();
                  void onUpdateSettings({ idleReminderMinutes: min });
                }}
              />

              {onOpenVoiceSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setWlSettingsOpen(false);
                    onOpenVoiceSettings();
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold transition cursor-pointer ${
                    isLight
                      ? 'border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100'
                      : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Volume2 className="h-4 w-4" />
                    <span>全局朗读发音与声源配置</span>
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
        </div>
      </RoomModalShell>

      {/* Image Lightbox Modal for PrepEdu Diagrams */}
      {lightboxImg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="relative max-h-[92vh] max-w-[92vw]">
            <button
              type="button"
              onClick={() => setLightboxImg(null)}
              aria-label="关闭大图预览"
              className="absolute -right-2 -top-2 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/90 text-white border border-white/20 hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxImg.src}
              alt={lightboxImg.alt}
              className="max-h-[88vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
            />
          </div>
        </div>
      )}

      <WordDetailPopover
        data={wordPopover}
        accent={settings.accent}
        speed={settings.ttsSpeed}
        isLight={isLight}
        onClose={() => setWordPopover(null)}
      />

      <IdleReminderModal
        open={idlePaused && activeKind === 'wordlink' && mode === 'learn'}
        idleMinutes={idleReminderMinutes}
        isLight={isLight}
        onContinue={() => {
          lastActivityRef.current = Date.now();
          setIdlePaused(false);
        }}
        onExit={() => {
          setIdlePaused(false);
          void handleExit();
        }}
      />
    </div>
  );
};
