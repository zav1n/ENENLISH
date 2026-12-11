import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  Ban,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Keyboard,
  Lightbulb,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  Moon,
  RefreshCw,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  Undo2,
  Volume2,
  X,
} from 'lucide-react';
import { CollapsibleRoomHeader } from '../components/CollapsibleRoomHeader';
import { IdlePauseSettingControl } from '../components/IdlePauseSettingControl';
import { IdleReminderModal } from '../components/IdleReminderModal';
import { RoomModalShell } from '../components/RoomModalShell';
import { TypingKeyboardHands, type KeyFlashEvent } from '../components/TypingKeyboardHands';
import { WordDetailPopover, type WordPopoverData } from '../components/WordDetailPopover';
import { useFullscreen } from '../hooks/useFullscreen';
import { useMobileRoomViewport } from '../hooks/useMobileRoomViewport';
import { api } from '../lib/api';
import { formatPlatformShortcut, formatTimer } from '../lib/format';
import { soundEngine } from '../lib/sound';
import {
  getUnifiedUsUkVoiceList,
  playSpeechText,
  prefetchSpeech,
  resolvePreferredVoiceForAccent,
  stopCurrentSpeech,
  warmActiveTtsIfNeeded,
} from '../lib/speech';
import type { AppSettingsData, VocabPlanSummary, WordbookEntry } from '../types';

export type VocabStudyMode = 'follow' | 'dictation';
export type VocabStudyPhase = 'new' | 'review';

interface VocabLearnPrefs {
  mode: VocabStudyMode;
  autoPlay: boolean;
  showLengthHint: boolean;
  typingSfxOn: boolean;
  fireworksOn: boolean;
  wrongRetryCount: 0 | 1 | 2 | 3;
  lightMode: boolean;
  showKeyboardGuide: boolean;
  cardCollapsed: boolean;
}

const PREFS_STORAGE_KEY = 'vocab_learn_room_prefs_v1';

const DEFAULT_PREFS: VocabLearnPrefs = {
  mode: 'follow',
  autoPlay: true,
  showLengthHint: true,
  typingSfxOn: true,
  fireworksOn: true,
  wrongRetryCount: 2,
  lightMode: false,
  showKeyboardGuide: true,
  cardCollapsed: false,
};

function loadPrefs(): VocabLearnPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<VocabLearnPrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(p: VocabLearnPrefs): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore
  }
}

function normalizeCompare(text: string, ignoreApostrophe: boolean): string {
  let s = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (ignoreApostrophe) {
    s = s.replace(/['’\-]/g, '');
  }
  return s;
}

const CARD_GRADIENTS = [
  'from-[#172554] via-[#1e1b4b] to-[#0f172a]',
  'from-[#134e4a] via-[#0f172a] to-[#1e293b]',
  'from-[#312e81] via-[#1e1b4b] to-[#0c1427]',
  'from-[#1e3a5f] via-[#172554] to-[#0f172a]',
  'from-[#3b1d5e] via-[#1e1b4b] to-[#0f172a]',
];

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

interface QueueItem {
  entry: WordbookEntry;
  isRetry?: boolean;
  remainingRetries?: number;
}

interface VocabLearnRoomProps {
  plan: VocabPlanSummary;
  bookFile: string;
  settings: AppSettingsData;
  onUpdateSettings: (patch: Partial<AppSettingsData>) => Promise<void>;
  onOpenVoiceSettings?: () => void;
  onExit: () => void;
}

export const VocabLearnRoom: React.FC<VocabLearnRoomProps> = ({
  plan,
  bookFile,
  settings,
  onUpdateSettings,
  onOpenVoiceSettings,
  onExit,
}) => {
  const [prefs, setPrefs] = useState<VocabLearnPrefs>(loadPrefs);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Queues & phase
  const [allEntries, setAllEntries] = useState<WordbookEntry[]>([]);
  const [learnedSet, setLearnedSet] = useState<Set<string>>(new Set());
  const [ignoredWords, setIgnoredWords] = useState<string[]>([]);
  const [phase, setPhase] = useState<VocabStudyPhase>('new');
  const [newQueue, setNewQueue] = useState<QueueItem[]>([]);
  const [reviewQueue, setReviewQueue] = useState<QueueItem[]>([]);
  const [newDoneCount, setNewDoneCount] = useState(0);
  const [newBatchTarget, setNewBatchTarget] = useState(plan.dailyGoal);
  const [reviewDoneCount, setReviewDoneCount] = useState(0);
  const [reviewBatchTarget, setReviewBatchTarget] = useState(0);

  // Active typing state
  const [followIndex, setFollowIndex] = useState(0);
  const [dictInput, setDictInput] = useState('');
  const [shakeWrong, setShakeWrong] = useState(false);
  const [wordPassedFlash, setWordPassedFlash] = useState(false);
  const [hadMistakeOnCurrent, setHadMistakeOnCurrent] = useState(false);
  const [dictWrongReveal, setDictWrongReveal] = useState(false);
  const [peekAnswer, setPeekAnswer] = useState(false);
  const [lastPressedKey, setLastPressedKey] = useState<KeyFlashEvent | null>(null);

  // Telemetry & idle pause
  const [elapsedSec, setElapsedSec] = useState(0);
  const [idlePaused, setIdlePaused] = useState(false);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wordsStudiedCount, setWordsStudiedCount] = useState(0);

  // UI overlays
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [ignoredModalOpen, setIgnoredModalOpen] = useState(false);
  const [ignoredSearch, setIgnoredSearch] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const {
    isMobile,
    navCollapsed,
    toggleNav,
    handleMainScroll,
    roomStyle,
  } = useMobileRoomViewport();
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [savedWordsMap, setSavedWordsMap] = useState<Record<string, boolean>>({});
  const [savingFavorite, setSavingFavorite] = useState(false);
  const [lookupPopover, setLookupPopover] = useState<WordPopoverData | null>(null);
  const lookupCacheRef = useRef<Map<string, WordPopoverData>>(new Map());

  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const wordStartTimeRef = useRef<number>(Date.now());
  const lastActivityAtRef = useRef<number>(Date.now());
  const savedSnapshotRef = useRef({ words: 0, correct: 0, wrong: 0, sec: 0 });
  const advancingRef = useRef<boolean>(false);
  const toastTimerRef = useRef<number | null>(null);

  const idleReminderEnabled = settings.idleReminderEnabled ?? true;
  const idleReminderMinutes = Math.max(1, settings.idleReminderMinutes || 5);

  const markActivity = useCallback(() => {
    lastActivityAtRef.current = Date.now();
  }, []);

  const updatePref = useCallback(<K extends keyof VocabLearnPrefs>(key: K, val: VocabLearnPrefs[K]) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: val };
      savePrefs(next);
      return next;
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  // Load wordbook + plan progress
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadError('');

    const loadEntries = async (): Promise<WordbookEntry[]> => {
      if (plan.bookId === 'my-vocab') {
        const res = await api.getVocab('my-vocab');
        return res.items.map((it) => ({
          w: it.word,
          us: it.ipaUs || undefined,
          uk: it.ipaUk || undefined,
          pos: it.pos || '',
          cn: it.meaningCn || '',
          tr: [{ p: it.pos || undefined, cn: it.meaningCn }],
          ex: it.exampleEn ? [[it.exampleEn, it.exampleCn || '']] : undefined,
        }));
      }
      return api.getWordbookEntries(bookFile);
    };

    Promise.all([loadEntries(), api.getVocabPlanProgress(plan.id)])
      .then(([entries, prog]) => {
        if (!alive) return;
        setAllEntries(entries);
        const learned = new Set(prog.progress.map((p) => p.word.toLowerCase()));
        setLearnedSet(learned);
        const ignoredList = prog.ignoredWords || [];
        const ignoredSet = new Set(ignoredList.map((w) => w.toLowerCase()));
        setIgnoredWords(ignoredList);

        const todayNewCount = prog.todayNewWords.length;
        const remainingForToday = Math.max(0, plan.dailyGoal - todayNewCount);

        const unlearned = entries.filter(
          (e) => !learned.has(e.w.toLowerCase()) && !ignoredSet.has(e.w.toLowerCase())
        );
        const batchSize = remainingForToday > 0 ? remainingForToday : plan.dailyGoal;
        const initialNew = unlearned.slice(0, batchSize).map((entry) => ({ entry }));

        // Build due review queue from earlier due words + mistyped words (excluding ignored)
        const dueSet = new Set(prog.dueReviewWords.map((w) => w.toLowerCase()));
        const dueEntries = entries.filter(
          (e) => dueSet.has(e.w.toLowerCase()) && !ignoredSet.has(e.w.toLowerCase())
        );
        const initialReview = dueEntries.map((entry) => ({ entry }));

        setNewQueue(initialNew);
        setNewBatchTarget(Math.max(initialNew.length, remainingForToday > 0 ? plan.dailyGoal : initialNew.length));
        setNewDoneCount(remainingForToday > 0 ? todayNewCount : 0);

        setReviewQueue(initialReview);
        setReviewBatchTarget(initialReview.length);
        setReviewDoneCount(0);

        // If book has no unlearned words left, start directly in review
        if (initialNew.length === 0 && initialReview.length > 0) {
          setPhase('review');
        }
        wordStartTimeRef.current = Date.now();
        lastActivityAtRef.current = Date.now();
      })
      .catch((err) => {
        if (alive) setLoadError(err instanceof Error ? err.message : '加载词书失败');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
      stopCurrentSpeech();
    };
  }, [plan.id, plan.bookId, plan.dailyGoal, bookFile]);

  // Live elapsed timer + Idle Timeout Detection (auto-stops when session finishes & pauses while idle!)
  const isVocabFinished =
    !loading && !loadError && (phase === 'new' ? newQueue.length === 0 : reviewQueue.length === 0);
  useEffect(() => {
    if (isVocabFinished) return undefined;
    const id = window.setInterval(() => {
      if (idlePaused || document.visibilityState === 'hidden') return;
      if (idleReminderEnabled) {
        const idleMs = Date.now() - lastActivityAtRef.current;
        if (idleMs >= idleReminderMinutes * 60 * 1000) {
          setIdlePaused(true);
          return;
        }
      }
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isVocabFinished, idlePaused, idleReminderEnabled, idleReminderMinutes]);

  // Track pointer/touch activity so idle pause only triggers on true inactivity
  useEffect(() => {
    const bump = () => {
      if (!idlePaused) lastActivityAtRef.current = Date.now();
    };
    window.addEventListener('pointerdown', bump, true);
    return () => window.removeEventListener('pointerdown', bump, true);
  }, [idlePaused]);

  const currentQueue = phase === 'new' ? newQueue : reviewQueue;
  const currentItem: QueueItem | null = currentQueue[0] || null;
  const currentWord = currentItem?.entry || null;

  const progressDone = phase === 'new' ? newDoneCount : reviewDoneCount;
  const progressTotal = Math.max(1, phase === 'new' ? newBatchTarget : Math.max(1, reviewBatchTarget));
  const progressPct = Math.min(100, Math.round((progressDone / progressTotal) * 100));

  const accuracy = useMemo(() => {
    const total = correctCount + wrongCount;
    return total > 0 ? Math.round((correctCount / total) * 100) : 100;
  }, [correctCount, wrongCount]);

  // Speak helper
  const playWordAudio = useCallback(
    (text?: string, accentOverride?: 'us' | 'uk') => {
      const target = text || currentWord?.w;
      if (!target) return;
      void playSpeechText(target, {
        accent: accentOverride || settings.accent,
        speed: settings.ttsSpeed,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [currentWord?.w, settings.accent, settings.ttsSpeed]
  );

  const playWordAudioRef = useRef(playWordAudio);
  playWordAudioRef.current = playWordAudio;
  const autoPlayRef = useRef(prefs.autoPlay);
  autoPlayRef.current = prefs.autoPlay;

  // Auto-play pronunciation ONLY when the active word / retry / phase changes
  // (Switching US/UK accent or voice must NOT re-trigger this effect or reset typed letters!)
  useEffect(() => {
    if (!currentWord) return;
    setFollowIndex(0);
    setDictInput('');
    setHadMistakeOnCurrent(false);
    setDictWrongReveal(false);
    setPeekAnswer(false);
    setWordPassedFlash(false);
    advancingRef.current = false;
    wordStartTimeRef.current = Date.now();

    if (autoPlayRef.current) {
      const wordToSpeak = currentWord.w;
      const timer = window.setTimeout(() => {
        playWordAudioRef.current(wordToSpeak);
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [currentWord?.w, currentItem?.isRetry, phase]);

  // Warm up remote TTS & prefetch next 3 words + current example sentence for 0ms playback
  useEffect(() => {
    warmActiveTtsIfNeeded();
    for (let i = 1; i <= 3; i++) {
      const w = currentQueue[i]?.entry.w;
      if (w) prefetchSpeech(w, settings.accent);
    }
    const curExample = currentQueue[0]?.entry.ex?.[0]?.[0];
    if (curExample) {
      prefetchSpeech(curExample, settings.accent);
    }
  }, [currentQueue, settings.accent, settings.preferredUsVoice, settings.preferredUkVoice]);

  // Trigger confetti celebration
  const fireConfetti = useCallback(() => {
    if (!prefs.fireworksOn) return;
    try {
      void confetti({
        particleCount: 28,
        spread: 56,
        origin: { y: 0.62 },
        scalar: 0.85,
        ticks: 90,
      });
    } catch {
      // ignore in headless envs
    }
  }, [prefs.fireworksOn]);

  // Persist delta session on batch completion, pagehide, or exit (no duplicate or lost records)
  const latestMetricsRef = useRef({
    wordsStudiedCount,
    correctCount,
    wrongCount,
    maxCombo,
    elapsedSec,
    mode: prefs.mode,
    phase,
  });
  latestMetricsRef.current = {
    wordsStudiedCount,
    correctCount,
    wrongCount,
    maxCombo,
    elapsedSec,
    mode: prefs.mode,
    phase,
  };

  const persistSessionIfNeeded = useCallback(
    async (keepalive = false) => {
      const cur = latestMetricsRef.current;
      const snap = savedSnapshotRef.current;
      const deltaWords = cur.wordsStudiedCount - snap.words;
      if (deltaWords <= 0) return;

      const deltaCorrect = Math.max(0, cur.correctCount - snap.correct);
      const deltaWrong = Math.max(0, cur.wrongCount - snap.wrong);
      const deltaSec = Math.max(1, cur.elapsedSec - snap.sec);
      const deltaTotal = deltaCorrect + deltaWrong;
      const deltaAccuracy = deltaTotal > 0 ? Math.round((deltaCorrect / deltaTotal) * 100) : 100;

      // Snapshot synchronously BEFORE awaiting to prevent concurrent duplicate writes
      savedSnapshotRef.current = {
        words: cur.wordsStudiedCount,
        correct: cur.correctCount,
        wrong: cur.wrongCount,
        sec: cur.elapsedSec,
      };

      try {
        await api.saveVocabSession(
          {
            planId: plan.id,
            bookId: plan.bookId,
            bookTitle: plan.bookTitle,
            mode: cur.mode,
            phase: cur.phase,
            wordsStudied: deltaWords,
            correctCount: deltaCorrect,
            wrongCount: deltaWrong,
            accuracy: deltaAccuracy,
            maxCombo: cur.maxCombo,
            durationSeconds: deltaSec,
          },
          { keepalive }
        );
      } catch {
        // Restore snapshot on non-keepalive failure so retry on exit works
        if (!keepalive) {
          savedSnapshotRef.current = snap;
        }
      }
    },
    [plan.id, plan.bookId, plan.bookTitle]
  );

  // Auto-persist when a batch finishes (so closing tab after completion never loses the record)
  useEffect(() => {
    if (isVocabFinished && wordsStudiedCount > savedSnapshotRef.current.words) {
      void persistSessionIfNeeded(false);
    }
  }, [isVocabFinished, wordsStudiedCount, persistSessionIfNeeded]);

  // Flush session on tab close / refresh
  useEffect(() => {
    const onPageHide = () => {
      void persistSessionIfNeeded(true);
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [persistSessionIfNeeded]);

  const handleExit = useCallback(async () => {
    stopCurrentSpeech();
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
    await persistSessionIfNeeded(false);
    onExit();
  }, [persistSessionIfNeeded, onExit]);

  // Complete current word & advance queue
  const completeCurrentWord = useCallback(() => {
    if (!currentItem || !currentWord || advancingRef.current) return;
    advancingRef.current = true;

    const durationSec = Math.max(2, Math.round((Date.now() - wordStartTimeRef.current) / 1000));
    const wasClean = !hadMistakeOnCurrent;

    setWordPassedFlash(true);
    if (prefs.typingSfxOn) {
      soundEngine.playSuccess(settings.sfxVolume);
    }
    fireConfetti();

    setCorrectCount((c) => c + 1);
    setWordsStudiedCount((n) => n + 1);
    setCombo((prev) => {
      const next = prev + 1;
      setMaxCombo((m) => Math.max(m, next));
      return next;
    });

    // Record to D1 asynchronously (non-blocking)
    void api
      .recordVocabWordResult(plan.id, {
        word: currentWord.w,
        correct: wasClean,
        isReview: phase === 'review' || Boolean(currentItem.isRetry),
        durationSeconds: durationSec,
      })
      .catch(() => {});

    // Add newly learned word to today's review queue so user can review right after finishing new words!
    if (phase === 'new' && !currentItem.isRetry) {
      setLearnedSet((prev) => {
        const next = new Set(prev);
        next.add(currentWord.w.toLowerCase());
        return next;
      });
      setReviewQueue((prev) => {
        if (prev.some((q) => q.entry.w.toLowerCase() === currentWord.w.toLowerCase())) return prev;
        return [...prev, { entry: currentWord }];
      });
      setReviewBatchTarget((prev) => prev + 1);
    }

    // Re-queue mistyped word per 错题复习次数 setting
    const shouldRequeue =
      (!wasClean && prefs.wrongRetryCount > 0) ||
      (currentItem.isRetry && (currentItem.remainingRetries || 0) > 1);
    const nextRetriesLeft = !wasClean
      ? prefs.wrongRetryCount
      : Math.max(0, (currentItem.remainingRetries || 1) - 1);

    window.setTimeout(() => {
      if (phase === 'new') {
        setNewQueue((prev) => {
          const [, ...rest] = prev;
          if (shouldRequeue && nextRetriesLeft > 0) {
            const insertAt = Math.min(rest.length, 2);
            const copy = [...rest];
            copy.splice(insertAt, 0, {
              entry: currentWord,
              isRetry: true,
              remainingRetries: nextRetriesLeft,
            });
            return copy;
          }
          return rest;
        });
        if (!currentItem.isRetry) {
          setNewDoneCount((c) => c + 1);
        }
      } else {
        setReviewQueue((prev) => {
          const [, ...rest] = prev;
          if (shouldRequeue && nextRetriesLeft > 0) {
            const insertAt = Math.min(rest.length, 2);
            const copy = [...rest];
            copy.splice(insertAt, 0, {
              entry: currentWord,
              isRetry: true,
              remainingRetries: nextRetriesLeft,
            });
            return copy;
          }
          return rest;
        });
        if (!currentItem.isRetry) {
          setReviewDoneCount((c) => c + 1);
        }
      }
    }, 430);
  }, [
    currentItem,
    currentWord,
    hadMistakeOnCurrent,
    prefs.typingSfxOn,
    prefs.wrongRetryCount,
    settings.sfxVolume,
    fireConfetti,
    plan.id,
    phase,
  ]);

  const triggerWrongFeedback = useCallback(() => {
    setShakeWrong(true);
    setHadMistakeOnCurrent(true);
    setCombo(0);
    setWrongCount((w) => w + 1);
    if (prefs.typingSfxOn) {
      soundEngine.playError(settings.sfxVolume);
    }
    window.setTimeout(() => setShakeWrong(false), 380);
  }, [prefs.typingSfxOn, settings.sfxVolume]);

  // Process a single typed character (works for both desktop keydown and mobile input!)
  const handleTypedChar = useCallback(
    (char: string) => {
      if (!currentWord || advancingRef.current || modeModalOpen) return;

      if (prefs.mode === 'follow') {
        const target = currentWord.w;
        let idx = followIndex;
        if (idx >= target.length) return;

        // Optional apostrophe/hyphen skip forgiveness
        let expected = target[idx];
        if (
          settings.ignoreApostrophe &&
          (expected === "'" || expected === '’' || expected === '-') &&
          char !== expected &&
          idx + 1 < target.length &&
          target[idx + 1].toLowerCase() === char.toLowerCase()
        ) {
          idx += 1;
          expected = target[idx];
        }

        if (expected.toLowerCase() === char.toLowerCase()) {
          setLastPressedKey({ char, wrong: false, ts: Date.now() });
          if (prefs.typingSfxOn) {
            soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, char === ' ' ? 'space' : 'char');
          }
          const nextIdx = idx + 1;
          setFollowIndex(nextIdx);
          if (nextIdx >= target.length) {
            completeCurrentWord();
          }
        } else {
          setLastPressedKey({ char, wrong: true, ts: Date.now() });
          triggerWrongFeedback();
        }
      } else {
        // Dictation mode
        setDictWrongReveal(false);
        if (prefs.typingSfxOn) {
          soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, char === ' ' ? 'space' : 'char');
        }
        setDictInput((prev) => {
          const maxLen = Math.max(currentWord.w.length + 6, 32);
          if (prev.length >= maxLen) return prev;
          return prev + char;
        });
      }
    },
    [
      currentWord,
      modeModalOpen,
      prefs.mode,
      prefs.typingSfxOn,
      followIndex,
      settings.ignoreApostrophe,
      settings.typingSfx,
      settings.sfxVolume,
      completeCurrentWord,
      triggerWrongFeedback,
    ]
  );

  // Submit dictation answer on Enter
  const handleDictSubmit = useCallback(() => {
    if (!currentWord || advancingRef.current) return;
    if (prefs.typingSfxOn) {
      soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, 'enter');
    }
    const expected = normalizeCompare(currentWord.w, settings.ignoreApostrophe);
    const actual = normalizeCompare(dictInput, settings.ignoreApostrophe);
    if (actual === expected) {
      completeCurrentWord();
    } else {
      triggerWrongFeedback();
      setDictWrongReveal(true);
      setDictInput('');
      playWordAudio(currentWord.w);
    }
  }, [
    currentWord,
    prefs.typingSfxOn,
    settings.typingSfx,
    settings.sfxVolume,
    settings.ignoreApostrophe,
    dictInput,
    completeCurrentWord,
    triggerWrongFeedback,
    playWordAudio,
  ]);

  // Global keyboard listener (shortcuts + typing)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lookupPopover) {
          setLookupPopover(null);
          return;
        }
        if (modeModalOpen) {
          setModeModalOpen(false);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (ignoredModalOpen) {
          setIgnoredModalOpen(false);
          return;
        }
        if (detailOpen) {
          setDetailOpen(false);
          return;
        }
        return;
      }

      // Block ALL room shortcuts & typing while idle pause or blocking modals are open
      if (idlePaused || modeModalOpen || settingsOpen || ignoredModalOpen || lookupPopover) return;

      const mod = e.metaKey || e.ctrlKey;

      // Shortcuts: Cmd/Ctrl + P (play audio - MUST prevent print!)
      if (mod && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        markActivity();
        playWordAudio();
        return;
      }
      // Cmd/Ctrl + A (peek answer — don't hijack select-all inside inputs or open overlays!)
      if (mod && e.key.toLowerCase() === 'a') {
        const tag = (document.activeElement as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || detailOpen) {
          return;
        }
        e.preventDefault();
        markActivity();
        setPeekAnswer((v) => !v);
        return;
      }
      // Cmd/Ctrl + D (toggle detail drawer)
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        markActivity();
        setDetailOpen((v) => !v);
        return;
      }
      // Cmd/Ctrl + K (toggle virtual keyboard guide)
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        markActivity();
        updatePref('showKeyboardGuide', !prefs.showKeyboardGuide);
        return;
      }

      if (mod || e.altKey) return;
      if (!currentWord) return;
      markActivity();

      // Avoid double handling if hidden mobile input triggered onChange
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        if (e.key === 'Enter' && prefs.mode === 'dictation') {
          e.preventDefault();
          handleDictSubmit();
        }
        return;
      }

      if (e.key === 'Backspace') {
        if (prefs.mode === 'dictation') {
          e.preventDefault();
          setDictInput((prev) => prev.slice(0, -1));
        }
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (prefs.mode === 'dictation') {
          handleDictSubmit();
        } else {
          playWordAudio();
        }
        return;
      }

      if (e.key.length === 1 && /^[a-zA-Z0-9 '\-.,?!()/]$/.test(e.key)) {
        e.preventDefault();
        handleTypedChar(e.key);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    playWordAudio,
    updatePref,
    prefs.showKeyboardGuide,
    prefs.mode,
    idlePaused,
    lookupPopover,
    modeModalOpen,
    settingsOpen,
    ignoredModalOpen,
    detailOpen,
    currentWord,
    markActivity,
    handleDictSubmit,
    handleTypedChar,
  ]);

  // Allow switching freely between 新词 and 复习 anytime (follows SRS review-first best practice!)
  const handleSelectPhase = (nextPhase: VocabStudyPhase) => {
    if (nextPhase === phase) return;
    if (nextPhase === 'review' && reviewQueue.length === 0) {
      showToast('当前暂无待复习单词');
      return;
    }
    markActivity();
    setPhase(nextPhase);
  };

  // Load another fresh batch of new words after finishing today's goal
  const handleLoadExtraBatch = () => {
    const ignoredSet = new Set(ignoredWords.map((w) => w.toLowerCase()));
    const unlearned = allEntries.filter(
      (e) => !learnedSet.has(e.w.toLowerCase()) && !ignoredSet.has(e.w.toLowerCase())
    );
    if (unlearned.length === 0) {
      showToast('🎉 本词书全部有效单词已学完！可以切换复习巩固');
      return;
    }
    const batch = unlearned.slice(0, plan.dailyGoal).map((entry) => ({ entry }));
    setNewQueue(batch);
    setNewDoneCount(0);
    setNewBatchTarget(batch.length);
    setPhase('new');
    markActivity();
  };

  // Ignore current word (persists to D1, removes from study queues forever until restored)
  const handleIgnoreCurrentWord = async () => {
    if (!currentWord) return;
    markActivity();
    const targetWord = currentWord.w;
    const lower = targetWord.toLowerCase();

    const nextIgnored = ignoredWords.some((w) => w.toLowerCase() === lower)
      ? ignoredWords
      : [targetWord, ...ignoredWords];
    setIgnoredWords(nextIgnored);

    const ignoredSet = new Set(nextIgnored.map((w) => w.toLowerCase()));

    setNewQueue((prev) => {
      const filtered = prev.filter((q) => q.entry.w.toLowerCase() !== lower);
      // Pull one fresh unlearned word to keep today's daily batch full if available
      const queuedSet = new Set(filtered.map((q) => q.entry.w.toLowerCase()));
      const replacement = allEntries.find(
        (e) =>
          !learnedSet.has(e.w.toLowerCase()) &&
          !ignoredSet.has(e.w.toLowerCase()) &&
          !queuedSet.has(e.w.toLowerCase())
      );
      return replacement ? [...filtered, { entry: replacement }] : filtered;
    });
    setReviewQueue((prev) => prev.filter((q) => q.entry.w.toLowerCase() !== lower));

    showToast(`已忽略「${targetWord}」，将不再出现在学习中`);
    try {
      await api.setVocabWordIgnored(plan.id, targetWord, true);
    } catch {
      // ignore
    }
  };

  // Restore an ignored word back into active learning
  const handleRestoreIgnoredWord = async (word: string) => {
    markActivity();
    const lower = word.toLowerCase();
    setIgnoredWords((prev) => prev.filter((w) => w.toLowerCase() !== lower));

    const entry = allEntries.find((e) => e.w.toLowerCase() === lower);
    if (entry) {
      setNewQueue((prev) => {
        if (prev.some((q) => q.entry.w.toLowerCase() === lower)) return prev;
        return [...prev, { entry }];
      });
    }
    showToast(`已恢复「${word}」到学习队列`);
    try {
      await api.setVocabWordIgnored(plan.id, word, false);
    } catch {
      // ignore
    }
  };

  // Lookup any clicked word inside the example sentence (IPA, POS, Chinese translation)
  const handleLookupSentenceWord = async (rawToken: string, sentenceEn: string, sentenceCn: string) => {
    markActivity();
    const clean = rawToken.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '');
    if (!clean) return;
    const key = clean.toLowerCase();

    // Instant hit from cache or current wordbook entries
    const cached = lookupCacheRef.current.get(key);
    if (cached) {
      setLookupPopover({ ...cached, sentenceEn, sentenceCn });
      return;
    }

    const localBookHit = allEntries.find((e) => e.w.toLowerCase() === key);
    if (localBookHit) {
      const pop: WordPopoverData = {
        word: localBookHit.w,
        ipa: localBookHit.us ? `/${localBookHit.us}/` : '',
        ipaUk: localBookHit.uk ? `/${localBookHit.uk}/` : '',
        pos: localBookHit.pos || '',
        meaning: localBookHit.cn || '',
        sentenceEn,
        sentenceCn,
      };
      lookupCacheRef.current.set(key, pop);
      setLookupPopover(pop);
      return;
    }

    // Show immediate loading popover and query backend dictionary API
    setLookupPopover({
      word: clean,
      ipa: '',
      pos: '',
      meaning: '',
      loading: true,
      sentenceEn,
      sentenceCn,
    });

    try {
      const res = await api.lookupWord(clean);
      const posList = Array.from(
        new Set(res.definitions.map((d) => d.pos).filter(Boolean))
      ).slice(0, 2);
      const pop: WordPopoverData = {
        word: res.word || clean,
        ipa: res.ipaUs || '',
        ipaUk: res.ipaUk || '',
        pos: posList.join(' / '),
        meaning: res.meaningCn || res.definitions[0]?.en || '暂无释义',
        sentenceEn,
        sentenceCn,
      };
      lookupCacheRef.current.set(key, pop);
      setLookupPopover((cur) => (cur && cur.word.toLowerCase() === key ? pop : cur));
    } catch {
      setLookupPopover((cur) =>
        cur && cur.word.toLowerCase() === key
          ? { ...cur, loading: false, meaning: '查询失败，可点击播放收听发音' }
          : cur
      );
    }
  };

  // Switch accent directly from word card & immediately pronounce
  const handleSelectAccentAndSpeak = (acc: 'us' | 'uk') => {
    markActivity();
    if (settings.accent !== acc) {
      void onUpdateSettings({ accent: acc });
    }
    if (currentWord) {
      playWordAudio(currentWord.w, acc);
    }
  };

  // Save current word to personal vocab book
  const handleSaveToVocab = async () => {
    if (!currentWord || savingFavorite) return;
    markActivity();
    setSavingFavorite(true);
    try {
      await api.saveVocabWord({
        word: currentWord.w,
        ipaUs: currentWord.us || '',
        ipaUk: currentWord.uk || currentWord.us || '',
        pos: currentWord.pos || '',
        meaningCn: currentWord.cn,
        exampleEn: currentWord.ex?.[0]?.[0] || '',
        exampleCn: currentWord.ex?.[0]?.[1] || '',
      });
      setSavedWordsMap((prev) => ({ ...prev, [currentWord.w.toLowerCase()]: true }));
      showToast(`已收藏「${currentWord.w}」至我的生词本`);
    } finally {
      setSavingFavorite(false);
    }
  };

  // Determine next expected raw character for the dual-hand keyboard guide
  const nextExpectedRawChar = useMemo(() => {
    if (!currentWord || prefs.mode !== 'follow') return '';
    return currentWord.w[followIndex] || '';
  }, [currentWord, prefs.mode, followIndex]);

  const entryByLowerMap = useMemo(() => {
    const m = new Map<string, WordbookEntry>();
    for (const e of allEntries) m.set(e.w.toLowerCase(), e);
    return m;
  }, [allEntries]);

  const filteredIgnoredWords = useMemo(() => {
    const q = ignoredSearch.trim().toLowerCase();
    if (!q) return ignoredWords;
    return ignoredWords.filter((w) => {
      const entry = entryByLowerMap.get(w.toLowerCase());
      return w.toLowerCase().includes(q) || (entry?.cn || '').toLowerCase().includes(q);
    });
  }, [ignoredWords, ignoredSearch, entryByLowerMap]);

  // Unified with global settings.theme so switching theme anywhere stays consistent
  const isLight = settings.theme === 'light';
  const cardGradient = currentWord
    ? CARD_GRADIENTS[hashString(currentWord.w) % CARD_GRADIENTS.length]
    : CARD_GRADIENTS[0];

  const isCurrentWordSaved = currentWord ? Boolean(savedWordsMap[currentWord.w.toLowerCase()]) : false;

  // Render dictation dot/char slots grouped by words (handles phrases cleanly!)
  const renderDictationSlots = () => {
    if (!currentWord) return null;
    if (!prefs.showLengthHint) {
      return (
        <div
          onClick={() => mobileInputRef.current?.focus({ preventScroll: true })}
          className={`mx-auto mt-2 sm:mt-3 flex min-h-[52px] sm:min-h-[60px] w-full max-w-xl items-center justify-center border-b-2 px-4 text-2xl sm:text-4xl font-bold tracking-wider transition cursor-text ${
            wordPassedFlash
              ? 'border-emerald-400 text-emerald-400'
              : shakeWrong
                ? 'border-rose-500 text-rose-400 animate-pulse'
                : isLight
                  ? 'border-blue-500 text-slate-900'
                  : 'border-cyan-400/70 text-cyan-300'
          }`}
        >
          {dictInput || (
            <span className={`text-base font-normal ${isLight ? 'text-slate-400' : 'text-slate-500'}`}>
              听发音直接敲击键盘，按 Enter 确认
            </span>
          )}
        </div>
      );
    }

    const chars = currentWord.w.split('');
    return (
      <div
        onClick={() => mobileInputRef.current?.focus({ preventScroll: true })}
        className={`mx-auto mt-2 sm:mt-3 flex max-w-2xl flex-wrap items-center justify-center gap-x-1.5 gap-y-2.5 sm:gap-y-3 border-b-2 pb-2.5 sm:pb-3 px-4 transition cursor-text ${
          wordPassedFlash
            ? 'border-emerald-400'
            : shakeWrong
              ? 'border-rose-500 animate-pulse'
              : isLight
                ? 'border-slate-300'
                : 'border-slate-700'
        }`}
      >
        {chars.map((ch, idx) => {
          const typedCh = dictInput[idx];
          if (ch === ' ') {
            return (
              <span
                key={idx}
                className={`inline-flex h-10 w-5 items-center justify-center text-xs font-bold ${
                  typedCh === ' ' ? 'text-cyan-400' : 'text-transparent'
                }`}
              >
                ·
              </span>
            );
          }
          const isCursor = idx === dictInput.length;
          return (
            <span
              key={idx}
              className={`inline-flex h-11 min-w-[24px] items-center justify-center text-3xl sm:text-4xl font-extrabold transition ${
                typedCh !== undefined
                  ? wordPassedFlash
                    ? 'text-emerald-400'
                    : isLight
                      ? 'text-blue-600'
                      : 'text-cyan-300'
                  : isCursor
                    ? isLight
                      ? 'text-blue-500'
                      : 'text-cyan-400'
                    : isLight
                      ? 'text-slate-300'
                      : 'text-slate-600'
              }`}
            >
              {typedCh !== undefined ? (
                typedCh
              ) : (
                <span
                  className={`h-3.5 w-3.5 rounded-full border-2 ${
                    isCursor
                      ? isLight
                        ? 'border-blue-500 bg-blue-100 scale-110'
                        : 'border-cyan-400 bg-cyan-400/20 scale-110'
                      : isLight
                        ? 'border-slate-300'
                        : 'border-slate-600'
                  }`}
                />
              )}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div
      style={
        !isLight
          ? {
              ...roomStyle,
              backgroundImage:
                'radial-gradient(circle at 50% 0%, rgba(37,99,235,0.16), transparent 55%), radial-gradient(circle at 80% 100%, rgba(14,165,233,0.09), transparent 45%)',
            }
          : roomStyle
      }
      className={`relative flex w-full max-w-full flex-col overflow-hidden transition-colors duration-300 select-none ${
        isLight
          ? 'bg-[#f4f7fb] text-slate-900'
          : 'bg-[#081020] text-slate-100'
      }`}
    >
      {/* Hidden input for seamless mobile virtual keyboard input on phones */}
      <input
        ref={mobileInputRef}
        type="text"
        value={prefs.mode === 'dictation' ? dictInput : ''}
        onChange={(e) => {
          const val = e.target.value;
          if (prefs.mode === 'dictation') {
            setDictWrongReveal(false);
            setDictInput(val);
            if (prefs.typingSfxOn) {
              soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, 'char');
            }
          } else if (val.length > 0) {
            const last = val[val.length - 1];
            handleTypedChar(last);
          }
        }}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        aria-label="移动键盘输入框"
        className="fixed left-0 top-0 h-px w-px opacity-0 pointer-events-none"
      />

      {/* Toast Banner */}
      {toastMsg && (
        <div className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full bg-slate-900/95 px-5 py-2.5 text-xs font-bold text-white shadow-xl border border-white/15 flex items-center gap-2 backdrop-blur-md">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ==================== TOP HEADER BAR (Animated Collapsible on Mobile) ==================== */}
      <CollapsibleRoomHeader
        collapsed={navCollapsed}
        onToggle={toggleNav}
        onBack={() => void handleExit()}
        backLabel="退出学习"
        isLight={isLight}
      >
      <header
        className={`relative z-30 flex flex-wrap items-center justify-between gap-1.5 sm:gap-3 px-2.5 sm:px-6 py-2 sm:py-3.5 border-b ${
          isLight ? 'border-slate-200 bg-white/90' : 'border-white/8 bg-[#0b1529]/80'
        } backdrop-blur-md`}
      >
        {/* Left: Back + Book Title + Thin Progress */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => void handleExit()}
            aria-label="退出学习"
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
              <span className="truncate text-sm font-extrabold max-w-[160px] sm:max-w-[220px]">
                {plan.bookTitle}
              </span>
              <span
                className={`text-xs font-bold tabular-nums ${
                  isLight ? 'text-blue-600' : 'text-cyan-400'
                }`}
              >
                {progressDone}/{progressTotal}
              </span>
            </div>
            <div
              className={`mt-1.5 h-1.5 w-32 sm:w-44 overflow-hidden rounded-full ${
                isLight ? 'bg-slate-200' : 'bg-white/10'
              }`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Center Telemetry: 耗时 / 连击 / 正确率 */}
        <div className="hidden md:flex items-center gap-5 text-xs font-bold">
          <div className="flex items-center gap-1.5">
            <span className={isLight ? 'text-slate-400' : 'text-slate-400'}>耗时</span>
            <span
              className={`tabular-nums text-sm ${
                idlePaused ? 'text-amber-400' : isLight ? 'text-blue-600' : 'text-cyan-300'
              }`}
            >
              {formatTimer(elapsedSec)}
            </span>
            {idlePaused && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-400">
                已暂停
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <span className="text-slate-400">连击</span>
            <span className="inline-flex items-center gap-0.5 text-sm text-amber-400 tabular-nums">
              <Flame className="h-3.5 w-3.5 fill-amber-400" />
              x{combo}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">正确率</span>
            <span className="text-sm text-emerald-400 tabular-nums">{accuracy}%</span>
          </div>
        </div>

        {/* Right Controls: Mode Dropdown + New/Review Pill + Ignored + Theme + Fullscreen + Settings */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 max-w-full">
          {/* Mode Dropdown Trigger */}
          <button
            onClick={() => setModeModalOpen(true)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 py-1.5 text-xs font-bold transition cursor-pointer shrink-0 ${
              isLight
                ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                : 'border-white/12 bg-white/6 text-slate-100 hover:bg-white/12'
            }`}
          >
            {prefs.mode === 'follow' ? (
              <Keyboard className="h-3.5 w-3.5 text-cyan-400" />
            ) : (
              <Mic className="h-3.5 w-3.5 text-violet-400" />
            )}
            <span>{prefs.mode === 'follow' ? '指法跟打' : '听写模式'}</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-70" />
          </button>

          {/* Phase Segmented Pill: 新词 N | 复习 */}
          <div
            className={`inline-flex items-center rounded-xl p-0.5 border text-xs font-bold shrink-0 ${
              isLight ? 'border-slate-200 bg-slate-100' : 'border-white/10 bg-white/5'
            }`}
          >
            <button
              onClick={() => handleSelectPhase('new')}
              className={`rounded-lg px-2 sm:px-2.5 py-1 transition cursor-pointer whitespace-nowrap ${
                phase === 'new'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : isLight
                    ? 'text-slate-500 hover:text-slate-800'
                    : 'text-slate-400 hover:text-white'
              }`}
            >
              新词 {newQueue.length}
            </button>
            <button
              onClick={() => handleSelectPhase('review')}
              className={`rounded-lg px-2 sm:px-2.5 py-1 transition cursor-pointer whitespace-nowrap ${
                phase === 'review'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : isLight
                    ? 'text-slate-500 hover:text-slate-800'
                    : 'text-slate-400 hover:text-white'
              }`}
            >
              复习 {reviewQueue.length > 0 ? reviewQueue.length : ''}
            </button>
          </div>

          {/* 忽略词管理 Button */}
          <button
            type="button"
            onClick={() => setIgnoredModalOpen(true)}
            title="查看或恢复已忽略单词"
            aria-label="忽略词管理"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2 sm:px-2.5 py-1.5 text-xs font-bold transition cursor-pointer shrink-0 whitespace-nowrap ${
              ignoredWords.length > 0
                ? isLight
                  ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                  : 'border-amber-400/30 bg-amber-500/12 text-amber-300 hover:bg-amber-500/20'
                : isLight
                  ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Ban className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">忽略词管理</span>
            <span className="sm:hidden">忽略词</span>
            {ignoredWords.length > 0 && (
              <span className="rounded-full bg-amber-500/25 px-1.5 py-0.2 text-[10px] font-extrabold">
                {ignoredWords.length}
              </span>
            )}
          </button>

          {/* Theme Toggle (Unified with Global Theme) */}
          <button
            type="button"
            onClick={() => void onUpdateSettings({ theme: isLight ? 'dark' : 'light' })}
            title={isLight ? '切换深色模式' : '切换浅色模式'}
            aria-label={isLight ? '切换深色模式' : '切换浅色模式'}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
              isLight
                ? 'border-slate-200 bg-white text-amber-500 hover:bg-slate-100'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-amber-300'
            }`}
          >
            {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          {/* Fullscreen Button */}
          <button
            onClick={() => void toggleFullscreen()}
            aria-label="切换全屏"
            className={`hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
              isLight
                ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          {/* Settings Gear Button (Opens Centered VisualViewport-Aligned RoomModalShell) */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="背词设置"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
              settingsOpen
                ? 'border-blue-500 bg-blue-600 text-white'
                : isLight
                  ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>
      </CollapsibleRoomHeader>

      {/* ==================== MAIN LEARNING STAGE ==================== */}
      <main
        onScroll={handleMainScroll}
        className={`relative flex flex-1 min-h-0 flex-col items-center overflow-y-auto overflow-x-hidden overscroll-contain px-3 sm:px-4 pb-5 md:py-4 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          navCollapsed ? 'pt-[calc(3.5rem+env(safe-area-inset-top))]' : 'pt-4'
        }`}
      >
        {loading ? (
          <div className="my-auto flex flex-col items-center gap-3 text-slate-400">
            <Loader2 className="h-7 w-7 animate-spin text-blue-500" />
            <span className="text-xs font-medium">正在加载词书与学习进度...</span>
          </div>
        ) : loadError ? (
          <div className="my-auto rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center max-w-md">
            <p className="text-sm font-bold text-rose-400">{loadError}</p>
            <button
              onClick={() => void handleExit()}
              className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              返回单词大厅
            </button>
          </div>
        ) : !currentWord ? (
          /* ==================== SESSION COMPLETE CELEBRATION ==================== */
          <div
            className={`my-auto w-full max-w-md rounded-3xl border p-7 text-center shadow-2xl ${
              isLight ? 'border-slate-200 bg-white' : 'border-white/10 bg-[#0f1b33]/90'
            }`}
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-white shadow-lg shadow-emerald-500/25">
              <Sparkles className="h-8 w-8" />
            </div>
            <h2 className="mt-4 text-2xl font-extrabold">
              {phase === 'new' ? '本组新词已全部完成！' : '复习巩固全部通关！'}
            </h2>
            <p className={`mt-1.5 text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              进度已实时同步至云端与主页词汇统计
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className={`rounded-2xl p-3 ${isLight ? 'bg-slate-50' : 'bg-white/5'}`}>
                <div className={`text-xl font-extrabold ${isLight ? 'text-blue-600' : 'text-cyan-400'}`}>
                  {wordsStudiedCount}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">本次练习</div>
              </div>
              <div className={`rounded-2xl p-3 ${isLight ? 'bg-slate-50' : 'bg-white/5'}`}>
                <div className={`text-xl font-extrabold ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}>
                  {accuracy}%
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">正确率</div>
              </div>
              <div className={`rounded-2xl p-3 ${isLight ? 'bg-slate-50' : 'bg-white/5'}`}>
                <div className={`text-xl font-extrabold ${isLight ? 'text-amber-600' : 'text-amber-400'}`}>
                  x{maxCombo}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">最高连击</div>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              {phase === 'new' && reviewQueue.length > 0 && (
                <button
                  onClick={() => setPhase('review')}
                  className="flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:brightness-110 transition cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  立即开始复习今日新词（{reviewQueue.length} 词）
                </button>
              )}

              <button
                onClick={handleLoadExtraBatch}
                className={`flex w-full items-center justify-center gap-1.5 rounded-full py-3 text-sm font-bold transition cursor-pointer ${
                  isLight
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'bg-white/10 text-white hover:bg-white/15'
                }`}
              >
                <RotateCcw className="h-4 w-4" />
                再来一组新词（+{plan.dailyGoal} 词）
              </button>

              <button
                onClick={() => void handleExit()}
                className="w-full rounded-full py-2.5 text-xs font-semibold text-slate-400 hover:text-current transition cursor-pointer"
              >
                返回单词大厅
              </button>
            </div>
          </div>
        ) : (
          /* ==================== ACTIVE WORD CARD + TYPING STAGE ==================== */
          <div className="my-auto flex w-full max-w-3xl flex-col items-center">
            {/* ==================== TYPING DISPLAY AREA (TOP) ==================== */}
            <div className="mb-2 sm:mb-3 w-full text-center">
              {prefs.mode === 'follow' ? (
                /* Mode 1: 指法跟打 */
                <div
                  onClick={() => mobileInputRef.current?.focus({ preventScroll: true })}
                  className={`inline-flex max-w-full flex-wrap items-center justify-center gap-x-0.5 font-mono text-3xl sm:text-5xl font-extrabold tracking-wide py-1 sm:py-1.5 px-2 sm:px-4 cursor-text transition ${
                    shakeWrong ? 'animate-pulse' : ''
                  }`}
                >
                  {currentWord.w.split('').map((ch, idx) => {
                    const isDone = idx < followIndex;
                    const isActive = idx === followIndex;
                    if (ch === ' ') {
                      return (
                        <span
                          key={idx}
                          className={`inline-flex h-12 w-5 items-end justify-center pb-1 ${
                            isActive
                              ? 'border-b-4 border-amber-400'
                              : isDone
                                ? 'border-b-2 border-emerald-400/40'
                                : ''
                          }`}
                        >
                          &nbsp;
                        </span>
                      );
                    }
                    return (
                      <span
                        key={idx}
                        className={`inline-block px-[1px] pb-1 transition-all duration-100 ${
                          wordPassedFlash || isDone
                            ? 'text-emerald-400'
                            : isActive
                              ? shakeWrong
                                ? 'text-rose-400 border-b-4 border-rose-500 scale-110'
                                : isLight
                                  ? 'text-slate-900 border-b-4 border-blue-500'
                                  : 'text-white border-b-4 border-cyan-400'
                              : isLight
                                ? 'text-slate-300'
                                : 'text-slate-600'
                        }`}
                      >
                        {ch}
                      </span>
                    );
                  })}
                </div>
              ) : (
                /* Mode 2: 听写模式 */
                <div>
                  {renderDictationSlots()}
                  {dictWrongReveal && (
                    <div
                      className={`mt-2 inline-block max-w-full rounded-full border px-4 py-1 text-xs font-bold ${
                        isLight
                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                          : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                      }`}
                    >
                      正确拼写：
                      <span
                        className={`font-mono text-sm tracking-wide ml-1 ${
                          isLight ? 'text-rose-900' : 'text-white'
                        }`}
                      >
                        {currentWord.w}
                      </span>
                      <span className="ml-2 font-normal opacity-80">（请再正确拼写一遍）</span>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleDictSubmit}
                      className="rounded-full bg-blue-600 px-5 py-1.5 text-xs font-bold text-white shadow-md hover:bg-blue-500 transition cursor-pointer"
                    >
                      {isMobile ? '确认提交' : '确认提交 (Enter)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPeekAnswer((v) => !v)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        isLight
                          ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          : 'border-white/12 bg-white/6 text-slate-300 hover:bg-white/12'
                      }`}
                    >
                      {peekAnswer
                        ? '隐藏答案'
                        : isMobile
                          ? '偷看答案'
                          : formatPlatformShortcut('偷看答案 (⌘+A)')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Collapsible Visual Word Showcase Card (Always collapsed on mobile & expand button hidden!) */}
            {!isMobile && !prefs.cardCollapsed ? (
              <div
                onClick={() => playWordAudio()}
                className={`relative inline-flex w-full sm:w-fit sm:min-w-[300px] max-w-full flex-col justify-between gap-2.5 overflow-hidden rounded-2xl bg-gradient-to-br ${cardGradient} px-4 py-3 shadow-2xl border border-white/12 cursor-pointer group`}
              >
                {/* Decorative soft glow */}
                <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-cyan-400/15 blur-2xl" />
                <div className="pointer-events-none absolute -left-8 -bottom-8 h-32 w-32 rounded-full bg-indigo-500/20 blur-2xl" />

                {/* Top Controls: Left Eye (Dictation Peek) / Badge, Right Collapse ^ */}
                <div className="relative z-10 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-1.5">
                    {prefs.mode === 'dictation' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPeekAnswer((v) => !v);
                        }}
                        title="查看答案 (⌘+A)"
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-black/35 text-white/85 hover:bg-black/55 transition cursor-pointer"
                      >
                        {peekAnswer ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    )}
                    {(currentWord.band || currentWord.rank) && (
                      <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-bold text-cyan-200 backdrop-blur-xs whitespace-nowrap">
                        {currentWord.rank ? `#${currentWord.rank} · ` : ''}
                        {currentWord.band || plan.category}
                      </span>
                    )}
                    {currentItem?.isRetry && (
                      <span className="rounded-full bg-amber-500/25 px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-400/30 whitespace-nowrap">
                        错题巩固
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleIgnoreCurrentWord();
                      }}
                      title="忽略该单词（不再出现在学习中）"
                      className="inline-flex h-7 items-center gap-1 rounded-full bg-black/35 px-2.5 text-[11px] font-bold text-white/85 hover:bg-rose-500/80 hover:text-white transition cursor-pointer whitespace-nowrap"
                    >
                      <Ban className="h-3 w-3" />
                      <span>忽略</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updatePref('cardCollapsed', true);
                      }}
                      title="收起视觉卡片"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-black/35 text-white/80 hover:bg-black/55 transition cursor-pointer"
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Center Showcase: Audio Waveform or Answer Peek Overlay */}
                <div className="relative z-10 flex flex-col items-center justify-center py-1">
                  {peekAnswer ? (
                    <div className="rounded-xl bg-black/50 px-5 py-2 backdrop-blur-md border border-white/15">
                      <span className="text-2xl sm:text-3xl font-extrabold tracking-wide text-white">
                        {currentWord.w}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5">
                      {/* Animated subtle sound bars */}
                      <div className="flex items-end gap-1.5 h-7">
                        {[16, 28, 22, 32, 18, 26, 14].map((h, i) => (
                          <span
                            key={i}
                            className={`w-1.5 rounded-full transition-all duration-200 ${
                              isSpeaking
                                ? 'bg-cyan-300 animate-pulse'
                                : 'bg-white/25 group-hover:bg-cyan-300/60'
                            }`}
                            style={{
                              height: isSpeaking ? `${h}px` : `${Math.round(h * 0.45)}px`,
                              animationDelay: `${i * 70}ms`,
                            }}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] font-medium text-white/65 text-center">
                        {isSpeaking
                          ? '正在朗读...'
                          : formatPlatformShortcut('点击下方美音/英音切换并朗读，或按 ⌘+P')}
                      </span>
                    </div>
                  )}
                </div>

                {/* Bottom Interactive US / UK Accent Switcher Pills + Speaker (expands naturally with IPA width) */}
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectAccentAndSpeak('us');
                      }}
                      title="切换并播放美式发音"
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-mono font-semibold backdrop-blur-xs transition cursor-pointer whitespace-nowrap ${
                        settings.accent === 'us'
                          ? 'bg-blue-500/85 text-white ring-1 ring-cyan-300 shadow-sm'
                          : 'bg-black/35 text-white/75 hover:bg-black/55 hover:text-white'
                      }`}
                    >
                      <span>🇺🇸</span>
                      <span>{currentWord.us ? `/${currentWord.us}/` : '美音'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectAccentAndSpeak('uk');
                      }}
                      title="切换并播放英式发音"
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-mono font-semibold backdrop-blur-xs transition cursor-pointer whitespace-nowrap ${
                        settings.accent === 'uk'
                          ? 'bg-blue-500/85 text-white ring-1 ring-cyan-300 shadow-sm'
                          : 'bg-black/35 text-white/75 hover:bg-black/55 hover:text-white'
                      }`}
                    >
                      <span>🇬🇧</span>
                      <span>
                        {currentWord.uk || currentWord.us ? `/${currentWord.uk || currentWord.us}/` : '英音'}
                      </span>
                    </button>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white group-hover:bg-blue-500 transition">
                    <Volume2 className="h-4 w-4" />
                  </span>
                </div>
              </div>
            ) : (
              /* Collapsed Compact Audio Strip with US / UK Switcher + Ignore */
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectAccentAndSpeak('us')}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-mono font-semibold transition cursor-pointer ${
                    settings.accent === 'us'
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : isLight
                        ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        : 'border-white/12 bg-white/6 text-slate-200 hover:bg-white/12'
                  }`}
                >
                  <span>🇺🇸</span>
                  <span>{currentWord.us ? `/${currentWord.us}/` : '美音'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectAccentAndSpeak('uk')}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-mono font-semibold transition cursor-pointer ${
                    settings.accent === 'uk'
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : isLight
                        ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        : 'border-white/12 bg-white/6 text-slate-200 hover:bg-white/12'
                  }`}
                >
                  <span>🇬🇧</span>
                  <span>{currentWord.uk || currentWord.us ? `/${currentWord.uk || currentWord.us}/` : '英音'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleIgnoreCurrentWord()}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    isLight
                      ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
                      : 'border-rose-500/30 bg-rose-500/12 text-rose-300 hover:bg-rose-500/20'
                  }`}
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span>忽略</span>
                </button>
                {prefs.mode === 'dictation' && (
                  <button
                    onClick={() => setPeekAnswer((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      isLight
                        ? 'border-slate-200 bg-white text-slate-600'
                        : 'border-white/12 bg-white/6 text-slate-300'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {peekAnswer ? currentWord.w : '看答案'}
                  </button>
                )}
                <button
                  onClick={() => updatePref('cardCollapsed', false)}
                  className={`hidden md:inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs text-slate-400 hover:text-current cursor-pointer ${
                    isLight ? 'border-slate-200 bg-white' : 'border-white/10 bg-white/5'
                  }`}
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                  展开卡片
                </button>
              </div>
            )}

            {/* POS + Chinese Meaning */}
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-center px-2">
              {currentWord.pos && (
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                    isLight
                      ? 'bg-blue-50 text-blue-600 border border-blue-100'
                      : 'bg-blue-500/20 text-cyan-300 border border-cyan-400/25'
                  }`}
                >
                  {currentWord.pos}
                </span>
              )}
              <span className={`text-base sm:text-lg font-bold ${isLight ? 'text-slate-800' : 'text-slate-100'}`}>
                {currentWord.cn}
              </span>
            </div>

            {/* Contextual Example Sentence (Click Speaker to Play Sentence + Click Any Word to Lookup IPA/POS/CN) */}
            {currentWord.ex && currentWord.ex.length > 0 && currentWord.ex[0]?.[0] && (() => {
              const [exEn, exCn] = currentWord.ex[0];
              const hideTargetInDict =
                prefs.mode === 'dictation' && !peekAnswer && !wordPassedFlash && !dictWrongReveal;
              const targetRoot = currentWord.w.trim().toLowerCase();
              const parts = exEn.split(/([A-Za-z]+(?:'[A-Za-z]+)?)/g);

              return (
                <div
                  className={`mt-2.5 w-full max-w-2xl rounded-xl border px-3.5 py-2 text-center transition ${
                    isLight
                      ? 'border-slate-200/80 bg-white/85 text-slate-700 shadow-2xs'
                      : 'border-white/10 bg-white/[0.04] text-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        markActivity();
                        playWordAudio(exEn);
                      }}
                      title="点击朗读例句"
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
                        isLight
                          ? 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                          : 'bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/30'
                      }`}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-left">
                      {parts.map((part, idx) => {
                        if (!/^[A-Za-z]+(?:'[A-Za-z]+)?$/.test(part)) {
                          return <span key={idx}>{part}</span>;
                        }
                        const lower = part.toLowerCase();
                        const isTargetMatch =
                          targetRoot.length >= 3 &&
                          (lower === targetRoot ||
                            lower.startsWith(targetRoot) ||
                            (targetRoot.length >= 5 && lower.startsWith(targetRoot.slice(0, -1))));

                        if (hideTargetInDict && isTargetMatch) {
                          return (
                            <span
                              key={idx}
                              className="mx-0.5 inline-block border-b border-dashed border-cyan-400/70 px-1 font-mono text-cyan-300"
                            >
                              {'_'.repeat(Math.min(Math.max(part.length, 4), 10))}
                            </span>
                          );
                        }

                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleLookupSentenceWord(part, exEn, exCn || '');
                            }}
                            title={`点击查询「${part}」的音标、词性与翻译`}
                            className={`rounded px-0.5 transition cursor-pointer ${
                              isTargetMatch
                                ? isLight
                                  ? 'font-bold text-blue-600 hover:bg-blue-50 hover:underline'
                                  : 'font-bold text-cyan-300 hover:bg-cyan-500/15 hover:underline'
                                : isLight
                                  ? 'hover:bg-slate-100 hover:text-blue-600 hover:underline decoration-blue-400/70 underline-offset-2'
                                  : 'hover:bg-white/10 hover:text-cyan-300 hover:underline decoration-cyan-400/70 underline-offset-2'
                            }`}
                          >
                            {part}
                          </button>
                        );
                      })}
                    </p>
                  </div>
                  {exCn && (
                    <p
                      className={`mt-1 text-[11px] sm:text-xs leading-snug ${
                        isLight ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      {exCn}
                    </p>
                  )}
                </div>
              );
            })()}

            {/* Real Fixed Collocations / Phrases (Strictly ONLY when data exists; compact inline row!) */}
            {currentWord.ph &&
              currentWord.ph.filter(([pEn, pCn]) => pEn?.trim() && pCn?.trim()).length > 0 && (() => {
                const validPhrases = currentWord.ph!
                  .filter(([pEn, pCn]) => pEn?.trim() && pCn?.trim())
                  .slice(0, 4);
                const hideTargetInDict =
                  prefs.mode === 'dictation' && !peekAnswer && !wordPassedFlash && !dictWrongReveal;
                if (hideTargetInDict) return null;

                return (
                  <div className="mt-2 flex w-full max-w-2xl flex-wrap items-center justify-center gap-1.5 px-1">
                    {validPhrases.map(([pEn, pCn], idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          markActivity();
                          playWordAudio(pEn);
                        }}
                        title="点击朗读搭配短语"
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] transition cursor-pointer ${
                          isLight
                            ? 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/60'
                            : 'border-white/10 bg-white/[0.05] text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10'
                        }`}
                      >
                        <span className={`font-semibold ${isLight ? 'text-blue-600' : 'text-cyan-300'}`}>
                          {pEn}
                        </span>
                        <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>{pCn}</span>
                      </button>
                    ))}
                  </div>
                );
              })()}

            {/* ==================== VIRTUAL QWERTY + OVERLAID DUAL-HAND KEYBOARD GUIDE ==================== */}
            {prefs.mode === 'follow' && (
              <div className="mt-4 flex w-full flex-col items-center">
                <TypingKeyboardHands
                  expectedChar={nextExpectedRawChar}
                  isLight={isLight}
                  collapsed={!prefs.showKeyboardGuide}
                  onToggleCollapse={() => updatePref('showKeyboardGuide', !prefs.showKeyboardGuide)}
                  lastPressedKey={lastPressedKey}
                  onKeyClick={(ch) => {
                    markActivity();
                    handleTypedChar(ch);
                  }}
                />
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================== RIGHT-EDGE SLIDE-IN DETAIL DRAWER HANDLE (< 详情) ==================== */}
      {currentWord && !detailOpen && (
        <button
          type="button"
          onClick={() => setDetailOpen(true)}
          title="展开单词详情 (⌘+D)"
          className={`fixed right-0 top-1/2 z-30 -translate-y-1/2 flex flex-col items-center gap-1 rounded-l-2xl border border-r-0 px-2 py-4 text-xs font-bold shadow-lg transition cursor-pointer ${
            isLight
              ? 'border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-600'
              : 'border-white/12 bg-[#12203b]/95 text-slate-200 hover:bg-blue-600 hover:text-white'
          }`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="[writing-mode:vertical-rl] tracking-widest">详情</span>
        </button>
      )}

      {/* ==================== RIGHT SLIDE-IN DETAIL DRAWER ==================== */}
      {currentWord && detailOpen && (
        <aside
          className={`fixed right-0 top-0 z-40 flex h-full w-full max-w-[390px] flex-col border-l shadow-2xl transition-transform select-text ${
            isLight
              ? 'border-slate-200 bg-white text-slate-800'
              : 'border-white/10 bg-[#0e1930] text-slate-100'
          }`}
        >
          {/* Drawer Header */}
          <div className="flex items-start justify-between gap-3 border-b border-current/10 p-5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-2xl font-extrabold">{currentWord.w}</h3>
                <button
                  type="button"
                  onClick={() => void handleSaveToVocab()}
                  disabled={savingFavorite}
                  title="收藏到我的生词本"
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition cursor-pointer ${
                    isCurrentWordSaved
                      ? 'bg-amber-500/20 text-amber-400'
                      : isLight
                        ? 'bg-slate-100 text-slate-500 hover:text-blue-600'
                        : 'bg-white/8 text-slate-400 hover:text-amber-300'
                  }`}
                >
                  {isCurrentWordSaved ? (
                    <BookmarkCheck className="h-4 w-4" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* US & UK clickable audio pills */}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => playWordAudio(currentWord.w, 'us')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-mono transition cursor-pointer ${
                    isLight
                      ? 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-600'
                      : 'bg-white/8 text-slate-200 hover:bg-blue-500/25 hover:text-cyan-300'
                  }`}
                >
                  <span>🇺🇸</span>
                  <span>{currentWord.us ? `/${currentWord.us}/` : '美音'}</span>
                  <Volume2 className="h-3 w-3 opacity-75" />
                </button>
                <button
                  type="button"
                  onClick={() => playWordAudio(currentWord.w, 'uk')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-mono transition cursor-pointer ${
                    isLight
                      ? 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-600'
                      : 'bg-white/8 text-slate-200 hover:bg-blue-500/25 hover:text-cyan-300'
                  }`}
                >
                  <span>🇬🇧</span>
                  <span>{currentWord.uk || currentWord.us ? `/${currentWord.uk || currentWord.us}/` : '英音'}</span>
                  <Volume2 className="h-3 w-3 opacity-75" />
                </button>
              </div>
            </div>

            <button
              type="button"
              aria-label="关闭单词详情"
              onClick={() => setDetailOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-current/5 text-slate-400 hover:text-current cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
            {/* 1. 记忆技巧 */}
            {currentWord.mem && (
              <section
                className={`rounded-2xl border p-3.5 ${
                  isLight
                    ? 'border-amber-200 bg-amber-50/70'
                    : 'border-amber-400/20 bg-amber-500/10'
                }`}
              >
                <div className="flex items-center gap-1.5 font-extrabold text-amber-500 mb-1.5">
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>记忆技巧</span>
                </div>
                <p className={`leading-relaxed ${isLight ? 'text-slate-700' : 'text-amber-100/90'}`}>
                  {currentWord.mem}
                </p>
              </section>
            )}

            {/* 2. 释义 */}
            <section>
              <div className="flex items-center gap-1.5 font-extrabold text-blue-400 mb-2">
                <BookOpen className="h-3.5 w-3.5" />
                <span>释义</span>
              </div>
              <div className="space-y-2">
                {(currentWord.tr && currentWord.tr.length > 0
                  ? currentWord.tr
                  : [{ p: currentWord.pos, cn: currentWord.cn }]
                ).map((item, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl p-3 ${isLight ? 'bg-slate-50' : 'bg-white/5'}`}
                  >
                    <div className="flex items-baseline gap-2">
                      {item.p && (
                        <span className="shrink-0 rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-bold text-blue-400">
                          {item.p}
                        </span>
                      )}
                      <span className="font-bold text-sm">{item.cn}</span>
                    </div>
                    {item.en && (
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{item.en}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* 3. 例句 */}
            {currentWord.ex && currentWord.ex.length > 0 && (
              <section>
                <div className="font-extrabold text-cyan-400 mb-2">例句</div>
                <div className="space-y-2.5">
                  {currentWord.ex.map(([en, cn], idx) => (
                    <div
                      key={idx}
                      onClick={() => playWordAudio(en)}
                      className={`group rounded-xl p-3 cursor-pointer transition ${
                        isLight
                          ? 'bg-slate-50 hover:bg-blue-50/60'
                          : 'bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold leading-relaxed">{en}</p>
                        <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-cyan-400 mt-0.5" />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">{cn}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 4. 常用短语 */}
            {currentWord.ph && currentWord.ph.length > 0 && (
              <section>
                <div className="font-extrabold text-indigo-400 mb-2">常用短语</div>
                <div className="space-y-1.5">
                  {currentWord.ph.map(([en, cn], idx) => (
                    <div
                      key={idx}
                      onClick={() => playWordAudio(en)}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 cursor-pointer transition ${
                        isLight ? 'bg-slate-50 hover:bg-slate-100' : 'bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <span className="font-semibold text-cyan-400">{en}</span>
                      <span className="text-right text-slate-400">{cn}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 5. 同义词 */}
            {currentWord.syn && currentWord.syn.length > 0 && (
              <section>
                <div className="font-extrabold text-emerald-400 mb-2">同义词</div>
                <div className="flex flex-wrap gap-1.5">
                  {currentWord.syn.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => playWordAudio(s)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        isLight
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* 6. 同源词 */}
            {currentWord.rel && currentWord.rel.length > 0 && (
              <section>
                <div className="font-extrabold text-violet-400 mb-2">同源词</div>
                <div className="space-y-1.5">
                  {currentWord.rel.map(([rPos, hwd, tran], idx) => (
                    <div
                      key={idx}
                      onClick={() => playWordAudio(hwd)}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 cursor-pointer transition ${
                        isLight ? 'bg-slate-50 hover:bg-slate-100' : 'bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        {rPos && <span className="text-[10px] font-bold text-violet-400">{rPos}</span>}
                        <span className="font-bold">{hwd}</span>
                      </div>
                      <span className="truncate text-slate-400 max-w-[180px]">{tran}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </aside>
      )}

      {/* ==================== BOTTOM SHORTCUT DOCK ==================== */}
      <footer
        className={`relative z-20 flex flex-wrap items-center justify-center gap-2 sm:gap-4 px-4 py-3 border-t text-[11px] ${
          isLight
            ? 'border-slate-200 bg-white/85 text-slate-500'
            : 'border-white/8 bg-[#0b1529]/75 text-slate-400'
        }`}
      >
        <button
          type="button"
          onClick={() => playWordAudio()}
          className="inline-flex items-center gap-1.5 hover:text-current transition cursor-pointer"
        >
          <kbd className="hidden md:inline-block rounded bg-current/10 px-1.5 py-0.5 font-mono text-[10px] font-bold">
            {formatPlatformShortcut('⌘+P')}
          </kbd>
          <span>播放发音</span>
        </button>
        <span className="opacity-30">|</span>
        <button
          type="button"
          onClick={() => setPeekAnswer((v) => !v)}
          className="inline-flex items-center gap-1.5 hover:text-current transition cursor-pointer"
        >
          <kbd className="hidden md:inline-block rounded bg-current/10 px-1.5 py-0.5 font-mono text-[10px] font-bold">
            {formatPlatformShortcut('⌘+A')}
          </kbd>
          <span>查看答案</span>
        </button>
        <span className="opacity-30">|</span>
        <button
          type="button"
          onClick={() => setDetailOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 hover:text-current transition cursor-pointer"
        >
          <kbd className="hidden md:inline-block rounded bg-current/10 px-1.5 py-0.5 font-mono text-[10px] font-bold">
            {formatPlatformShortcut('⌘+D')}
          </kbd>
          <span>单词详情</span>
        </button>
        {prefs.mode === 'follow' && (
          <>
            <span className="hidden md:inline opacity-30">|</span>
            <button
              type="button"
              onClick={() => updatePref('showKeyboardGuide', !prefs.showKeyboardGuide)}
              className="hidden md:inline-flex items-center gap-1.5 hover:text-current transition cursor-pointer"
            >
              <kbd className="rounded bg-current/10 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                {formatPlatformShortcut('⌘+K')}
              </kbd>
              <span>指法键盘</span>
            </button>
          </>
        )}
      </footer>

      {/* ==================== 背词设置 MODAL (Portal + VisualViewport Aligned) ==================== */}
      <RoomModalShell
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="背单词学习设置"
        icon={<Settings className="h-4 w-4 text-blue-500" />}
        roomBadge="VocabLearnRoom（背单词房）"
        isLight={isLight}
        closeOnBackdrop
        closeAriaLabel="关闭学习设置"
      >
        <div className="space-y-3 text-xs">
          {(
            [
              ['autoPlay', '自动播放发音'],
              ['showLengthHint', '显示单词长度提示'],
              ['typingSfxOn', '键盘打字音效'],
              ['fireworksOn', '答对烟花效果'],
            ] as const
          ).map(([key, label]) => (
            <div
              key={key}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                isLight ? 'border-slate-100 bg-slate-50/80' : 'border-white/8 bg-white/[0.04]'
              }`}
            >
              <span className="font-semibold text-sm">{label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={prefs[key]}
                aria-label={label}
                onClick={() => updatePref(key, !prefs[key])}
                className={`relative h-6 w-11 shrink-0 rounded-full transition cursor-pointer ${
                  prefs[key] ? 'bg-blue-600' : isLight ? 'bg-slate-300' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    prefs[key] ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}
          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
              isLight ? 'border-slate-100 bg-slate-50/80' : 'border-white/8 bg-white/[0.04]'
            }`}
          >
            <span className="font-semibold text-sm">浅色模式（全局同步）</span>
            <button
              type="button"
              role="switch"
              aria-checked={isLight}
              aria-label="浅色模式"
              onClick={() => void onUpdateSettings({ theme: isLight ? 'dark' : 'light' })}
              className={`relative h-6 w-11 shrink-0 rounded-full transition cursor-pointer ${
                isLight ? 'bg-blue-600' : 'bg-slate-700'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  isLight ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 错题复习次数 */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 ${
              isLight ? 'border-slate-100 bg-slate-50/80' : 'border-white/8 bg-white/[0.04]'
            }`}
          >
            <div className="text-sm font-semibold mb-2">错题复习次数</div>
            <div className="grid grid-cols-4 gap-1.5">
              {([3, 2, 1, 0] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => updatePref('wrongRetryCount', cnt)}
                  className={`rounded-lg py-1.5 text-xs font-bold transition cursor-pointer ${
                    prefs.wrongRetryCount === cnt
                      ? 'bg-blue-600 text-white'
                      : isLight
                        ? 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                        : 'bg-white/6 text-slate-300 hover:bg-white/12'
                  }`}
                >
                  {cnt === 0 ? '关闭' : `${cnt}次`}
                </button>
              ))}
            </div>
          </div>

          {/* 发音口音（完全同步全局设置里预设的美音/英音声源） */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 space-y-2 ${
              isLight ? 'border-slate-100 bg-slate-50/80' : 'border-white/8 bg-white/[0.04]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">发音口音（同步全局声源）</span>
              {onOpenVoiceSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenVoiceSettings();
                  }}
                  className="text-xs font-bold text-cyan-500 hover:underline cursor-pointer"
                >
                  配置声源 &gt;
                </button>
              )}
            </div>
            {(() => {
              const usEntry = resolvePreferredVoiceForAccent('us', settings).entry;
              const ukEntry = resolvePreferredVoiceForAccent('uk', settings).entry;
              const hiddenSet = new Set(settings.hiddenVoices || []);
              const currentAccentVoices = getUnifiedUsUkVoiceList().filter(
                (v) => v.accent === settings.accent && !hiddenSet.has(v.uid)
              );
              const activeUid =
                settings.accent === 'uk' ? ukEntry?.uid || '' : usEntry?.uid || '';

              return (
                <>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['us', '🇺🇸 美式发音', usEntry?.name || '自动精选'],
                        ['uk', '🇬🇧 英式发音', ukEntry?.name || '自动精选'],
                      ] as const
                    ).map(([acc, label, voiceName]) => (
                      <button
                        key={acc}
                        type="button"
                        onClick={() => handleSelectAccentAndSpeak(acc)}
                        className={`rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                          settings.accent === acc
                            ? 'bg-blue-600 text-white shadow-xs'
                            : isLight
                              ? 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                              : 'bg-white/6 text-slate-300 hover:bg-white/12'
                        }`}
                      >
                        <div className="text-xs font-bold">{label}</div>
                        <div
                          className={`mt-0.5 truncate text-[10px] ${
                            settings.accent === acc ? 'text-blue-100' : 'text-slate-400'
                          }`}
                        >
                          {voiceName}
                        </div>
                      </button>
                    ))}
                  </div>

                  {currentAccentVoices.length > 0 && (
                    <select
                      aria-label="选择当前口音具体声源"
                      value={activeUid}
                      onChange={(e) => {
                        const picked = currentAccentVoices.find((v) => v.uid === e.target.value);
                        if (!picked) return;
                        void onUpdateSettings({
                          ...(picked.engine === 'browser'
                            ? { ttsEngine: 'browser', browserVoiceName: picked.voiceId }
                            : picked.engine === 'local-clone'
                              ? { ttsEngine: 'local-clone', cloudVoiceId: picked.voiceId }
                              : picked.engine === 'free-cloud'
                                ? { ttsEngine: 'free-cloud', cloudVoiceId: picked.voiceId }
                                : { ttsEngine: 'cloudflare-aura', cloudVoiceId: picked.voiceId }),
                          accent: picked.accent,
                          primaryVoice: picked.uid,
                          ...(picked.accent === 'us'
                            ? { preferredUsVoice: picked.uid }
                            : { preferredUkVoice: picked.uid }),
                        });
                        if (currentWord) {
                          void playSpeechText(currentWord.w, {
                            accent: picked.accent,
                            speed: settings.ttsSpeed,
                            engineOverride: picked.engine,
                            voiceOverride: picked.voiceId,
                            onStart: () => setIsSpeaking(true),
                            onEnd: () => setIsSpeaking(false),
                          });
                        }
                      }}
                      className={`w-full rounded-lg border px-2.5 py-2 text-xs font-medium outline-none cursor-pointer ${
                        isLight
                          ? 'border-slate-200 bg-white text-slate-700'
                          : 'border-white/12 bg-[#0b1426] text-slate-200'
                      }`}
                    >
                      {currentAccentVoices.map((v) => (
                        <option key={v.uid} value={v.uid}>
                          {v.code} · {v.name} ({v.qualityTag})
                        </option>
                      ))}
                    </select>
                  )}
                </>
              );
            })()}
          </div>

          {/* 无操作挂机提醒 & 耗时暂停 (Shared Control) */}
          <IdlePauseSettingControl
            enabled={idleReminderEnabled}
            minutes={idleReminderMinutes}
            isLight={isLight}
            onToggle={(nextEnabled) => {
              markActivity();
              void onUpdateSettings({ idleReminderEnabled: nextEnabled });
            }}
            onChangeMinutes={(min) => {
              markActivity();
              void onUpdateSettings({ idleReminderMinutes: min });
            }}
          />
        </div>
      </RoomModalShell>

      {/* ==================== 选择练习模式 MODAL (1:1 2-Card Modal) ==================== */}
      {modeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs select-text">
          <div
            className={`w-full max-w-lg rounded-3xl border p-6 shadow-2xl ${
              isLight ? 'border-slate-200 bg-white text-slate-900' : 'border-white/12 bg-[#111d36] text-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold">选择练习模式</h3>
                <p className="mt-0.5 text-xs text-slate-400">随时切换跟打熟悉拼写或听写检验掌握度</p>
              </div>
              <button
                type="button"
                aria-label="关闭练习模式弹窗"
                onClick={() => setModeModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-current/8 text-slate-400 hover:text-current cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Card 1: 指法跟打 */}
              <button
                type="button"
                onClick={() => {
                  updatePref('mode', 'follow');
                  setFollowIndex(0);
                  setModeModalOpen(false);
                }}
                className={`relative flex flex-col items-start rounded-2xl border p-4 text-left transition cursor-pointer ${
                  prefs.mode === 'follow'
                    ? 'border-blue-500 bg-blue-500/12 ring-2 ring-blue-500/30'
                    : isLight
                      ? 'border-slate-200 bg-slate-50 hover:border-blue-300'
                      : 'border-white/10 bg-white/5 hover:border-white/25'
                }`}
              >
                {prefs.mode === 'follow' && (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    <Check className="h-2.5 w-2.5" />
                    当前
                  </span>
                )}
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
                  <Keyboard className="h-5 w-5" />
                </div>
                <div className="mt-3 text-sm font-extrabold">指法跟打</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  显示完整拼写与实时键盘指法高亮提示，快速建立单词拼写肌肉记忆。
                </p>
                <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-cyan-400">
                  <span>适合初次学习新词</span>
                  <ChevronRight className="h-3 w-3" />
                </div>
              </button>

              {/* Card 2: 听写模式 */}
              <button
                type="button"
                onClick={() => {
                  updatePref('mode', 'dictation');
                  setDictInput('');
                  setDictWrongReveal(false);
                  setModeModalOpen(false);
                }}
                className={`relative flex flex-col items-start rounded-2xl border p-4 text-left transition cursor-pointer ${
                  prefs.mode === 'dictation'
                    ? 'border-blue-500 bg-blue-500/12 ring-2 ring-blue-500/30'
                    : isLight
                      ? 'border-slate-200 bg-slate-50 hover:border-blue-300'
                      : 'border-white/10 bg-white/5 hover:border-white/25'
                }`}
              >
                {prefs.mode === 'dictation' && (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    <Check className="h-2.5 w-2.5" />
                    当前
                  </span>
                )}
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/20 text-violet-400">
                  <Mic className="h-5 w-5" />
                </div>
                <div className="mt-3 text-sm font-extrabold">听写模式</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  隐藏单词拼写，结合纯正发音、释义与圆点长度提示进行盲打默写。
                </p>
                <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-violet-400">
                  <span>检验真实拼写掌握度</span>
                  <ChevronRight className="h-3 w-3" />
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== IGNORE WORD LIST & RESTORE MODAL ==================== */}
      {ignoredModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs select-text">
          <div
            className={`flex max-h-[80vh] w-full max-w-md flex-col rounded-3xl border p-6 shadow-2xl ${
              isLight ? 'border-slate-200 bg-white text-slate-900' : 'border-white/12 bg-[#111d36] text-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-extrabold">
                  <Ban className="h-4 w-4 text-amber-400" />
                  <span>忽略词管理（已忽略单词）</span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  已忽略 {ignoredWords.length} 词，不会再出现在本计划的学习队列中，随时可恢复
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭忽略词管理弹窗"
                onClick={() => setIgnoredModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-current/8 text-slate-400 hover:text-current cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {ignoredWords.length > 0 && (
              <input
                type="text"
                value={ignoredSearch}
                onChange={(e) => setIgnoredSearch(e.target.value)}
                placeholder="搜索已忽略的单词或释义..."
                className={`mt-4 w-full rounded-xl border px-3.5 py-2 text-xs outline-none ${
                  isLight
                    ? 'border-slate-200 bg-slate-50 text-slate-800 focus:border-blue-500'
                    : 'border-white/12 bg-white/6 text-white placeholder:text-slate-500 focus:border-cyan-400'
                }`}
              />
            )}

            <div className="mt-4 flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredIgnoredWords.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  {ignoredWords.length === 0
                    ? '暂无已忽略的单词，点击卡片右上角「忽略」即可隐藏太熟悉的词'
                    : '没有找到匹配的忽略单词'}
                </div>
              ) : (
                filteredIgnoredWords.map((w) => {
                  const entry = entryByLowerMap.get(w.toLowerCase());
                  return (
                    <div
                      key={w}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                        isLight
                          ? 'border-slate-100 bg-slate-50'
                          : 'border-white/8 bg-white/5'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm truncate">{w}</span>
                          {entry?.us && (
                            <span className="text-[11px] font-mono text-slate-400">/{entry.us}/</span>
                          )}
                        </div>
                        {entry?.cn && (
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            {entry.pos ? `${entry.pos} ` : ''}
                            {entry.cn}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRestoreIgnoredWord(w)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-blue-600/90 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-500 transition cursor-pointer"
                      >
                        <Undo2 className="h-3 w-3" />
                        <span>恢复</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SENTENCE WORD LOOKUP POPOVER ==================== */}
      <WordDetailPopover
        data={lookupPopover}
        accent={settings.accent}
        speed={settings.ttsSpeed}
        isLight={isLight}
        onClose={() => setLookupPopover(null)}
      />

      {/* ==================== IDLE REMINDER MODAL (Pause & Resume Timer) ==================== */}
      <IdleReminderModal
        open={idlePaused}
        idleMinutes={idleReminderMinutes}
        isLight={isLight}
        onContinue={() => {
          lastActivityAtRef.current = Date.now();
          setIdlePaused(false);
        }}
        onExit={() => void handleExit()}
      />
    </div>
  );
};
