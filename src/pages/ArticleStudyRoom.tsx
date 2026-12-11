import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Headphones,
  Loader2,
  LocateFixed,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Settings,
  SkipBack,
  SkipForward,
  Sun,
  Type,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { CollapsibleRoomHeader } from '../components/CollapsibleRoomHeader';
import { IdlePauseSettingControl } from '../components/IdlePauseSettingControl';
import { IdleReminderModal } from '../components/IdleReminderModal';
import { RoomModalShell } from '../components/RoomModalShell';
import { RoomModeSwitcher } from '../components/RoomModeSwitcher';
import { WordDetailPopover, type WordPopoverData } from '../components/WordDetailPopover';
import { loadArticleCourseUnits } from '../data/englishArticleCourses';
import { useFullscreen } from '../hooks/useFullscreen';
import { useMobileRoomViewport } from '../hooks/useMobileRoomViewport';
import { api } from '../lib/api';
import { formatTimer } from '../lib/format';
import {
  playSpeechText,
  prefetchSpeech,
  setActiveSpeechRate,
  stopCurrentSpeech,
  warmActiveTtsIfNeeded,
} from '../lib/speech';
import type {
  AppSettingsData,
  ArticleCourseProgressResponse,
  EnglishArticleCourseMeta,
  EnglishArticleQuestion,
  EnglishArticleSentence,
  EnglishArticleUnit,
  RoomModeId,
} from '../types';

interface ArticleRoomPrefs {
  blindHideText: boolean; // 盲听隐藏原文（默认打开）
  autoScrollHighlight: boolean; // 逐词滚动高亮（默认打开）
  showTranslation: boolean; // 译文对照（默认打开）
  fontSize: number;
  speed: number;
}

const PREFS_STORAGE_KEY = 'enenlish_article_room_prefs_v1';
const MIN_SPEED = 0.75;
const MAX_SPEED = 1.3;

const QUESTION_TYPE_LABELS: Record<EnglishArticleQuestion['type'], string> = {
  detail: '细节定位',
  main: '主旨归纳',
  inference: '推理判断',
  vocab: '词义理解',
  paraphrase: '同义替换',
};

function clampSpeed(v: number): number {
  return Number(Math.max(MIN_SPEED, Math.min(MAX_SPEED, v)).toFixed(2));
}

function loadRoomPrefs(defaultSpeed: number): ArticleRoomPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return {
        blindHideText: true,
        autoScrollHighlight: true,
        showTranslation: true,
        fontSize: 17,
        speed: clampSpeed(defaultSpeed || 1.0),
      };
    }
    const parsed = JSON.parse(raw) as Partial<ArticleRoomPrefs>;
    return {
      blindHideText: parsed.blindHideText !== false,
      autoScrollHighlight: parsed.autoScrollHighlight !== false,
      showTranslation: parsed.showTranslation !== false,
      fontSize:
        typeof parsed.fontSize === 'number' && parsed.fontSize >= 14 && parsed.fontSize <= 24
          ? parsed.fontSize
          : 17,
      speed:
        typeof parsed.speed === 'number' && Number.isFinite(parsed.speed)
          ? clampSpeed(parsed.speed)
          : 1.0,
    };
  } catch {
    return {
      blindHideText: true,
      autoScrollHighlight: true,
      showTranslation: true,
      fontSize: 17,
      speed: 1.0,
    };
  }
}

function tokenizeEnglishText(text: string): Array<{ text: string; isWord: boolean; clean: string }> {
  const parts = text.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/g);
  return parts
    .filter((p) => p.length > 0)
    .map((p) => {
      const isWord = /^[A-Za-z]/.test(p);
      const clean = p.replace(/^[^A-Za-z'-]+|[^A-Za-z'-]+$/g, '');
      return { text: p, isWord: isWord && clean.length > 0, clean };
    });
}

interface ArticleStudyRoomProps {
  course: EnglishArticleCourseMeta;
  extraArticles?: EnglishArticleUnit[];
  initialArticleIndex: number;
  initialMode: 'listen' | 'read';
  initialProgress?: ArticleCourseProgressResponse;
  settings: AppSettingsData;
  onUpdateSettings: (patch: Partial<AppSettingsData>) => Promise<void>;
  onOpenVoiceSettings?: () => void;
  onExit: () => void;
  onProgressUpdated: () => Promise<void>;
}

export const ArticleStudyRoom: React.FC<ArticleStudyRoomProps> = ({
  course,
  extraArticles = [],
  initialArticleIndex,
  initialMode,
  initialProgress,
  settings,
  onUpdateSettings,
  onOpenVoiceSettings,
  onExit,
  onProgressUpdated,
}) => {
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const {
    navCollapsed,
    toggleNav,
    handleMainScroll,
    roomStyle,
  } = useMobileRoomViewport();
  const isLight = settings.theme === 'light';
  const [mode, setMode] = useState<'listen' | 'read'>(
    course.roomModes.includes(initialMode) ? initialMode : 'read'
  );
  const [units, setUnits] = useState<EnglishArticleUnit[]>(course.articles || []);
  const [loadingUnits, setLoadingUnits] = useState(true);
  const [articleIndex, setArticleIndex] = useState(Math.max(0, initialArticleIndex));

  // Room settings (persisted) — all 3 user-specified defaults are ON!
  const [prefs, setPrefs] = useState<ArticleRoomPrefs>(() => loadRoomPrefs(settings.ttsSpeed || 1.0));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accent, setAccent] = useState<'us' | 'uk'>(settings.accent || 'us');

  // Audio playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBufferingAudio, setIsBufferingAudio] = useState(false);
  const [currentSentenceIdx, setCurrentSentenceIdx] = useState(0);
  const [activeWordIdx, setActiveWordIdx] = useState(-1);
  const [sentenceIntraRatio, setSentenceIntraRatio] = useState(0);
  const [loopSentence, setLoopSentence] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);
  const [tempRevealInBlind, setTempRevealInBlind] = useState(false);
  const userToggledAccentRef = useRef(false);

  // Quiz state
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [highlightedEvidenceId, setHighlightedEvidenceId] = useState<string | null>(null);

  // Word detail popover
  const [wordPopover, setWordPopover] = useState<WordPopoverData | null>(null);

  // Study timer + idle pause
  const [elapsedSec, setElapsedSec] = useState(0);
  const [idleModalOpen, setIdleModalOpen] = useState(false);
  const pendingSecRef = useRef(0);
  const lastActivityRef = useRef(Date.now());
  const playbackRunIdRef = useRef(0);
  const speedRef = useRef(prefs.speed);
  const accentRef = useRef(accent);
  const loopRef = useRef(loopSentence);
  const sentenceNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    speedRef.current = prefs.speed;
    setActiveSpeechRate(prefs.speed);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage quota errors
    }
  }, [prefs]);

  useEffect(() => {
    accentRef.current = accent;
  }, [accent]);

  useEffect(() => {
    loopRef.current = loopSentence;
  }, [loopSentence]);

  // Load course units (merging any AI-generated extra articles)
  useEffect(() => {
    let active = true;
    setLoadingUnits(true);
    loadArticleCourseUnits(course, extraArticles)
      .then((loaded) => {
        if (active) {
          setUnits(loaded);
          setArticleIndex((idx) => Math.max(0, Math.min(loaded.length - 1, idx)));
        }
      })
      .finally(() => {
        if (active) setLoadingUnits(false);
      });
    return () => {
      active = false;
    };
  }, [course, extraArticles]);

  const currentUnit = units[articleIndex] || null;

  const flatSentences = useMemo(() => {
    if (!currentUnit) return [] as Array<EnglishArticleSentence & { paragraphId: string }>;
    const list: Array<EnglishArticleSentence & { paragraphId: string }> = [];
    for (const para of currentUnit.paragraphs) {
      for (const s of para.sentences) {
        list.push({ ...s, paragraphId: para.id });
      }
    }
    return list;
  }, [currentUnit]);

  // Cumulative weighted progress timeline across all sentences (0..1000)
  const timeline = useMemo(() => {
    if (flatSentences.length === 0) {
      return {
        segments: [] as Array<{ start: number; end: number; estSec: number }>,
        totalEstSec: 0,
      };
    }
    const weights = flatSentences.map((s) => Math.max(4, s.en.split(/\s+/).length));
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    const segments = weights.map((w) => {
      const start = (acc / totalWeight) * 1000;
      acc += w;
      const end = (acc / totalWeight) * 1000;
      const estSec = Math.max(1.8, (w / Math.max(0.5, prefs.speed)) * 0.42);
      return { start, end, estSec };
    });
    const totalEstSec = segments.reduce((a, s) => a + s.estSec, 0);
    return { segments, totalEstSec };
  }, [flatSentences, prefs.speed]);

  const currentSliderValue = useMemo(() => {
    if (isScrubbing) return scrubValue;
    const seg = timeline.segments[currentSentenceIdx];
    if (!seg) return 0;
    return Math.round(seg.start + (seg.end - seg.start) * Math.max(0, Math.min(1, sentenceIntraRatio)));
  }, [isScrubbing, scrubValue, timeline.segments, currentSentenceIdx, sentenceIntraRatio]);

  const currentEstElapsedSec = useMemo(
    () => Math.round((currentSliderValue / 1000) * timeline.totalEstSec),
    [currentSliderValue, timeline.totalEstSec]
  );

  // Restore saved quiz state when switching articles
  useEffect(() => {
    playbackRunIdRef.current += 1;
    stopCurrentSpeech();
    setIsPlaying(false);
    setActiveWordIdx(-1);
    setSentenceIntraRatio(0);
    setTempRevealInBlind(false);
    setHighlightedEvidenceId(null);

    if (!currentUnit) return;
    const saved = initialProgress?.progress?.[currentUnit.id];
    setCurrentSentenceIdx(
      saved && saved.lastSentenceIdx < flatSentences.length ? saved.lastSentenceIdx : 0
    );
    if (saved && saved.quizScore !== null && saved.answers.length > 0) {
      const map: Record<string, number> = {};
      currentUnit.questions.forEach((q, i) => {
        if (typeof saved.answers[i] === 'number' && saved.answers[i] >= 0) {
          map[q.id] = saved.answers[i];
        }
      });
      setSelectedAnswers(map);
      setQuizSubmitted(true);
      setQuizScore(saved.quizScore);
    } else {
      setSelectedAnswers({});
      setQuizSubmitted(false);
      setQuizScore(null);
    }
  }, [currentUnit?.id]);

  // Helper: resolve speaker gender for dual-voice dialogue playback (Male vs Female)
  const getSpeakerGender = useCallback(
    (sentence: EnglishArticleSentence): 'male' | 'female' | undefined => {
      if (!currentUnit || currentUnit.articleStyle !== 'dialogue') return undefined;
      const speakers = currentUnit.speakers || [];
      if (sentence.speaker) {
        const foundIdx = speakers.findIndex((item) => item.name === sentence.speaker);
        if (foundIdx >= 0) {
          return speakers[foundIdx].gender || (foundIdx % 2 === 0 ? 'male' : 'female');
        }
      }
      return 'female';
    },
    [currentUnit]
  );

  const stopPlayback = useCallback(() => {
    playbackRunIdRef.current += 1;
    stopCurrentSpeech();
    setIsPlaying(false);
    setIsBufferingAudio(false);
    setActiveWordIdx(-1);
  }, []);

  // Proactive remote warm-up + background prefetch of Sentences 1–2 when opening/switching article
  useEffect(() => {
    warmActiveTtsIfNeeded();
    if (!currentUnit || flatSentences.length === 0) return;
    const isDialogue = currentUnit.articleStyle === 'dialogue';
    for (let i = 0; i < Math.min(2, flatSentences.length); i++) {
      const s = flatSentences[i];
      prefetchSpeech(s.en, accentRef.current, {
        role: isDialogue ? 'dialogue' : 'primary',
        speakerGender: getSpeakerGender(s),
        explicitAccent: userToggledAccentRef.current,
      });
    }
  }, [currentUnit, flatSentences, getSpeakerGender]);

  // Core continuous playback loop starting from sentence idx (+ optional intra-sentence seek ratio)
  const startPlaybackFrom = useCallback(
    (startIdx: number, startRatio = 0) => {
      if (flatSentences.length === 0 || !currentUnit) return;
      const clampedIdx = Math.max(0, Math.min(flatSentences.length - 1, startIdx));
      const runId = playbackRunIdRef.current + 1;
      playbackRunIdRef.current = runId;
      stopCurrentSpeech();
      setIsPlaying(true);
      setCurrentSentenceIdx(clampedIdx);
      setActiveWordIdx(0);
      setSentenceIntraRatio(startRatio);
      lastActivityRef.current = Date.now();

      const unitId = currentUnit.id;
      const isDialogue = currentUnit.articleStyle === 'dialogue';

      void (async () => {
        let idx = clampedIdx;
        let ratio = startRatio;
        while (idx < flatSentences.length && playbackRunIdRef.current === runId) {
          const sentence = flatSentences[idx];
          const speakerGender = getSpeakerGender(sentence);
          setCurrentSentenceIdx(idx);
          setActiveWordIdx(0);
          setSentenceIntraRatio(ratio);

          // Prefetch next 3 sentences ahead seamlessly so continuous listening has 0ms gaps!
          for (let look = 1; look <= 3; look++) {
            const nextSentence = flatSentences[idx + look];
            if (!nextSentence) break;
            const nextGender = getSpeakerGender(nextSentence);
            prefetchSpeech(nextSentence.en, accentRef.current, {
              role: isDialogue ? 'dialogue' : 'primary',
              speakerGender: nextGender,
              explicitAccent: userToggledAccentRef.current,
            });
          }

          await playSpeechText(sentence.en, {
            accent: accentRef.current,
            speed: speedRef.current,
            role: isDialogue ? 'dialogue' : 'primary',
            speakerGender,
            explicitAccent: userToggledAccentRef.current,
            startRatio: ratio,
            onLoadingChange: (loading) => {
              if (playbackRunIdRef.current === runId) {
                setIsBufferingAudio(loading);
              }
            },
            onProgress: (r) => {
              if (playbackRunIdRef.current === runId) {
                setSentenceIntraRatio(r);
              }
            },
            onWordIndex: (wIdx) => {
              if (playbackRunIdRef.current === runId) {
                setActiveWordIdx(wIdx);
              }
            },
          });

          if (playbackRunIdRef.current !== runId) return;
          ratio = 0;

          if (loopRef.current) {
            await new Promise((r) => setTimeout(r, 260));
            continue;
          }

          idx += 1;
          if (idx < flatSentences.length) {
            await new Promise((r) => setTimeout(r, 220));
          }
        }

        if (playbackRunIdRef.current === runId) {
          setIsPlaying(false);
          setActiveWordIdx(-1);
          setSentenceIntraRatio(1);
          // Finished listening to full article -> record listen count
          void api
            .recordArticleProgress(course.id, {
              articleId: unitId,
              listenIncrement: 1,
              lastSentenceIdx: 0,
            })
            .catch(() => {});
        }
      })();
    },
    [flatSentences, currentUnit, getSpeakerGender, course.id]
  );

  // Stop speech cleanly on unmount
  useEffect(() => {
    return () => {
      playbackRunIdRef.current += 1;
      stopCurrentSpeech();
    };
  }, []);

  // Auto-scroll active playing sentence into view when 「逐词滚动高亮」 is ON
  useEffect(() => {
    if (!prefs.autoScrollHighlight) return;
    const isTextVisible = mode === 'read' || !prefs.blindHideText || tempRevealInBlind;
    if (!isTextVisible) return;
    const activeSentence = flatSentences[currentSentenceIdx];
    if (!activeSentence) return;
    const el = sentenceNodeRefs.current[activeSentence.id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [
    currentSentenceIdx,
    prefs.autoScrollHighlight,
    prefs.blindHideText,
    tempRevealInBlind,
    mode,
    flatSentences,
  ]);

  // Flush study time cleanly into D1 study_logs
  const flushStudyTime = useCallback(
    (keepalive = false) => {
      const delta = pendingSecRef.current;
      if (delta <= 0) return;
      pendingSecRef.current = 0;
      void api
        .pingStudyDuration(delta, course.id, mode === 'read' ? delta : 0, {
          listeningSeconds: mode === 'listen' ? delta : 0,
          keepalive,
        })
        .catch(() => {});
    },
    [course.id, mode]
  );

  // Study timer + Idle detection
  useEffect(() => {
    const bumpActivity = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', bumpActivity, true);
    window.addEventListener('keydown', bumpActivity, true);
    window.addEventListener('wheel', bumpActivity, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', bumpActivity, true);
      window.removeEventListener('keydown', bumpActivity, true);
      window.removeEventListener('wheel', bumpActivity);
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || idleModalOpen) return;
      // Keep counting while audio is actively playing!
      if (isPlaying) {
        lastActivityRef.current = Date.now();
      } else if (settings.idleReminderEnabled && mode === 'listen') {
        const idleLimitMs = Math.max(1, settings.idleReminderMinutes || 5) * 60 * 1000;
        if (Date.now() - lastActivityRef.current >= idleLimitMs) {
          setIdleModalOpen(true);
          flushStudyTime(false);
          return;
        }
      }
      setElapsedSec((s) => s + 1);
      pendingSecRef.current += 1;
      if (pendingSecRef.current >= 15) {
        flushStudyTime(false);
      }
    }, 1000);
    return () => {
      window.clearInterval(timer);
      flushStudyTime(true);
    };
  }, [
    idleModalOpen,
    isPlaying,
    mode,
    settings.idleReminderEnabled,
    settings.idleReminderMinutes,
    flushStudyTime,
  ]);

  // Keyboard shortcuts: Space play/pause, Left/Right prev/next sentence
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (wordPopover || settingsOpen || idleModalOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (isPlaying) {
          stopPlayback();
        } else {
          startPlaybackFrom(currentSentenceIdx, sentenceIntraRatio >= 0.98 ? 0 : sentenceIntraRatio);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = Math.max(0, currentSentenceIdx - 1);
        if (isPlaying) startPlaybackFrom(prev, 0);
        else {
          setCurrentSentenceIdx(prev);
          setSentenceIntraRatio(0);
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = Math.min(flatSentences.length - 1, currentSentenceIdx + 1);
        if (isPlaying) startPlaybackFrom(next, 0);
        else {
          setCurrentSentenceIdx(next);
          setSentenceIntraRatio(0);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    wordPopover,
    settingsOpen,
    idleModalOpen,
    isPlaying,
    currentSentenceIdx,
    sentenceIntraRatio,
    flatSentences.length,
    stopPlayback,
    startPlaybackFrom,
  ]);

  // Scrubbing handler: map 0..1000 slider value -> exact (sentenceIdx, intraRatio)
  const commitSeekValue = useCallback(
    (val: number) => {
      if (timeline.segments.length === 0) return;
      const clamped = Math.max(0, Math.min(1000, val));
      let targetIdx = timeline.segments.length - 1;
      let intra = 0;
      for (let i = 0; i < timeline.segments.length; i++) {
        const seg = timeline.segments[i];
        if (clamped <= seg.end || i === timeline.segments.length - 1) {
          targetIdx = i;
          const span = Math.max(1, seg.end - seg.start);
          intra = Math.max(0, Math.min(0.92, (clamped - seg.start) / span));
          break;
        }
      }
      setCurrentSentenceIdx(targetIdx);
      setSentenceIntraRatio(intra);
      if (isPlaying) {
        startPlaybackFrom(targetIdx, intra);
      }
    },
    [timeline.segments, isPlaying, startPlaybackFrom]
  );

  // Word lookup via existing WordDetailPopover
  const handleLookupWord = useCallback(
    async (rawWord: string, contextEn: string, contextCn: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const clean = rawWord.replace(/^[^A-Za-z'-]+|[^A-Za-z'-]+$/g, '');
      if (!clean) return;
      setWordPopover({
        word: clean,
        ipa: '',
        pos: '',
        meaning: '',
        loading: true,
        sentenceEn: contextEn,
        sentenceCn: contextCn,
      });
      try {
        const res = await api.lookupWord(clean);
        setWordPopover({
          word: res.word || clean,
          ipa: res.ipaUs || res.ipaUk || '',
          ipaUk: res.ipaUk || '',
          pos: res.definitions?.[0]?.pos || '',
          meaning: res.meaningCn || res.definitions?.[0]?.cn || res.definitions?.[0]?.en || '暂无释义',
          inVocabBook: res.inVocabBook,
          loading: false,
          sentenceEn: contextEn,
          sentenceCn: contextCn,
        });
      } catch {
        setWordPopover({
          word: clean,
          ipa: '',
          pos: '',
          meaning: '查词失败，请稍后重试',
          loading: false,
          sentenceEn: contextEn,
          sentenceCn: contextCn,
        });
      }
    },
    []
  );

  const handleSubmitQuiz = async () => {
    if (!currentUnit) return;
    let correct = 0;
    const answersArr = currentUnit.questions.map((q) => {
      const ans = selectedAnswers[q.id];
      if (ans === q.answerIndex) correct += 1;
      return typeof ans === 'number' ? ans : -1;
    });
    setQuizSubmitted(true);
    setQuizScore(correct);
    try {
      await api.recordArticleProgress(course.id, {
        articleId: currentUnit.id,
        completed: true,
        quizScore: correct,
        quizTotal: currentUnit.questions.length,
        answers: answersArr,
        lastSentenceIdx: currentSentenceIdx,
        studySecondsDelta: pendingSecRef.current,
        mode,
      });
      pendingSecRef.current = 0;
      await onProgressUpdated();
    } catch {
      // keep UI result visible
    }
  };

  const handleLocateEvidence = (sentenceId: string) => {
    // If blind-listening hid the text, reveal it so the learner can immediately inspect the evidence!
    if (mode === 'listen' && prefs.blindHideText && !tempRevealInBlind) {
      setTempRevealInBlind(true);
    }
    setHighlightedEvidenceId(sentenceId);
    const idx = flatSentences.findIndex((s) => s.id === sentenceId);
    if (idx >= 0) {
      setCurrentSentenceIdx(idx);
    }
    window.setTimeout(() => {
      const el = sentenceNodeRefs.current[sentenceId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
  };

  const handleExit = async () => {
    stopPlayback();
    flushStudyTime(false);
    if (currentUnit) {
      void api
        .recordArticleProgress(course.id, {
          articleId: currentUnit.id,
          lastSentenceIdx: currentSentenceIdx,
        })
        .catch(() => {});
    }
    await onProgressUpdated();
    onExit();
  };

  const isTextHidden = mode === 'listen' && prefs.blindHideText && !tempRevealInBlind;
  const availableModes: RoomModeId[] =
    course.roomModes.length > 0 ? course.roomModes : ['listen', 'read'];

  const renderClickableText = (
    text: string,
    contextEn: string,
    contextCn: string,
    highlightWordIdx = -1
  ) => {
    let wordCounter = 0;
    return tokenizeEnglishText(text).map((tok, idx) => {
      if (!tok.isWord) {
        return <React.Fragment key={idx}>{tok.text}</React.Fragment>;
      }
      const myWordPos = wordCounter++;
      const isSpokenNow = highlightWordIdx >= 0 && myWordPos === highlightWordIdx;
      const isSpokenPast = highlightWordIdx >= 0 && myWordPos < highlightWordIdx;
      return (
        <span
          key={idx}
          role="button"
          tabIndex={-1}
          onClick={(e) => void handleLookupWord(tok.clean, contextEn, contextCn, e)}
          className={`inline-block rounded px-0.5 -mx-0.5 transition-colors duration-100 cursor-pointer ${
            isSpokenNow
              ? isLight
                ? 'font-bold text-blue-600'
                : 'font-bold text-cyan-300'
              : isSpokenPast
                ? isLight
                  ? 'text-blue-700/90 hover:text-blue-700'
                  : 'text-cyan-200/90 hover:text-cyan-200'
                : isLight
                  ? 'hover:text-blue-600'
                  : 'hover:text-cyan-300'
          }`}
        >
          {tok.text}
        </span>
      );
    });
  };

  return (
    <div
      style={roomStyle}
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${
        isLight ? 'bg-[#f4f7fc] text-slate-900' : 'bg-[#081020] text-slate-100'
      }`}
    >
      {/* Animated Collapsible Top Header */}
      <CollapsibleRoomHeader
        collapsed={navCollapsed}
        onToggle={toggleNav}
        onBack={() => void handleExit()}
        backLabel="返回课程详情"
        isLight={isLight}
      >
      <header
        className={`relative z-30 flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 py-2.5 sm:py-3 border-b shrink-0 backdrop-blur-md ${
          isLight ? 'border-slate-200 bg-white/95' : 'border-white/8 bg-[#0b1529]/90'
        }`}
      >
        {/* Left: Back + Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => void handleExit()}
            aria-label="返回课程详情"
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
              {mode === 'listen' ? (
                <Headphones className="h-4 w-4 text-amber-400 shrink-0" />
              ) : (
                <BookOpen className="h-4 w-4 text-cyan-400 shrink-0" />
              )}
              <span className="truncate text-sm font-extrabold max-w-[200px] sm:max-w-[320px]">
                {currentUnit ? currentUnit.title : course.title}
              </span>
            </div>
            <p className={`truncate text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              {course.title}
              {currentUnit ? ` · ${currentUnit.titleCn}` : ''}
            </p>
          </div>
        </div>

        {/* Center: Article Prev/Next + Live Study Timer */}
        <div className="flex items-center gap-2.5">
          {units.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={articleIndex <= 0}
                onClick={() => setArticleIndex((i) => Math.max(0, i - 1))}
                title="上一篇"
                className={`flex h-8 w-8 items-center justify-center rounded-lg border disabled:opacity-30 cursor-pointer ${
                  isLight ? 'border-slate-200 bg-white text-slate-700' : 'border-white/10 text-slate-200'
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-bold px-1.5 tabular-nums">
                {articleIndex + 1} / {units.length}
              </span>
              <button
                type="button"
                disabled={articleIndex >= units.length - 1}
                onClick={() => setArticleIndex((i) => Math.min(units.length - 1, i + 1))}
                title="下一篇"
                className={`flex h-8 w-8 items-center justify-center rounded-lg border disabled:opacity-30 cursor-pointer ${
                  isLight ? 'border-slate-200 bg-white text-slate-700' : 'border-white/10 text-slate-200'
                }`}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <div
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold ${
              isLight
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700'
                : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline opacity-75">
              {mode === 'listen' ? '听力计时' : '阅读计时'}
            </span>
            <span className="tabular-nums font-mono">{formatTimer(elapsedSec)}</span>
          </div>
        </div>

        {/* Right: Adaptive RoomModeSwitcher + Font Size + Theme + Fullscreen + Settings */}
        <div className="flex items-center gap-2">
          <RoomModeSwitcher
            modes={availableModes}
            activeMode={mode}
            onChange={(nextMode) => {
              if (nextMode === 'listen' || nextMode === 'read') {
                flushStudyTime(false);
                setMode(nextMode);
              }
            }}
            isLight={isLight}
          />

          {/* Compact Font Size Stepper */}
          <div
            className={`hidden sm:inline-flex items-center rounded-xl border px-1.5 py-1 text-xs font-bold gap-1 ${
              isLight ? 'border-slate-200 bg-white text-slate-600' : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            <Type className="h-3.5 w-3.5 ml-1 opacity-70" />
            <button
              type="button"
              onClick={() => setPrefs((p) => ({ ...p, fontSize: Math.max(14, p.fontSize - 1) }))}
              className="px-1.5 hover:text-blue-500 cursor-pointer"
              title="缩小字号"
            >
              A-
            </button>
            <span className="font-mono text-[11px] tabular-nums">{prefs.fontSize}</span>
            <button
              type="button"
              onClick={() => setPrefs((p) => ({ ...p, fontSize: Math.min(24, p.fontSize + 1) }))}
              className="px-1.5 hover:text-blue-500 cursor-pointer"
              title="放大字号"
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={() => void onUpdateSettings({ theme: isLight ? 'dark' : 'light' })}
            title={isLight ? '切换深色护眼模式' : '切换浅色模式'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
              isLight
                ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            title={isFullscreen ? '退出全屏' : '全屏专注'}
            className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
              isLight
                ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          {/* Room Settings Button */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="听力与阅读房间设置"
            aria-label="房间设置"
            className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition cursor-pointer ${
              settingsOpen
                ? 'border-blue-500 bg-blue-600 text-white'
                : isLight
                  ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Settings className="h-4 w-4" />
            <span className="hidden md:inline">设置</span>
          </button>
        </div>
      </header>
      </CollapsibleRoomHeader>

      {/* Main Content Area: In Reading mode -> Clean centered single column (no quiz); In Listening mode -> 2-column split */}
      <main
        onScroll={handleMainScroll}
        className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-6 pb-6 md:py-5 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          navCollapsed ? 'pt-[calc(3.5rem+env(safe-area-inset-top))]' : 'pt-5'
        }`}
      >
        {loadingUnits || !currentUnit ? (
          <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
            <span>正在加载英文篇章...</span>
          </div>
        ) : (
          <div
            className={
              mode === 'read'
                ? 'mx-auto max-w-4xl'
                : 'mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
            }
          >
            {/* LEFT / MAIN COLUMN: Article / Listening Content */}
            <section
              className={`${mode === 'read' ? 'w-full' : 'lg:col-span-7'} rounded-2xl border p-5 sm:p-7 shadow-xs ${
                isLight ? 'border-slate-200/80 bg-white' : 'border-white/10 bg-[#0d172c]'
              }`}
            >
              {/* Article Title + Quick Controls */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200/60 dark:border-white/10">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        currentUnit.articleStyle === 'dialogue'
                          ? isLight
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : isLight
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30'
                      }`}
                    >
                      {currentUnit.articleStyle === 'dialogue' ? '双人对话' : '英文文章'}
                    </span>
                    <span className={`text-xs ${isLight ? 'text-slate-400' : 'text-slate-400'}`}>
                      {currentUnit.topicTag} · 约 {currentUnit.wordCount} 词 · {flatSentences.length} 句
                    </span>
                  </div>
                  <h1 className="mt-2 text-xl sm:text-2xl font-extrabold leading-snug">
                    {currentUnit.title}
                  </h1>
                  {!isTextHidden && (
                    <p className={`mt-1 text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      {currentUnit.titleCn} · 点击任意英文单词查词，点击句子定位播放
                    </p>
                  )}
                </div>

                {/* Quick Blind-Mode Reveal / Translation Buttons */}
                <div className="flex items-center gap-2">
                  {mode === 'listen' && prefs.blindHideText && (
                    <button
                      type="button"
                      onClick={() => setTempRevealInBlind((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        tempRevealInBlind
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : isLight
                            ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {tempRevealInBlind ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          收起原文
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          查看原文
                        </>
                      )}
                    </button>
                  )}

                  {!isTextHidden && (
                    <button
                      type="button"
                      onClick={() =>
                        setPrefs((p) => ({ ...p, showTranslation: !p.showTranslation }))
                      }
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        prefs.showTranslation
                          ? isLight
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                          : isLight
                            ? 'border-slate-200 bg-slate-50 text-slate-500'
                            : 'border-white/10 bg-white/5 text-slate-400'
                      }`}
                    >
                      译文{prefs.showTranslation ? '开' : '关'}
                    </button>
                  )}
                </div>
              </div>

              {/* Blind Listening Shield View */}
              {isTextHidden ? (
                <div className="py-12 px-4 text-center space-y-5">
                  <div
                    className={`mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border ${
                      isPlaying
                        ? 'border-blue-500/40 bg-blue-500/15 text-blue-400 animate-pulse'
                        : isLight
                          ? 'border-slate-200 bg-slate-50 text-slate-400'
                          : 'border-white/10 bg-white/5 text-slate-400'
                    }`}
                  >
                    <Headphones className="h-9 w-9" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-lg font-extrabold">盲听模式已开启（已隐藏原文）</h2>
                    <p className={`text-xs max-w-md mx-auto leading-relaxed ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      专注用耳朵捕捉主旨与关键信息，听完可以直接在右侧完成 5 道英文理解题；随时可点击右上角「查看原文」或在「设置」中关闭默认盲听。
                    </p>
                  </div>

                  {currentUnit.speakers && currentUnit.speakers.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {currentUnit.speakers.map((sp) => {
                        const activeSp = flatSentences[currentSentenceIdx]?.speaker === sp.name;
                        return (
                          <span
                            key={sp.name}
                            className={`rounded-full px-3 py-1 text-xs font-bold border transition ${
                              activeSp
                                ? 'border-blue-500 bg-blue-600 text-white'
                                : isLight
                                  ? 'border-slate-200 bg-slate-100 text-slate-600'
                                  : 'border-white/10 bg-white/5 text-slate-300'
                            }`}
                          >
                            {sp.name}
                            {sp.roleCn ? ` · ${sp.roleCn}` : ''}
                            {sp.gender ? (sp.gender === 'male' ? ' · ♂ 男声' : ' · ♀ 女声') : ''}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="inline-flex items-center gap-3 rounded-2xl border px-4 py-2 text-xs font-semibold tabular-nums border-blue-500/25 bg-blue-500/10 text-blue-500">
                    <span>
                      当前进度：第 {currentSentenceIdx + 1} / {flatSentences.length} 句
                    </span>
                    <span>·</span>
                    <span>倍速 {prefs.speed.toFixed(2).replace(/\.00$/, '.0')}x</span>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        isPlaying
                          ? stopPlayback()
                          : startPlaybackFrom(
                              currentSentenceIdx,
                              sentenceIntraRatio >= 0.98 ? 0 : sentenceIntraRatio
                            )
                      }
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-blue-500 transition cursor-pointer shadow-md shadow-blue-600/20"
                    >
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                      {isPlaying ? '暂停盲听' : '开始播放音频'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTempRevealInBlind(true)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold transition cursor-pointer ${
                        isLight
                          ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Eye className="h-4 w-4" />
                      暂时展开原文
                    </button>
                  </div>
                </div>
              ) : (
                /* Visible Article / Dialogue Transcript */
                <div className="mt-5 space-y-5">
                  {currentUnit.paragraphs.map((para) => (
                    <div key={para.id} className="space-y-2.5">
                      {para.sentences.map((sentence) => {
                        const sIdx = flatSentences.findIndex((item) => item.id === sentence.id);
                        const isActive = sIdx === currentSentenceIdx;
                        const isHighlightedActive =
                          isActive && (prefs.autoScrollHighlight || isPlaying);
                        const isEvidence = highlightedEvidenceId === sentence.id;

                        return (
                          <div
                            key={sentence.id}
                            ref={(el) => {
                              sentenceNodeRefs.current[sentence.id] = el;
                            }}
                            onClick={() => {
                              setHighlightedEvidenceId(null);
                              startPlaybackFrom(sIdx, 0);
                            }}
                            className={`group rounded-xl border px-3.5 py-2.5 transition cursor-pointer ${
                              isEvidence
                                ? isLight
                                  ? 'border-amber-400 bg-amber-50/90 ring-2 ring-amber-300/60'
                                  : 'border-amber-400/70 bg-amber-500/15 ring-2 ring-amber-400/30'
                                : isHighlightedActive
                                  ? isLight
                                    ? 'border-blue-300 bg-blue-50/80 shadow-2xs'
                                    : 'border-cyan-400/50 bg-cyan-500/12'
                                  : isLight
                                    ? 'border-transparent hover:border-slate-200 hover:bg-slate-50/70'
                                    : 'border-transparent hover:border-white/10 hover:bg-white/[0.03]'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <span
                                className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition ${
                                  isActive && isPlaying
                                    ? 'bg-blue-600 text-white'
                                    : isLight
                                      ? 'bg-slate-100 text-slate-400 group-hover:bg-blue-100 group-hover:text-blue-600'
                                      : 'bg-white/8 text-slate-400 group-hover:bg-cyan-500/20 group-hover:text-cyan-300'
                                }`}
                                title="点击从本句开始播放"
                              >
                                {isActive && isPlaying ? (
                                  <Volume2 className="h-3.5 w-3.5" />
                                ) : (
                                  sIdx + 1
                                )}
                              </span>

                              <div className="min-w-0 flex-1">
                                {sentence.speaker && (
                                  <span
                                    className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[11px] font-extrabold ${
                                      isLight
                                        ? 'bg-indigo-100 text-indigo-700'
                                        : 'bg-indigo-500/25 text-indigo-300'
                                    }`}
                                  >
                                    {sentence.speaker}
                                  </span>
                                )}
                                <p
                                  style={{ fontSize: `${prefs.fontSize}px`, lineHeight: 1.7 }}
                                  className={`font-medium ${
                                    isLight ? 'text-slate-800' : 'text-slate-100'
                                  }`}
                                >
                                  {renderClickableText(
                                    sentence.en,
                                    sentence.en,
                                    sentence.cn,
                                    prefs.autoScrollHighlight && isPlaying && isActive ? activeWordIdx : -1
                                  )}
                                </p>
                                {prefs.showTranslation && (
                                  <p
                                    className={`mt-1 text-xs leading-relaxed ${
                                      isLight ? 'text-slate-500' : 'text-slate-400'
                                    }`}
                                  >
                                    {sentence.cn}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* RIGHT COLUMN: 5 English Comprehension Questions (ONLY in Listening mode; clean without header text) */}
            {mode === 'listen' && (
              <aside
                className={`lg:col-span-5 rounded-2xl border p-5 shadow-xs space-y-4 ${
                  isLight ? 'border-slate-200/80 bg-white' : 'border-white/10 bg-[#0d172c]'
                }`}
              >
                {quizSubmitted && quizScore !== null && (
                  <div className="flex justify-end">
                    <span className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-extrabold text-emerald-500 tabular-nums">
                      得分 {quizScore}/{currentUnit.questions.length}
                    </span>
                  </div>
                )}

                <div className="space-y-4">
                {currentUnit.questions.map((q, qIdx) => {
                  const chosen = selectedAnswers[q.id];
                  const isCorrect = quizSubmitted && chosen === q.answerIndex;
                  return (
                    <div
                      key={q.id}
                      className={`rounded-xl border p-3.5 space-y-2.5 ${
                        isLight ? 'border-slate-200/80 bg-slate-50/60' : 'border-white/10 bg-white/[0.02]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-bold leading-snug">
                          <span className="mr-1.5 text-blue-500 tabular-nums">{qIdx + 1}.</span>
                          {renderClickableText(q.question, q.question, q.explanationCn)}
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            isLight
                              ? 'bg-slate-200/80 text-slate-600'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {QUESTION_TYPE_LABELS[q.type]}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isRightAnswer = optIdx === q.answerIndex;
                          let cls = isLight
                            ? 'border-slate-200 bg-white text-slate-700 hover:border-blue-400'
                            : 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-400/60';

                          if (quizSubmitted) {
                            if (isRightAnswer) {
                              cls = isLight
                                ? 'border-emerald-400 bg-emerald-50 text-emerald-800 font-bold'
                                : 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300 font-bold';
                            } else if (isSelected && !isRightAnswer) {
                              cls = isLight
                                ? 'border-rose-400 bg-rose-50 text-rose-700'
                                : 'border-rose-500/60 bg-rose-500/15 text-rose-300';
                            }
                          } else if (isSelected) {
                            cls = isLight
                              ? 'border-blue-500 bg-blue-50 text-blue-700 font-bold'
                              : 'border-cyan-400 bg-cyan-500/15 text-cyan-200 font-bold';
                          }

                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={quizSubmitted}
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                              }
                              className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                                quizSubmitted ? 'cursor-default' : 'cursor-pointer'
                              } ${cls}`}
                            >
                              <span>
                                <strong className="mr-1.5 font-mono">
                                  {String.fromCharCode(65 + optIdx)}.
                                </strong>
                                {opt}
                              </span>
                              {quizSubmitted && isRightAnswer && (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                              )}
                              {quizSubmitted && isSelected && !isRightAnswer && (
                                <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {quizSubmitted && (
                        <div
                          className={`rounded-lg px-3 py-2 text-xs leading-relaxed flex items-start justify-between gap-2 ${
                            isCorrect
                              ? isLight
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-emerald-500/10 text-emerald-200'
                              : isLight
                                ? 'bg-amber-50 text-amber-900'
                                : 'bg-amber-500/10 text-amber-200'
                          }`}
                        >
                          <span>{q.explanationCn}</span>
                          <button
                            type="button"
                            onClick={() => handleLocateEvidence(q.evidenceSentenceId)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-blue-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-blue-500 transition cursor-pointer"
                          >
                            <LocateFixed className="h-3 w-3" />
                            定位原文
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex items-center gap-2.5">
                {!quizSubmitted ? (
                  <button
                    type="button"
                    disabled={Object.keys(selectedAnswers).length < currentUnit.questions.length}
                    onClick={() => void handleSubmitQuiz()}
                    className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white hover:bg-blue-500 disabled:opacity-40 transition cursor-pointer shadow-sm"
                  >
                    提交答卷（已答 {Object.keys(selectedAnswers).length}/{currentUnit.questions.length}）
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAnswers({});
                        setQuizSubmitted(false);
                        setQuizScore(null);
                        setHighlightedEvidenceId(null);
                      }}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition cursor-pointer ${
                        isLight
                          ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      重新作答
                    </button>
                    {articleIndex < units.length - 1 && (
                      <button
                        type="button"
                        onClick={() => setArticleIndex((i) => Math.min(units.length - 1, i + 1))}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-500 transition cursor-pointer"
                      >
                        下一篇文章
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
              </aside>
            )}
          </div>
        )}
      </main>

      {/* Bottom Audio Player Bar (in-flow shrink-0 inside dynamic room viewport so it never clips!) */}
      <footer
        className={`relative shrink-0 z-30 border-t px-3 sm:px-6 py-2.5 sm:py-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-md ${
          isLight
            ? 'border-slate-200 bg-white/95 text-slate-800 shadow-[0_-4px_20px_rgba(15,23,42,0.06)]'
            : 'border-white/10 bg-[#0b1529]/95 text-slate-100 shadow-[0_-4px_24px_rgba(0,0,0,0.45)]'
        }`}
      >
        <div className="mx-auto max-w-6xl space-y-2.5">
          {/* Interactive Playback Progress Bar (draggable / clickable at any time!) */}
          <div className="flex items-center gap-3">
            <span className="w-11 shrink-0 font-mono text-[11px] font-bold tabular-nums opacity-75">
              {formatTimer(currentEstElapsedSec)}
            </span>

            <div className="relative flex-1 flex items-center h-6">
              {/* Background Track */}
              <div
                className={`pointer-events-none absolute inset-x-0 h-2 rounded-full overflow-hidden ${
                  isLight ? 'bg-slate-200' : 'bg-white/12'
                }`}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-[width] duration-100"
                  style={{ width: `${(currentSliderValue / 1000) * 100}%` }}
                />
              </div>

              {/* Sentence Boundary Tick Marks */}
              {timeline.segments.slice(1).map((seg, i) => (
                <span
                  key={i}
                  style={{ left: `${(seg.start / 1000) * 100}%` }}
                  className={`pointer-events-none absolute h-2 w-[1.5px] ${
                    isLight ? 'bg-white/80' : 'bg-[#0b1529]/80'
                  }`}
                />
              ))}

              {/* Real Accessible Range Scrubber */}
              <input
                type="range"
                min={0}
                max={1000}
                step={1}
                value={currentSliderValue}
                aria-label="播放进度条，拖动可调整播放位置"
                onMouseDown={() => setIsScrubbing(true)}
                onTouchStart={() => setIsScrubbing(true)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setScrubValue(val);
                  if (!isScrubbing) {
                    commitSeekValue(val);
                  }
                }}
                onMouseUp={(e) => {
                  setIsScrubbing(false);
                  commitSeekValue(Number((e.target as HTMLInputElement).value));
                }}
                onTouchEnd={(e) => {
                  setIsScrubbing(false);
                  commitSeekValue(Number((e.target as HTMLInputElement).value));
                }}
                className="relative z-10 w-full h-6 appearance-none bg-transparent cursor-pointer accent-blue-600"
              />
            </div>

            <span className="w-11 shrink-0 text-right font-mono text-[11px] font-bold tabular-nums opacity-75">
              {formatTimer(Math.round(timeline.totalEstSec))}
            </span>
          </div>

          {/* Controls Row: Transport + Sentence Index + Accent + Speed Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Transport Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentSentenceIdx <= 0}
                onClick={() => {
                  const prev = Math.max(0, currentSentenceIdx - 1);
                  if (isPlaying) startPlaybackFrom(prev, 0);
                  else {
                    setCurrentSentenceIdx(prev);
                    setSentenceIntraRatio(0);
                  }
                }}
                title="上一句 (←)"
                className={`flex h-9 w-9 items-center justify-center rounded-xl border disabled:opacity-35 transition cursor-pointer ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <SkipBack className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() =>
                  isPlaying
                    ? stopPlayback()
                    : startPlaybackFrom(
                        currentSentenceIdx,
                        sentenceIntraRatio >= 0.98 ? 0 : sentenceIntraRatio
                      )
                }
                title={isBufferingAudio ? '正在合成/加载语音，点击取消' : isPlaying ? '暂停 (Space)' : '播放 (Space)'}
                aria-label={isBufferingAudio ? '加载语音中' : isPlaying ? '暂停' : '播放'}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-500 transition cursor-pointer shadow-sm"
              >
                {isBufferingAudio ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                disabled={currentSentenceIdx >= flatSentences.length - 1}
                onClick={() => {
                  const next = Math.min(flatSentences.length - 1, currentSentenceIdx + 1);
                  if (isPlaying) startPlaybackFrom(next, 0);
                  else {
                    setCurrentSentenceIdx(next);
                    setSentenceIntraRatio(0);
                  }
                }}
                title="下一句 (→)"
                className={`flex h-9 w-9 items-center justify-center rounded-xl border disabled:opacity-35 transition cursor-pointer ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <SkipForward className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setLoopSentence((v) => !v)}
                title={loopSentence ? '已开启单句循环' : '开启单句循环'}
                className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-bold transition cursor-pointer ${
                  loopSentence
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : isLight
                      ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">单句循环</span>
              </button>

              <span className="ml-1 text-xs font-semibold tabular-nums opacity-70">
                第 {flatSentences.length > 0 ? currentSentenceIdx + 1 : 0} / {flatSentences.length} 句
              </span>

              {isBufferingAudio && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold animate-pulse ${
                    isLight
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                  }`}
                >
                  <Loader2 className="h-3 w-3 animate-spin" />
                  合成语音中...
                </span>
              )}
            </div>

            {/* Right: Accent + Playback Speed Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const nextAcc = accent === 'us' ? 'uk' : 'us';
                  userToggledAccentRef.current = true;
                  setAccent(nextAcc);
                  accentRef.current = nextAcc;
                  if (isPlaying) startPlaybackFrom(currentSentenceIdx, 0);
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  isLight
                    ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                {accent === 'us' ? '🇺🇸 美音' : '🇬🇧 英音'}
              </button>

              <div
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                  isLight ? 'border-slate-200 bg-slate-100' : 'border-white/10 bg-white/5'
                }`}
              >
                <span className="text-[11px] opacity-60 hidden sm:inline">倍速</span>
                <span className="text-[11px] font-mono opacity-75 tabular-nums">0.75x</span>
                <input
                  type="range"
                  aria-label="播放倍速调节"
                  min={0.75}
                  max={1.3}
                  step={0.01}
                  value={prefs.speed}
                  onChange={(e) => {
                    const sp = clampSpeed(Number(e.target.value));
                    setPrefs((p) => ({ ...p, speed: sp }));
                    setActiveSpeechRate(sp);
                  }}
                  className="w-24 sm:w-32 h-1.5 accent-blue-500 cursor-pointer"
                />
                <span className="text-[11px] font-mono opacity-75 tabular-nums">1.3x</span>
                <button
                  type="button"
                  title="点击恢复 1.00x 原速"
                  onClick={() => {
                    setPrefs((p) => ({ ...p, speed: 1.0 }));
                    setActiveSpeechRate(1.0);
                  }}
                  className={`ml-0.5 min-w-[48px] rounded-lg px-2 py-0.5 font-mono text-xs font-extrabold tabular-nums transition cursor-pointer ${
                    isLight
                      ? 'bg-blue-600 text-white hover:bg-blue-500'
                      : 'bg-blue-600 text-white hover:bg-blue-500'
                  }`}
                >
                  {prefs.speed.toFixed(2)}x
                </button>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Room Settings Modal (Portal + VisualViewport Aligned + Room ID Badge) */}
      <RoomModalShell
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="听力与阅读设置"
        icon={<Settings className="h-4 w-4 text-blue-500" />}
        roomBadge="ArticleStudyRoom（精听精读房）"
        isLight={isLight}
        closeOnBackdrop
        footer={
          <div className="flex items-center justify-between gap-3">
            {onOpenVoiceSettings ? (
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
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-500 transition cursor-pointer"
            >
              完成
            </button>
          </div>
        }
      >
        <div className="space-y-2.5">
          {/* Toggle 1: 盲听隐藏原文 */}
          <div
            className={`flex items-center justify-between gap-4 rounded-xl border px-3.5 py-3 ${
              isLight ? 'border-slate-100 bg-slate-50/80' : 'border-white/8 bg-white/[0.04]'
            }`}
          >
            <div>
              <div className="text-sm font-bold">盲听隐藏原文</div>
              <div className="text-[11px] text-slate-400">
                在「听力」模式下默认隐藏英文原文与译文，训练纯听辨能力（默认开启）
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.blindHideText}
              onClick={() => {
                setTempRevealInBlind(false);
                setPrefs((p) => ({ ...p, blindHideText: !p.blindHideText }));
              }}
              className={`relative h-6 w-11 shrink-0 rounded-full transition cursor-pointer ${
                prefs.blindHideText ? 'bg-blue-600' : 'bg-slate-400/50'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  prefs.blindHideText ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>

          {/* Toggle 2: 逐词滚动高亮 */}
          <div
            className={`flex items-center justify-between gap-4 rounded-xl border px-3.5 py-3 ${
              isLight ? 'border-slate-100 bg-slate-50/80' : 'border-white/8 bg-white/[0.04]'
            }`}
          >
            <div>
              <div className="text-sm font-bold">逐词滚动高亮</div>
              <div className="text-[11px] text-slate-400">
                播放音频时实时逐词高亮当前朗读内容并平滑滚动到屏幕中央，关闭后不显示逐词高亮（默认开启）
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.autoScrollHighlight}
              onClick={() =>
                setPrefs((p) => ({ ...p, autoScrollHighlight: !p.autoScrollHighlight }))
              }
              className={`relative h-6 w-11 shrink-0 rounded-full transition cursor-pointer ${
                prefs.autoScrollHighlight ? 'bg-blue-600' : 'bg-slate-400/50'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  prefs.autoScrollHighlight ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>

          {/* Toggle 3: 译文对照 */}
          <div
            className={`flex items-center justify-between gap-4 rounded-xl border px-3.5 py-3 ${
              isLight ? 'border-slate-100 bg-slate-50/80' : 'border-white/8 bg-white/[0.04]'
            }`}
          >
            <div>
              <div className="text-sm font-bold">译文对照</div>
              <div className="text-[11px] text-slate-400">
                展示原文时在每句英文下方同步显示中文译文（默认开启）
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.showTranslation}
              onClick={() =>
                setPrefs((p) => ({ ...p, showTranslation: !p.showTranslation }))
              }
              className={`relative h-6 w-11 shrink-0 rounded-full transition cursor-pointer ${
                prefs.showTranslation ? 'bg-blue-600' : 'bg-slate-400/50'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  prefs.showTranslation ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>

          <IdlePauseSettingControl
            enabled={Boolean(settings.idleReminderEnabled)}
            minutes={settings.idleReminderMinutes || 5}
            isLight={isLight}
            disabledInReadMode={mode === 'read'}
            onToggle={(nextEnabled) => void onUpdateSettings({ idleReminderEnabled: nextEnabled })}
            onChangeMinutes={(min) => void onUpdateSettings({ idleReminderMinutes: min })}
          />
        </div>
      </RoomModalShell>

      {/* Word Lookup Popover */}
      <WordDetailPopover
        data={wordPopover}
        accent={accent}
        speed={prefs.speed}
        isLight={isLight}
        onClose={() => setWordPopover(null)}
      />

      {/* Idle Reminder Modal */}
      <IdleReminderModal
        open={idleModalOpen}
        idleMinutes={settings.idleReminderMinutes || 5}
        isLight={isLight}
        onContinue={() => {
          lastActivityRef.current = Date.now();
          setIdleModalOpen(false);
        }}
        onExit={() => void handleExit()}
      />
    </div>
  );
};
