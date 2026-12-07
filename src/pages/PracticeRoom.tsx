import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AlignLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CornerDownLeft,
  Eye,
  EyeOff,
  Grid,
  Headphones,
  Keyboard,
  LogOut,
  Maximize2,
  Mic,
  Minimize2,
  Play,
  Puzzle,
  RotateCcw,
  Settings,
  Square,
  Star,
  Volume2,
} from 'lucide-react';
import { IdleReminderModal } from '../components/IdleReminderModal';
import { SettingsModal } from '../components/SettingsModal';
import { WordDetailPopover, type WordPopoverData } from '../components/WordDetailPopover';
import { api } from '../lib/api';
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
  type SpeakingEvalResult,
} from '../lib/speech';
import type {
  AIProviderPreset,
  AppSettingsData,
  PracticeMode,
  PracticeSentence,
  PracticeSessionResponse,
  SyntacticRole,
} from '../types';

interface PracticeRoomProps {
  session: PracticeSessionResponse;
  settings: AppSettingsData;
  aiPresets: AIProviderPreset[];
  cloudflareAiBound: boolean;
  isReviewSession?: boolean;
  onUpdateSettings: (patch: Partial<AppSettingsData>) => Promise<void>;
  onExit: () => void;
  onNextLesson?: (lessonId: string) => void;
  onJumpDictionary?: (word: string) => void;
}

const MODE_OPTIONS: Array<{
  id: PracticeMode;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  { id: 'dictation', label: '听写', desc: '看中文 + 听音逐词输入', icon: <Keyboard className="h-3.5 w-3.5" /> },
  { id: 'blind', label: '盲听', desc: '隐藏中文纯听音默写', icon: <Headphones className="h-3.5 w-3.5" /> },
  { id: 'shadow', label: '跟打', desc: '下划线显示半透明英文引导', icon: <AlignLeft className="h-3.5 w-3.5" /> },
  { id: 'puzzle', label: '拼图', desc: '点击乱序单词卡片组成句子', icon: <Puzzle className="h-3.5 w-3.5" /> },
  { id: 'speaking', label: '口语', desc: '展示整句直接麦克风跟读打分', icon: <Mic className="h-3.5 w-3.5" /> },
];

type WordStatus = 'neutral' | 'correct' | 'wrong';

export const PracticeRoom: React.FC<PracticeRoomProps> = ({
  session,
  settings,
  aiPresets,
  cloudflareAiBound,
  isReviewSession = false,
  onUpdateSettings,
  onExit,
  onNextLesson,
  onJumpDictionary,
}) => {
  const [sentences, setSentences] = useState<PracticeSentence[]>(session.sentences);
  const [currentIndex, setCurrentIndex] = useState<number>(session.startIndex || 0);
  const [mode, setMode] = useState<PracticeMode>('dictation');
  const [modeDropdownOpen, setModeDropdownOpen] = useState(false);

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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wordPopover, setWordPopover] = useState<WordPopoverData | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [sessionCompletedCount, setSessionCompletedCount] = useState(0);
  const [sessionMistakeCount, setSessionMistakeCount] = useState(0);
  const sentenceStartRef = useRef<number>(Date.now());

  // Speaking evaluation state
  const [isRecording, setIsRecording] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [speakingResult, setSpeakingResult] = useState<SpeakingEvalResult | null>(null);
  const recognitionRef = useRef<unknown>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordedUrlRef = useRef<string | null>(null);

  const currentSentence = sentences[currentIndex];
  const nextSentence = sentences[currentIndex + 1] || null;
  const targetWords = useMemo(
    () => (currentSentence ? extractTargetWords(currentSentence.originalText) : []),
    [currentSentence]
  );

  const isDark = settings.theme === 'dark';

  // Persist exact last-practiced lesson & sentence index for CourseDetailPage「继续学习：第 X 章 第 Y 句」
  useEffect(() => {
    if (isReviewSession || !session.lesson.courseId || !session.lesson.id) return;
    saveCourseLastPos(session.lesson.courseId, {
      lessonId: session.lesson.id,
      lessonOrderIndex: session.lesson.orderIndex,
      sentenceIndex: currentIndex,
    });
  }, [
    isReviewSession,
    session.lesson.courseId,
    session.lesson.id,
    session.lesson.orderIndex,
    currentIndex,
  ]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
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

  // Reset per-sentence state when sentence or mode changes
  useEffect(() => {
    if (!currentSentence) return;
    stopSpeakingEvaluation();
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setSpeakingResult(null);
    setLiveTranscript('');
    setConsecutiveFails(0);
    setRevealedByErrors(false);
    setShowHintOverlay(false);
    setShakeIdxSet(new Set());
    setPuzzleError(false);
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
  }, [currentIndex, mode]);

  // Prefetch next 2 sentences' audio cleanly
  useEffect(() => {
    if (sentences[currentIndex + 1]) {
      prefetchSpeech(sentences[currentIndex + 1].originalText, settings.accent);
    }
    if (sentences[currentIndex + 2]) {
      prefetchSpeech(sentences[currentIndex + 2].originalText, settings.accent);
    }
  }, [currentIndex, sentences, settings.accent]);

  // Focus first word input when entering input phase
  useEffect(() => {
    if (phase === 'input' && (mode === 'dictation' || mode === 'blind' || mode === 'shadow')) {
      const t = setTimeout(() => {
        inputRefs.current[0]?.focus();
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

  // Session timer & periodic D1 study duration ping (stops immediately on lesson completion & pauses cleanly while idle!)
  useEffect(() => {
    if (phase === 'completed') return undefined;
    const timer = setInterval(() => {
      if (idlePaused || document.visibilityState === 'hidden') return;
      if (idleReminderEnabled && Date.now() - lastActivityRef.current >= idleReminderMinutes * 60 * 1000) {
        setIdlePaused(true);
        return;
      }
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    const pingTimer = setInterval(() => {
      if (idlePaused || document.visibilityState === 'hidden') return;
      void api.pingStudyDuration(20, session.lesson.courseId);
    }, 20000);
    return () => {
      clearInterval(timer);
      clearInterval(pingTimer);
      stopCurrentSpeech();
    };
  }, [phase, session.lesson.courseId, idlePaused, idleReminderEnabled, idleReminderMinutes]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  const handleToggleFavorite = useCallback(async () => {
    if (!currentSentence) return;
    try {
      const res = await api.toggleFavoriteSentence(currentSentence.id);
      setSentences((prev) =>
        prev.map((s, idx) => (idx === currentIndex ? { ...s, isFavorite: res.isFavorite } : s))
      );
      showToast(res.isFavorite ? '★ 已收藏到收藏句子' : '已取消收藏');
    } catch {
      showToast('收藏操作失败');
    }
  }, [currentSentence, currentIndex, showToast]);

  const goToIndex = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0) return;
      if (nextIdx >= sentences.length) {
        soundEngine.playCompleteLesson(settings.sfxVolume);
        setPhase('completed');
        return;
      }
      setCurrentIndex(nextIdx);
    },
    [sentences.length, settings.sfxVolume]
  );

  const completeCurrentSentence = useCallback(() => {
    if (!currentSentence) return;
    const spentSec = Math.max(2, Math.round((Date.now() - sentenceStartRef.current) / 1000));
    soundEngine.playSuccess(settings.sfxVolume);

    if (settings.showFireworks) {
      void confetti({
        particleCount: 42,
        spread: 68,
        origin: { y: 0.58 },
        colors: ['#00f0ff', '#00ff9d', '#ffcc00', '#bf7fff', '#3b82f6'],
        disableForReducedMotion: true,
      });
    }

    setSessionCompletedCount((c) => c + 1);
    setSentences((prev) =>
      prev.map((s, idx) => (idx === currentIndex ? { ...s, completed: true } : s))
    );

    void api.recordSentenceProgress({
      sentenceId: currentSentence.id,
      lessonId: currentSentence.lessonId,
      courseId: currentSentence.courseId,
      completed: true,
      durationSeconds: spentSec,
      markMasteredIfReview: isReviewSession,
    });

    setPhase('review');
    setShowHintOverlay(false);

    if (settings.correctPlayCount > 0) {
      setTimeout(() => {
        playCurrentSentenceAudio(settings.correctPlayCount);
      }, 240);
    }

    if (settings.autoNext) {
      setTimeout(() => {
        goToIndex(currentIndex + 1);
      }, 2600);
    }
  }, [
    currentSentence,
    currentIndex,
    goToIndex,
    isReviewSession,
    playCurrentSentenceAudio,
    settings.autoNext,
    settings.correctPlayCount,
    settings.sfxVolume,
    settings.showFireworks,
  ]);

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
        el.focus();
        el.select();
      }
    }, 30);

    if (nextFails >= settings.revealAfterErrors && !revealedByErrors) {
      setRevealedByErrors(true);
      setSessionMistakeCount((m) => m + 1);
      showToast(`连续 ${settings.revealAfterErrors} 次校验未通过，已显示完整句子并加入错题本，请对照重新输入`);
      void api.recordSentenceProgress({
        sentenceId: currentSentence.id,
        lessonId: currentSentence.lessonId,
        courseId: currentSentence.courseId,
        mistakeTriggered: true,
      });
    }
  }, [
    completeCurrentSentence,
    consecutiveFails,
    currentSentence,
    revealedByErrors,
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
      inputRefs.current[focusTarget]?.focus();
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
        inputRefs.current[idx + 1]?.focus();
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
        inputRefs.current[idx - 1]?.focus();
      }
      return;
    }

    if (e.key === 'ArrowRight' && e.currentTarget.selectionStart === (wordInputs[idx] || '').length) {
      if (idx < targetWords.length - 1) {
        e.preventDefault();
        inputRefs.current[idx + 1]?.focus();
      }
      return;
    }

    if (e.key === 'ArrowLeft' && e.currentTarget.selectionStart === 0) {
      if (idx > 0) {
        e.preventDefault();
        inputRefs.current[idx - 1]?.focus();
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
    if (!currentSentence) return;
    if (isRecording) {
      stopSpeakingEvaluation();
      return;
    }

    stopCurrentSpeech();
    soundEngine.playSpeakBeep(settings.sfxVolume);
    setSpeakingResult(null);
    setLiveTranscript('');
    setIsRecording(true);
    audioChunksRef.current = [];

    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (audioChunksRef.current.length > 0) {
          const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const url = URL.createObjectURL(blob);
          if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current);
          recordedUrlRef.current = url;
          setSpeakingResult((prev) => (prev ? { ...prev, recordingUrl: url } : prev));
        }
      };
      recorder.start();
    } catch {
      // Mic unavailable
    }

    if (!SpeechRecCtor) {
      setIsRecording(false);
      setSpeakingResult({
        transcript: '',
        score: 0,
        wordResults: [],
        recordingUrl: null,
        error: '当前浏览器不支持内置语音识别，请使用 Chrome / Edge 体验实时口语打分。',
      });
      return;
    }

    const rec = new SpeechRecCtor() as {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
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
          ev.error === 'not-allowed'
            ? '麦克风权限被拒绝，请在浏览器地址栏允许麦克风访问'
            : `语音识别中断 (${ev.error})，请再试一次`,
      });
    };

    rec.onend = () => {
      setIsRecording(false);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (finalTranscript) {
        const evaluated = evaluateSpokenTranscript(currentSentence.originalText, finalTranscript);
        setSpeakingResult({
          transcript: finalTranscript,
          score: evaluated.score,
          wordResults: evaluated.wordResults,
          recordingUrl: recordedUrlRef.current,
        });
        void api.recordSentenceProgress({
          sentenceId: currentSentence.id,
          lessonId: currentSentence.lessonId,
          courseId: currentSentence.courseId,
          speakingScore: evaluated.score,
        });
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
    currentSentence,
    isRecording,
    settings.accent,
    settings.sfxVolume,
    stopSpeakingEvaluation,
  ]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen || wordPopover) return;

      if (matchesShortcut(e, settings.shortcuts.playAudio)) {
        e.preventDefault();
        e.stopPropagation();
        playCurrentSentenceAudio(1);
        return;
      }

      if (matchesShortcut(e, settings.shortcuts.showAnswer)) {
        e.preventDefault();
        e.stopPropagation();
        if (phase === 'input') {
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
    isReviewSession,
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

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const progressPct =
    sentences.length > 0 ? Math.min(100, ((currentIndex + 1) / sentences.length) * 100) : 0;

  if (!currentSentence) {
    return (
      <div className="practice-dark-stage flex h-screen flex-col items-center justify-center p-6 text-center">
        <p className="text-lg text-slate-300">当前复习列表中暂无句子</p>
        <button
          onClick={onExit}
          className="mt-4 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 cursor-pointer"
        >
          返回上一页
        </button>
      </div>
    );
  }

  const activeModeObj = MODE_OPTIONS.find((m) => m.id === mode) || MODE_OPTIONS[0];
  const playKeys = formatShortcutLabel(settings.shortcuts.playAudio);
  const answerKeys = formatShortcutLabel(settings.shortcuts.showAnswer);
  const favKeys = formatShortcutLabel(settings.shortcuts.favorite);

  return (
    <div
      className={`relative flex h-screen w-full flex-col overflow-hidden select-none transition-colors duration-300 ${
        isDark ? 'practice-dark-stage' : 'practice-light-stage'
      }`}
    >
      {/* Top 3px neon cyan progress bar */}
      <div className="h-[3px] w-full bg-slate-800/70">
        <div
          className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Top Cyber Header */}
      <header
        className={`relative z-20 flex h-[54px] items-center justify-between px-4 sm:px-6 border-b ${
          isDark
            ? 'border-white/5 bg-[#06070a]/90 text-slate-200'
            : 'border-slate-200 bg-white/85 text-slate-800'
        } backdrop-blur-md`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={() => {
              stopCurrentSpeech();
              stopSpeakingEvaluation();
              onExit();
            }}
            title="退出练习"
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition cursor-pointer ${
              isDark
                ? 'text-slate-400 hover:bg-white/10 hover:text-white'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <LogOut className="h-4 w-4 rotate-180" />
          </button>
          <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
            <span className="hidden md:inline truncate max-w-[200px] text-slate-400">
              {session.lesson.courseTitle}
            </span>
            <ChevronRight className="hidden md:inline h-3.5 w-3.5 text-slate-600 shrink-0" />
            <span className="truncate font-semibold text-cyan-400">{session.lesson.title}</span>
          </div>
        </div>

        {/* Center Floating Glass Shortcut Pill */}
        {settings.showShortcutHints && (
          <div
            className={`hidden lg:flex items-center gap-4 rounded-b-xl border border-t-0 px-4 py-1.5 text-xs ${
              isDark
                ? 'border-slate-700/70 bg-[#121722]/90 text-slate-400'
                : 'border-slate-200 bg-slate-100/90 text-slate-600'
            }`}
          >
            <button
              onClick={() => playCurrentSentenceAudio(1)}
              className="flex items-center gap-1.5 hover:text-cyan-300 transition cursor-pointer"
            >
              {playKeys.map((k, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span className="text-slate-600">+</span>}
                  <kbd className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-200 border border-slate-700">
                    {k}
                  </kbd>
                </React.Fragment>
              ))}
              <span>播放语音</span>
            </button>

            <button
              onClick={() => phase === 'input' && setShowHintOverlay((v) => !v)}
              className="flex items-center gap-1.5 hover:text-cyan-300 transition cursor-pointer"
            >
              {answerKeys.map((k, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span className="text-slate-600">+</span>}
                  <kbd className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-200 border border-slate-700">
                    {k}
                  </kbd>
                </React.Fragment>
              ))}
              <span>答案提示</span>
            </button>

            <button
              onClick={() => void handleToggleFavorite()}
              className="flex items-center gap-1.5 hover:text-amber-300 transition cursor-pointer"
            >
              {favKeys.map((k, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span className="text-slate-600">+</span>}
                  <kbd className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-200 border border-slate-700">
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
          <div className="relative">
            <button
              onClick={() => setModeDropdownOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 transition cursor-pointer"
            >
              {activeModeObj.icon}
              <span>{activeModeObj.label}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" />
            </button>
            {modeDropdownOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setModeDropdownOpen(false)} />
                <div className="absolute right-0 top-10 z-40 w-52 animate-fade-up rounded-xl border border-slate-700 bg-[#0d1118] p-1.5 shadow-2xl">
                  {MODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        setMode(opt.id);
                        setModeDropdownOpen(false);
                      }}
                      className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition cursor-pointer ${
                        mode === opt.id
                          ? 'bg-cyan-500/15 text-cyan-300'
                          : 'text-slate-300 hover:bg-slate-800/90'
                      }`}
                    >
                      <span className="mt-0.5">{opt.icon}</span>
                      <div>
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="text-[10px] text-slate-500">{opt.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-1.5 font-mono text-xs text-slate-300">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>{formatTimer(elapsedSeconds)}</span>
          </div>

          <div className="rounded-full border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 font-mono text-xs font-semibold text-slate-200">
            <span className="text-white">{currentIndex + 1}</span>
            <span className="mx-1 text-slate-500">/</span>
            <span className="text-slate-400">{sentences.length}</span>
          </div>

          <button
            onClick={toggleFullscreen}
            title="全屏切换"
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            onClick={() => setSettingsOpen(true)}
            title="系统设置"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-40 -translate-x-1/2 animate-fade-up rounded-full border border-cyan-500/40 bg-slate-900/95 px-4 py-2 text-xs font-medium text-cyan-200 shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* Main Stage */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 sm:px-8 pb-24 pt-6">
        {phase === 'completed' ? (
          <div className="w-full max-w-md animate-fade-up rounded-3xl border border-slate-800 bg-[#0b0f17]/95 p-8 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h2 className="mt-5 text-2xl font-extrabold text-white">本课节练习完成！</h2>
            <p className="mt-1 text-sm text-slate-400">{session.lesson.title}</p>

            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="text-xs text-slate-400">完成句子</div>
                <div className="mt-1 text-xl font-bold text-emerald-400">{sessionCompletedCount}</div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="text-xs text-slate-400">本次用时</div>
                <div className="mt-1 font-mono text-xl font-bold text-cyan-400">
                  {formatTimer(elapsedSeconds)}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="text-xs text-slate-400">错题收录</div>
                <div className="mt-1 text-xl font-bold text-rose-400">{sessionMistakeCount}</div>
              </div>
            </div>

            <div className="mt-7 flex gap-3">
              <button
                onClick={() => {
                  setCurrentIndex(0);
                  setSessionCompletedCount(0);
                  setSessionMistakeCount(0);
                  setElapsedSeconds(0);
                  setPhase('input');
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition cursor-pointer"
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
                className="mt-3 inline-flex items-center justify-center text-xs font-medium text-slate-400 hover:text-slate-200 transition cursor-pointer"
              >
                返回课程目录
              </button>
            )}
          </div>
        ) : phase === 'input' ? (
          <div className="flex w-full max-w-4xl flex-col items-center">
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
                className="flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-5 py-2.5 text-sm font-medium text-cyan-300 hover:bg-cyan-500/20 transition cursor-pointer"
              >
                <Headphones className="h-4 w-4" />
                盲听模式 · 点击或按 ⌘+P 重听语音（按 ⌘+A 可偷看中文与答案）
              </button>
            )}

            {(revealedByErrors || showHintOverlay) && (
              <div
                className={`mt-5 animate-fade-up rounded-2xl border px-5 py-3 text-center ${
                  revealedByErrors
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                    : 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200'
                }`}
              >
                <div className="text-[11px] font-semibold opacity-80">
                  {revealedByErrors
                    ? `已连续 ${consecutiveFails} 次校验未通过 · 请对照下方完整句子重新正确输入并按回车通过`
                    : '答案提示（再次按 ⌘+A 可隐藏）'}
                </div>
                <div className="mt-1 text-xl sm:text-2xl font-bold tracking-wide text-white select-text">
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
                        className="rounded-xl border border-cyan-500/50 bg-cyan-500/15 px-4 py-2 text-lg font-semibold text-cyan-200 hover:bg-rose-500/20 hover:border-rose-400 transition cursor-pointer"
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
                          ? 'border-slate-800 bg-slate-900/30 text-slate-700 cursor-default'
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
              <div className="mt-12 flex flex-wrap items-end justify-center gap-x-5 gap-y-6">
                {targetWords.map((expectedWord, idx) => {
                  const status = wordStatuses[idx] || 'neutral';
                  const isShaking = shakeIdxSet.has(idx);
                  const val = wordInputs[idx] || '';
                  const widthCh = Math.max(expectedWord.length + 2, 5);

                  const colorClasses =
                    status === 'correct'
                      ? 'text-[#00ff9d] border-[#00ff9d]'
                      : status === 'wrong'
                        ? 'text-[#ff3b6b] border-[#ff3b6b]'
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
                      key={`${currentSentence.id}-${idx}`}
                      className={`relative flex flex-col items-center ${isShaking ? 'animate-shake' : ''}`}
                    >
                      {mode === 'shadow' && (
                        <div
                          className="pointer-events-none absolute inset-0 flex items-center justify-center text-center font-semibold text-slate-600/55 pb-1.5"
                          style={{ fontSize: `${settings.inputFontSize}rem` }}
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
                        onChange={(e) => handleWordChange(idx, e.target.value)}
                        onKeyDown={(e) => handleWordKeyDown(idx, e)}
                        style={{
                          width: `${widthCh}ch`,
                          fontSize: `${settings.inputFontSize}rem`,
                        }}
                        className={`text-center font-semibold outline-none transition-colors duration-150 font-input-${settings.inputFont} ${styleClasses} ${colorClasses}`}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {mode !== 'puzzle' && (
              <div className="mt-10 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500">
                <span>
                  <kbd className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 border border-slate-700">
                    Space
                  </kbd>{' '}
                  切下一个词
                </span>
                <span>·</span>
                <span>
                  <kbd className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 border border-slate-700">
                    Enter ↵
                  </kbd>{' '}
                  校验整句（绿对红错，连错 {settings.revealAfterErrors} 次显整句）
                </span>
                {consecutiveFails > 0 && !revealedByErrors && (
                  <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 font-semibold text-rose-400 border border-rose-500/30">
                    已错 {consecutiveFails} / {settings.revealAfterErrors} 次
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex w-full max-w-5xl animate-fade-up flex-col items-center">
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
                className={`inline-flex items-center gap-3 rounded-full border px-5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  isRecording
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 mic-pulse'
                    : isDark
                      ? 'border-cyan-500/35 bg-[#0b1620] text-cyan-300 hover:border-cyan-400 hover:bg-cyan-500/15'
                      : 'border-cyan-600/40 bg-cyan-50 text-cyan-800 hover:bg-cyan-100'
                }`}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/40">
                  {isRecording ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-4 w-4" />}
                </span>
                <span>
                  {isRecording ? '正在聆听中...（再次点击或按空格结束）' : '口语评估 · 点击或按空格键'}
                </span>
              </button>

              {isRecording && liveTranscript && (
                <div className="text-xs text-cyan-300/90 font-mono">识别中：{liveTranscript}</div>
              )}

              {speakingResult && (
                <div className="w-full max-w-lg animate-fade-up rounded-2xl border border-slate-700/80 bg-[#0d121c] p-4 text-left shadow-xl">
                  {speakingResult.error ? (
                    <p className="text-xs text-rose-400">{speakingResult.error}</p>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400">口语匹配评分</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-sm font-extrabold ${
                              speakingResult.score >= 80
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : speakingResult.score >= 50
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-rose-500/20 text-rose-300'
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
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700 cursor-pointer"
                            >
                              <Play className="h-3 w-3" />
                              我的录音
                            </button>
                          )}
                          <button
                            onClick={() => playCurrentSentenceAudio(1)}
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-xs text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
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
                            className={`rounded-md px-2 py-0.5 text-sm font-semibold ${
                              wr.matched
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {wr.expected}
                          </span>
                        ))}
                      </div>
                      <div className="mt-2 text-[11px] text-slate-400">
                        识别结果：<span className="text-slate-300">{speakingResult.transcript}</span>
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
                    <span className="flex items-center gap-1.5 font-medium text-cyan-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                      即将练习 {currentIndex + 2}/{sentences.length}
                    </span>
                    <span className="h-3.5 w-[1px] bg-slate-700" />
                    <span className="max-w-[240px] sm:max-w-md truncate">{nextSentence.translationCN}</span>
                  </>
                ) : (
                  <span className="font-medium text-emerald-400">完成本课节最后一句 · 查看总结</span>
                )}
                <span className="flex h-6 w-6 items-center justify-center rounded-md border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
                  <CornerDownLeft className="h-3.5 w-3.5" />
                </span>
              </button>
            )}
          </div>
        )}
      </main>

      {/* Bottom Floating 5-Button Dock */}
      {phase !== 'completed' && (
        <div className="fixed bottom-5 left-1/2 z-20 -translate-x-1/2">
          <div
            className={`flex items-center gap-2.5 rounded-[18px] border px-4 py-2.5 shadow-2xl ${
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
              title="播放语音 (⌘+P)"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer ${
                isPlayingAudio
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300 shadow-md shadow-cyan-500/25'
                  : 'border-cyan-500/40 bg-cyan-500/12 text-cyan-400 hover:bg-cyan-500/20'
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
                title={phase === 'input' ? '答案提示 (⌘+A)' : '返回听写重新输入'}
                className={`flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer ${
                  showHintOverlay
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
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
              title="收藏句子 (⌘+U)"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition cursor-pointer ${
                currentSentence.isFavorite
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-400'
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
        onClose={() => setWordPopover(null)}
        onJumpDictionary={onJumpDictionary}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        aiPresets={aiPresets}
        cloudflareAiBound={cloudflareAiBound}
        onUpdate={onUpdateSettings}
        onClose={() => setSettingsOpen(false)}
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
