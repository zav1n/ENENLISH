import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AlignLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CornerDownLeft,
  Eye,
  EyeOff,
  Grid,
  Headphones,
  Lightbulb,
  Loader2,
  LogOut,
  Maximize2,
  Mic,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
  SkipForward,
  Square,
  Star,
  Volume2,
} from 'lucide-react';
import { CollapsibleRoomHeader } from '../components/CollapsibleRoomHeader';
import { IdleReminderModal } from '../components/IdleReminderModal';
import { RoomModeSwitcher } from '../components/RoomModeSwitcher';
import { WordDetailPopover, type WordPopoverData } from '../components/WordDetailPopover';
import { useFullscreen } from '../hooks/useFullscreen';
import { useMobileRoomViewport } from '../hooks/useMobileRoomViewport';
import { api } from '../lib/api';
import { extractAllowedPracticeModes, SENTENCE_ROOM_MODES } from '../lib/courseTaxonomy';
import { formatPlatformShortcut, formatTimer } from '../lib/format';
import { saveCourseLastPos } from '../lib/lastStudyPosition';
import {
  extractTargetWords,
  formatShortcutLabel,
  getPosStyle,
  isWordMatch,
  matchesShortcut,
  SYNTACTIC_ROLE_META,
} from '../lib/sentence';
import { soundEngine } from '../lib/sound';
import {
  evaluateSpokenTranscript,
  playSpeechText,
  prefetchSpeech,
  stopCurrentSpeech,
  warmActiveTtsIfNeeded,
  type SpeakingEvalResult,
} from '../lib/speech';
import type {
  AppSettingsData,
  PracticeMode,
  PracticeSentence,
  PracticeSessionResponse,
  SyntacticRole,
} from '../types';

interface PracticeRoomProps {
  session: PracticeSessionResponse;
  settings: AppSettingsData;
  isReviewSession?: boolean;
  settingsOpen?: boolean;
  onOpenSettings: () => void;
  onExit: () => void;
  onNextLesson?: (lessonId: string) => void;
  onJumpDictionary?: (word: string) => void;
}

type WordStatus = 'neutral' | 'correct' | 'wrong';

interface PracticeQueueItem {
  queueKey: string;
  sentence: PracticeSentence;
  isRetry?: boolean;
  retryAttempt?: number;
  originalIndex: number;
}

function buildInitialPracticeQueue(items: PracticeSentence[]): PracticeQueueItem[] {
  return items.map((sentence, idx) => ({
    queueKey: `${sentence.id}-orig-${idx}`,
    sentence,
    originalIndex: idx,
  }));
}

export const PracticeRoom: React.FC<PracticeRoomProps> = ({
  session,
  settings,
  isReviewSession = false,
  settingsOpen = false,
  onOpenSettings,
  onExit,
  onNextLesson,
  onJumpDictionary,
}) => {
  const allowedModes = useMemo(
    () =>
      extractAllowedPracticeModes(
        session.lesson.contentTypes?.length ? session.lesson.contentTypes : ['sentence'],
        session.lesson.roomModes?.length ? session.lesson.roomModes : SENTENCE_ROOM_MODES
      ),
    [session.lesson.contentTypes, session.lesson.roomModes]
  );

  const [queue, setQueue] = useState<PracticeQueueItem[]>(() =>
    buildInitialPracticeQueue(session.sentences)
  );
  const [currentIndex, setCurrentIndex] = useState<number>(session.startIndex || 0);
  const [mode, setMode] = useState<PracticeMode>(() => allowedModes[0] || 'dictation');
  const retrySeqRef = useRef<number>(1);
  const [hadWrongThisTry, setHadWrongThisTry] = useState(false);
  const hadWrongThisTryRef = useRef(false);

  useEffect(() => {
    if (!allowedModes.includes(mode)) {
      setMode(allowedModes[0] || 'dictation');
    }
  }, [allowedModes, mode]);

  // Practice phase: 'input' (typing/puzzle) | 'review' (dual view answer analysis) | 'completed' (lesson summary)
  const [phase, setPhase] = useState<'input' | 'review' | 'completed'>('input');
  const [viewMode, setViewMode] = useState<'grammar' | 'word'>('grammar');

  // Typing state
  const [wordInputs, setWordInputs] = useState<string[]>([]);
  const [wordStatuses, setWordStatuses] = useState<WordStatus[]>([]);
  const [shakeIdxSet, setShakeIdxSet] = useState<Set<number>>(new Set());
  const [consecutiveFails, setConsecutiveFails] = useState(0);
  const [revealedByErrors, setRevealedByErrors] = useState(false);
  const [showHintOverlay, setShowHintOverlay] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Puzzle state
  const [puzzlePool, setPuzzlePool] = useState<Array<{ id: number; word: string; used: boolean }>>([]);
  const [puzzleChosen, setPuzzleChosen] = useState<Array<{ id: number; word: string }>>([]);
  const [puzzleError, setPuzzleError] = useState(false);

  // Audio & UI state
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const {
    isMobile,
    navCollapsed,
    toggleNav,
    handleMainScroll,
    roomStyle,
  } = useMobileRoomViewport();
  const [wordPopover, setWordPopover] = useState<WordPopoverData | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [sessionCompletedCount, setSessionCompletedCount] = useState(0);
  const [sessionMistakeCount, setSessionMistakeCount] = useState(0);
  const [restartNonce, setRestartNonce] = useState(0);
  const [focusedWordIdx, setFocusedWordIdx] = useState(0);
  const sentenceStartRef = useRef<number>(Date.now());
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const pendingPingSecRef = useRef<number>(0);
  const autoNextTimerRef = useRef<number | null>(null);
  const correctPlayTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Speaking evaluation state
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribingSpeaking, setIsTranscribingSpeaking] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [speakingResult, setSpeakingResult] = useState<SpeakingEvalResult | null>(null);
  const recognitionRef = useRef<unknown>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordedUrlRef = useRef<string | null>(null);

  const canUseCloudStt = useMemo(() => {
    const provider = settings.aiProvider || 'builtin-free';
    const hasAiKey = Boolean(settings.secretMeta?.aiApiKey || settings.aiApiKey?.trim());
    const hasOpenaiKey = Boolean(
      settings.secretMeta?.openaiTtsKey || settings.openaiTtsKey?.trim()
    );
    return (
      ((provider === 'groq-free' || provider === 'siliconflow-free' || provider === 'custom') &&
        hasAiKey) ||
      hasOpenaiKey
    );
  }, [
    settings.aiProvider,
    settings.aiApiKey,
    settings.openaiTtsKey,
    settings.secretMeta?.aiApiKey,
    settings.secretMeta?.openaiTtsKey,
  ]);

  const currentQueueItem = queue[currentIndex];
  const currentSentence = currentQueueItem?.sentence;
  const nextSentence = queue[currentIndex + 1]?.sentence || null;
  const targetWords = useMemo(
    () => (currentSentence ? extractTargetWords(currentSentence.originalText) : []),
    [currentSentence]
  );

  const isDark = settings.theme === 'dark';

  // Persist exact last-practiced lesson & sentence index for CourseDetailPage「继续学习：第 X 章 第 Y 句」
  useEffect(() => {
    if (isReviewSession || !session.lesson.courseId || !session.lesson.id || !currentQueueItem) {
      return;
    }
    saveCourseLastPos(session.lesson.courseId, {
      lessonId: session.lesson.id,
      lessonOrderIndex: session.lesson.orderIndex,
      sentenceIndex: currentQueueItem.originalIndex,
    });
  }, [
    isReviewSession,
    session.lesson.courseId,
    session.lesson.id,
    session.lesson.orderIndex,
    currentQueueItem,
  ]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  const clearScheduledSentenceTimers = useCallback(() => {
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    if (correctPlayTimerRef.current !== null) {
      window.clearTimeout(correctPlayTimerRef.current);
      correctPlayTimerRef.current = null;
    }
  }, []);

  // Play sentence audio helper
  const playCurrentSentenceAudio = useCallback(
    (repeat = 1) => {
      if (!currentSentence) return;
      void playSpeechText(currentSentence.originalText, {
        accent: settings.accent,
        speed: settings.ttsSpeed,
        repeat,
        onStart: () => setIsPlayingAudio(true),
        onEnd: () => setIsPlayingAudio(false),
      });
    },
    [currentSentence, settings.accent, settings.ttsSpeed]
  );

  // Stop speaking recording helper
  const stopSpeakingEvaluation = useCallback(() => {
    const rec = recognitionRef.current as { stop?: () => void } | null;
    if (rec?.stop) {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsRecording(false);
  }, []);

  // Reset per-sentence state when sentence, mode, or restart changes
  useEffect(() => {
    if (!currentSentence) return;
    clearScheduledSentenceTimers();
    stopSpeakingEvaluation();
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setSpeakingResult(null);
    setLiveTranscript('');
    setConsecutiveFails(0);
    setRevealedByErrors(false);
    setHadWrongThisTry(false);
    hadWrongThisTryRef.current = false;
    setShowHintOverlay(false);
    setShakeIdxSet(new Set());
    setPuzzleError(false);
    setFocusedWordIdx(0);
    sentenceStartRef.current = Date.now();

    const words = extractTargetWords(currentSentence.originalText);
    setWordInputs(words.map(() => ''));
    setWordStatuses(words.map(() => 'neutral'));

    const shuffled = words
      .map((w, idx) => ({ id: idx, word: w, used: false, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort)
      .map(({ id, word, used }) => ({ id, word, used }));
    setPuzzlePool(shuffled);
    setPuzzleChosen([]);

    if (mode === 'speaking') {
      setPhase('review');
    } else {
      setPhase('input');
    }

    if (settings.autoPlayCount > 0) {
      const timer = setTimeout(() => {
        playCurrentSentenceAudio(settings.autoPlayCount);
      }, 160);
      return () => clearTimeout(timer);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, currentQueueItem?.queueKey, mode, restartNonce]);

  // Warm up remote GPU TTS container & prefetch next 3 sentences cleanly
  useEffect(() => {
    warmActiveTtsIfNeeded();
    for (let offset = 1; offset <= 3; offset++) {
      const next = queue[currentIndex + offset]?.sentence;
      if (next?.originalText) {
        prefetchSpeech(next.originalText, settings.accent);
      }
    }
  }, [currentIndex, queue, settings.accent]);

  // Focus first word input when entering input phase
  useEffect(() => {
    if (phase === 'input' && (mode === 'dictation' || mode === 'blind' || mode === 'shadow')) {
      const t = setTimeout(() => {
        inputRefs.current[0]?.focus({ preventScroll: true });
      }, 60);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [phase, mode, currentIndex]);

  // Idle auto-pause reminder (synced with global settings, default 5 minutes)
  const [idlePaused, setIdlePaused] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());
  const idleReminderEnabled = settings.idleReminderEnabled ?? true;
  const idleReminderMinutes = Math.max(1, settings.idleReminderMinutes || 5);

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

  // Session timer & periodic D1 study duration ping (decoupled from `phase` so answering never resets timer or cuts off speech!)
  useEffect(() => {
    const flushPending = (keepalive = false) => {
      const sec = pendingPingSecRef.current;
      if (sec <= 0) return;
      pendingPingSecRef.current = 0;
      void api.pingStudyDuration(sec, session.lesson.courseId, undefined, { keepalive });
    };

    const timer = window.setInterval(() => {
      if (phaseRef.current === 'completed' || idlePaused || document.visibilityState === 'hidden') return;
      if (idleReminderEnabled && Date.now() - lastActivityRef.current >= idleReminderMinutes * 60 * 1000) {
        flushPending(false);
        setIdlePaused(true);
        return;
      }
      setElapsedSeconds((s) => s + 1);
      pendingPingSecRef.current += 1;
      if (pendingPingSecRef.current >= 20) {
        flushPending(false);
      }
    }, 1000);

    const onPageHide = () => flushPending(true);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', onPageHide);
      flushPending(true);
    };
  }, [session.lesson.courseId, idlePaused, idleReminderEnabled, idleReminderMinutes]);

  // Stop speech & scheduled timers only when PracticeRoom unmounts
  useEffect(() => {
    return () => {
      clearScheduledSentenceTimers();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      stopCurrentSpeech();
      stopSpeakingEvaluation();
    };
  }, [clearScheduledSentenceTimers, stopSpeakingEvaluation]);

  const handleToggleFavorite = useCallback(async () => {
    if (!currentSentence) return;
    try {
      const res = await api.toggleFavoriteSentence(currentSentence.id);
      setQueue((prev) =>
        prev.map((item) =>
          item.sentence.id === currentSentence.id
            ? { ...item, sentence: { ...item.sentence, isFavorite: res.isFavorite } }
            : item
        )
      );
      showToast(res.isFavorite ? '★ 已收藏到收藏句子' : '已取消收藏');
    } catch {
      showToast('收藏操作失败');
    }
  }, [currentSentence, showToast]);

  const goToIndex = useCallback(
    (nextIdx: number) => {
      clearScheduledSentenceTimers();
      if (nextIdx < 0) return;
      if (nextIdx >= queue.length) {
        soundEngine.playCompleteLesson(settings.sfxVolume);
        setPhase('completed');
        return;
      }
      setCurrentIndex(nextIdx);
    },
    [clearScheduledSentenceTimers, queue.length, settings.sfxVolume]
  );

  // Schedule a retry copy strictly 3 sentences ahead (never adds to Mistake Book; repeats until 1-try pass!)
  const scheduleRetryAfterThree = useCallback(() => {
    if (!currentQueueItem || hadWrongThisTryRef.current) return;
    hadWrongThisTryRef.current = true;
    setHadWrongThisTry(true);
    setSessionMistakeCount((m) => m + 1);
    const nextAttempt = (currentQueueItem.retryAttempt || 0) + 1;
    const retryItem: PracticeQueueItem = {
      queueKey: `${currentQueueItem.sentence.id}-retry-${retrySeqRef.current++}`,
      sentence: currentQueueItem.sentence,
      isRetry: true,
      retryAttempt: nextAttempt,
      originalIndex: currentQueueItem.originalIndex,
    };
    setQueue((prev) => {
      const copy = [...prev];
      const insertAt = Math.min(copy.length, currentIndex + 4);
      copy.splice(insertAt, 0, retryItem);
      return copy;
    });
    showToast(
      currentQueueItem.isRetry
        ? `重练拼写仍有误，已再次放到后 3 句再试（第 ${nextAttempt} 次重练）`
        : '拼写有误，已放到后 3 句再试（不加入错题本，直到一次拼对）'
    );
  }, [currentIndex, currentQueueItem, showToast]);

  const completeCurrentSentence = useCallback(() => {
    if (!currentSentence || !currentQueueItem) return;
    clearScheduledSentenceTimers();
    soundEngine.playSuccess(settings.sfxVolume);

    const passedCleanly = !hadWrongThisTryRef.current;

    if (passedCleanly && settings.showFireworks) {
      void confetti({
        particleCount: 42,
        spread: 68,
        origin: { y: 0.58 },
        colors: ['#00f0ff', '#00ff9d', '#ffcc00', '#bf7fff', '#3b82f6'],
        disableForReducedMotion: true,
      });
    }

    if (passedCleanly) {
      setSessionCompletedCount((c) => c + 1);
      setQueue((prev) =>
        prev.map((item) =>
          item.sentence.id === currentSentence.id
            ? { ...item, sentence: { ...item.sentence, completed: true } }
            : item
        )
      );

      // durationSeconds is recorded solely via pingStudyDuration to prevent double-counting
      void api.recordSentenceProgress({
        sentenceId: currentSentence.id,
        lessonId: currentSentence.lessonId,
        courseId: currentSentence.courseId,
        completed: true,
        durationSeconds: 0,
        markMasteredIfReview: isReviewSession,
      });

      if (currentQueueItem.isRetry) {
        showToast('✓ 重练一次拼对，成功过关！');
      }
    }

    setPhase('review');
    setShowHintOverlay(false);

    if (settings.correctPlayCount > 0) {
      correctPlayTimerRef.current = window.setTimeout(() => {
        correctPlayTimerRef.current = null;
        playCurrentSentenceAudio(settings.correctPlayCount);
      }, 240);
    }

    if (settings.autoNext) {
      const targetNext = currentIndex + 1;
      autoNextTimerRef.current = window.setTimeout(() => {
        autoNextTimerRef.current = null;
        goToIndex(targetNext);
      }, 2600);
    }
  }, [
    clearScheduledSentenceTimers,
    currentQueueItem,
    currentSentence,
    currentIndex,
    goToIndex,
    isReviewSession,
    playCurrentSentenceAudio,
    settings.autoNext,
    settings.correctPlayCount,
    settings.sfxVolume,
    settings.showFireworks,
    showToast,
  ]);

  // Graded scaffold: reveal first 1–2 letters of the currently focused or first unfinished word
  const handleFirstLetterHint = useCallback(() => {
    if (phase !== 'input' || mode === 'puzzle' || targetWords.length === 0) return;
    let idx = focusedWordIdx;
    if (
      idx < 0 ||
      idx >= targetWords.length ||
      isWordMatch(wordInputs[idx] || '', targetWords[idx], settings.ignoreApostrophe)
    ) {
      idx = targetWords.findIndex(
        (w, i) => !isWordMatch(wordInputs[i] || '', w, settings.ignoreApostrophe)
      );
    }
    if (idx === -1) return;
    const expected = targetWords[idx];
    const currentVal = (wordInputs[idx] || '').trim();
    const revealLen = Math.min(expected.length, Math.max(1, currentVal.length + 1, expected.length >= 6 ? 2 : 1));
    const nextHint = expected.slice(0, revealLen);
    setWordInputs((prev) => {
      const copy = [...prev];
      copy[idx] = nextHint;
      return copy;
    });
    setWordStatuses((prev) => {
      const copy = [...prev];
      copy[idx] = 'neutral';
      return copy;
    });
    const el = inputRefs.current[idx];
    if (el) {
      el.focus({ preventScroll: true });
      window.setTimeout(() => el.setSelectionRange(nextHint.length, nextHint.length), 10);
    }
  }, [focusedWordIdx, mode, phase, settings.ignoreApostrophe, targetWords, wordInputs]);

  const handleValidateSentence = useCallback(() => {
    if (!currentSentence) return;
    const newStatuses: WordStatus[] = targetWords.map((expected, idx) =>
      isWordMatch(wordInputs[idx] || '', expected, settings.ignoreApostrophe) ? 'correct' : 'wrong'
    );

    setWordStatuses(newStatuses);

    const wrongIndices = newStatuses
      .map((st, idx) => (st === 'wrong' ? idx : -1))
      .filter((idx) => idx !== -1);

    if (wrongIndices.length === 0) {
      completeCurrentSentence();
      return;
    }

    soundEngine.playError(settings.sfxVolume);
    setShakeIdxSet(new Set(wrongIndices));
    setTimeout(() => setShakeIdxSet(new Set()), 380);

    const nextFails = consecutiveFails + 1;
    setConsecutiveFails(nextFails);

    const firstWrong = wrongIndices[0];
    setTimeout(() => {
      const el = inputRefs.current[firstWrong];
      if (el) {
        el.focus({ preventScroll: true });
        el.select();
      }
    }, 30);

    // Spelling mistake: DO NOT add to Mistake Book — schedule 3 sentences ahead until 1-try pass!
    scheduleRetryAfterThree();

    if (nextFails >= settings.revealAfterErrors && !revealedByErrors) {
      setRevealedByErrors(true);
      showToast(
        `连续 ${settings.revealAfterErrors} 次校验未通过，已显示完整句子（不加入错题本，已安排在后 3 句重练）`
      );
    }
  }, [
    completeCurrentSentence,
    consecutiveFails,
    currentSentence,
    revealedByErrors,
    scheduleRetryAfterThree,
    settings.ignoreApostrophe,
    settings.revealAfterErrors,
    settings.sfxVolume,
    showToast,
    targetWords,
    wordInputs,
  ]);

  const handleWordChange = (idx: number, rawValue: string) => {
    if (rawValue.includes(' ')) {
      const parts = rawValue.split(/\s+/);
      const nextInputs = [...wordInputs];
      const nextStatuses = [...wordStatuses];
      parts.forEach((p, offset) => {
        const targetIdx = idx + offset;
        if (targetIdx < targetWords.length) {
          nextInputs[targetIdx] = p;
          nextStatuses[targetIdx] = 'neutral';
        }
      });
      setWordInputs(nextInputs);
      setWordStatuses(nextStatuses);
      const focusTarget = Math.min(idx + parts.length - 1, targetWords.length - 1);
      inputRefs.current[focusTarget]?.focus({ preventScroll: true });
      return;
    }

    const nextInputs = [...wordInputs];
    nextInputs[idx] = rawValue;
    setWordInputs(nextInputs);

    if (wordStatuses[idx] === 'wrong') {
      const nextStatuses = [...wordStatuses];
      nextStatuses[idx] = 'neutral';
      setWordStatuses(nextStatuses);
    }
  };

  const handleWordKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === ' ') {
      e.preventDefault();
      soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, 'space');
      if (idx < targetWords.length - 1) {
        inputRefs.current[idx + 1]?.focus({ preventScroll: true });
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, 'enter');
      handleValidateSentence();
      return;
    }

    if (e.key === 'Backspace') {
      soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, false);
      if ((wordInputs[idx] || '') === '' && idx > 0) {
        e.preventDefault();
        inputRefs.current[idx - 1]?.focus({ preventScroll: true });
      }
      return;
    }

    if (e.key === 'ArrowRight' && e.currentTarget.selectionStart === (wordInputs[idx] || '').length) {
      if (idx < targetWords.length - 1) {
        e.preventDefault();
        inputRefs.current[idx + 1]?.focus({ preventScroll: true });
      }
      return;
    }

    if (e.key === 'ArrowLeft' && e.currentTarget.selectionStart === 0) {
      if (idx > 0) {
        e.preventDefault();
        inputRefs.current[idx - 1]?.focus({ preventScroll: true });
      }
      return;
    }

    if (e.key.length === 1) {
      soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, false);
    }
  };

  const handlePickPuzzleWord = (item: { id: number; word: string; used: boolean }) => {
    if (item.used) return;
    soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, false);
    setPuzzleError(false);
    const nextPool = puzzlePool.map((p) => (p.id === item.id ? { ...p, used: true } : p));
    const nextChosen = [...puzzleChosen, { id: item.id, word: item.word }];
    setPuzzlePool(nextPool);
    setPuzzleChosen(nextChosen);

    if (nextChosen.length === targetWords.length) {
      const ok = nextChosen.every((c, i) =>
        isWordMatch(c.word, targetWords[i], settings.ignoreApostrophe)
      );
      if (ok) {
        completeCurrentSentence();
      } else {
        soundEngine.playError(settings.sfxVolume);
        setPuzzleError(true);
      }
    }
  };

  const handleRemovePuzzleWord = (chosenIndex: number) => {
    soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, false);
    const removed = puzzleChosen[chosenIndex];
    setPuzzleChosen(puzzleChosen.filter((_, i) => i !== chosenIndex));
    setPuzzlePool(puzzlePool.map((p) => (p.id === removed.id ? { ...p, used: false } : p)));
    setPuzzleError(false);
  };

  const startOrStopSpeaking = useCallback(async () => {
    if (!currentSentence || isTranscribingSpeaking) return;
    if (isRecording) {
      stopSpeakingEvaluation();
      return;
    }

    stopCurrentSpeech();
    soundEngine.playSpeakBeep(settings.sfxVolume);
    setSpeakingResult(null);
    setLiveTranscript('');
    audioChunksRef.current = [];

    const finishWithTranscript = (transcriptText: string, recUrl: string | null) => {
      const evaluated = evaluateSpokenTranscript(currentSentence.originalText, transcriptText);
      const passed = evaluated.score >= 60;
      setSpeakingResult({
        transcript: transcriptText,
        score: evaluated.score,
        wordResults: evaluated.wordResults,
        recordingUrl: recUrl,
      });
      if (passed) {
        soundEngine.playSuccess(settings.sfxVolume);
        if (!currentSentence.completed) {
          setSessionCompletedCount((c) => c + 1);
          setQueue((prev) =>
            prev.map((item) =>
              item.sentence.id === currentSentence.id
                ? { ...item, sentence: { ...item.sentence, completed: true } }
                : item
            )
          );
        }
      }
      void api.recordSentenceProgress({
        sentenceId: currentSentence.id,
        lessonId: currentSentence.lessonId,
        courseId: currentSentence.courseId,
        completed: passed,
        speakingScore: evaluated.score,
        durationSeconds: 0,
        markMasteredIfReview: isReviewSession && passed,
      });
    };

    // Priority 1: Cloud Whisper/SenseVoice STT (Groq / SiliconFlow / OpenAI — works reliably on mobile Chrome!)
    if (
      canUseCloudStt &&
      typeof MediaRecorder !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        const candidates = [
          { mime: 'audio/webm;codecs=opus', ext: 'webm' },
          { mime: 'audio/webm', ext: 'webm' },
          { mime: 'audio/mp4;codecs=mp4a.40.2', ext: 'mp4' },
          { mime: 'audio/mp4', ext: 'mp4' },
          { mime: 'audio/ogg;codecs=opus', ext: 'ogg' },
        ];
        const chosen =
          typeof MediaRecorder.isTypeSupported === 'function'
            ? candidates.find((c) => MediaRecorder.isTypeSupported(c.mime)) || { mime: '', ext: 'mp4' }
            : { mime: '', ext: 'mp4' };
        let recorder: MediaRecorder;
        try {
          recorder = chosen.mime
            ? new MediaRecorder(stream, { mimeType: chosen.mime })
            : new MediaRecorder(stream);
        } catch {
          recorder = new MediaRecorder(stream);
        }
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onerror = () => {
          stream.getTracks().forEach((t) => t.stop());
          setIsRecording(false);
          setSpeakingResult({
            transcript: '',
            score: 0,
            wordResults: [],
            recordingUrl: null,
            error: '手机录音意外中断，请再试一次。',
          });
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          setIsRecording(false);
          const realMime =
            recorder.mimeType || chosen.mime || audioChunksRef.current[0]?.type || 'audio/mp4';
          const ext = realMime.includes('webm')
            ? 'webm'
            : realMime.includes('ogg')
              ? 'ogg'
              : 'mp4';
          const blob = new Blob(audioChunksRef.current, { type: realMime });
          if (blob.size < 300) {
            setSpeakingResult({
              transcript: '',
              score: 0,
              wordResults: [],
              recordingUrl: null,
              error: '录音时间太短，请清晰读完句子后再点击结束。',
            });
            return;
          }
          const url = URL.createObjectURL(blob);
          if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current);
          recordedUrlRef.current = url;

          setIsTranscribingSpeaking(true);
          try {
            const res = await api.transcribeSpeakingAudio(blob, `practice.${ext}`);
            if (res.ok && res.text) {
              finishWithTranscript(res.text.trim(), url);
            } else {
              setSpeakingResult({
                transcript: '',
                score: 0,
                wordResults: [],
                recordingUrl: url,
                error: res.error || '未能识别出清晰英文语音，请靠近麦克风后再试一次。',
              });
            }
          } catch (err) {
            setSpeakingResult({
              transcript: '',
              score: 0,
              wordResults: [],
              recordingUrl: url,
              error: err instanceof Error ? `云端语音识别失败：${err.message}` : '云端语音识别失败，请重试。',
            });
          } finally {
            setIsTranscribingSpeaking(false);
          }
        };
        try {
          recorder.start(250);
        } catch {
          recorder.start();
        }
        setIsRecording(true);
        return;
      } catch (err) {
        setIsRecording(false);
        const errName = err instanceof Error ? err.name : '';
        setSpeakingResult({
          transcript: '',
          score: 0,
          wordResults: [],
          recordingUrl: null,
          error:
            errName === 'NotAllowedError'
              ? '麦克风权限被拒绝，请在浏览器设置中允许麦克风访问后重试。'
              : '无法开启麦克风录音，请检查系统麦克风权限。',
        });
        return;
      }
    }

    // Fallback: Browser Web Speech API
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (/CriOS/i.test(ua) || !SpeechRecCtor) {
      setIsRecording(false);
      setSpeakingResult({
        transcript: '',
        score: 0,
        wordResults: [],
        recordingUrl: null,
        error:
          '当前浏览器不支持内置免费语音识别（iOS Chrome 也不支持），建议在设置中配置 Groq 免费 API Key 启用云端识别。',
      });
      return;
    }

    let recorderMime = '';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      recorderMime =
        typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
          ? preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || ''
          : '';
      const recorder = recorderMime
        ? new MediaRecorder(stream, { mimeType: recorderMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (audioChunksRef.current.length > 0) {
          const blobType = recorder.mimeType || recorderMime || 'audio/webm';
          const blob = new Blob(audioChunksRef.current, { type: blobType });
          const url = URL.createObjectURL(blob);
          if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current);
          recordedUrlRef.current = url;
          setSpeakingResult((prev) => (prev ? { ...prev, recordingUrl: url } : prev));
        }
      };
      try {
        recorder.start(250);
      } catch {
        recorder.start();
      }
    } catch {
      // Mic recording unavailable; speech recognition may still prompt/handle error
    }

    const rec = new SpeechRecCtor() as {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      onstart?: (() => void) | null;
      onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
      onerror: ((ev: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
    rec.lang = settings.accent === 'uk' ? 'en-GB' : 'en-US';
    rec.continuous = false;
    rec.interimResults = true;

    let finalTranscript = '';
    rec.onstart = () => {
      setIsRecording(true);
    };
    rec.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript + ' ';
      }
      finalTranscript = combined.trim();
      setLiveTranscript(finalTranscript);
    };

    rec.onerror = (ev) => {
      setIsRecording(false);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setSpeakingResult({
        transcript: '',
        score: 0,
        wordResults: [],
        recordingUrl: recordedUrlRef.current,
        error:
          ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
            ? '麦克风权限或浏览器语音服务被拒绝，请在设置中允许麦克风或接入 Groq 云端识别'
            : ev.error === 'network' || ev.error === 'aborted'
              ? `Chrome 浏览器免费识别中断（${ev.error}，国内直连 Google 语音服务会断开），建议在设置中配置 Groq 云端识别`
              : `语音识别中断 (${ev.error})，请再试一次`,
      });
    };

    rec.onend = () => {
      setIsRecording(false);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (finalTranscript) {
        finishWithTranscript(finalTranscript, recordedUrlRef.current);
      } else {
        setSpeakingResult((prev) =>
          prev?.error
            ? prev
            : {
                transcript: '',
                score: 0,
                wordResults: [],
                recordingUrl: recordedUrlRef.current,
                error: '未检测到清晰英语语音，请靠近麦克风后再试一次',
              }
        );
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setIsRecording(false);
    }
  }, [
    canUseCloudStt,
    currentIndex,
    currentSentence,
    isRecording,
    isReviewSession,
    isTranscribingSpeaking,
    settings.accent,
    settings.sfxVolume,
    stopSpeakingEvaluation,
  ]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen || wordPopover || idlePaused) return;

      if (matchesShortcut(e, settings.shortcuts.playAudio)) {
        e.preventDefault();
        e.stopPropagation();
        playCurrentSentenceAudio(1);
        return;
      }

      if (matchesShortcut(e, settings.shortcuts.showAnswer)) {
        e.preventDefault();
        e.stopPropagation();
        if (mode !== 'speaking' && phase === 'input') {
          setShowHintOverlay((v) => !v);
        }
        return;
      }

      if (matchesShortcut(e, settings.shortcuts.favorite)) {
        e.preventDefault();
        e.stopPropagation();
        void handleToggleFavorite();
        return;
      }

      if (matchesShortcut(e, settings.shortcuts.prev)) {
        e.preventDefault();
        goToIndex(currentIndex - 1);
        return;
      }
      if (matchesShortcut(e, settings.shortcuts.next)) {
        e.preventDefault();
        goToIndex(currentIndex + 1);
        return;
      }

      if (phase === 'completed') {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (!isReviewSession && session.nextLesson && onNextLesson) {
            onNextLesson(session.nextLesson.id);
          } else {
            onExit();
          }
          return;
        }
      }

      if (phase === 'review') {
        if (e.key === 'Enter') {
          e.preventDefault();
          soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, true);
          goToIndex(currentIndex + 1);
          return;
        }
        if (e.key === ' ') {
          e.preventDefault();
          void startOrStopSpeaking();
          return;
        }
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onGlobalKeyDown, { capture: true });
  }, [
    currentIndex,
    goToIndex,
    handleToggleFavorite,
    idlePaused,
    isReviewSession,
    mode,
    onExit,
    onNextLesson,
    phase,
    playCurrentSentenceAudio,
    session.nextLesson,
    settings.sfxVolume,
    settings.shortcuts,
    settings.typingSfx,
    settingsOpen,
    startOrStopSpeaking,
    wordPopover,
  ]);

  const progressPct =
    queue.length > 0 ? Math.min(100, ((currentIndex + 1) / queue.length) * 100) : 0;

  if (!currentSentence) {
    return (
      <div
        className={`flex h-dvh flex-col items-center justify-center p-6 text-center ${
          isDark ? 'practice-dark-stage' : 'practice-light-stage'
        }`}
      >
        <p className={`text-lg ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
          当前复习列表中暂无句子
        </p>
        <button
          onClick={onExit}
          className="mt-4 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 cursor-pointer"
        >
          返回上一页
        </button>
      </div>
    );
  }

  const playKeys = formatShortcutLabel(settings.shortcuts.playAudio);
  const answerKeys = formatShortcutLabel(settings.shortcuts.showAnswer);
  const favKeys = formatShortcutLabel(settings.shortcuts.favorite);

  return (
    <div
      style={roomStyle}
      className={`relative flex w-full flex-col overflow-hidden select-none transition-colors duration-300 ${
        isDark ? 'practice-dark-stage' : 'practice-light-stage'
      }`}
    >
      {/* Top 3px neon cyan progress bar */}
      <div className={`h-[3px] w-full shrink-0 ${isDark ? 'bg-slate-800/70' : 'bg-slate-200'}`}>
        <div
          className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Animated Collapsible Top Cyber Header */}
      <CollapsibleRoomHeader
        collapsed={navCollapsed}
        onToggle={toggleNav}
        onBack={() => {
          clearScheduledSentenceTimers();
          stopCurrentSpeech();
          stopSpeakingEvaluation();
          onExit();
        }}
        backLabel="退出练习"
        isLight={!isDark}
      >
      <header
        className={`relative z-20 flex h-[52px] sm:h-[54px] items-center justify-between px-3 sm:px-6 border-b ${
          isDark
            ? 'border-white/5 bg-[#06070a]/90 text-slate-200'
            : 'border-slate-200 bg-white/90 text-slate-800'
        } backdrop-blur-md`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={() => {
              clearScheduledSentenceTimers();
              stopCurrentSpeech();
              stopSpeakingEvaluation();
              onExit();
            }}
            title="退出练习"
            aria-label="退出练习"
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition cursor-pointer ${
              isDark
                ? 'text-slate-400 hover:bg-white/10 hover:text-white'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <LogOut className="h-4 w-4 rotate-180" />
          </button>
          <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
            <span
              className={`hidden md:inline truncate max-w-[200px] ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {session.lesson.courseTitle}
            </span>
            <ChevronRight
              className={`hidden md:inline h-3.5 w-3.5 shrink-0 ${
                isDark ? 'text-slate-600' : 'text-slate-400'
              }`}
            />
            <span
              className={`truncate font-semibold ${
                isDark ? 'text-cyan-400' : 'text-blue-700'
              }`}
            >
              {session.lesson.title}
            </span>
          </div>
        </div>

        {/* Center Floating Glass Shortcut Pill (Desktop only — hidden on mobile) */}
        {!isMobile && settings.showShortcutHints && (
          <div
            className={`hidden lg:flex items-center gap-4 rounded-b-xl border border-t-0 px-4 py-1.5 text-xs ${
              isDark
                ? 'border-slate-700/70 bg-[#121722]/90 text-slate-400'
                : 'border-slate-200 bg-slate-100/90 text-slate-600'
            }`}
          >
            <button
              onClick={() => playCurrentSentenceAudio(1)}
              className={`flex items-center gap-1.5 transition cursor-pointer ${
                isDark ? 'hover:text-cyan-300' : 'hover:text-blue-700'
              }`}
            >
              {playKeys.map((k, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span className={isDark ? 'text-slate-600' : 'text-slate-400'}>+</span>}
                  <kbd
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] border ${
                      isDark
                        ? 'bg-slate-800/90 text-slate-200 border-slate-700'
                        : 'bg-white text-slate-700 border-slate-300 shadow-xs'
                    }`}
                  >
                    {k}
                  </kbd>
                </React.Fragment>
              ))}
              <span>播放语音</span>
            </button>

            {mode !== 'speaking' && (
              <button
                onClick={() => phase === 'input' && setShowHintOverlay((v) => !v)}
                className={`flex items-center gap-1.5 transition cursor-pointer ${
                  isDark ? 'hover:text-cyan-300' : 'hover:text-blue-700'
                }`}
              >
                {answerKeys.map((k, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && <span className={isDark ? 'text-slate-600' : 'text-slate-400'}>+</span>}
                    <kbd
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] border ${
                        isDark
                          ? 'bg-slate-800/90 text-slate-200 border-slate-700'
                          : 'bg-white text-slate-700 border-slate-300 shadow-xs'
                      }`}
                    >
                      {k}
                    </kbd>
                  </React.Fragment>
                ))}
                <span>答案提示</span>
              </button>
            )}

            <button
              onClick={() => void handleToggleFavorite()}
              className={`flex items-center gap-1.5 transition cursor-pointer ${
                isDark ? 'hover:text-amber-300' : 'hover:text-amber-700'
              }`}
            >
              {favKeys.map((k, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span className={isDark ? 'text-slate-600' : 'text-slate-400'}>+</span>}
                  <kbd
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] border ${
                      isDark
                        ? 'bg-slate-800/90 text-slate-200 border-slate-700'
                        : 'bg-white text-slate-700 border-slate-300 shadow-xs'
                    }`}
                  >
                    {k}
                  </kbd>
                </React.Fragment>
              ))}
              <span>收藏句子</span>
            </button>
          </div>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <RoomModeSwitcher
            modes={allowedModes}
            activeMode={mode}
            onChange={(nextMode) => setMode(nextMode as PracticeMode)}
            isLight={!isDark}
          />

          <div
            className={`hidden sm:flex items-center gap-1.5 font-mono text-xs ${
              isDark ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            <Clock className={`h-3.5 w-3.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
            <span>{formatTimer(elapsedSeconds)}</span>
          </div>

          <div
            className={`rounded-full border px-2.5 py-1 font-mono text-xs font-semibold ${
              isDark
                ? 'border-slate-700/80 bg-slate-900/90 text-slate-200'
                : 'border-slate-200 bg-slate-100 text-slate-700'
            }`}
          >
            <span className={isDark ? 'text-white' : 'text-slate-900'}>{currentIndex + 1}</span>
            <span className={`mx-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>/</span>
            <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>{queue.length}</span>
          </div>

          <button
            onClick={() => void toggleFullscreen()}
            title="全屏切换"
            aria-label="全屏切换"
            className={`hidden sm:flex h-8 w-8 items-center justify-center rounded-lg transition cursor-pointer ${
              isDark
                ? 'text-slate-400 hover:bg-white/10 hover:text-white'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            onClick={onOpenSettings}
            title="系统设置"
            aria-label="系统设置"
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition cursor-pointer ${
              isDark
                ? 'text-slate-400 hover:bg-white/10 hover:text-white'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>
      </CollapsibleRoomHeader>

      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`pointer-events-none fixed left-1/2 top-16 z-40 -translate-x-1/2 animate-fade-up rounded-full border px-4 py-2 text-xs font-medium shadow-xl ${
            isDark
              ? 'border-cyan-500/40 bg-slate-900/95 text-cyan-200'
              : 'border-blue-200 bg-white/95 text-blue-800'
          }`}
        >
          {toastMsg}
        </div>
      )}

      {/* Main Stage (Vertically centered via my-auto on both mobile & desktop, overflow-safe!) */}
      <main
        onScroll={handleMainScroll}
        className={`relative z-10 flex flex-1 min-h-0 flex-col items-center overflow-y-auto overscroll-contain px-3 sm:px-8 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isMobile
            ? navCollapsed
              ? 'pt-[calc(3.5rem+env(safe-area-inset-top))] pb-4'
              : 'pt-4 pb-4'
            : 'pt-6 pb-24'
        }`}
      >
        {phase === 'completed' ? (
          <div
            className={`my-auto w-full max-w-md animate-fade-up rounded-3xl border p-8 text-center shadow-2xl ${
              isDark ? 'border-slate-800 bg-[#0b0f17]/95' : 'border-slate-200 bg-white'
            }`}
          >
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border ${
                isDark
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-emerald-50 text-emerald-600 border-emerald-200'
              }`}
            >
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h2 className={`mt-5 text-2xl font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              本章节练习完成！
            </h2>
            <p className={`mt-1 text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {session.lesson.title}
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3">
              <div
                className={`rounded-2xl border p-3 ${
                  isDark ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>完成句子</div>
                <div
                  className={`mt-1 text-xl font-bold ${
                    isDark ? 'text-emerald-400' : 'text-emerald-600'
                  }`}
                >
                  {sessionCompletedCount}
                </div>
              </div>
              <div
                className={`rounded-2xl border p-3 ${
                  isDark ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>本次用时</div>
                <div
                  className={`mt-1 font-mono text-xl font-bold ${
                    isDark ? 'text-cyan-400' : 'text-blue-600'
                  }`}
                >
                  {formatTimer(elapsedSeconds)}
                </div>
              </div>
              <div
                className={`rounded-2xl border p-3 ${
                  isDark ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>错句重练</div>
                <div
                  className={`mt-1 text-xl font-bold ${
                    isDark ? 'text-amber-400' : 'text-amber-600'
                  }`}
                >
                  {sessionMistakeCount}
                </div>
              </div>
            </div>

            <div className="mt-7 flex gap-3">
              <button
                onClick={() => {
                  clearScheduledSentenceTimers();
                  setQueue(buildInitialPracticeQueue(session.sentences));
                  setCurrentIndex(0);
                  setSessionCompletedCount(0);
                  setSessionMistakeCount(0);
                  setElapsedSeconds(0);
                  setRestartNonce((n) => n + 1);
                  setPhase(mode === 'speaking' ? 'review' : 'input');
                }}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition cursor-pointer ${
                  isDark
                    ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <RotateCcw className="h-4 w-4" />
                再来一遍
              </button>
              {!isReviewSession && session.nextLesson && onNextLesson ? (
                <button
                  onClick={() => onNextLesson(session.nextLesson!.id)}
                  title={`下一章：第 ${session.nextLesson.orderIndex} 章 · ${session.nextLesson.title}`}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-500 transition cursor-pointer"
                >
                  <span>继续下一章</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  onClick={onExit}
                  className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-500 transition cursor-pointer"
                >
                  返回课程
                </button>
              )}
            </div>
            {!isReviewSession && session.nextLesson && onNextLesson && (
              <button
                type="button"
                onClick={onExit}
                className={`mt-3 inline-flex items-center justify-center text-xs font-medium transition cursor-pointer ${
                  isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                返回课程目录
              </button>
            )}
          </div>
        ) : phase === 'input' ? (
          <div className="my-auto flex w-full max-w-4xl flex-col items-center">
            {currentQueueItem?.isRetry && (
              <div
                className={`mb-2.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-bold ${
                  isDark
                    ? 'border-amber-400/35 bg-amber-500/15 text-amber-300'
                    : 'border-amber-300 bg-amber-50 text-amber-700'
                }`}
              >
                <RotateCcw className="h-3 w-3" />
                <span>
                  错句重练 · 第 {currentQueueItem.retryAttempt || 1} 次挑战（一次拼对即通过）
                </span>
              </div>
            )}
            {settings.showChinese && (mode !== 'blind' || showHintOverlay || revealedByErrors) ? (
              <h1
                className={`text-center text-2xl sm:text-4xl font-medium tracking-wide ${
                  isDark ? 'text-slate-100' : 'text-slate-900'
                }`}
              >
                {currentSentence.translationCN}
              </h1>
            ) : (
              <button
                onClick={() => playCurrentSentenceAudio(1)}
                className={`flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium transition cursor-pointer ${
                  isDark
                    ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20'
                    : 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100'
                }`}
              >
                <Headphones className="h-4 w-4" />
                {isMobile
                  ? '盲听模式 · 点击重听语音（点下方眼睛可偷看答案）'
                  : formatPlatformShortcut('盲听模式 · 点击或按 ⌘+P 重听语音（按 ⌘+A 可偷看中文与答案）')}
              </button>
            )}

            {(revealedByErrors || showHintOverlay) && (
              <div
                className={`mt-5 animate-fade-up rounded-2xl border px-5 py-3 text-center ${
                  revealedByErrors
                    ? isDark
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                      : 'border-amber-300 bg-amber-50 text-amber-900'
                    : isDark
                      ? 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200'
                      : 'border-blue-300 bg-blue-50 text-blue-900'
                }`}
              >
                <div className="text-[11px] font-semibold opacity-85">
                  {revealedByErrors
                    ? isMobile
                      ? `已连续 ${consecutiveFails} 次校验未通过 · 请对照下方完整句子重新正确输入`
                      : `已连续 ${consecutiveFails} 次校验未通过 · 请对照下方完整句子重新正确输入并按回车通过`
                    : isMobile
                      ? '答案提示（再次点击眼睛图标可隐藏）'
                      : formatPlatformShortcut('答案提示（再次按 ⌘+A 可隐藏）')}
                </div>
                <div
                  className={`mt-1 text-xl sm:text-2xl font-bold tracking-wide select-text ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {currentSentence.originalText}
                </div>
              </div>
            )}

            {mode === 'puzzle' ? (
              <div className="mt-10 w-full max-w-2xl space-y-6">
                <div
                  className={`min-h-[82px] flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border p-4 transition ${
                    puzzleError
                      ? 'border-rose-500 bg-rose-500/10 animate-shake'
                      : isDark
                        ? 'border-slate-700/80 bg-[#0d1017]'
                        : 'border-slate-300 bg-white'
                  }`}
                >
                  {puzzleChosen.length === 0 ? (
                    <span className="text-sm text-slate-500">点击下方单词按钮组成完整句子</span>
                  ) : (
                    puzzleChosen.map((item, idx) => (
                      <button
                        key={`${item.id}-${idx}`}
                        onClick={() => handleRemovePuzzleWord(idx)}
                        className={`rounded-xl border px-4 py-2 text-lg font-semibold transition cursor-pointer ${
                          isDark
                            ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-rose-500/20 hover:border-rose-400'
                            : 'border-blue-300 bg-blue-50 text-blue-800 hover:bg-rose-50 hover:border-rose-400 hover:text-rose-700'
                        }`}
                      >
                        {item.word}
                      </button>
                    ))
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {puzzlePool.map((item) => (
                    <button
                      key={item.id}
                      disabled={item.used}
                      onClick={() => handlePickPuzzleWord(item)}
                      className={`rounded-xl border px-4 py-2.5 text-lg font-semibold transition cursor-pointer ${
                        item.used
                          ? isDark
                            ? 'border-slate-800 bg-slate-900/30 text-slate-700 cursor-default'
                            : 'border-slate-200 bg-slate-100 text-slate-400 cursor-default'
                          : isDark
                            ? 'border-slate-700 bg-slate-900 text-slate-100 hover:border-cyan-400 hover:bg-slate-800'
                            : 'border-slate-300 bg-white text-slate-800 hover:border-blue-500'
                      }`}
                    >
                      {item.word}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-4 sm:mt-12 flex flex-wrap items-end justify-center gap-x-3 gap-y-3.5 sm:gap-x-5 sm:gap-y-6">
                {targetWords.map((expectedWord, idx) => {
                  const status = wordStatuses[idx] || 'neutral';
                  const isShaking = shakeIdxSet.has(idx);
                  const val = wordInputs[idx] || '';
                  const widthCh = Math.max(expectedWord.length + 2, 5);

                  const colorClasses =
                    status === 'correct'
                      ? isDark
                        ? 'text-[#00ff9d] border-[#00ff9d]'
                        : 'text-emerald-700 border-emerald-600'
                      : status === 'wrong'
                        ? isDark
                          ? 'text-[#ff3b6b] border-[#ff3b6b]'
                          : 'text-rose-600 border-rose-500'
                        : isDark
                          ? 'text-white border-slate-600 focus:border-cyan-400'
                          : 'text-slate-900 border-slate-400 focus:border-blue-600';

                  const styleClasses =
                    settings.inputStyle === 'underline'
                      ? 'bg-transparent border-b-2 rounded-none pb-1.5'
                      : `rounded-xl border px-3 py-1.5 ${
                          isDark ? 'bg-[#0d0d12]' : 'bg-white shadow-xs'
                        }`;

                  return (
                    <div
                      key={`${currentQueueItem.queueKey}-${idx}`}
                      className={`relative flex flex-col items-center ${isShaking ? 'animate-shake' : ''}`}
                    >
                      {mode === 'shadow' && (
                        <div
                          className={`pointer-events-none absolute inset-0 flex items-center justify-center text-center font-semibold pb-1.5 ${
                            isDark ? 'text-slate-600/55' : 'text-slate-400/70'
                          }`}
                          style={{
                            fontSize: `${isMobile ? Math.min(settings.inputFontSize, 1.45) : settings.inputFontSize}rem`,
                          }}
                        >
                          {val.length === 0 ? expectedWord : ''}
                        </div>
                      )}

                      <input
                        ref={(el) => {
                          inputRefs.current[idx] = el;
                        }}
                        type="text"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        aria-label={`word-${idx + 1}`}
                        value={val}
                        onFocus={() => setFocusedWordIdx(idx)}
                        onChange={(e) => handleWordChange(idx, e.target.value)}
                        onKeyDown={(e) => handleWordKeyDown(idx, e)}
                        style={{
                          width: `${widthCh}ch`,
                          fontSize: `${isMobile ? Math.min(settings.inputFontSize, 1.45) : settings.inputFontSize}rem`,
                        }}
                        className={`text-center font-semibold outline-none transition-colors duration-150 font-input-${settings.inputFont} ${styleClasses} ${colorClasses}`}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {mode !== 'puzzle' && (
              <div className="mt-4 sm:mt-10 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs text-slate-500">
                <span className="hidden md:inline">
                  <kbd
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] border ${
                      isDark
                        ? 'bg-slate-800/80 text-slate-300 border-slate-700'
                        : 'bg-white text-slate-700 border-slate-300 shadow-xs'
                    }`}
                  >
                    Space
                  </kbd>{' '}
                  切下一个词
                </span>
                <span className="hidden md:inline">·</span>
                <span className="hidden md:inline">
                  <kbd
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] border ${
                      isDark
                        ? 'bg-slate-800/80 text-slate-300 border-slate-700'
                        : 'bg-white text-slate-700 border-slate-300 shadow-xs'
                    }`}
                  >
                    Enter ↵
                  </kbd>{' '}
                  校验整句（绿对红错，连错 {settings.revealAfterErrors} 次显整句）
                </span>
                <button
                  type="button"
                  onClick={handleFirstLetterHint}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                    isDark
                      ? 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                      : 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100'
                  }`}
                >
                  <Lightbulb className="h-3 w-3" />
                  首字母提示
                </button>
                <button
                  type="button"
                  onClick={() => goToIndex(currentIndex + 1)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                    isDark
                      ? 'border-slate-700 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <SkipForward className="h-3 w-3" />
                  跳过本句
                </button>
                {consecutiveFails > 0 && !revealedByErrors && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold border ${
                      isDark
                        ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                        : 'bg-rose-50 text-rose-600 border-rose-200'
                    }`}
                  >
                    已错 {consecutiveFails} / {settings.revealAfterErrors} 次
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="my-auto flex w-full max-w-5xl animate-fade-up flex-col items-center">
            {hadWrongThisTry && (
              <div
                className={`mb-2.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-bold ${
                  isDark
                    ? 'border-amber-400/35 bg-amber-500/15 text-amber-300'
                    : 'border-amber-300 bg-amber-50 text-amber-700'
                }`}
              >
                <RotateCcw className="h-3 w-3" />
                <span>本句有拼写错误 · 已放到后 3 句再试（直到一次拼对）</span>
              </div>
            )}
            <h1
              className={`text-center text-2xl sm:text-3xl font-medium tracking-wide ${
                isDark ? 'text-slate-100' : 'text-slate-900'
              }`}
            >
              {currentSentence.translationCN}
            </h1>

            <button
              onClick={() => setViewMode((v) => (v === 'grammar' ? 'word' : 'grammar'))}
              className={`mt-3.5 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-medium transition cursor-pointer ${
                isDark
                  ? 'border-slate-700/90 bg-slate-900/90 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-blue-500 hover:text-blue-600'
              }`}
            >
              {viewMode === 'grammar' ? (
                <>
                  <AlignLeft className="h-3.5 w-3.5" />
                  切换到单词视图
                </>
              ) : (
                <>
                  <Grid className="h-3.5 w-3.5" />
                  查看语法结构
                </>
              )}
            </button>

            {viewMode === 'grammar' ? (
              <div className="mt-8 flex flex-wrap items-start justify-center gap-x-6 gap-y-6 px-2">
                {currentSentence.fragments.map((frag, idx) => {
                  const roles = frag.roles.length > 0 ? frag.roles : (['object'] as SyntacticRole[]);
                  const primaryMeta = SYNTACTIC_ROLE_META[roles[0]] || SYNTACTIC_ROLE_META.object;
                  const secondaryMeta = roles[1] ? SYNTACTIC_ROLE_META[roles[1]] : null;
                  const isLast = idx === currentSentence.fragments.length - 1;
                  const trailingPunct = isLast ? currentSentence.originalText.match(/[.!?]$/)?.[0] || '' : '';

                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        void playSpeechText(frag.text, { accent: settings.accent, speed: settings.ttsSpeed });
                        setWordPopover({
                          word: frag.text,
                          ipa: frag.ipa,
                          pos: roles.map((r) => SYNTACTIC_ROLE_META[r]?.label || r).join(' + '),
                          meaning: frag.meaning,
                          sentenceId: currentSentence.id,
                          sentenceEn: currentSentence.originalText,
                          sentenceCn: currentSentence.translationCN,
                        });
                      }}
                      className="group flex flex-col items-center cursor-pointer transition-transform hover:-translate-y-0.5"
                    >
                      <div className="mb-2 flex items-center gap-1">
                        {roles.map((r, ri) => {
                          const meta = SYNTACTIC_ROLE_META[r] || SYNTACTIC_ROLE_META.object;
                          return (
                            <span
                              key={ri}
                              className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-slate-950 shadow-xs"
                              style={{ backgroundColor: meta.bg }}
                            >
                              {meta.label}
                            </span>
                          );
                        })}
                      </div>

                      <div className="flex items-baseline">
                        <div className="relative pb-1.5">
                          <span
                            className={`text-3xl sm:text-4xl font-bold tracking-tight ${
                              isDark ? 'text-white' : 'text-slate-900'
                            }`}
                          >
                            {frag.text}
                          </span>
                          <div
                            className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full"
                            style={{
                              background: secondaryMeta
                                ? `linear-gradient(90deg, ${primaryMeta.underline} 0%, ${primaryMeta.underline} 50%, ${secondaryMeta.underline} 50%, ${secondaryMeta.underline} 100%)`
                                : primaryMeta.underline,
                            }}
                          />
                        </div>
                        {trailingPunct && (
                          <span className="ml-1.5 text-3xl font-bold text-slate-400">{trailingPunct}</span>
                        )}
                      </div>

                      {settings.showPhonetics && frag.ipa && (
                        <div className="mt-2 font-mono text-xs text-slate-400">{frag.ipa}</div>
                      )}

                      {frag.meaning && (
                        <div
                          className={`mt-1 text-sm font-medium ${
                            isDark ? 'text-slate-300' : 'text-slate-600'
                          }`}
                        >
                          {frag.meaning}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-8 flex flex-wrap items-end justify-center gap-x-5 gap-y-6 px-2">
                {currentSentence.wordAnalysis.map((tok, idx) => {
                  if (tok.isPunctuation) {
                    return (
                      <span key={idx} className="pb-7 text-3xl font-bold text-slate-400">
                        {tok.word}
                      </span>
                    );
                  }
                  const posStyle = getPosStyle(tok.pos);
                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        void playSpeechText(tok.word, { accent: settings.accent, speed: settings.ttsSpeed });
                        setWordPopover({
                          word: tok.word,
                          ipa: tok.ipa,
                          pos: tok.pos,
                          meaning: tok.meaning,
                          sentenceId: currentSentence.id,
                          sentenceEn: currentSentence.originalText,
                          sentenceCn: currentSentence.translationCN,
                        });
                      }}
                      className="group flex flex-col items-center cursor-pointer transition-transform hover:-translate-y-0.5"
                    >
                      <div className="mb-2 min-h-[24px] flex items-center">
                        {tok.meaning && (
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                              isDark
                                ? 'border-slate-700/80 bg-[#1a1f29] text-slate-200'
                                : 'border-slate-200 bg-slate-100 text-slate-700'
                            }`}
                          >
                            {tok.meaning}
                          </span>
                        )}
                      </div>

                      {settings.showPhonetics && (
                        <div className="mb-0.5 min-h-[16px] font-mono text-xs text-slate-400">
                          {tok.ipa}
                        </div>
                      )}

                      <div
                        className="pb-1.5 border-b-[2.5px] px-0.5"
                        style={{ borderColor: posStyle.underline }}
                      >
                        <span
                          className={`text-3xl sm:text-4xl font-bold tracking-tight ${
                            isDark ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {tok.word}
                        </span>
                      </div>

                      <span className="mt-1.5 text-xs font-semibold" style={{ color: posStyle.color }}>
                        {tok.pos}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Inline Speaking Evaluation */}
            <div className="mt-8 flex flex-col items-center gap-3">
              <button
                onClick={() => void startOrStopSpeaking()}
                disabled={isTranscribingSpeaking}
                className={`inline-flex items-center gap-3 rounded-full border px-5 py-2.5 text-sm font-semibold transition cursor-pointer disabled:opacity-60 ${
                  isRecording
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 mic-pulse'
                    : isDark
                      ? 'border-cyan-500/35 bg-[#0b1620] text-cyan-300 hover:border-cyan-400 hover:bg-cyan-500/15'
                      : 'border-cyan-600/40 bg-cyan-50 text-cyan-800 hover:bg-cyan-100'
                }`}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/40">
                  {isTranscribingSpeaking ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isRecording ? (
                    <Square className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </span>
                <span>
                  {isTranscribingSpeaking
                    ? 'AI 云端转写评估中...'
                    : isRecording
                      ? isMobile
                        ? '正在聆听中...（再次点击结束）'
                        : '正在聆听中...（再次点击或按空格结束）'
                      : canUseCloudStt
                        ? isMobile
                          ? '口语评估 (AI 云端) · 点击开始'
                          : '口语评估 (AI 云端) · 点击或按空格键'
                        : isMobile
                          ? '口语评估 · 点击开始'
                          : '口语评估 · 点击或按空格键'}
                </span>
              </button>

              {isRecording && liveTranscript && (
                <div
                  className={`text-xs font-mono ${isDark ? 'text-cyan-300/90' : 'text-blue-700'}`}
                >
                  识别中：{liveTranscript}
                </div>
              )}

              {speakingResult && (
                <div
                  className={`w-full max-w-lg animate-fade-up rounded-2xl border p-4 text-left shadow-xl ${
                    isDark ? 'border-slate-700/80 bg-[#0d121c]' : 'border-slate-200 bg-white'
                  }`}
                >
                  {speakingResult.error ? (
                    <p className={`text-xs ${isDark ? 'text-rose-400' : 'text-rose-600'}`}>
                      {speakingResult.error}
                    </p>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            口语匹配评分
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-sm font-extrabold ${
                              speakingResult.score >= 80
                                ? isDark
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-emerald-100 text-emerald-700'
                                : speakingResult.score >= 50
                                  ? isDark
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-amber-100 text-amber-700'
                                  : isDark
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {speakingResult.score} 分
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {speakingResult.recordingUrl && (
                            <button
                              onClick={() => {
                                const audio = new Audio(speakingResult.recordingUrl!);
                                void audio.play();
                              }}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                                isDark
                                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                                  : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                              }`}
                            >
                              <Play className="h-3 w-3" />
                              我的录音
                            </button>
                          )}
                          <button
                            onClick={() => playCurrentSentenceAudio(1)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                              isDark
                                ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
                                : 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100'
                            }`}
                          >
                            <Volume2 className="h-3 w-3" />
                            对比原音
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {speakingResult.wordResults.map((wr, i) => (
                          <span
                            key={i}
                            className={`rounded-md px-2 py-0.5 text-sm font-semibold border ${
                              wr.matched
                                ? isDark
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : isDark
                                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {wr.expected}
                          </span>
                        ))}
                      </div>
                      <div className={`mt-2 text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        识别结果：
                        <span className={isDark ? 'text-slate-300' : 'text-slate-800'}>
                          {speakingResult.transcript}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Grammar Note Pills */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {currentSentence.grammarNotes?.tense && (
                <span
                  className={`rounded-lg border px-3 py-1 text-xs ${
                    isDark
                      ? 'border-slate-800 bg-slate-900/80 text-slate-300'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {currentSentence.grammarNotes.tense}
                </span>
              )}
              {currentSentence.grammarNotes?.structure && (
                <span
                  className={`rounded-lg border px-3 py-1 text-xs ${
                    isDark
                      ? 'border-slate-800 bg-slate-900/80 text-slate-300'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {currentSentence.grammarNotes.structure}
                </span>
              )}
              {(currentSentence.grammarNotes?.points || []).map((pt, i) => (
                <span
                  key={i}
                  className={`rounded-lg border px-3 py-1 text-xs ${
                    isDark
                      ? 'border-slate-800 bg-slate-900/80 text-slate-300'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {pt}
                </span>
              ))}
            </div>

            {/* Next Sentence Preview Pill */}
            {settings.showNextPreview && (
              <button
                onClick={() => goToIndex(currentIndex + 1)}
                className={`mt-6 inline-flex items-center gap-3 rounded-full border px-4 py-2 text-xs sm:text-sm transition cursor-pointer ${
                  isDark
                    ? 'border-slate-800 bg-[#0c1018] text-slate-300 hover:border-emerald-500/50 hover:text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400 shadow-xs'
                }`}
              >
                {nextSentence ? (
                  <>
                    <span
                      className={`flex items-center gap-1.5 font-medium ${
                        isDark ? 'text-cyan-400' : 'text-blue-600'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isDark ? 'bg-cyan-400' : 'bg-blue-600'
                        }`}
                      />
                      即将练习 {currentIndex + 2}/{queue.length}
                    </span>
                    <span className={`h-3.5 w-[1px] ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />
                    <span className="max-w-[240px] sm:max-w-md truncate">{nextSentence.translationCN}</span>
                  </>
                ) : (
                  <span
                    className={`font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}
                  >
                    完成本章节最后一句 · 查看总结
                  </span>
                )}
                <span className="flex h-6 w-6 items-center justify-center rounded-md border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
                  <CornerDownLeft className="h-3.5 w-3.5" />
                </span>
              </button>
            )}
          </div>
        )}
      </main>

      {/* Bottom 5-Button Dock (In-flow above mobile soft keyboard; floating pill on desktop!) */}
      {phase !== 'completed' && (
        <div className="shrink-0 z-20 flex justify-center px-3 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:fixed md:bottom-5 md:left-1/2 md:-translate-x-1/2 md:p-0">
          <div
            className={`flex items-center gap-2 sm:gap-2.5 rounded-[18px] border px-3 sm:px-4 py-2 sm:py-2.5 shadow-2xl ${
              isDark ? 'border-[#23252b] bg-[#06070a]/95' : 'border-slate-200 bg-white/95'
            } backdrop-blur-md`}
          >
            <button
              onClick={() => goToIndex(currentIndex - 1)}
              disabled={currentIndex === 0}
              title="上一句"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer disabled:opacity-30 ${
                isDark
                  ? 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              onClick={() => playCurrentSentenceAudio(1)}
              title={isMobile ? '播放语音' : formatPlatformShortcut('播放语音 (⌘+P)')}
              aria-label="播放语音"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer ${
                isDark
                  ? isPlayingAudio
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300 shadow-md shadow-cyan-500/25'
                    : 'border-cyan-500/40 bg-cyan-500/12 text-cyan-400 hover:bg-cyan-500/20'
                  : isPlayingAudio
                    ? 'border-blue-500 bg-blue-100 text-blue-700 shadow-sm'
                    : 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100'
              }`}
            >
              <Volume2 className="h-4 w-4" />
            </button>

            {mode !== 'speaking' && (
              <button
                onClick={() => {
                  if (phase === 'input') setShowHintOverlay((v) => !v);
                  else setPhase('input');
                }}
                title={
                  isMobile
                    ? phase === 'input'
                      ? '答案提示'
                      : '返回听写重新输入'
                    : formatPlatformShortcut(phase === 'input' ? '答案提示 (⌘+A)' : '返回听写重新输入')
                }
                aria-label={phase === 'input' ? '答案提示' : '返回听写重新输入'}
                className={`flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer ${
                  showHintOverlay
                    ? isDark
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                      : 'border-blue-400 bg-blue-100 text-blue-700'
                    : isDark
                      ? 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {showHintOverlay ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            )}

            <button
              onClick={() => void handleToggleFavorite()}
              title={isMobile ? '收藏句子' : formatPlatformShortcut('收藏句子 (⌘+U)')}
              aria-label="收藏句子"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer ${
                currentSentence.isFavorite
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-500'
                  : isDark
                    ? 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:text-amber-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Star className={`h-4 w-4 ${currentSentence.isFavorite ? 'fill-current' : ''}`} />
            </button>

            <button
              onClick={() => goToIndex(currentIndex + 1)}
              title="下一句"
              aria-label="下一句"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer ${
                isDark
                  ? 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <WordDetailPopover
        data={wordPopover}
        accent={settings.accent}
        speed={settings.ttsSpeed}
        isLight={!isDark}
        onClose={() => setWordPopover(null)}
        onJumpDictionary={onJumpDictionary}
      />

      <IdleReminderModal
        open={idlePaused}
        idleMinutes={idleReminderMinutes}
        isLight={!isDark}
        onContinue={() => {
          lastActivityRef.current = Date.now();
          setIdlePaused(false);
        }}
        onExit={onExit}
      />
    </div>
  );
};
