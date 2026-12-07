import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  GraduationCap,
  Lightbulb,
  List,
  Maximize2,
  Minimize2,
  Moon,
  Settings,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { IdleReminderModal } from '../components/IdleReminderModal';
import { WordDetailPopover, type WordPopoverData } from '../components/WordDetailPopover';
import {
  getGrammarDeckById,
  type GrammarConfusionGroup,
  type GrammarSentenceItem,
} from '../data/grammarConfusionData';
import { api } from '../lib/api';
import { saveGrammarLastPos } from '../lib/lastStudyPosition';
import { soundEngine } from '../lib/sound';
import { playSpeechText, stopCurrentSpeech } from '../lib/speech';
import type { AppSettingsData, GrammarGroupProgressItem } from '../types';

export interface GrammarConfusionRoomProps {
  deckId: string;
  customDecks?: import('../data/grammarConfusionData').GrammarDeckMeta[];
  initialChapterId: string;
  initialMode: 'learn' | 'read';
  initialGroupIndex?: number;
  settings: AppSettingsData;
  onUpdateSettings: (patch: Partial<AppSettingsData>) => Promise<void>;
  onOpenVoiceSettings: () => void;
  onProgressChanged: () => void;
  onExit: () => void;
}

interface GrammarRoomPrefs {
  showMnemonic: boolean;
  showChinese: boolean;
  showExplanation: boolean;
  showWordProfiles: boolean;
  showTypicalMistakes: boolean;
  autoPlayOnCorrect: boolean;
  autoCollapseCompleted: boolean;
  nextSentenceWaitSec: number;
  autoNextGroup: boolean;
}

const PREFS_STORAGE_KEY = 'grammar_confusion_room_prefs_v1';

const DEFAULT_PREFS: GrammarRoomPrefs = {
  showMnemonic: true,
  showChinese: true,
  showExplanation: false,
  showWordProfiles: false,
  showTypicalMistakes: true,
  autoPlayOnCorrect: true,
  autoCollapseCompleted: false,
  nextSentenceWaitSec: 2,
  autoNextGroup: false,
};

function loadGrammarPrefs(): GrammarRoomPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<GrammarRoomPrefs>;
    const rawWait = Number(parsed.nextSentenceWaitSec);
    return {
      showMnemonic: typeof parsed.showMnemonic === 'boolean' ? parsed.showMnemonic : true,
      showChinese: typeof parsed.showChinese === 'boolean' ? parsed.showChinese : true,
      showExplanation: typeof parsed.showExplanation === 'boolean' ? parsed.showExplanation : false,
      showWordProfiles:
        typeof parsed.showWordProfiles === 'boolean' ? parsed.showWordProfiles : false,
      showTypicalMistakes:
        typeof parsed.showTypicalMistakes === 'boolean' ? parsed.showTypicalMistakes : true,
      autoPlayOnCorrect:
        typeof parsed.autoPlayOnCorrect === 'boolean' ? parsed.autoPlayOnCorrect : true,
      autoCollapseCompleted:
        typeof parsed.autoCollapseCompleted === 'boolean' ? parsed.autoCollapseCompleted : false,
      nextSentenceWaitSec:
        Number.isFinite(rawWait) && rawWait >= 1 && rawWait <= 10 ? Math.round(rawWait) : 2,
      autoNextGroup: typeof parsed.autoNextGroup === 'boolean' ? parsed.autoNextGroup : false,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function saveGrammarPrefs(prefs: GrammarRoomPrefs): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

function formatTimer(sec: number): string {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const GrammarConfusionRoom: React.FC<GrammarConfusionRoomProps> = ({
  deckId,
  customDecks = [],
  initialChapterId,
  initialMode,
  initialGroupIndex = 0,
  settings,
  onUpdateSettings,
  onOpenVoiceSettings,
  onProgressChanged,
  onExit,
}) => {
  const deck = getGrammarDeckById(deckId, customDecks);
  const [chapterId, setChapterId] = useState(initialChapterId);
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [mode, setMode] = useState<'learn' | 'read'>(initialMode);
  const [prefs, setPrefs] = useState<GrammarRoomPrefs>(() => loadGrammarPrefs());

  const [progressMap, setProgressMap] = useState<Record<string, GrammarGroupProgressItem>>({});
  const [progressLoaded, setProgressLoaded] = useState(false);

  // Per-group interactive state
  const [solvedIds, setSolvedIds] = useState<Record<string, boolean>>({});
  const [filledMap, setFilledMap] = useState<Record<string, string>>({});
  const [wrongMap, setWrongMap] = useState<Record<string, boolean>>({});
  const [shakeSeqMap, setShakeSeqMap] = useState<Record<string, number>>({});
  const [revealedExpMap, setRevealedExpMap] = useState<Record<string, boolean>>({});
  const [focusedIdx, setFocusedIdx] = useState<number>(0);
  const [reExpandedIds, setReExpandedIds] = useState<Record<string, boolean>>({});
  const [mnemonicRevealed, setMnemonicRevealed] = useState(false);
  const [collapseCountdown, setCollapseCountdown] = useState<{
    sentenceId: string;
    remainingMs: number;
    totalMs: number;
  } | null>(null);

  // UI modals & auxiliary state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogChapterTab, setCatalogChapterTab] = useState(initialChapterId);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [speakingSentenceId, setSpeakingSentenceId] = useState<string | null>(null);
  const [wordPopover, setWordPopover] = useState<WordPopoverData | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [idlePaused, setIdlePaused] = useState(false);

  // Refs for timers & group-pass accounting
  const advanceTimerRef = useRef<number | null>(null);
  const autoNextGroupTimerRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const actionTokenRef = useRef<number>(0);
  const groupMistakesRef = useRef<number>(0);
  const groupCreditedRef = useRef<boolean>(false);
  const lastDurationFlushSecRef = useRef<number>(0);
  const elapsedSecRef = useRef<number>(0);
  const deckFinishedRef = useRef<boolean>(false);
  const lastActivityRef = useRef<number>(Date.now());
  const idleReminderEnabled = settings.idleReminderEnabled ?? true;
  const idleReminderMinutes = Math.max(1, settings.idleReminderMinutes || 5);

  const isLight = settings.theme === 'light';

  const chapter = useMemo(() => {
    if (!deck) return null;
    return deck.chapters.find((c) => c.id === chapterId) || deck.chapters[0] || null;
  }, [deck, chapterId]);

  const currentGroup: GrammarConfusionGroup | null = useMemo(() => {
    if (!chapter || chapter.groups.length === 0) return null;
    const safeIdx = Math.max(0, Math.min(chapter.groups.length - 1, groupIndex));
    return chapter.groups[safeIdx];
  }, [chapter, groupIndex]);

  const clearPendingTimers = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (autoNextGroupTimerRef.current !== null) {
      window.clearTimeout(autoNextGroupTimerRef.current);
      autoNextGroupTimerRef.current = null;
    }
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setCollapseCountdown(null);
  }, []);

  // Load persisted progress from D1
  useEffect(() => {
    let active = true;
    void api
      .getGrammarProgress(deckId)
      .then((res) => {
        if (!active) return;
        setProgressMap(res.progress || {});
        setProgressLoaded(true);
      })
      .catch(() => {
        if (active) setProgressLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [deckId]);

  // Reset idle pause whenever switching into/out of reading mode
  useEffect(() => {
    lastActivityRef.current = Date.now();
    if (mode === 'read') setIdlePaused(false);
  }, [mode]);

  // Activity tracker for idle pause reminder (active in learn mode only)
  useEffect(() => {
    const bump = () => {
      if (!idlePaused) lastActivityRef.current = Date.now();
    };
    window.addEventListener('keydown', bump, true);
    window.addEventListener('pointerdown', bump, true);
    return () => {
      window.removeEventListener('keydown', bump, true);
      window.removeEventListener('pointerdown', bump, true);
    };
  }, [idlePaused]);

  // Study timer (auto-pauses when tab is hidden, entire deck finished, or idle in learn mode)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'hidden' || deckFinishedRef.current) return;
      if (mode === 'learn' && idlePaused) return;
      if (
        mode === 'learn' &&
        idleReminderEnabled &&
        Date.now() - lastActivityRef.current >= idleReminderMinutes * 60 * 1000
      ) {
        setIdlePaused(true);
        return;
      }
      setElapsedSec((prev) => {
        elapsedSecRef.current = prev + 1;
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, idlePaused, idleReminderEnabled, idleReminderMinutes]);

  // Fullscreen sync
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Clean up audio & timers on unmount
  useEffect(() => {
    return () => {
      clearPendingTimers();
      actionTokenRef.current += 1;
      stopCurrentSpeech();
    };
  }, [clearPendingTimers]);

  // Initialize local state whenever group changes (or once D1 progress loads)
  const initGroupState = useCallback(
    (group: GrammarConfusionGroup, persisted?: GrammarGroupProgressItem, forceFresh = false) => {
      clearPendingTimers();
      actionTokenRef.current += 1;
      stopCurrentSpeech();
      setSpeakingSentenceId(null);
      setMnemonicRevealed(false);
      setReExpandedIds({});
      setWrongMap({});
      setShakeSeqMap({});
      setRevealedExpMap({});
      groupMistakesRef.current = 0;

      if (!forceFresh && persisted && persisted.completedSentenceIds.length > 0) {
        const doneSet = new Set(persisted.completedSentenceIds);
        const nextSolved: Record<string, boolean> = {};
        const nextFilled: Record<string, string> = {};
        let firstUnsolved = -1;

        group.sentences.forEach((s, idx) => {
          if (doneSet.has(s.id)) {
            nextSolved[s.id] = true;
            nextFilled[s.id] = s.answer;
          } else if (firstUnsolved === -1) {
            firstUnsolved = idx;
          }
        });

        setSolvedIds(nextSolved);
        setFilledMap(nextFilled);
        setFocusedIdx(firstUnsolved);
        groupCreditedRef.current = firstUnsolved === -1;
      } else {
        setSolvedIds({});
        setFilledMap({});
        setFocusedIdx(0);
        groupCreditedRef.current = false;
      }
    },
    [clearPendingTimers]
  );

  const lastInitGroupKeyRef = useRef<string>('');
  useEffect(() => {
    if (!currentGroup || !progressLoaded) return;
    const key = `${chapterId}::${currentGroup.id}`;
    if (lastInitGroupKeyRef.current === key) return;
    lastInitGroupKeyRef.current = key;
    initGroupState(currentGroup, progressMap[currentGroup.id], false);
  }, [chapterId, currentGroup, progressLoaded, progressMap, initGroupState]);

  // Remember exact last-studied chapter & group ONLY in learn mode (peeking at Read Mode must never overwrite learning cursor!)
  useEffect(() => {
    if (!chapter || !currentGroup || mode !== 'learn') return;
    saveGrammarLastPos(deckId, {
      chapterId: chapter.id,
      chapterOrderIndex: chapter.orderIndex,
      groupIndex,
    });
  }, [deckId, chapter, currentGroup, groupIndex, mode]);

  // Esc handling for modals (modals NEVER close on backdrop click!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (wordPopover) {
          e.preventDefault();
          setWordPopover(null);
        } else if (settingsOpen) {
          e.preventDefault();
          setSettingsOpen(false);
        } else if (catalogOpen) {
          e.preventDefault();
          setCatalogOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [wordPopover, settingsOpen, catalogOpen]);

  const updatePref = useCallback(<K extends keyof GrammarRoomPrefs>(key: K, val: GrammarRoomPrefs[K]) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: val };
      saveGrammarPrefs(next);
      return next;
    });
    if (key === 'showMnemonic' && val === false) {
      setMnemonicRevealed(false);
    }
  }, []);

  const flushDurationDelta = useCallback((): number => {
    const delta = Math.max(0, elapsedSecRef.current - lastDurationFlushSecRef.current);
    lastDurationFlushSecRef.current = elapsedSecRef.current;
    return delta;
  }, []);

  const handleExit = useCallback(async () => {
    clearPendingTimers();
    stopCurrentSpeech();
    const pendingSec = flushDurationDelta();
    if (pendingSec >= 3 && currentGroup && chapter) {
      await api
        .pingStudyDuration(pendingSec, deckId, mode === 'read' ? pendingSec : 0)
        .catch(() => undefined);
    }
    onProgressChanged();
    onExit();
  }, [clearPendingTimers, flushDurationDelta, currentGroup, chapter, deckId, mode, onProgressChanged, onExit]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  const handleSpeakSentence = useCallback(
    async (sentence: GrammarSentenceItem, e?: React.MouseEvent) => {
      e?.stopPropagation();
      setSpeakingSentenceId(sentence.id);
      try {
        await playSpeechText(sentence.fullSentence, {
          accent: settings.accent,
          speed: settings.ttsSpeed,
        });
      } finally {
        setSpeakingSentenceId((curr) => (curr === sentence.id ? null : curr));
      }
    },
    [settings.accent, settings.ttsSpeed]
  );

  const handleLookupWord = useCallback(
    async (rawWord: string, sentence: GrammarSentenceItem, e: React.MouseEvent) => {
      e.stopPropagation();
      const clean = rawWord.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '');
      if (!clean || clean.length < 1) return;

      setWordPopover({
        word: clean,
        ipa: '',
        pos: '',
        meaning: '',
        loading: true,
        sentenceEn: sentence.fullSentence,
        sentenceCn: sentence.translationCn,
      });

      try {
        const res = await api.lookupWord(clean);
        const firstPos = res.definitions?.[0]?.pos || '';
        setWordPopover({
          word: res.word || clean,
          ipa: res.ipaUs || res.ipaUk || '',
          ipaUk: res.ipaUk || '',
          pos: firstPos,
          meaning: res.meaningCn || res.definitions?.[0]?.cn || res.definitions?.[0]?.en || '暂无释义',
          loading: false,
          sentenceEn: sentence.fullSentence,
          sentenceCn: sentence.translationCn,
        });
      } catch {
        setWordPopover({
          word: clean,
          ipa: '',
          pos: '',
          meaning: '查询失败，请稍后重试',
          loading: false,
          sentenceEn: sentence.fullSentence,
          sentenceCn: sentence.translationCn,
        });
      }
    },
    []
  );

  const goToGroup = useCallback(
    (nextChapterId: string, nextIdx: number) => {
      if (!deck) return;
      const targetChapter = deck.chapters.find((c) => c.id === nextChapterId);
      if (!targetChapter || targetChapter.groups.length === 0) return;
      const clampedIdx = Math.max(0, Math.min(targetChapter.groups.length - 1, nextIdx));
      clearPendingTimers();
      actionTokenRef.current += 1;
      stopCurrentSpeech();
      lastInitGroupKeyRef.current = '';
      setChapterId(nextChapterId);
      setCatalogChapterTab(nextChapterId);
      setGroupIndex(clampedIdx);
    },
    [deck, clearPendingTimers]
  );

  const hasNextGroupInChapter = Boolean(chapter && groupIndex < chapter.groups.length - 1);
  const hasPrevGroupInChapter = groupIndex > 0;
  const nextChapter = useMemo(() => {
    if (!deck || !chapter) return null;
    const idx = deck.chapters.findIndex((c) => c.id === chapter.id);
    return idx >= 0 && idx < deck.chapters.length - 1 ? deck.chapters[idx + 1] : null;
  }, [deck, chapter]);

  const handleGoNextGroup = useCallback(() => {
    if (!chapter) return;
    if (groupIndex < chapter.groups.length - 1) {
      goToGroup(chapter.id, groupIndex + 1);
    } else if (nextChapter) {
      goToGroup(nextChapter.id, 0);
    }
  }, [chapter, groupIndex, goToGroup, nextChapter]);

  const handleGoPrevGroup = useCallback(() => {
    if (!chapter) return;
    if (groupIndex > 0) {
      goToGroup(chapter.id, groupIndex - 1);
    }
  }, [chapter, groupIndex, goToGroup]);

  const handleRestartGroup = useCallback(() => {
    if (!currentGroup) return;
    initGroupState(currentGroup, undefined, true);
  }, [currentGroup, initGroupState]);

  const handleClearWrongSlot = useCallback((sentenceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFilledMap((prev) => {
      const copy = { ...prev };
      delete copy[sentenceId];
      return copy;
    });
    setWrongMap((prev) => ({ ...prev, [sentenceId]: false }));
  }, []);

  // Handle picking an option from the fixed bottom word bank
  const handlePickOption = useCallback(
    (option: string) => {
      if (!currentGroup || !chapter || mode !== 'learn') return;

      // Determine target sentence: currently focused unfinished sentence, or fallback to first unfinished
      let targetIdx = focusedIdx;
      if (
        targetIdx < 0 ||
        targetIdx >= currentGroup.sentences.length ||
        solvedIds[currentGroup.sentences[targetIdx].id]
      ) {
        targetIdx = currentGroup.sentences.findIndex((s) => !solvedIds[s.id]);
        if (targetIdx === -1) return;
        setFocusedIdx(targetIdx);
      }

      const sentence = currentGroup.sentences[targetIdx];
      const isCorrect = option === sentence.answer;

      setFilledMap((prev) => ({ ...prev, [sentence.id]: option }));
      setRevealedExpMap((prev) => ({ ...prev, [sentence.id]: true }));

      if (!isCorrect) {
        setWrongMap((prev) => ({ ...prev, [sentence.id]: true }));
        setShakeSeqMap((prev) => ({ ...prev, [sentence.id]: (prev[sentence.id] || 0) + 1 }));
        groupMistakesRef.current += 1;
        soundEngine.playError(settings.sfxVolume);
        return;
      }

      // Correct answer flow!
      setWrongMap((prev) => ({ ...prev, [sentence.id]: false }));
      const nextSolved = { ...solvedIds, [sentence.id]: true };
      setSolvedIds(nextSolved);

      // Confetti celebration
      try {
        void confetti({
          particleCount: 44,
          spread: 60,
          startVelocity: 32,
          origin: { y: 0.62 },
          colors: ['#38bdf8', '#34d399', '#818cf8', '#fbbf24', '#f472b6'],
          disableForReducedMotion: true,
        });
      } catch {
        // ignore
      }

      soundEngine.playSuccess(settings.sfxVolume);

      const myToken = ++actionTokenRef.current;
      clearPendingTimers();

      const speechPromise = prefs.autoPlayOnCorrect
        ? handleSpeakSentence(sentence)
        : Promise.resolve();

      // Check completion status
      const completedSentenceIds = currentGroup.sentences
        .filter((s) => nextSolved[s.id])
        .map((s) => s.id);
      const nextUnsolvedIdx = currentGroup.sentences.findIndex((s) => !nextSolved[s.id]);
      const allDone = nextUnsolvedIdx === -1;

      const shouldCreditCompletion = allDone && !groupCreditedRef.current;
      if (shouldCreditCompletion) {
        groupCreditedRef.current = true;
      }

      const durationDelta = allDone ? flushDurationDelta() : 0;
      const mistakeDelta = allDone ? groupMistakesRef.current : 0;
      if (allDone) {
        groupMistakesRef.current = 0;
      }

      // Persist to D1 asynchronously
      void api
        .recordGrammarProgress({
          deckId,
          chapterId: chapter.id,
          groupId: currentGroup.id,
          completedSentenceIds,
          isGroupCompleted: allDone,
          incrementGroupCompletion: shouldCreditCompletion,
          mistakeDelta,
          durationSeconds: durationDelta,
        })
        .then((res) => {
          setProgressMap((prev) => ({
            ...prev,
            [currentGroup.id]: {
              chapterId: chapter.id,
              groupId: currentGroup.id,
              completedSentenceIds: res.completedSentenceIds,
              isCompleted: res.isCompleted,
              completedCount: res.completedCount,
              mistakeCount: res.mistakeCount,
              lastPracticedAt: new Date().toISOString(),
            },
          }));
          if (allDone) {
            onProgressChanged();
          }
        })
        .catch(() => undefined);

      // Flow Branch 1: 自动收起关闭（默认）— 已答对句保持展开，同时自动展开下一句方便作答；若开启自动下一组则等语音播完再跳转
      if (!prefs.autoCollapseCompleted) {
        setReExpandedIds((prev) => ({ ...prev, [sentence.id]: true }));
        if (nextUnsolvedIdx !== -1) {
          setFocusedIdx(nextUnsolvedIdx);
        } else {
          void speechPromise.then(() => {
            if (actionTokenRef.current !== myToken) return;
            if (!prefs.autoPlayOnCorrect) {
              soundEngine.playCompleteLesson(settings.sfxVolume);
            }
            if (prefs.autoNextGroup && (hasNextGroupInChapter || Boolean(nextChapter))) {
              autoNextGroupTimerRef.current = window.setTimeout(() => {
                if (actionTokenRef.current !== myToken) return;
                autoNextGroupTimerRef.current = null;
                handleGoNextGroup();
              }, 350);
            }
          });
        }
        return;
      }

      // Flow Branch 2: 自动收起开启 — 等语音播放完毕后，在解析尾端启动圆形倒计时（默认 2s），倒计时结束消失并收起本句
      void speechPromise.then(() => {
        if (actionTokenRef.current !== myToken) return;
        const totalMs = Math.max(1, Math.min(10, prefs.nextSentenceWaitSec || 2)) * 1000;
        const startedAt = Date.now();
        setCollapseCountdown({ sentenceId: sentence.id, remainingMs: totalMs, totalMs });

        countdownIntervalRef.current = window.setInterval(() => {
          if (actionTokenRef.current !== myToken) {
            if (countdownIntervalRef.current !== null) {
              window.clearInterval(countdownIntervalRef.current);
              countdownIntervalRef.current = null;
            }
            return;
          }
          const left = Math.max(0, totalMs - (Date.now() - startedAt));
          if (left <= 0) {
            if (countdownIntervalRef.current !== null) {
              window.clearInterval(countdownIntervalRef.current);
              countdownIntervalRef.current = null;
            }
            setCollapseCountdown(null);
            setReExpandedIds((prev) => ({ ...prev, [sentence.id]: false }));
            if (nextUnsolvedIdx !== -1) {
              setFocusedIdx(nextUnsolvedIdx);
            } else {
              setFocusedIdx(-1);
              if (!prefs.autoPlayOnCorrect) {
                soundEngine.playCompleteLesson(settings.sfxVolume);
              }
              if (prefs.autoNextGroup && (hasNextGroupInChapter || Boolean(nextChapter))) {
                handleGoNextGroup();
              }
            }
          } else {
            setCollapseCountdown({ sentenceId: sentence.id, remainingMs: left, totalMs });
          }
        }, 50);
      });
    },
    [
      currentGroup,
      chapter,
      mode,
      focusedIdx,
      solvedIds,
      settings.sfxVolume,
      prefs.autoPlayOnCorrect,
      prefs.autoCollapseCompleted,
      prefs.nextSentenceWaitSec,
      prefs.autoNextGroup,
      handleSpeakSentence,
      flushDurationDelta,
      deckId,
      onProgressChanged,
      clearPendingTimers,
      hasNextGroupInChapter,
      nextChapter,
      handleGoNextGroup,
    ]
  );

  // Number key shortcuts 1..9 + Enter key to jump next group after completion
  useEffect(() => {
    if (mode !== 'learn' || settingsOpen || catalogOpen || wordPopover || idlePaused || !currentGroup) {
      return undefined;
    }
    const allSolvedNow =
      currentGroup.sentences.length > 0 &&
      currentGroup.sentences.every((s) => Boolean(solvedIds[s.id]));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter' && allSolvedNow) {
        e.preventDefault();
        if (hasNextGroupInChapter || nextChapter) {
          handleGoNextGroup();
        } else {
          void handleExit();
        }
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= currentGroup.options.length) {
        e.preventDefault();
        handlePickOption(currentGroup.options[num - 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    settingsOpen,
    catalogOpen,
    wordPopover,
    idlePaused,
    currentGroup,
    solvedIds,
    hasNextGroupInChapter,
    nextChapter,
    handleGoNextGroup,
    handleExit,
    handlePickOption,
  ]);

  // Render clickable English text segment (each word clickable for dictionary lookup)
  const renderClickableText = (text: string, sentence: GrammarSentenceItem) => {
    const tokens = text.split(/(\s+)/);
    return tokens.map((tok, idx) => {
      if (!tok || /^\s+$/.test(tok)) {
        return <React.Fragment key={idx}>{tok}</React.Fragment>;
      }
      const hasLetters = /[A-Za-z]/.test(tok);
      if (!hasLetters) {
        return <React.Fragment key={idx}>{tok}</React.Fragment>;
      }
      return (
        <span
          key={idx}
          role="button"
          tabIndex={-1}
          title="点击查词"
          onClick={(e) => void handleLookupWord(tok, sentence, e)}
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

  // Render English sentence with blank/filled capsule
  const renderSentenceLine = (
    sentence: GrammarSentenceItem,
    state: 'active' | 'completed-collapsed' | 'reading'
  ) => {
    const parts = sentence.template.split('___');
    const before = parts[0] || '';
    const after = parts.slice(1).join('___');
    const isSolved = Boolean(solvedIds[sentence.id]);
    const isWrong = Boolean(wrongMap[sentence.id]);
    const filled = state === 'reading' || state === 'completed-collapsed' ? sentence.answer : filledMap[sentence.id];

    const slotEl = (() => {
      if (state === 'reading' || state === 'completed-collapsed' || isSolved) {
        return (
          <span
            className={`mx-0.5 inline-flex items-center rounded-lg border px-2.5 py-0.5 font-extrabold transition ${
              isLight
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
            }`}
          >
            {filled || sentence.answer}
          </span>
        );
      }

      if (isWrong && filled) {
        return (
          <button
            key={`wrong-${shakeSeqMap[sentence.id] || 0}`}
            type="button"
            onClick={(e) => handleClearWrongSlot(sentence.id, e)}
            title="点击清空重选"
            className={`mx-0.5 inline-flex items-center gap-1 rounded-lg border-2 px-2.5 py-0.5 font-extrabold animate-shake transition cursor-pointer ${
              isLight
                ? 'border-rose-500 bg-rose-50 text-rose-600 hover:bg-rose-100'
                : 'border-rose-500 bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 shadow-[0_0_14px_rgba(244,63,94,0.25)]'
            }`}
          >
            <span>{filled}</span>
            <X className="h-3.5 w-3.5 opacity-80" />
          </button>
        );
      }

      return (
        <span
          className={`mx-1 inline-flex min-w-[76px] items-center justify-center rounded-lg border-2 border-dashed px-3 py-0.5 text-sm font-bold align-baseline ${
            isLight
              ? 'border-blue-400 bg-blue-50/70 text-blue-500'
              : 'border-cyan-400/70 bg-cyan-400/10 text-cyan-300'
          }`}
        >
          ?
        </span>
      );
    })();

    return (
      <div
        className={`leading-relaxed tracking-[0.01em] ${
          state === 'completed-collapsed'
            ? 'text-[15px] sm:text-base font-medium'
            : 'text-lg sm:text-[21px] font-semibold'
        }`}
      >
        {renderClickableText(before, sentence)}
        {slotEl}
        {renderClickableText(after, sentence)}
      </div>
    );
  };

  if (!deck || !chapter || !currentGroup) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#081020] text-slate-300 p-6">
        <p className="text-sm">未找到对应语法章节数据</p>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white cursor-pointer"
        >
          返回语法列表
        </button>
      </div>
    );
  }

  const chapterCompletedGroups = chapter.groups.filter((g) => progressMap[g.id]?.isCompleted).length;
  const chapterPct =
    chapter.groups.length > 0
      ? Math.round((chapterCompletedGroups / chapter.groups.length) * 100)
      : 0;

  const solvedCountInGroup = currentGroup.sentences.filter((s) => solvedIds[s.id]).length;
  const totalInGroup = currentGroup.sentences.length;
  const isGroupAllSolved = solvedCountInGroup >= totalInGroup && totalInGroup > 0;
  deckFinishedRef.current =
    mode === 'learn' && isGroupAllSolved && !hasNextGroupInChapter && !nextChapter;
  const groupProgressDisplay =
    mode === 'read'
      ? `${totalInGroup} / ${totalInGroup}`
      : isGroupAllSolved
        ? `${totalInGroup} / ${totalInGroup}`
        : `${Math.min(totalInGroup, Math.max(1, (focusedIdx >= 0 ? focusedIdx : solvedCountInGroup) + 1))} / ${totalInGroup}`;

  const showMnemonicContent = mode === 'read' || prefs.showMnemonic || mnemonicRevealed;

  return (
    <div
      className={`relative flex h-screen w-full flex-col overflow-hidden transition-colors duration-300 select-none ${
        isLight ? 'bg-[#f4f7fb] text-slate-900' : 'bg-[#081020] text-slate-100'
      }`}
      style={
        !isLight
          ? {
              backgroundImage:
                'radial-gradient(circle at 50% 0%, rgba(37,99,235,0.16), transparent 55%), radial-gradient(circle at 80% 100%, rgba(14,165,233,0.09), transparent 45%)',
            }
          : undefined
      }
    >
      {/* Top 3px gradient progress bar (consistent with PracticeRoom) */}
      <div className={`h-[3px] w-full shrink-0 ${isLight ? 'bg-slate-200' : 'bg-slate-800/80'}`}>
        <div
          className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 transition-all duration-300"
          style={{ width: `${chapterPct}%` }}
        />
      </div>

      {/* ==================== TOP HEADER BAR (Aligned with VocabLearnRoom & PracticeRoom) ==================== */}
      <header
        className={`relative z-30 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b shrink-0 ${
          isLight ? 'border-slate-200 bg-white/90' : 'border-white/8 bg-[#0b1529]/85'
        } backdrop-blur-md`}
      >
        {/* Left: Back + Chapter Title + Thin Progress */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => void handleExit()}
            aria-label="返回章节目录"
            title="返回章节目录"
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
              <span className="truncate text-sm font-extrabold max-w-[170px] sm:max-w-[260px]">
                第 {chapter.orderIndex} 章 · {deck.title}
              </span>
              <span
                className={`text-xs font-bold tabular-nums ${
                  isLight ? 'text-blue-600' : 'text-cyan-400'
                }`}
              >
                {chapterCompletedGroups}/{chapter.groups.length} 组
              </span>
            </div>
            <div
              className={`mt-1.5 h-1.5 w-32 sm:w-44 overflow-hidden rounded-full ${
                isLight ? 'bg-slate-200' : 'bg-white/10'
              }`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${chapterPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Center: Group Switcher + Directory + Timer */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!hasPrevGroupInChapter}
              onClick={handleGoPrevGroup}
              title="上一组"
              aria-label="上一组"
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                hasPrevGroupInChapter
                  ? isLight
                    ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/12 cursor-pointer'
                  : 'border-transparent opacity-30 cursor-not-allowed'
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setCatalogChapterTab(chapter.id);
                setCatalogOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                isLight
                  ? 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
                  : 'border-white/12 bg-white/6 text-slate-100 hover:border-cyan-400/40 hover:bg-white/12'
              }`}
            >
              <List className="h-3.5 w-3.5 text-cyan-400" />
              <span className="tabular-nums">
                第 {groupIndex + 1} / {chapter.groups.length} 组
              </span>
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>

            <button
              type="button"
              disabled={!hasNextGroupInChapter && !nextChapter}
              onClick={handleGoNextGroup}
              title={hasNextGroupInChapter ? '下一组' : nextChapter ? '进入下一章' : '已是最后一组'}
              aria-label="下一组"
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                hasNextGroupInChapter || nextChapter
                  ? isLight
                    ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/12 cursor-pointer'
                  : 'border-transparent opacity-30 cursor-not-allowed'
              }`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-1.5 text-xs font-bold">
            <span className="text-slate-400">耗时</span>
            <span className={`tabular-nums text-sm ${isLight ? 'text-blue-600' : 'text-cyan-300'}`}>
              {formatTimer(elapsedSec)}
            </span>
          </div>
        </div>

        {/* Right Controls: Learn/Read Segmented Pill + Fullscreen + Settings Gear */}
        <div className="flex items-center gap-2">
          <div
            className={`inline-flex items-center rounded-xl p-0.5 border text-xs font-bold ${
              isLight ? 'border-slate-200 bg-slate-100' : 'border-white/10 bg-white/5'
            }`}
          >
            <button
              type="button"
              onClick={() => setMode('learn')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition cursor-pointer ${
                mode === 'learn'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : isLight
                    ? 'text-slate-500 hover:text-slate-800'
                    : 'text-slate-400 hover:text-white'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              学习
            </button>
            <button
              type="button"
              onClick={() => setMode('read')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition cursor-pointer ${
                mode === 'read'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : isLight
                    ? 'text-slate-500 hover:text-slate-800'
                    : 'text-slate-400 hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              阅读
            </button>
          </div>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            title={isFullscreen ? '退出全屏' : '全屏专注'}
            aria-label={isFullscreen ? '退出全屏' : '全屏专注'}
            className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
              isLight
                ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="语法练习设置"
            aria-label="语法练习设置"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
              isLight
                ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* ==================== MAIN SCROLLABLE STAGE ==================== */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="mx-auto max-w-3xl space-y-6 pb-6">
          {/* 1. 顶部词组与口诀区（公用区域：无边框大字对比词 + 小号 vs 与进度 + 无边框口诀） */}
          <section className="flex flex-col items-center text-center space-y-2.5">
            {/* 第一行（易混词组）：大号无边框对比词 + 小号 vs + 小号进度 */}
            <div className="flex flex-wrap items-baseline justify-center gap-x-2.5 gap-y-1">
              {currentGroup.contrastWords.map((word, idx) => (
                <React.Fragment key={`${word}-${idx}`}>
                  <span
                    className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
                      isLight ? 'text-blue-700' : 'text-cyan-200'
                    }`}
                  >
                    {word}
                  </span>
                  {idx < currentGroup.contrastWords.length - 1 && (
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
                  isGroupAllSolved && mode === 'learn'
                    ? isLight
                      ? 'text-emerald-600'
                      : 'text-emerald-400'
                    : isLight
                      ? 'text-slate-400'
                      : 'text-slate-400'
                }`}
              >
                {isGroupAllSolved && mode === 'learn' && <Check className="h-3 w-3" />}
                <span>{groupProgressDisplay}</span>
              </span>

              {currentGroup.posPattern && (
                <span
                  title="词性对照模式"
                  className={`ml-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${
                    isLight
                      ? 'bg-indigo-50 text-indigo-600'
                      : 'bg-indigo-500/15 text-indigo-300'
                  }`}
                >
                  {currentGroup.posPattern}
                </span>
              )}

              {currentGroup.relatedLesson && (
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                    isLight ? 'bg-slate-100 text-slate-500' : 'bg-white/8 text-slate-400'
                  }`}
                >
                  {currentGroup.relatedLesson}
                </span>
              )}
            </div>

            {/* 紧接下方（公用口诀）：移除边框，直接展示精炼口诀 + 可选原版英文记忆口诀 */}
            {showMnemonicContent ? (
              <div className="max-w-2xl px-2 py-0.5 space-y-1 select-text">
                <div
                  className={`text-xs sm:text-sm font-semibold leading-relaxed ${
                    isLight ? 'text-amber-700' : 'text-amber-300/90'
                  }`}
                >
                  <span>{currentGroup.mnemonic}</span>
                </div>
                {currentGroup.memoryTipEn && (
                  <div
                    className={`text-[11px] sm:text-xs leading-relaxed ${
                      isLight ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    {currentGroup.memoryTipEn}
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setMnemonicRevealed(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  isLight
                    ? 'text-slate-400 hover:text-blue-600'
                    : 'text-slate-400 hover:text-cyan-300'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>点击查看口诀</span>
              </button>
            )}

            {/* 英英词性与简明释义对照条（阅读模式 / 已通关 / 或开启设置时展示） */}
            {currentGroup.wordProfiles &&
              currentGroup.wordProfiles.length > 0 &&
              (mode === 'read' || isGroupAllSolved || prefs.showWordProfiles) && (
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2 max-w-2xl select-text">
                  {currentGroup.wordProfiles.map((wp, wIdx) => (
                    <div
                      key={`${wp.word}-${wIdx}`}
                      className={`inline-flex items-baseline gap-1.5 rounded-xl px-3 py-1.5 text-xs ${
                        isLight
                          ? 'bg-white/90 text-slate-700 shadow-2xs'
                          : 'bg-white/[0.05] text-slate-200'
                      }`}
                    >
                      <span
                        className={`font-extrabold ${
                          isLight ? 'text-blue-700' : 'text-cyan-300'
                        }`}
                      >
                        {wp.word}
                      </span>
                      <span
                        className={`font-mono text-[10px] ${
                          isLight ? 'text-slate-400' : 'text-slate-400'
                        }`}
                      >
                        ({wp.pos}.)
                      </span>
                      <span className={isLight ? 'text-slate-600' : 'text-slate-300'}>
                        {wp.defEn}
                      </span>
                    </div>
                  ))}
                </div>
              )}
          </section>

          {/* 2. 多句手风琴列表（主舞台） */}
          <section className="space-y-3">
            {currentGroup.sentences.map((sentence, idx) => {
              const isSolved = Boolean(solvedIds[sentence.id]);
              const isWrong = Boolean(wrongMap[sentence.id]);
              const isSpeaking = speakingSentenceId === sentence.id;

              // Reading mode: EVERY item fully expanded with answers, Chinese, explanation, speaker
              if (mode === 'read') {
                return (
                  <div
                    key={sentence.id}
                    className={`rounded-2xl border p-5 transition select-text ${
                      isLight
                        ? 'border-slate-200 bg-white shadow-xs'
                        : 'border-white/10 bg-[#0d1930]/90 shadow-lg shadow-black/20'
                    }`}
                  >
                    {/* Layer 1: English sentence (with answer highlighted) + right speaker */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span
                          className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            isLight
                              ? 'bg-blue-50 text-blue-600'
                              : 'bg-cyan-500/15 text-cyan-300'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          {renderSentenceLine(sentence, 'reading')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => void handleSpeakSentence(sentence, e)}
                        title="朗读整句"
                        aria-label="朗读整句"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
                          isSpeaking
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300 animate-pulse'
                            : isLight
                              ? 'border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:border-cyan-400/50 hover:bg-cyan-500/15 hover:text-cyan-300'
                        }`}
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Layer 2: Chinese translation */}
                    <p
                      className={`mt-3 pl-9 text-sm font-medium ${
                        isLight ? 'text-slate-600' : 'text-slate-300'
                      }`}
                    >
                      {sentence.translationCn}
                    </p>

                    {/* Layer 3: Context & Explanation */}
                    <div
                      className={`mt-3 ml-9 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                        isLight
                          ? 'border-blue-100 bg-blue-50/60 text-slate-700'
                          : 'border-cyan-500/20 bg-cyan-950/35 text-slate-300'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Lightbulb
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isLight ? 'text-blue-600' : 'text-cyan-400'
                          }`}
                        />
                        {sentence.contextLabel && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                              isLight
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-cyan-500/20 text-cyan-300'
                            }`}
                          >
                            {sentence.contextLabel}
                          </span>
                        )}
                        <span>{sentence.explanation}</span>
                      </div>
                    </div>
                  </div>
                );
              }

              // Learning mode: 3 Accordion states
              const isReExpanded = Boolean(reExpandedIds[sentence.id]);
              const isExpanded = focusedIdx === idx || isReExpanded;

              // State A: Completed & Collapsed (收起态：仅展示完整英文句（高亮答案）+ 右侧朗读喇叭，点击可重新展开)
              if (isSolved && !isExpanded) {
                return (
                  <div
                    key={sentence.id}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      setReExpandedIds((prev) => ({ ...prev, [sentence.id]: true }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setReExpandedIds((prev) => ({ ...prev, [sentence.id]: true }));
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
                      <div className="min-w-0 flex-1">
                        {renderSentenceLine(sentence, 'completed-collapsed')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => void handleSpeakSentence(sentence, e)}
                      title="朗读整句"
                      aria-label="朗读整句"
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
                        isSpeaking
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
              if (!isSolved && !isExpanded) {
                return (
                  <button
                    key={sentence.id}
                    type="button"
                    onClick={() => setFocusedIdx(idx)}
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
                        {idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm font-semibold">
                        第 {idx + 1} 句 · 待完成
                      </span>
                    </div>
                    <ChevronDown className="h-4 w-4 opacity-50" />
                  </button>
                );
              }

              // State C: Expanded (当前聚焦句 或 已完成被点击重新展开) — strictly 3 layers!
              const showExpHere =
                prefs.showExplanation || Boolean(revealedExpMap[sentence.id]) || isSolved || isWrong;

              return (
                <div
                  key={sentence.id}
                  className={`rounded-2xl border-2 p-5 sm:p-6 transition-all select-text ${
                    isSolved
                      ? isLight
                        ? 'border-emerald-300 bg-white shadow-md shadow-emerald-500/5'
                        : 'border-emerald-400/50 bg-[#0d1c30] shadow-xl shadow-emerald-500/10'
                      : isWrong
                        ? isLight
                          ? 'border-rose-300 bg-white shadow-md shadow-rose-500/10'
                          : 'border-rose-500/50 bg-[#181326] shadow-xl shadow-rose-500/10'
                        : isLight
                          ? 'border-blue-500/70 bg-white shadow-md shadow-blue-500/10'
                          : 'border-cyan-400/50 bg-[#0d1930] shadow-xl shadow-cyan-500/10'
                  }`}
                >
                  {/* Layer 1: English Sentence (blanked) + right speaker after solved */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span
                        className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                          isSolved
                            ? 'bg-emerald-500 text-white'
                            : isLight
                              ? 'bg-blue-600 text-white'
                              : 'bg-cyan-400 text-slate-950'
                        }`}
                      >
                        {isSolved ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        {renderSentenceLine(sentence, 'active')}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isSolved && (
                        <button
                          type="button"
                          onClick={(e) => void handleSpeakSentence(sentence, e)}
                          title="朗读整句"
                          aria-label="朗读整句"
                          className={`flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
                            isSpeaking
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300 animate-pulse'
                              : isLight
                                ? 'border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600'
                                : 'border-white/10 bg-white/5 text-slate-300 hover:border-cyan-400/50 hover:bg-cyan-500/15 hover:text-cyan-300'
                          }`}
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      )}
                      {isSolved && isReExpanded && (
                        <button
                          type="button"
                          onClick={() =>
                            setReExpandedIds((prev) => ({ ...prev, [sentence.id]: false }))
                          }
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

                  {/* Layer 2: Chinese Translation (controlled by prefs.showChinese, default ON) */}
                  {prefs.showChinese && (
                    <p
                      className={`mt-3 pl-9 text-sm sm:text-[15px] font-medium ${
                        isLight ? 'text-slate-600' : 'text-slate-300'
                      }`}
                    >
                      {sentence.translationCn}
                    </p>
                  )}

                  {/* Layer 3: Context & Explanation (default OFF; expands on answer or manual click) */}
                  <div className="mt-3.5 pl-9">
                    {showExpHere ? (
                      <div
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed animate-fade-up ${
                          isWrong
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
                              isWrong
                                ? 'text-rose-400'
                                : isLight
                                  ? 'text-blue-600'
                                  : 'text-cyan-400'
                            }`}
                          />
                          {sentence.contextLabel && (
                            <span
                              className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                                isWrong
                                  ? isLight
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-rose-500/20 text-rose-300'
                                  : isLight
                                    ? 'bg-blue-100 text-blue-700'
                                    : 'bg-cyan-500/20 text-cyan-300'
                              }`}
                            >
                              {sentence.contextLabel}
                            </span>
                          )}
                          <span>{sentence.explanation}</span>
                        </div>

                        {/* Circular Countdown Ring right after Explanation (auto-disappears at 0) */}
                        {collapseCountdown && collapseCountdown.sentenceId === sentence.id && (
                          <div
                            title="倒计时结束后自动收起本句"
                            aria-label={`自动收起倒计时 ${Math.ceil(collapseCountdown.remainingMs / 1000)} 秒`}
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
                                  (1 - collapseCountdown.remainingMs / collapseCountdown.totalMs)
                                }
                                className={isLight ? 'text-blue-600' : 'text-cyan-400'}
                              />
                            </svg>
                            <span
                              className={`absolute text-[11px] font-extrabold tabular-nums ${
                                isLight ? 'text-blue-700' : 'text-cyan-300'
                              }`}
                            >
                              {Math.ceil(collapseCountdown.remainingMs / 1000)}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedExpMap((prev) => ({ ...prev, [sentence.id]: true }))
                        }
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
                </div>
              );
            })}
          </section>

          {/* 3. 典型错句排雷卡片（来自 Lexkite 真实学习者错句库：阅读模式常显，学习模式通关后自动展示） */}
          {currentGroup.mistakes &&
            currentGroup.mistakes.length > 0 &&
            (mode === 'read' || (isGroupAllSolved && prefs.showTypicalMistakes)) && (
              <section
                className={`rounded-2xl border p-4 sm:p-5 space-y-3 select-text animate-fade-up ${
                  isLight
                    ? 'border-amber-200/80 bg-amber-50/55'
                    : 'border-amber-500/20 bg-amber-500/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle
                      className={`h-4 w-4 shrink-0 ${
                        isLight ? 'text-amber-600' : 'text-amber-400'
                      }`}
                    />
                    <span
                      className={`text-xs font-extrabold ${
                        isLight ? 'text-amber-900' : 'text-amber-200'
                      }`}
                    >
                      典型错句避坑（Typical Learner Mistake）
                    </span>
                  </div>
                  {currentGroup.sourceName && (
                    <span className="text-[10px] text-slate-400">{currentGroup.sourceName}</span>
                  )}
                </div>

                <div className="space-y-2.5">
                  {currentGroup.mistakes.map((mk, mIdx) => {
                    const mkSpeakId = `mistake-${currentGroup.id}-${mIdx}`;
                    const isMkSpeaking = speakingSentenceId === mkSpeakId;
                    return (
                      <div
                        key={mkSpeakId}
                        className={`rounded-xl p-3 space-y-1.5 ${
                          isLight ? 'bg-white/90' : 'bg-[#0b1528]/80'
                        }`}
                      >
                        <div className="flex items-start gap-2 text-xs sm:text-sm">
                          <span className="mt-0.5 shrink-0 font-bold text-rose-500">✗</span>
                          <span
                            className={`line-through decoration-rose-400/80 ${
                              isLight ? 'text-rose-700/85' : 'text-rose-300/85'
                            }`}
                          >
                            {mk.wrong}
                          </span>
                        </div>
                        <div className="flex items-start justify-between gap-2 text-xs sm:text-sm">
                          <div className="flex items-start gap-2 min-w-0 flex-1">
                            <span className="mt-0.5 shrink-0 font-bold text-emerald-500">✓</span>
                            <span
                              className={`font-semibold ${
                                isLight ? 'text-emerald-800' : 'text-emerald-300'
                              }`}
                            >
                              {mk.right}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              setSpeakingSentenceId(mkSpeakId);
                              try {
                                await playSpeechText(mk.right, {
                                  accent: settings.accent,
                                  speed: settings.ttsSpeed,
                                });
                              } finally {
                                setSpeakingSentenceId((curr) =>
                                  curr === mkSpeakId ? null : curr
                                );
                              }
                            }}
                            title="朗读正确例句"
                            aria-label="朗读正确例句"
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition cursor-pointer ${
                              isMkSpeaking
                                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300 animate-pulse'
                                : isLight
                                  ? 'border-slate-200 bg-slate-50 text-slate-600 hover:text-blue-600'
                                  : 'border-white/10 bg-white/5 text-slate-300 hover:text-cyan-300'
                            }`}
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {(mk.noteCn || mk.note) && (
                          <div
                            className={`pl-5 text-[11px] sm:text-xs leading-relaxed ${
                              isLight ? 'text-slate-600' : 'text-slate-300'
                            }`}
                          >
                            {mk.noteCn && <span>{mk.noteCn}</span>}
                            {mk.note && (
                              <span
                                className={`${mk.noteCn ? 'ml-1.5 opacity-70' : ''}`}
                              >
                                {mk.noteCn ? `(${mk.note})` : mk.note}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

          {/* Group Completion CTA in Learn Mode: clean borderless button + Enter shortcut */}
          {mode === 'learn' && isGroupAllSolved && (
            <div className="flex justify-center pt-2 animate-fade-up">
              {hasNextGroupInChapter || nextChapter ? (
                <button
                  type="button"
                  onClick={handleGoNextGroup}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-blue-500 transition cursor-pointer"
                >
                  <span>
                    {hasNextGroupInChapter
                      ? '恭喜通关，下一组'
                      : `恭喜通关，进入第 ${nextChapter!.orderIndex} 章`}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                  <span className="ml-0.5 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono">
                    Enter
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleExit()}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 transition cursor-pointer"
                >
                  <span>恭喜通关，返回目录</span>
                  <span className="ml-0.5 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono">
                    Enter
                  </span>
                </button>
              )}
            </div>
          )}

          {mode === 'read' && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={!hasPrevGroupInChapter}
                onClick={handleGoPrevGroup}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
                  hasPrevGroupInChapter
                    ? isLight
                      ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer'
                      : 'border-white/12 bg-white/6 text-slate-200 hover:bg-white/12 cursor-pointer'
                    : 'border-transparent opacity-30 cursor-not-allowed'
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
                上一组
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('learn');
                  handleRestartGroup();
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold transition cursor-pointer ${
                  isLight
                    ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                    : 'border-cyan-400/35 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/20'
                }`}
              >
                <GraduationCap className="h-4 w-4" />
                立即测验本组
              </button>

              <button
                type="button"
                disabled={!hasNextGroupInChapter && !nextChapter}
                onClick={handleGoNextGroup}
                className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold transition ${
                  hasNextGroupInChapter || nextChapter
                    ? 'bg-blue-600 text-white hover:bg-blue-500 cursor-pointer'
                    : 'bg-slate-700/40 text-slate-500 cursor-not-allowed'
                }`}
              >
                <span>{hasNextGroupInChapter ? '下一组' : nextChapter ? `进入第 ${nextChapter.orderIndex} 章` : '已是最后一组'}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </main>

      {/* ==================== 3. 底部固定词库（仅学习模式常驻，选项点击不消失） ==================== */}
      {mode === 'learn' && (
        <footer
          className={`relative z-20 shrink-0 border-t px-4 sm:px-6 py-4 backdrop-blur-md ${
            isLight ? 'border-slate-200 bg-white/95' : 'border-white/10 bg-[#0b1529]/92'
          }`}
        >
          <div className="mx-auto max-w-3xl">
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              {currentGroup.options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  disabled={isGroupAllSolved}
                  onClick={() => handlePickOption(opt)}
                  className={`group relative inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-sm sm:text-base font-extrabold transition ${
                    isGroupAllSolved
                      ? isLight
                        ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-default opacity-60'
                        : 'border-white/8 bg-white/4 text-slate-500 cursor-default opacity-50'
                      : isLight
                        ? 'border-slate-200 bg-white text-slate-800 shadow-xs hover:-translate-y-0.5 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 active:translate-y-0 cursor-pointer'
                        : 'border-white/15 bg-white/[0.07] text-slate-100 shadow-md hover:-translate-y-0.5 hover:border-cyan-400/70 hover:bg-cyan-500/18 hover:text-cyan-200 active:translate-y-0 cursor-pointer'
                  }`}
                >
                  {settings.showShortcutHints && !isGroupAllSolved && (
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
                  <span>{opt}</span>
                </button>
              ))}
            </div>
          </div>
        </footer>
      )}

      {/* ==================== 词典查词弹窗（复用 WordDetailPopover） ==================== */}
      <WordDetailPopover
        data={wordPopover}
        accent={settings.accent}
        speed={settings.ttsSpeed}
        onClose={() => setWordPopover(null)}
      />

      {/* ==================== 章节与词组目录弹窗（点击遮罩不关闭） ==================== */}
      {catalogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs select-text">
          <div
            className={`flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
              isLight
                ? 'border-slate-200 bg-white text-slate-900'
                : 'border-white/12 bg-[#0d182d] text-slate-100'
            }`}
          >
            <div
              className={`flex items-center justify-between border-b px-5 py-4 ${
                isLight ? 'border-slate-100' : 'border-white/10'
              }`}
            >
              <div>
                <h3 className="text-base font-extrabold">章节与词组目录</h3>
                <p className="mt-0.5 text-xs text-slate-400">选择章节或点击任意词组快速跳转</p>
              </div>
              <button
                type="button"
                onClick={() => setCatalogOpen(false)}
                className={`rounded-lg p-1.5 transition cursor-pointer ${
                  isLight ? 'text-slate-400 hover:bg-slate-100' : 'text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Chapter Tabs */}
            <div
              className={`flex gap-2 border-b px-5 py-3 ${
                isLight ? 'border-slate-100 bg-slate-50/70' : 'border-white/8 bg-white/[0.02]'
              }`}
            >
              {deck.chapters.map((ch) => {
                const active = catalogChapterTab === ch.id;
                const chDone = ch.groups.filter((g) => progressMap[g.id]?.isCompleted).length;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setCatalogChapterTab(ch.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'bg-blue-600 text-white shadow-xs'
                        : isLight
                          ? 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                          : 'bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span>第 {ch.orderIndex} 章</span>
                    <span className="opacity-75">
                      {chDone}/{ch.groups.length}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Group Grid */}
            <div className="flex-1 overflow-y-auto p-5">
              {(() => {
                const targetCh =
                  deck.chapters.find((c) => c.id === catalogChapterTab) || deck.chapters[0];
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {targetCh.groups.map((g, gIdx) => {
                      const isCurrent = targetCh.id === chapter.id && gIdx === groupIndex;
                      const done = Boolean(progressMap[g.id]?.isCompleted);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            goToGroup(targetCh.id, gIdx);
                            setCatalogOpen(false);
                          }}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                            isCurrent
                              ? isLight
                                ? 'border-blue-500 bg-blue-50 text-blue-700'
                                : 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                              : done
                                ? isLight
                                  ? 'border-emerald-200 bg-emerald-50/50 text-slate-800 hover:bg-emerald-50'
                                  : 'border-emerald-500/25 bg-emerald-500/8 text-slate-200 hover:bg-emerald-500/15'
                                : isLight
                                  ? 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/20'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] opacity-60">
                                {String(g.orderIndex).padStart(2, '0')}
                              </span>
                              <span className="truncate text-xs sm:text-sm font-bold">
                                {g.contrastWords.join(' / ')}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] opacity-60">
                              {g.tag} · {g.sentences.length} 句
                            </div>
                          </div>
                          {done && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 齿轮设置弹窗（点击遮罩不关闭） ==================== */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs select-text">
          <div
            className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${
              isLight
                ? 'border-slate-200 bg-white text-slate-900'
                : 'border-white/12 bg-[#0d182d] text-slate-100'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/15">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-blue-500" />
                <h3 className="text-base font-extrabold">单词混淆解析设置</h3>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className={`rounded-lg p-1.5 transition cursor-pointer ${
                  isLight ? 'text-slate-400 hover:bg-slate-100' : 'text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[62vh] overflow-y-auto pr-0.5 space-y-2.5">
              {(
                [
                  {
                    key: 'showMnemonic',
                    label: '显示口诀',
                    desc: '关闭后顶部口诀收起为“点击查看口诀”',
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
                    key: 'showWordProfiles',
                    label: '答题前显示英英释义',
                    desc: '默认答题通关或阅读模式再显示，开启后提前展示词性与英英释义',
                  },
                  {
                    key: 'showTypicalMistakes',
                    label: '通关后显示典型错句排雷',
                    desc: '展示常见错句、正确改写与错因解析，强化避坑记忆',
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
                const checked = prefs[item.key];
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
                      onClick={() => updatePref(item.key, !checked)}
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

              {/* 下一句等待时间（联动「完成句子自动收起」：未开启时置灰 + ! 悬浮提示） */}
              <div
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                  !prefs.autoCollapseCompleted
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
                    {!prefs.autoCollapseCompleted && (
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
                    !prefs.autoCollapseCompleted ? 'opacity-45 pointer-events-none' : ''
                  }`}
                >
                  {[1, 2, 3, 5].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={!prefs.autoCollapseCompleted}
                      onClick={() => updatePref('nextSentenceWaitSec', sec)}
                      className={`rounded-lg px-2 py-1 text-xs font-bold transition ${
                        prefs.nextSentenceWaitSec === sec
                          ? 'bg-blue-600 text-white'
                          : isLight
                            ? 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                            : 'bg-white/8 text-slate-300 hover:bg-white/15'
                      } ${prefs.autoCollapseCompleted ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              {/* 本组完成自动下一组（等语音播完） */}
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
                    完成最后一句并等语音播完后，自动切换至下一组对比词
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={prefs.autoNextGroup}
                  aria-label="本组完成自动下一组"
                  onClick={() => updatePref('autoNextGroup', !prefs.autoNextGroup)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
                    prefs.autoNextGroup
                      ? 'bg-blue-600'
                      : isLight
                        ? 'bg-slate-300'
                        : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
                      prefs.autoNextGroup ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* 无操作弹窗暂停（学习模式生效；阅读/查看模式下置灰禁用并悬浮提示） */}
              {(() => {
                const isReadMode = mode === 'read';
                return (
                  <div
                    title={isReadMode ? '阅读/查看模式下此功能不生效' : undefined}
                    className={`rounded-xl border px-3.5 py-2.5 space-y-2 transition ${
                      isReadMode
                        ? isLight
                          ? 'border-slate-100 bg-slate-100/80 text-slate-400'
                          : 'border-white/5 bg-white/[0.02] text-slate-500'
                        : isLight
                          ? 'border-slate-100 bg-slate-50/80'
                          : 'border-white/8 bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Clock
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isReadMode ? 'text-slate-400' : 'text-amber-400'
                            }`}
                          />
                          <span className="text-sm font-bold">无操作弹窗暂停</span>
                          {isReadMode && (
                            <span
                              className="group/idletip relative inline-flex items-center"
                              title="阅读/查看模式下此功能不生效"
                            >
                              <AlertCircle className="h-3.5 w-3.5 text-amber-400 cursor-help" />
                              <span className="pointer-events-none absolute bottom-full left-0 z-40 mb-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover/idletip:opacity-100 border border-white/10">
                                阅读/查看模式下此功能不生效
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          超过设定时间无操作时弹出提示并暂停耗时统计
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        disabled={isReadMode}
                        aria-disabled={isReadMode}
                        aria-checked={idleReminderEnabled}
                        aria-label="无操作弹窗暂停"
                        onClick={() => {
                          if (isReadMode) return;
                          lastActivityRef.current = Date.now();
                          void onUpdateSettings({ idleReminderEnabled: !idleReminderEnabled });
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                          isReadMode
                            ? 'opacity-45 cursor-not-allowed bg-slate-400/50'
                            : idleReminderEnabled
                              ? 'bg-blue-600 cursor-pointer'
                              : isLight
                                ? 'bg-slate-300 cursor-pointer'
                                : 'bg-slate-700 cursor-pointer'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
                            idleReminderEnabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    {idleReminderEnabled && (
                      <div
                        className={`flex items-center justify-between gap-2 pt-1 ${
                          isReadMode ? 'opacity-45 pointer-events-none' : ''
                        }`}
                      >
                        <span className="text-[11px] text-slate-400">挂机超时：</span>
                        <div className="flex items-center gap-1">
                          {[1, 3, 5, 10, 15].map((min) => (
                            <button
                              key={min}
                              type="button"
                              disabled={isReadMode}
                              onClick={() => {
                                if (isReadMode) return;
                                lastActivityRef.current = Date.now();
                                void onUpdateSettings({ idleReminderMinutes: min });
                              }}
                              className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                                idleReminderMinutes === min
                                  ? 'bg-blue-600 text-white'
                                  : isLight
                                    ? 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                    : 'bg-white/8 text-slate-300 hover:bg-white/15'
                              } ${isReadMode ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                              {min}分
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Stage Theme + Voice Quick Controls */}
              <div
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                  isLight ? 'border-slate-100 bg-slate-50/80' : 'border-white/8 bg-white/[0.04]'
                }`}
              >
                <div>
                  <div className="text-sm font-bold">界面主题</div>
                  <div className="text-[11px] text-slate-400">与全局深/浅色舞台保持一致</div>
                </div>
                <div className="inline-flex items-center rounded-lg border border-slate-200/20 p-0.5">
                  <button
                    type="button"
                    onClick={() => void onUpdateSettings({ theme: 'dark' })}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                      !isLight ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    深色
                  </button>
                  <button
                    type="button"
                    onClick={() => void onUpdateSettings({ theme: 'light' })}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                      isLight ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    浅色
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  onOpenVoiceSettings();
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
                调整发音与声源
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-500 transition cursor-pointer"
              >
                完成
              </button>
            </div>
          </div>
        </div>
      )}
      <IdleReminderModal
        open={idlePaused && mode === 'learn'}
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
