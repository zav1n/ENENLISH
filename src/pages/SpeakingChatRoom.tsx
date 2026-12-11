import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Lightbulb,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  Moon,
  RotateCcw,
  Save,
  Send,
  Settings,
  Sparkles,
  Square,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { CollapsibleRoomHeader } from '../components/CollapsibleRoomHeader';
import { IdlePauseSettingControl } from '../components/IdlePauseSettingControl';
import { IdleReminderModal } from '../components/IdleReminderModal';
import { RoomModalShell } from '../components/RoomModalShell';
import { RoomModeSwitcher } from '../components/RoomModeSwitcher';
import { WordDetailPopover, type WordPopoverData } from '../components/WordDetailPopover';
import { loadSpeakingChatChapters } from '../data/speakingChatCourses';
import { useFullscreen } from '../hooks/useFullscreen';
import { useMobileRoomViewport } from '../hooks/useMobileRoomViewport';
import { api } from '../lib/api';
import { formatTimer } from '../lib/format';
import {
  playSpeechText,
  prefetchSpeech,
  stopCurrentSpeech,
  warmActiveTtsIfNeeded,
} from '../lib/speech';
import type {
  AppSettingsData,
  SpeakingChatChapter,
  SpeakingChatCourseMeta,
  SpeakingChatMessage,
  SpeakingChatSavedSession,
} from '../types';

interface SpeakingChatPrefs {
  autoPlayPartner: boolean; // 自动朗读对方句子（默认 ON，使用主音源）
  showTip: boolean; // Tip 思路提示（默认 ON）
  showPhraseChallenge: boolean; // 词组挑战加分项（默认 ON）
  showStarterHint: boolean; // 开头提示（默认 ON）
  showKeyPhrases: boolean; // 关键短语提示（默认 ON）
  showReferenceAnswer: boolean; // 参考答案（默认 ON）
  showPartnerCn: boolean; // 显示中文翻译（默认 ON，仅显示对方的）
  sttMode: 'auto' | 'browser'; // 语音识别引擎：自动优先已接入AI / 仅用浏览器免费识别
}

const PREFS_KEY = 'enenlish_speaking_chat_prefs_v2';

const DEFAULT_PREFS: SpeakingChatPrefs = {
  autoPlayPartner: true,
  showTip: true,
  showPhraseChallenge: true,
  showStarterHint: true,
  showKeyPhrases: true,
  showReferenceAnswer: true,
  showPartnerCn: true,
  sttMode: 'auto',
};

function loadChatPrefs(): SpeakingChatPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const p = JSON.parse(raw) as Partial<SpeakingChatPrefs>;
    return {
      autoPlayPartner: p.autoPlayPartner !== false,
      showTip: p.showTip !== false,
      showPhraseChallenge: p.showPhraseChallenge !== false,
      showStarterHint: p.showStarterHint !== false,
      showKeyPhrases: p.showKeyPhrases !== false,
      showReferenceAnswer: p.showReferenceAnswer !== false,
      showPartnerCn: p.showPartnerCn !== false,
      sttMode: p.sttMode === 'browser' ? 'browser' : 'auto',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function tokenizeEnglish(text: string): Array<{ text: string; isWord: boolean; clean: string }> {
  const parts = text.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/g);
  return parts
    .filter((p) => p.length > 0)
    .map((p) => {
      const isWord = /^[A-Za-z]/.test(p);
      const clean = p.replace(/^[^A-Za-z'-]+|[^A-Za-z'-]+$/g, '');
      return { text: p, isWord: isWord && clean.length > 0, clean };
    });
}

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart?: (() => void) | null;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((ev: { error?: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getBrowserSpeechRecognitionCtor(): (new () => SpeechRecLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecLike;
    webkitSpeechRecognition?: new () => SpeechRecLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface SpeakingChatRoomProps {
  course: SpeakingChatCourseMeta;
  extraChapters?: SpeakingChatChapter[];
  initialChapterIndex: number;
  settings: AppSettingsData;
  initialAiLabel?: string;
  initialSttLabel?: string;
  initialHasCloudStt?: boolean;
  onUpdateSettings: (patch: Partial<AppSettingsData>) => Promise<void> | void;
  onOpenVoiceSettings?: () => void;
  onSessionSaved: () => void;
  onOpenMistakeBook?: () => void;
  onExit: () => void;
}

export const SpeakingChatRoom: React.FC<SpeakingChatRoomProps> = ({
  course,
  extraChapters = [],
  initialChapterIndex,
  settings,
  initialAiLabel = '默认免费助教引擎',
  initialSttLabel = '浏览器免费语音识别',
  initialHasCloudStt = false,
  onUpdateSettings,
  onOpenVoiceSettings,
  onSessionSaved,
  onOpenMistakeBook,
  onExit,
}) => {
  const [chapters, setChapters] = useState<SpeakingChatChapter[]>([]);
  const [chapterIdx, setChapterIdx] = useState(initialChapterIndex);
  const [loadingChapters, setLoadingChapters] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [prefs, setPrefs] = useState<SpeakingChatPrefs>(() => loadChatPrefs());
  const isLight = settings.theme === 'light';
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [messages, setMessages] = useState<SpeakingChatMessage[]>([]);
  const [matchedPhrases, setMatchedPhrases] = useState<string[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [savingSummary, setSavingSummary] = useState(false);
  const [savedSession, setSavedSession] = useState<SpeakingChatSavedSession | null>(null);
  const [expandedHelpers, setExpandedHelpers] = useState<{
    starter: boolean;
    phrases: boolean;
    reference: boolean;
  }>({ starter: false, phrases: false, reference: false });
  const [notice, setNotice] = useState('');
  const [sttDiag, setSttDiag] = useState('');
  const [copiedDiag, setCopiedDiag] = useState(false);

  // Engine labels transparently shown in footer
  const [activeAiLabel, setActiveAiLabel] = useState(initialAiLabel);
  const [activeSttLabel, setActiveSttLabel] = useState(initialSttLabel);
  const [hasCloudStt, setHasCloudStt] = useState(initialHasCloudStt);

  // Audio playback & STT recording states
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recordingHint, setRecordingHint] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const micStartingRef = useRef(false);
  const recStartTimeRef = useRef(0);
  const speechRecRef = useRef<SpeechRecLike | null>(null);
  const speechBaseTextRef = useRef('');

  // Dictionary popover
  const [wordPopover, setWordPopover] = useState<WordPopoverData | null>(null);
  const [savingMistakeIds, setSavingMistakeIds] = useState<Record<string, boolean>>({});

  // Timer & Idle pause
  const [elapsedSec, setElapsedSec] = useState(0);
  const [idleOpen, setIdleOpen] = useState(false);
  const lastActivityRef = useRef(Date.now());
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const {
    isMobile,
    isKeyboardOpen,
    navCollapsed,
    toggleNav,
    handleMainScroll,
    roomStyle,
  } = useMobileRoomViewport();

  const currentChapter = chapters[chapterIdx] || null;
  const userTurnCount = useMemo(
    () => messages.filter((m) => m.role === 'user').length,
    [messages]
  );

  // Sync latest AI/STT engine info on mount
  useEffect(() => {
    api
      .getSpeakingChatState()
      .then((res) => {
        if (res.activeAiLabel) setActiveAiLabel(res.activeAiLabel);
        if (res.activeSttLabel) setActiveSttLabel(res.activeSttLabel);
        setHasCloudStt(Boolean(res.hasCloudStt));
      })
      .catch(() => {
        // keep initial labels
      });
  }, []);

  // Load course chapters (merging any AI-generated extra chapters)
  useEffect(() => {
    let active = true;
    setLoadingChapters(true);
    setLoadError('');
    loadSpeakingChatChapters(course, extraChapters)
      .then((loaded) => {
        if (!active) return;
        setChapters(loaded);
        const clamped = Math.max(0, Math.min(initialChapterIndex, Math.max(0, loaded.length - 1)));
        setChapterIdx(clamped);
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : '加载对话章节失败');
      })
      .finally(() => {
        if (active) setLoadingChapters(false);
      });
    return () => {
      active = false;
    };
  }, [course, extraChapters, initialChapterIndex]);

  const updatePref = useCallback(<K extends keyof SpeakingChatPrefs>(key: K, val: SpeakingChatPrefs[K]) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: val };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleLight = () => {
    void onUpdateSettings({ theme: isLight ? 'dark' : 'light' });
  };

  const speakPrimary = useCallback(
    (text: string, id: string) => {
      const clean = text.trim();
      if (!clean) return;
      if (playingId === id) {
        stopCurrentSpeech();
        setPlayingId(null);
        return;
      }
      setPlayingId(id);
      void playSpeechText(clean, {
        speed: settings.ttsSpeed || 1.0,
        role: 'primary',
        onEnd: () => setPlayingId((curr) => (curr === id ? null : curr)),
      });
    },
    [playingId, settings.ttsSpeed]
  );

  // Initialize chapter opening turn whenever chapter changes
  const initChapterSession = useCallback(
    (ch: SpeakingChatChapter) => {
      stopCurrentSpeech();
      setPlayingId(null);
      setSavedSession(null);
      setMatchedPhrases([]);
      setInputText('');
      setExpandedHelpers({ starter: false, phrases: false, reference: false });
      setNotice('');
      setElapsedSec(0);
      lastActivityRef.current = Date.now();
      const firstId = `msg-open-${ch.id}-${Date.now()}`;
      const openingMsg: SpeakingChatMessage = {
        id: firstId,
        role: 'partner',
        en: ch.openingTurn.en,
        cn: ch.openingTurn.cn,
        hint: ch.openingTurn.hint,
        timestamp: new Date().toISOString(),
      };
      setMessages([openingMsg]);
      if (prefs.autoPlayPartner) {
        setTimeout(() => {
          setPlayingId(firstId);
          void playSpeechText(ch.openingTurn.en, {
            speed: settings.ttsSpeed || 1.0,
            role: 'primary',
            onEnd: () => setPlayingId((curr) => (curr === firstId ? null : curr)),
          });
        }, 180);
      }
    },
    [prefs.autoPlayPartner, settings.ttsSpeed]
  );

  const initializedChapterIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!currentChapter) return;
    if (initializedChapterIdRef.current === currentChapter.id) return;
    initializedChapterIdRef.current = currentChapter.id;
    initChapterSession(currentChapter);
  }, [currentChapter, initChapterSession]);

  // Auto-scroll to bottom when messages or summary change
  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    });
  }, [messages, sending, savedSession, expandedHelpers]);

  // Timer + Idle detection
  useEffect(() => {
    if (idleOpen || savedSession) return undefined;
    const t = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
      if (settings.idleReminderEnabled) {
        const limitMs = Math.max(1, settings.idleReminderMinutes || 5) * 60 * 1000;
        if (Date.now() - lastActivityRef.current >= limitMs) {
          setIdleOpen(true);
        }
      }
    }, 1000);
    return () => window.clearInterval(t);
  }, [idleOpen, savedSession, settings.idleReminderEnabled, settings.idleReminderMinutes]);

  const markActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  // Cleanup audio & recorders on unmount
  useEffect(() => {
    return () => {
      stopCurrentSpeech();
      try {
        speechRecRef.current?.stop();
      } catch {
        // ignore
      }
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      try {
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      } catch {
        // ignore
      }
    };
  }, []);

  // Word lookup click handler
  const handleLookupWord = useCallback(
    async (word: string, sentenceEn: string, sentenceCn?: string) => {
      markActivity();
      const clean = word.replace(/^[^A-Za-z'-]+|[^A-Za-z'-]+$/g, '');
      if (!clean) return;
      setWordPopover({
        word: clean,
        ipa: '',
        pos: '',
        meaning: '正在查询释义...',
        loading: true,
        sentenceEn,
        sentenceCn,
      });
      try {
        const res = await api.lookupWord(clean);
        setWordPopover({
          word: res.word || clean,
          ipa: res.ipaUs || res.ipaUk || '',
          ipaUk: res.ipaUk || '',
          pos: res.definitions?.[0]?.pos || '',
          meaning:
            res.meaningCn ||
            res.definitions?.[0]?.cn ||
            res.definitions?.[0]?.en ||
            '暂无中文释义',
          loading: false,
          inVocabBook: res.inVocabBook,
          sentenceEn,
          sentenceCn,
        });
      } catch {
        setWordPopover({
          word: clean,
          ipa: '',
          pos: '',
          meaning: '查询失败，请稍后重试',
          loading: false,
          sentenceEn,
          sentenceCn,
        });
      }
    },
    [markActivity]
  );

  const renderClickableEnglish = (text: string, sentenceCn?: string, extraClass = '') => {
    const tokens = tokenizeEnglish(text);
    return (
      <span className={extraClass}>
        {tokens.map((tok, i) =>
          tok.isWord ? (
            <button
              key={`${tok.clean}-${i}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handleLookupWord(tok.clean, text, sentenceCn);
              }}
              className="inline rounded px-0.5 -mx-0.5 hover:bg-emerald-500/20 hover:underline decoration-emerald-400/70 underline-offset-2 transition cursor-pointer"
              title="点击查词"
            >
              {tok.text}
            </button>
          ) : (
            <React.Fragment key={i}>{tok.text}</React.Fragment>
          )
        )}
      </span>
    );
  };

  const pickBestRecorderFormat = (): { mimeType: string; ext: string } => {
    if (typeof MediaRecorder === 'undefined') return { mimeType: '', ext: 'mp4' };
    const candidates: Array<{ mime: string; ext: string }> = [
      { mime: 'audio/webm;codecs=opus', ext: 'webm' },
      { mime: 'audio/webm', ext: 'webm' },
      { mime: 'audio/mp4;codecs=mp4a.40.2', ext: 'mp4' },
      { mime: 'audio/mp4', ext: 'mp4' },
      { mime: 'audio/ogg;codecs=opus', ext: 'ogg' },
      { mime: 'audio/wav', ext: 'wav' },
    ];
    for (const c of candidates) {
      try {
        if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(c.mime)) {
          return { mimeType: c.mime, ext: c.ext };
        }
      } catch {
        // ignore
      }
    }
    return { mimeType: '', ext: 'mp4' };
  };

  const inferExtFromMime = (mime: string, fallbackExt: string): string => {
    const m = (mime || '').toLowerCase();
    if (m.includes('mp4') || m.includes('m4a') || m.includes('aac')) return 'mp4';
    if (m.includes('ogg')) return 'ogg';
    if (m.includes('wav')) return 'wav';
    if (m.includes('mpeg') || m.includes('mp3')) return 'mp3';
    if (m.includes('webm')) return 'webm';
    return fallbackExt;
  };

  const buildSttDiag = useCallback(
    (engine: string, code: string, elapsedMs?: number, extra?: string) => {
      const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';
      const secure = typeof window !== 'undefined' ? String(window.isSecureContext) : 'unknown';
      const parts = [
        `engine=${engine}`,
        `code=${code}`,
        elapsedMs !== undefined ? `ms=${elapsedMs}` : '',
        `https=${secure}`,
        `cloudStt=${hasCloudStt}`,
        extra ? `detail=${extra}` : '',
        `ua=${ua}`,
      ].filter(Boolean);
      return parts.join(' | ');
    },
    [hasCloudStt]
  );

  // Start / Stop Speech-to-Text (Mobile-safe iOS/Android MediaRecorder + Groq Whisper + Browser fallback)
  const startBrowserSpeechRecognition = useCallback(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isIosChrome = /CriOS/i.test(ua);
    const Ctor = getBrowserSpeechRecognitionCtor();

    if (isIosChrome) {
      setNotice(
        hasCloudStt
          ? 'iOS 版 Chrome 内核不支持浏览器免费语音识别，请点击右侧按钮切回「自动优先已接入 AI」云端识别。'
          : 'iOS 版 Chrome 内核不支持浏览器免费语音识别，建议在设置中接入 Groq 免费语音转写，或改用 iOS Safari。'
      );
      setSttDiag(buildSttDiag('browser', 'ios-crios-unsupported', 0));
      return;
    }

    if (!Ctor) {
      setNotice(
        hasCloudStt
          ? '当前手机浏览器不支持原生语音识别，请切回「自动优先已接入 AI」使用云端转写。'
          : '当前手机浏览器不支持原生语音识别，建议在设置中配置 Groq 云端转写，或直接打字输入。'
      );
      setSttDiag(buildSttDiag('browser', 'no-speech-recognition-api', 0));
      return;
    }
    try {
      stopCurrentSpeech();
      setPlayingId(null);
      const isMobileUA = /iPhone|iPad|iPod|Android/i.test(ua);
      const rec = new Ctor();
      rec.lang = 'en-US';
      // Mobile browsers instantly abort when continuous=true; single-utterance mode is required
      rec.continuous = !isMobileUA;
      rec.interimResults = true;
      speechBaseTextRef.current = inputText.trim();
      recStartTimeRef.current = Date.now();
      let gotAnyText = false;
      let hadExplicitError = false;
      let didStart = false;
      setActiveSttLabel('浏览器免费语音识别');
      setRecordingHint('正在连接浏览器语音识别...');
      setNotice('');
      setSttDiag('');
      setCopiedDiag(false);

      rec.onstart = () => {
        didStart = true;
        setRecording(true);
        setRecordingHint('正在聆听英文，说完再次点击麦克风结束...');
      };

      rec.onresult = (ev) => {
        let transcript = '';
        for (let i = 0; i < ev.results.length; i++) {
          transcript += ev.results[i][0]?.transcript || '';
        }
        if (transcript.trim()) gotAnyText = true;
        const prefix = speechBaseTextRef.current;
        const combined = prefix ? `${prefix} ${transcript.trim()}` : transcript.trim();
        setInputText(combined);
      };
      rec.onerror = (ev) => {
        hadExplicitError = true;
        const elapsed = Date.now() - recStartTimeRef.current;
        const errCode = ev.error || 'unknown';
        setSttDiag(buildSttDiag('browser', errCode, elapsed, ev.message));

        if (errCode === 'network') {
          setNotice(
            hasCloudStt
              ? 'Chrome 浏览器免费识别依赖 Google 语音服务器（国内直连会立刻断开），请点击切回「AI 云端识别」。'
              : 'Chrome 浏览器免费识别需连接 Google 语音服务器（国内无代理会立即断开），建议在设置中接入 Groq 云端转写。'
          );
        } else if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setNotice(
            hasCloudStt
              ? `浏览器拒绝了内置语音识别（${errCode}），请检查麦克风权限或直接切回「AI 云端识别」。`
              : `未授予麦克风或浏览器语音服务被系统禁用（${errCode}），请在浏览器设置允许麦克风或接入 Groq。`
          );
        } else if (errCode === 'audio-capture') {
          setNotice('无法采集手机麦克风音频（audio-capture），请检查系统麦克风权限。');
        } else if (errCode === 'aborted' || errCode === 'no-speech') {
          if (!gotAnyText && elapsed < 1500) {
            setNotice(
              hasCloudStt
                ? `手机 Chrome 内置免费识别在 ${elapsed}ms 内被中断（${errCode}，通常因无法直连 Google 语音服务），建议切回「AI 云端识别」。`
                : `浏览器免费识别启动后立刻中断（${errCode}, ${elapsed}ms），手机 Chrome 需连接 Google 语音服务，建议接入 Groq 云端转写。`
            );
          }
        } else {
          setNotice(`浏览器语音识别异常（${errCode}），建议切回 AI 云端识别或直接打字输入。`);
        }
        setRecording(false);
        setRecordingHint('');
      };
      rec.onend = () => {
        const elapsed = Date.now() - recStartTimeRef.current;
        setRecording(false);
        setRecordingHint('');
        speechRecRef.current = null;
        if (!gotAnyText && !hadExplicitError && (!didStart || elapsed < 1000)) {
          setSttDiag(buildSttDiag('browser', didStart ? 'fast-end' : 'never-started', elapsed));
          setNotice(
            hasCloudStt
              ? `手机 Chrome 内置免费识别启动后立刻退出（${elapsed}ms，通常因 Google 语音服务不可达），请切回「AI 云端识别」。`
              : `浏览器免费识别启动后立刻退出（${elapsed}ms），手机 Chrome 免费识别需连 Google 语音服务，建议配置 Groq 云端转写。`
          );
        }
      };
      speechRecRef.current = rec;
      rec.start();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setSttDiag(buildSttDiag('browser', 'start-throw', 0, msg));
      setNotice('启动浏览器语音识别失败，建议切回 AI 云端识别或直接输入英文。');
      setRecording(false);
      setRecordingHint('');
    }
  }, [inputText, hasCloudStt, buildSttDiag]);

  const handleToggleMic = async () => {
    markActivity();
    if (micStartingRef.current || transcribing || sending || savedSession) return;

    // Stop active or connecting recording
    if (recording || speechRecRef.current) {
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // ignore
        }
        speechRecRef.current = null;
        setRecording(false);
        setRecordingHint('');
        return;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          setRecording(false);
          setRecordingHint('');
        }
        return;
      }
      setRecording(false);
      setRecordingHint('');
      return;
    }

    // Priority 1: Cloud AI Whisper/SenseVoice STT (Groq / SiliconFlow / OpenAI)
    if (prefs.sttMode !== 'browser' && hasCloudStt) {
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setNotice('手机录音需要 HTTPS 安全地址访问（请通过 https:// 域名打开）。');
        return;
      }
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setNotice('当前浏览器未开放麦克风录制接口，请换用 Safari / Chrome 最新版或直接输入。');
        return;
      }
      if (typeof MediaRecorder === 'undefined') {
        startBrowserSpeechRecognition();
        return;
      }

      micStartingRef.current = true;
      try {
        stopCurrentSpeech();
        setPlayingId(null);
        setNotice('');

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true },
          });
        } catch (constraintErr) {
          const name = constraintErr instanceof Error ? constraintErr.name : '';
          if (name === 'OverconstrainedError' || name === 'TypeError') {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          } else {
            throw constraintErr;
          }
        }
        mediaStreamRef.current = stream;

        const chosen = pickBestRecorderFormat();
        let recorder: MediaRecorder;
        try {
          recorder = chosen.mimeType
            ? new MediaRecorder(stream, { mimeType: chosen.mimeType })
            : new MediaRecorder(stream);
        } catch {
          recorder = new MediaRecorder(stream);
        }

        audioChunksRef.current = [];
        recStartTimeRef.current = Date.now();

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };

        recorder.onerror = () => {
          stream.getTracks().forEach((t) => t.stop());
          if (mediaStreamRef.current === stream) mediaStreamRef.current = null;
          mediaRecorderRef.current = null;
          setRecording(false);
          setRecordingHint('');
          setNotice('手机录音中断，请重新点击麦克风重试或直接打字输入。');
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          if (mediaStreamRef.current === stream) mediaStreamRef.current = null;
          mediaRecorderRef.current = null;
          setRecording(false);
          setRecordingHint('');

          const realMime =
            recorder.mimeType || chosen.mimeType || audioChunksRef.current[0]?.type || 'audio/mp4';
          const ext = inferExtFromMime(realMime, chosen.ext);
          const blob = new Blob(audioChunksRef.current, { type: realMime });
          if (blob.size < 300) {
            setNotice('录音时间太短，请按住或点击后清晰说完再点一次结束。');
            return;
          }
          setTranscribing(true);
          try {
            const res = await api.transcribeSpeakingAudio(blob, `speech.${ext}`);
            if (res.usedSttLabel) setActiveSttLabel(res.usedSttLabel);
            if (res.ok && res.text) {
              setInputText((prev) => (prev.trim() ? `${prev.trim()} ${res.text}` : res.text));
              setNotice('');
            } else if (res.fallbackBrowser) {
              setHasCloudStt(false);
              setNotice('云端语音转写未启用，已自动切换为「浏览器免费语音识别」，再点一次麦克风即可。');
            } else {
              setNotice(res.error || '未能识别出清晰英文，可以再说一遍或直接打字输入。');
            }
          } catch (err) {
            setNotice(
              err instanceof Error
                ? `云端语音转写请求失败：${err.message}`
                : '云端语音转写暂不可用，请重试或直接输入。'
            );
          } finally {
            setTranscribing(false);
          }
        };

        mediaRecorderRef.current = recorder;
        try {
          // 250ms timeslice guarantees iOS Safari flushes MP4 chunks reliably before stop()
          recorder.start(250);
        } catch {
          recorder.start();
        }
        setRecording(true);
        setRecordingHint(`正在录音（${activeSttLabel}），说完再点一次结束...`);
        return;
      } catch (err) {
        try {
          mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        } catch {
          // ignore
        }
        const errName = err instanceof Error ? err.name : '';
        const errMsg = err instanceof Error ? err.message : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setNotice('未授予麦克风权限，请在手机浏览器设置中允许当前网站访问麦克风后重试。');
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setNotice('未检测到可用的麦克风设备，请检查手机音频权限。');
        } else if (errName === 'NotReadableError' || errName === 'AbortError') {
          setNotice('麦克风被系统或其他应用占用，请重试。');
        } else {
          setNotice(
            `启动录音失败${errMsg ? `（${errMsg}）` : ''}，可在右上角设置切为「浏览器免费识别」或直接输入。`
          );
        }
        return;
      } finally {
        micStartingRef.current = false;
      }
    }

    // Priority 2: Free Browser Web Speech API
    startBrowserSpeechRecognition();
  };

  // Send User Reply
  const handleSend = async () => {
    markActivity();
    const text = inputText.trim();
    if (!text || !currentChapter || sending || savedSession) return;

    // Stop active recording if user hit send directly
    if (recording) {
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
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
      setRecording(false);
      setRecordingHint('');
    }

    stopCurrentSpeech();
    setPlayingId(null);
    setNotice('');
    setExpandedHelpers({ starter: false, phrases: false, reference: false });
    setInputText('');

    const userMsgId = `msg-user-${Date.now()}`;
    const userMsg: SpeakingChatMessage = {
      id: userMsgId,
      role: 'user',
      en: text,
      timestamp: new Date().toISOString(),
    };
    const prevHistory = messages.map((m) => ({ role: m.role, en: m.en }));
    const nextFallback =
      currentChapter.fallbackTurns[userTurnCount % Math.max(1, currentChapter.fallbackTurns.length)];

    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await api.sendSpeakingChatTurn({
        courseTitle: course.title,
        chapterTitle: `${currentChapter.titleCn} (${currentChapter.title})`,
        level: course.level,
        scenarioDesc: currentChapter.scenarioDesc,
        partnerName: currentChapter.partnerName,
        partnerRole: currentChapter.partnerRole,
        phrases: currentChapter.phrases,
        history: prevHistory,
        userMessage: text,
        fallbackReply: nextFallback,
      });

      if (res.usedAiLabel) setActiveAiLabel(res.usedAiLabel);

      if (res.matchedPhrases.length > 0) {
        setMatchedPhrases((prev) => Array.from(new Set([...prev, ...res.matchedPhrases])));
      }

      const partnerMsgId = `msg-partner-${Date.now()}`;
      const partnerMsg: SpeakingChatMessage = {
        id: partnerMsgId,
        role: 'partner',
        en: res.partnerReply.en,
        cn: res.partnerReply.cn,
        hint: res.partnerReply.hint,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === userMsgId
            ? {
                ...m,
                tutorCheck: res.tutorCheck,
                matchedPhrases: res.matchedPhrases,
              }
            : m
        ),
        partnerMsg,
      ]);

      // Auto-read partner reply using 主音源 when setting is ON (default ON)
      if (prefs.autoPlayPartner && partnerMsg.en) {
        setTimeout(() => {
          setPlayingId(partnerMsgId);
          void playSpeechText(partnerMsg.en, {
            speed: settings.ttsSpeed || 1.0,
            role: 'primary',
            onEnd: () => setPlayingId((curr) => (curr === partnerMsgId ? null : curr)),
          });
        }, 120);
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '助教响应失败，请稍后重试');
    } finally {
      setSending(false);
    }
  };

  // Manual "加入错题本" for a single user message's tutorCheck
  const handleSaveSingleMistake = async (msg: SpeakingChatMessage) => {
    if (!currentChapter || !msg.tutorCheck || msg.savedToMistakes || savingMistakeIds[msg.id]) return;
    markActivity();
    setSavingMistakeIds((prev) => ({ ...prev, [msg.id]: true }));
    try {
      await api.saveSpeakingChatMistake({
        courseId: course.id,
        chapterTitle: `${course.title} · ${currentChapter.titleCn}`,
        userText: msg.en,
        naturalText: msg.tutorCheck.naturalExpression || msg.en,
        naturalCn: msg.tutorCheck.naturalExpressionCn || '',
        corrections: msg.tutorCheck.corrections || [],
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, savedToMistakes: true } : m))
      );
      onSessionSaved();
    } catch {
      setNotice('加入错题本失败，请稍后重试');
    } finally {
      setSavingMistakeIds((prev) => ({ ...prev, [msg.id]: false }));
    }
  };

  // Top "结束并保存对话" -> Generate Screenshot-4 本次总结 + Archive full chat to MistakeBook
  const handleEndAndSave = async () => {
    markActivity();
    if (!currentChapter || savingSummary || savedSession) return;
    if (userTurnCount === 0) {
      setNotice('请先回复至少 1 句英文对话，再点击「结束并保存对话」生成总结。');
      return;
    }
    stopCurrentSpeech();
    setPlayingId(null);
    setSavingSummary(true);
    setNotice('');
    try {
      const res = await api.summarizeAndSaveSpeakingChat({
        courseId: course.id,
        courseTitle: course.title,
        chapterId: currentChapter.id,
        chapterTitle: currentChapter.titleCn,
        level: course.level,
        partnerName: currentChapter.partnerName,
        phrases: currentChapter.phrases,
        matchedPhrases,
        messages,
        durationSeconds: elapsedSec,
      });
      setSavedSession(res.session);
      if (res.session.usedAiLabel) setActiveAiLabel(res.session.usedAiLabel);
      onSessionSaved();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '保存对话总结失败，请稍后重试');
    } finally {
      setSavingSummary(false);
    }
  };

  const handleRestartChapter = () => {
    if (!currentChapter) return;
    initChapterSession(currentChapter);
  };

  const handleSwitchChapter = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= chapters.length) return;
    initializedChapterIdRef.current = null;
    setChapterIdx(nextIdx);
  };

  // Latest partner message's turn hint (for right-aligned Tip & helper pills)
  const latestPartnerHint = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'partner' && messages[i].hint) {
        return messages[i].hint!;
      }
    }
    return null;
  }, [messages]);

  // Warm remote TTS on room mount & prefetch latest reference answer for 0ms playback
  useEffect(() => {
    warmActiveTtsIfNeeded();
  }, []);

  useEffect(() => {
    if (latestPartnerHint?.referenceAnswer) {
      prefetchSpeech(latestPartnerHint.referenceAnswer, settings.accent || 'us');
    }
  }, [latestPartnerHint?.referenceAnswer, settings.accent]);

  const anyOptionalHelperEnabled =
    prefs.showStarterHint || prefs.showKeyPhrases || prefs.showReferenceAnswer;

  const surfaceBg = isLight
    ? 'bg-[#f4f7fb] text-slate-900'
    : 'bg-[#0b131e] text-slate-100';
  const headerBg = isLight
    ? 'bg-white/95 border-slate-200/80 text-slate-900'
    : 'bg-[#0f1a29]/95 border-white/10 text-white';

  return (
    <div
      style={roomStyle}
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${surfaceBg}`}
      onClick={markActivity}
    >
      {/* Animated Collapsible Top Bar (+ Phrase Challenge Bar on mobile) */}
      <CollapsibleRoomHeader
        collapsed={navCollapsed}
        onToggle={toggleNav}
        onBack={() => {
          stopCurrentSpeech();
          onExit();
        }}
        backLabel="退出对话"
        isLight={isLight}
      >
        <header
          className={`shrink-0 border-b px-3 sm:px-5 py-2 sm:py-2.5 backdrop-blur-md flex items-center justify-between gap-2 ${headerBg}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopCurrentSpeech();
                onExit();
              }}
              aria-label="退出对话"
              title="退出对话"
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
              <h1 className="text-sm sm:text-[15px] font-extrabold truncate">
                {currentChapter ? currentChapter.titleCn : course.title}
              </h1>
              {currentChapter && (
                <span
                  className={`hidden md:inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    isLight
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                  }`}
                >
                  {currentChapter.partnerName} · {currentChapter.topicTag}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span className="truncate">{course.title}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 font-mono">
                <Clock className="h-3 w-3" />
                {formatTimer(elapsedSec)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Chapter quick prev/next */}
          {chapters.length > 1 && (
            <div className="hidden lg:flex items-center gap-1 mr-1">
              <button
                type="button"
                disabled={chapterIdx <= 0}
                onClick={() => handleSwitchChapter(chapterIdx - 1)}
                className={`rounded-lg p-1.5 transition cursor-pointer disabled:opacity-30 ${
                  isLight ? 'hover:bg-slate-100 text-slate-600' : 'hover:bg-white/10 text-slate-300'
                }`}
                title="上一话题"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                {chapterIdx + 1}/{chapters.length}
              </span>
              <button
                type="button"
                disabled={chapterIdx >= chapters.length - 1}
                onClick={() => handleSwitchChapter(chapterIdx + 1)}
                className={`rounded-lg p-1.5 transition cursor-pointer disabled:opacity-30 ${
                  isLight ? 'hover:bg-slate-100 text-slate-600' : 'hover:bg-white/10 text-slate-300'
                }`}
                title="下一话题"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Adaptive Room Mode Switcher (1 mode -> crisp pill) */}
          <div className="hidden sm:block">
            <RoomModeSwitcher
              modes={['speaking']}
              activeMode="speaking"
              onChange={() => {}}
              isLight={isLight}
            />
          </div>

          {/* Primary Top Action: 结束并保存对话 (matching Screenshot 3) */}
          {!savedSession ? (
            <button
              type="button"
              onClick={() => void handleEndAndSave()}
              disabled={savingSummary || sending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 sm:px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm shadow-emerald-600/25 hover:bg-emerald-500 transition cursor-pointer disabled:opacity-50"
            >
              {savingSummary ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{savingSummary ? '生成总结中...' : '结束并保存对话'}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-1.5 text-xs font-bold text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              已保存至错题本
            </span>
          )}

          <button
            type="button"
            onClick={toggleLight}
            className={`rounded-xl p-2 transition cursor-pointer ${
              isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-white/8 text-slate-300 hover:bg-white/14'
            }`}
            title={isLight ? '切换暗黑模式' : '切换浅色模式'}
          >
            {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className={`hidden sm:inline-flex rounded-xl p-2 transition cursor-pointer ${
              isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-white/8 text-slate-300 hover:bg-white/14'
            }`}
            title={isFullscreen ? '退出全屏' : '全屏专注'}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="对话设置"
            className={`rounded-xl p-2 transition cursor-pointer ${
              isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-white/8 text-slate-300 hover:bg-white/14'
            }`}
            title="对话设置"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Optional Bonus 词组挑战 Bar (auto-collapses along with top navbar on mobile!) */}
      {currentChapter && prefs.showPhraseChallenge && (
        <div
          className={`shrink-0 border-b px-3 sm:px-4 py-2 sm:py-2.5 ${
            isLight
              ? 'bg-white/85 border-slate-200/70'
              : 'bg-[#101c2c]/90 border-white/8'
          }`}
        >
          <div className="mx-auto max-w-3xl flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className={isLight ? 'text-slate-700' : 'text-slate-200'}>
                词组挑战
              </span>
              <span className="hidden sm:inline text-[11px] font-medium text-slate-400">
                对话中自然用到即点亮（加分项，不必强求）
              </span>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-extrabold text-emerald-500">
                {matchedPhrases.length}/{currentChapter.phrases.length}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {currentChapter.phrases.map((p) => {
                const hit = matchedPhrases.includes(p.phrase);
                return (
                  <span
                    key={p.phrase}
                    className={`inline-flex items-center gap-1 rounded-full px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold border transition ${
                      hit
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-400'
                        : isLight
                          ? 'bg-slate-100 border-slate-200 text-slate-600'
                          : 'bg-white/[0.05] border-white/10 text-slate-300'
                    }`}
                  >
                    {hit && <Check className="h-3 w-3" />}
                    <span>{p.phrase}</span>
                    <span className={`text-[10px] sm:text-[11px] ${hit ? 'text-emerald-300/90' : 'text-slate-400'}`}>
                      {p.meaningCn}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}
      </CollapsibleRoomHeader>

      {/* Main Scrollable WeChat/WhatsApp Chat Stream */}
      <main
        ref={chatScrollRef}
        onScroll={handleMainScroll}
        className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-2.5 sm:px-6 pb-4 md:py-5 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          navCollapsed ? 'pt-[calc(3.5rem+env(safe-area-inset-top))]' : 'pt-5'
        }`}
      >
        {loadingChapters ? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-500" />
            正在准备话题场景...
          </div>
        ) : loadError || !currentChapter ? (
          <div className="mx-auto max-w-md rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center text-sm text-rose-400">
            {loadError || '未找到该章节'}
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5 pb-6">
            {/* Compact Scenario Intro Pill */}
            <div className="flex justify-center">
              <div
                className={`max-w-xl rounded-2xl px-4 py-2 text-center text-xs leading-relaxed border ${
                  isLight
                    ? 'bg-white border-slate-200/80 text-slate-500'
                    : 'bg-white/[0.04] border-white/8 text-slate-400'
                }`}
              >
                <span className="font-bold text-emerald-500 mr-1.5">场景背景</span>
                {currentChapter.scenarioDesc}
                <span className="ml-2 text-[11px] opacity-75">· 点击任意英文单词可查词</span>
              </div>
            </div>

            {/* Messages Feed */}
            {messages.map((msg) => {
              if (msg.role === 'partner') {
                return (
                  <div key={msg.id} className="flex items-start gap-2.5 sm:gap-3 max-w-[90%] sm:max-w-[82%]">
                    {/* Partner Avatar */}
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-xs font-extrabold text-white shadow-sm">
                      {currentChapter.partnerName.slice(0, 1).toUpperCase()}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 px-1">
                        <span className="font-bold">{currentChapter.partnerName}</span>
                      </div>
                      <div
                        className={`rounded-2xl rounded-tl-sm px-4 py-3 border shadow-2xs ${
                          isLight
                            ? 'bg-white border-slate-200/90 text-slate-900'
                            : 'bg-[#152336] border-white/10 text-slate-100'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <p className="text-[15px] leading-relaxed font-medium flex-1">
                            {renderClickableEnglish(msg.en, msg.cn)}
                          </p>
                          <button
                            type="button"
                            onClick={() => speakPrimary(msg.en, msg.id)}
                            aria-label="播放对方语音"
                            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
                              playingId === msg.id
                                ? 'bg-emerald-500 text-white animate-pulse'
                                : isLight
                                  ? 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-600'
                                  : 'bg-white/8 text-slate-300 hover:bg-emerald-500/20 hover:text-emerald-300'
                            }`}
                            title="朗读这句话（使用主音源）"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Partner Chinese translation ONLY when showPartnerCn is ON (default OFF) */}
                        {prefs.showPartnerCn && msg.cn && (
                          <p
                            className={`mt-2 pt-2 border-t text-xs leading-relaxed ${
                              isLight
                                ? 'border-slate-100 text-slate-500'
                                : 'border-white/8 text-slate-400'
                            }`}
                          >
                            {msg.cn}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }

              // User Bubble (Right-aligned, NO Chinese translation!) + Inline 助教检查 Card
              const tc = msg.tutorCheck;
              return (
                <div key={msg.id} className="space-y-2.5">
                  {/* Right-aligned User Bubble */}
                  <div className="flex justify-end">
                    <div className="max-w-[88%] sm:max-w-[78%] flex flex-col items-end gap-1">
                      <div className="rounded-2xl rounded-tr-sm bg-emerald-600 px-4 py-3 text-white shadow-sm shadow-emerald-900/20">
                        <p className="text-[15px] leading-relaxed font-medium">
                          {renderClickableEnglish(msg.en)}
                        </p>
                      </div>
                      {msg.matchedPhrases && msg.matchedPhrases.length > 0 && (
                        <div className="flex flex-wrap justify-end gap-1 px-1">
                          {msg.matchedPhrases.map((mp) => (
                            <span
                              key={mp}
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-bold text-emerald-500"
                            >
                              <Sparkles className="h-2.5 w-2.5" />
                              点亮词组：{mp}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Inline 助教检查 Card (matching Screenshot 3) */}
                  {tc && (
                    <div
                      className={`ml-2 sm:ml-12 rounded-2xl border p-4 space-y-3 ${
                        isLight
                          ? 'bg-emerald-50/55 border-emerald-200/80 text-slate-800'
                          : 'bg-[#0e1f22]/90 border-emerald-500/25 text-slate-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-500">
                            <Check className="h-4 w-4" />
                            <span>助教检查：{tc.headline}</span>
                          </div>
                          {tc.praise && (
                            <p
                              className={`mt-1 text-xs leading-relaxed ${
                                isLight ? 'text-slate-600' : 'text-slate-300'
                              }`}
                            >
                              {tc.praise}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Corrections list: NO strikethrough, red circled/pill word/phrase highlight -> green fix */}
                      {tc.corrections.length > 0 && (
                        <div className="space-y-2.5 pt-1">
                          {tc.corrections.map((c, ci) => (
                            <div
                              key={`${c.wrong}-${ci}`}
                              className={`rounded-xl px-3 py-2.5 text-xs space-y-1.5 border ${
                                isLight
                                  ? 'bg-white/90 border-slate-200/80'
                                  : 'bg-black/25 border-white/8'
                              }`}
                            >
                              <div className="flex flex-wrap items-center gap-2 font-mono text-[13px]">
                                <span
                                  className={`inline-flex items-center rounded-full border-2 px-2.5 py-0.5 font-bold ${
                                    isLight
                                      ? 'border-rose-400 bg-rose-50 text-rose-600'
                                      : 'border-rose-400/85 bg-rose-500/15 text-rose-400'
                                  }`}
                                >
                                  {c.wrong}
                                </span>
                                <span className="text-slate-400 font-sans font-bold">→</span>
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-bold ${
                                    isLight
                                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                      : 'border-emerald-400/50 bg-emerald-500/12 text-emerald-400'
                                  }`}
                                >
                                  {c.right}
                                </span>
                                {c.category && (
                                  <span
                                    className={`ml-auto rounded px-1.5 py-0.5 font-sans text-[10px] font-semibold ${
                                      isLight
                                        ? 'bg-slate-100 text-slate-500'
                                        : 'bg-white/8 text-slate-400'
                                    }`}
                                  >
                                    {c.category}
                                  </span>
                                )}
                              </div>
                              <p className={isLight ? 'text-slate-600' : 'text-slate-300'}>
                                {c.explanation}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Mixed Chinese Words Explanation Block (when user edited Chinese into English reply) */}
                      {tc.chineseWords && tc.chineseWords.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <div className="text-[11px] font-bold text-amber-500">
                            中文词汇英文表达与解析
                          </div>
                          {tc.chineseWords.map((cw, wi) => (
                            <div
                              key={`${cw.cn}-${wi}`}
                              className={`rounded-xl px-3 py-2.5 text-xs space-y-1 border ${
                                isLight
                                  ? 'bg-amber-50/70 border-amber-200/80'
                                  : 'bg-amber-500/10 border-amber-400/25'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded-full border px-2 py-0.5 font-bold ${
                                      isLight
                                        ? 'border-amber-300 bg-white text-amber-800'
                                        : 'border-amber-400/40 bg-black/25 text-amber-300'
                                    }`}
                                  >
                                    {cw.cn}
                                  </span>
                                  <span className="text-slate-400 font-bold">→</span>
                                  <span className="text-[13px] font-extrabold text-emerald-500">
                                    {renderClickableEnglish(cw.en, cw.cn)}
                                  </span>
                                  {cw.ipa && (
                                    <span className="font-mono text-[11px] text-slate-400">
                                      {cw.ipa}
                                    </span>
                                  )}
                                </div>
                                {!/接入 AI/.test(cw.en) && (
                                  <button
                                    type="button"
                                    onClick={() => speakPrimary(cw.en, `cw-${msg.id}-${wi}`)}
                                    aria-label={`朗读 ${cw.en}`}
                                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
                                      playingId === `cw-${msg.id}-${wi}`
                                        ? 'bg-emerald-500 text-white'
                                        : isLight
                                          ? 'bg-white text-slate-600 hover:text-emerald-600'
                                          : 'bg-white/10 text-slate-300 hover:text-emerald-300'
                                    }`}
                                    title="听这个词的发音"
                                  >
                                    <Volume2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                              {cw.explanation && (
                                <p className={isLight ? 'text-slate-600' : 'text-slate-300'}>
                                  {cw.explanation}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Manual 加入错题本 button: ONLY show when tutor found corrections or Chinese words to learn */}
                      {(tc.corrections.length > 0 || (tc.chineseWords && tc.chineseWords.length > 0)) && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={msg.savedToMistakes || savingMistakeIds[msg.id]}
                            onClick={() => void handleSaveSingleMistake(msg)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                              msg.savedToMistakes
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500 cursor-default'
                                : isLight
                                  ? 'bg-white border-slate-300 text-slate-700 hover:border-emerald-400 hover:text-emerald-700'
                                  : 'bg-white/[0.06] border-white/15 text-slate-200 hover:border-emerald-400/60 hover:text-emerald-300'
                            }`}
                          >
                            {savingMistakeIds[msg.id] ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : msg.savedToMistakes ? (
                              <BookmarkCheck className="h-3.5 w-3.5" />
                            ) : (
                              <BookmarkPlus className="h-3.5 w-3.5" />
                            )}
                            <span>{msg.savedToMistakes ? '已加入错题本' : '加入错题本'}</span>
                          </button>
                        </div>
                      )}

                      {/* 自然说法 + 播放语音 icon (exact Screenshot 3 layout) */}
                      {tc.naturalExpression && (
                        <div
                          className={`pt-2.5 border-t flex items-center justify-between gap-3 ${
                            isLight ? 'border-emerald-200/70' : 'border-emerald-500/20'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-400">自然说法</div>
                            <p className="mt-0.5 text-[14px] font-semibold leading-relaxed">
                              {renderClickableEnglish(tc.naturalExpression, tc.naturalExpressionCn)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => speakPrimary(tc.naturalExpression, `nat-${msg.id}`)}
                            aria-label="播放自然说法语音"
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition cursor-pointer ${
                              playingId === `nat-${msg.id}`
                                ? 'bg-emerald-500 border-emerald-400 text-white animate-pulse'
                                : isLight
                                  ? 'bg-white border-slate-200 text-slate-600 hover:border-emerald-400 hover:text-emerald-600'
                                  : 'bg-white/8 border-white/15 text-slate-200 hover:border-emerald-400/60 hover:text-emerald-300'
                            }`}
                            title="播放自然说法（使用主音源）"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* AI Thinking Bubble */}
            {sending && (
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-xs font-extrabold text-white">
                  {currentChapter.partnerName.slice(0, 1).toUpperCase()}
                </div>
                <div
                  className={`inline-flex items-center gap-2 rounded-2xl rounded-tl-sm px-4 py-2.5 text-xs font-medium border ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-500'
                      : 'bg-[#152336] border-white/10 text-slate-300'
                  }`}
                >
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-500" />
                  <span>助教检查表达并等待 {currentChapter.partnerName} 回复中...</span>
                </div>
              </div>
            )}

            {/* Right-Aligned Tip + "你可以这样说" + Multi-select Helper Pills */}
            {!sending && !savedSession && latestPartnerHint && (prefs.showTip || anyOptionalHelperEnabled) && (
              <div className="flex flex-col items-end gap-2 pt-1">
                {prefs.showTip && (latestPartnerHint.tipCn || latestPartnerHint.sampleCn) && (
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-xs border max-w-[90%] space-y-1 ${
                      isLight
                        ? 'bg-amber-50/90 border-amber-200/80 text-amber-950'
                        : 'bg-amber-500/10 border-amber-400/25 text-amber-200'
                    }`}
                  >
                    {latestPartnerHint.tipCn && (
                      <div className="flex items-start gap-1.5">
                        <Lightbulb className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                        <span>
                          <strong>Tip：</strong>
                          {latestPartnerHint.tipCn}
                          <span className="ml-1.5 text-[10px] opacity-70">（可自由发挥）</span>
                        </span>
                      </div>
                    )}
                    {latestPartnerHint.sampleCn && (
                      <div
                        className={`pl-5 text-xs leading-relaxed ${
                          isLight ? 'text-amber-900' : 'text-amber-100/95'
                        }`}
                      >
                        <strong className={isLight ? 'text-emerald-700' : 'text-emerald-300'}>
                          你可以这样说：
                        </strong>
                        {latestPartnerHint.sampleCn}
                      </div>
                    )}
                  </div>
                )}

                {anyOptionalHelperEnabled && (
                  <div className="flex flex-wrap justify-end gap-2">
                    {prefs.showStarterHint && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHelpers((prev) => ({ ...prev, starter: !prev.starter }))
                        }
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                          expandedHelpers.starter
                            ? 'bg-emerald-600 border-emerald-500 text-white'
                            : isLight
                              ? 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'
                              : 'bg-white/[0.06] border-white/12 text-slate-200 hover:border-emerald-400/40'
                        }`}
                      >
                        开头提示
                      </button>
                    )}

                    {prefs.showKeyPhrases && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHelpers((prev) => ({ ...prev, phrases: !prev.phrases }))
                        }
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                          expandedHelpers.phrases
                            ? 'bg-emerald-600 border-emerald-500 text-white'
                            : isLight
                              ? 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'
                              : 'bg-white/[0.06] border-white/12 text-slate-200 hover:border-emerald-400/40'
                        }`}
                      >
                        关键短语提示
                      </button>
                    )}

                    {prefs.showReferenceAnswer && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHelpers((prev) => ({ ...prev, reference: !prev.reference }))
                        }
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                          expandedHelpers.reference
                            ? 'bg-emerald-600 border-emerald-500 text-white'
                            : isLight
                              ? 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'
                              : 'bg-white/[0.06] border-white/12 text-slate-200 hover:border-emerald-400/40'
                        }`}
                      >
                        参考答案
                      </button>
                    )}
                  </div>
                )}

                {/* Multi-select Expanded Helper Cards (can show 1, 2, or all 3 simultaneously!) */}
                {expandedHelpers.starter && prefs.showStarterHint && (
                  <div
                    className={`max-w-[85%] rounded-2xl border px-4 py-2.5 text-xs ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-700'
                        : 'bg-[#132234] border-white/10 text-slate-200'
                    }`}
                  >
                    <span className="font-bold text-emerald-500 mr-1.5">开头提示：</span>
                    <span className="font-medium">{renderClickableEnglish(latestPartnerHint.starterHint)}</span>
                  </div>
                )}

                {expandedHelpers.phrases && prefs.showKeyPhrases && (
                  <div
                    className={`max-w-[85%] rounded-2xl border px-4 py-2.5 text-xs flex flex-wrap items-center gap-1.5 ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-700'
                        : 'bg-[#132234] border-white/10 text-slate-200'
                    }`}
                  >
                    <span className="font-bold text-emerald-500 mr-1">可用短语：</span>
                    {latestPartnerHint.keyPhrases.map((kp) => (
                      <span
                        key={kp}
                        className={`rounded-lg px-2 py-0.5 font-medium ${
                          isLight ? 'bg-slate-100 text-slate-700' : 'bg-white/10 text-slate-200'
                        }`}
                      >
                        {kp}
                      </span>
                    ))}
                  </div>
                )}

                {expandedHelpers.reference && prefs.showReferenceAnswer && latestPartnerHint.referenceAnswer && (
                  <div
                    className={`max-w-[85%] rounded-2xl border px-4 py-2.5 text-xs flex items-center gap-2.5 ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-700'
                        : 'bg-[#132234] border-white/10 text-slate-200'
                    }`}
                  >
                    <div className="flex-1 leading-relaxed">
                      <span className="font-bold text-emerald-500 mr-1.5">参考答案：</span>
                      <span className="font-medium">
                        {renderClickableEnglish(
                          latestPartnerHint.referenceAnswer,
                          latestPartnerHint.sampleCn
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakPrimary(latestPartnerHint.referenceAnswer, 'ref-ans')}
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
                        playingId === 'ref-ans'
                          ? 'bg-emerald-500 text-white'
                          : isLight
                            ? 'bg-slate-100 text-slate-600 hover:text-emerald-600'
                            : 'bg-white/10 text-slate-200 hover:text-emerald-300'
                      }`}
                      title="听参考答案发音"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* End & Save Summary Card (matching Screenshot 4!) */}
            {savedSession && (
              <div
                className={`rounded-3xl border p-5 sm:p-6 space-y-4 shadow-lg ${
                  isLight
                    ? 'bg-white border-emerald-300 text-slate-900'
                    : 'bg-[#102022] border-emerald-500/35 text-slate-100'
                }`}
              >
                <div>
                  <h2 className="text-lg font-extrabold">本次总结</h2>
                  <p className="mt-1 text-xs font-semibold text-slate-400">
                    一共练了 {savedSession.summary.totalTurns} 句 · {savedSession.summary.clearTurns} 句意思一次传达 · 修正 {savedSession.summary.correctionCount} 处
                    {savedSession.matchedPhrases.length > 0 &&
                      ` · 点亮词组 ${savedSession.matchedPhrases.length} 个`}
                  </p>
                </div>

                <div className="space-y-3 text-sm leading-relaxed">
                  <p>
                    <strong className="text-emerald-500">做得好的：</strong>
                    {savedSession.summary.strengthsCn}
                  </p>
                  <p>
                    <strong className="text-rose-400">下次改进：</strong>
                    {savedSession.summary.improvementsCn}
                  </p>
                </div>

                {savedSession.summary.naturalHighlights.length > 0 && (
                  <div
                    className={`pt-4 border-t space-y-3 ${
                      isLight ? 'border-slate-200' : 'border-white/10'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-400">
                      这几句的最自然说法，值得再跟读一遍
                    </div>
                    {savedSession.summary.naturalHighlights.map((hl, idx) => (
                      <div
                        key={`${hl.en}-${idx}`}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          {hl.cn && <div className="text-xs text-slate-400">{hl.cn}</div>}
                          <div className="mt-0.5 text-[15px] font-bold">
                            {renderClickableEnglish(hl.en, hl.cn)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => speakPrimary(hl.en, `sum-hl-${idx}`)}
                          aria-label="播放最自然说法"
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition cursor-pointer ${
                            playingId === `sum-hl-${idx}`
                              ? 'bg-emerald-500 border-emerald-400 text-white animate-pulse'
                              : isLight
                                ? 'bg-slate-50 border-slate-200 text-slate-600 hover:border-emerald-400 hover:text-emerald-600'
                                : 'bg-white/6 border-white/15 text-slate-200 hover:border-emerald-400 hover:text-emerald-300'
                          }`}
                          title="跟读播放（使用主音源）"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs font-semibold text-emerald-500">
                  <span>✓ 完整对话、助教检查与总结已保存至「错题本 → 口语对话」</span>
                  <span className="text-[11px] text-slate-400">总结引擎：{savedSession.usedAiLabel}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleRestartChapter}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 transition cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    再来一组
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopCurrentSpeech();
                      onExit();
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold border transition cursor-pointer ${
                      isLight
                        ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                        : 'bg-white/8 border-white/12 text-slate-200 hover:bg-white/14'
                    }`}
                  >
                    返回章节目录
                  </button>
                  {onOpenMistakeBook && (
                    <button
                      type="button"
                      onClick={() => {
                        stopCurrentSpeech();
                        onOpenMistakeBook();
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold border transition cursor-pointer ${
                        isLight
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                      }`}
                    >
                      去错题本回看
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom Input Dock (dynamically stays right above mobile soft keyboard!) */}
      <footer
        className={`shrink-0 border-t px-2.5 sm:px-5 pt-1.5 sm:pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-3 ${
          isLight
            ? 'bg-white/95 border-slate-200/80'
            : 'bg-[#0e1825]/95 border-white/10'
        }`}
      >
        <div className="mx-auto max-w-3xl space-y-1.5 sm:space-y-2">
          {/* Prominent STT / Error Alert Banner (with 1-tap switch back to Cloud AI + Copy Diagnostics) */}
          {!recordingHint && notice && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs leading-relaxed flex flex-col gap-1.5 ${
                isLight
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-500" />
                <span className="flex-1 font-medium">{notice}</span>
                <button
                  type="button"
                  onClick={() => {
                    setNotice('');
                    setSttDiag('');
                  }}
                  aria-label="关闭提示"
                  className="shrink-0 opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {(Boolean(sttDiag) || (prefs.sttMode === 'browser' && hasCloudStt)) && (
                <div className="flex flex-wrap items-center gap-2 pl-5">
                  {prefs.sttMode === 'browser' && hasCloudStt && (
                    <button
                      type="button"
                      onClick={() => {
                        updatePref('sttMode', 'auto');
                        setNotice('');
                        setSttDiag('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500 transition cursor-pointer"
                    >
                      一键切回 AI 云端识别
                    </button>
                  )}
                  {sttDiag && (
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                          void navigator.clipboard.writeText(sttDiag);
                          setCopiedDiag(true);
                          window.setTimeout(() => setCopiedDiag(false), 1800);
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        isLight
                          ? 'border-amber-300 bg-white text-amber-800 hover:bg-amber-100'
                          : 'border-amber-400/30 bg-black/20 text-amber-200 hover:bg-amber-500/20'
                      }`}
                    >
                      {copiedDiag ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedDiag ? '已复制诊断信息' : '复制诊断信息'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Transparent Engine Status (compactly hidden on mobile keyboard open unless recording active) */}
          {(!isMobile || !isKeyboardOpen || Boolean(recordingHint)) && (
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] px-1">
              <div
                className={`${
                  isMobile && isKeyboardOpen ? 'hidden' : 'flex'
                } flex-wrap items-center gap-x-2.5 gap-y-0.5 text-slate-400`}
              >
                <span>
                  语音识别：
                  <strong className={isLight ? 'text-slate-600' : 'text-slate-200'}>
                    {prefs.sttMode === 'browser' ? '浏览器免费语音识别' : activeSttLabel}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  对话与助教 AI：
                  <strong className={isLight ? 'text-slate-600' : 'text-slate-200'}>{activeAiLabel}</strong>
                </span>
              </div>
              {recordingHint && (
                <span className="font-semibold text-rose-400 animate-pulse">{recordingHint}</span>
              )}
            </div>
          )}

          {/* [语音icon] [不用担心，大胆表达] [发送icon] */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={transcribing || sending || Boolean(savedSession)}
              onClick={() => void handleToggleMic()}
              aria-label={recording ? '停止录音' : '语音输入'}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition cursor-pointer disabled:opacity-45 ${
                recording
                  ? 'bg-rose-500 border-rose-400 text-white shadow-lg shadow-rose-500/30 animate-pulse'
                  : transcribing
                    ? 'bg-amber-500/20 border-amber-400/40 text-amber-400'
                    : isLight
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-emerald-500/18 border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/28'
              }`}
              title={recording ? '点击结束录音并转写' : `点击语音输入（${activeSttLabel}）`}
            >
              {transcribing ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : recording ? (
                <Square className="h-4 w-4 fill-current" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </button>

            <input
              ref={inputRef}
              type="text"
              value={inputText}
              disabled={sending || Boolean(savedSession)}
              onChange={(e) => {
                markActivity();
                setInputText(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder="不用担心，大胆表达"
              className={`flex-1 h-11 rounded-full border px-4 text-sm outline-none transition disabled:opacity-50 ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white'
                  : 'bg-[#142233] border-white/12 text-white placeholder:text-slate-500 focus:border-emerald-400/70'
              }`}
            />

            <button
              type="button"
              disabled={!inputText.trim() || sending || Boolean(savedSession)}
              onClick={() => void handleSend()}
              aria-label="发送"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm shadow-emerald-600/25 hover:bg-emerald-500 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title="发送消息 (Enter)"
            >
              {sending ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Send className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>
      </footer>

      {/* Room Settings Modal (Portal + VisualViewport Aligned + Room ID Badge) */}
      <RoomModalShell
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="口语对话设置"
        icon={<Settings className="h-4 w-4 text-emerald-500" />}
        roomBadge="SpeakingChatRoom（口语对话房）"
        isLight={isLight}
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
              className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-extrabold text-white hover:bg-emerald-500 transition cursor-pointer"
            >
              完成
            </button>
          </div>
        }
      >
        <div className="space-y-2.5">
              {(
                [
                  {
                    key: 'autoPlayPartner',
                    label: '自动朗读对方句子',
                    desc: '收到对方新消息时自动朗读（默认使用你设好的主音源）',
                  },
                  {
                    key: 'showTip',
                    label: 'Tip 思路提示',
                    desc: '在回复前给出中文思路启发（仅供参考，不必照着答）',
                  },
                  {
                    key: 'showPhraseChallenge',
                    label: '词组挑战',
                    desc: '顶部展示 3 个贴合当前话题的加分词组（可选，不强制）',
                  },
                  {
                    key: 'showStarterHint',
                    label: '开头提示',
                    desc: '在回复区显示「开头提示」按钮，卡壳时点开看怎么起头',
                  },
                  {
                    key: 'showKeyPhrases',
                    label: '关键短语提示',
                    desc: '在回复区显示「关键短语提示」按钮，快速查看可用词汇',
                  },
                  {
                    key: 'showReferenceAnswer',
                    label: '参考答案',
                    desc: '在回复区显示「参考答案」按钮，可查看并跟读完整示范句',
                  },
                  {
                    key: 'showPartnerCn',
                    label: '显示中文翻译',
                    desc: '仅显示对方英文句子的中文翻译（自己说的英文不翻译）',
                  },
                ] as Array<{ key: Exclude<keyof SpeakingChatPrefs, 'sttMode'>; label: string; desc: string }>
              ).map((item) => {
                const checked = prefs[item.key];
                return (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                      isLight
                        ? 'border-slate-100 bg-slate-50/80'
                        : 'border-white/8 bg-white/[0.04]'
                    }`}
                  >
                    <div className="min-w-0">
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
                          ? 'bg-emerald-600'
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

              {/* STT Engine Switcher */}
              <div
                className={`rounded-xl border px-3.5 py-2.5 space-y-2 ${
                  isLight
                    ? 'border-slate-100 bg-slate-50/80'
                    : 'border-white/8 bg-white/[0.04]'
                }`}
              >
                <div>
                  <div className="text-sm font-bold">语音转文字引擎</div>
                  <div className="text-[11px] text-slate-400 leading-relaxed">
                    自动模式优先复用你在设置中接入的 AI 语音接口（如 Groq Whisper）；注：手机 Chrome「浏览器免费识别」需直连 Google 语音服务器（国内无代理会中断）且 iOS Chrome 不支持，移动端强烈建议保持「自动优先已接入 AI」
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => updatePref('sttMode', 'auto')}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold border transition cursor-pointer ${
                      prefs.sttMode === 'auto'
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : isLight
                          ? 'bg-white border-slate-200 text-slate-600 hover:border-emerald-300'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:border-emerald-400/50'
                    }`}
                  >
                    自动优先已接入 AI
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePref('sttMode', 'browser')}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold border transition cursor-pointer ${
                      prefs.sttMode === 'browser'
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : isLight
                          ? 'bg-white border-slate-200 text-slate-600 hover:border-emerald-300'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:border-emerald-400/50'
                    }`}
                  >
                    浏览器免费识别
                  </button>
                </div>
              </div>

              <IdlePauseSettingControl
                enabled={Boolean(settings.idleReminderEnabled)}
                minutes={settings.idleReminderMinutes || 5}
                isLight={isLight}
                onToggle={(nextEnabled) => void onUpdateSettings({ idleReminderEnabled: nextEnabled })}
                onChangeMinutes={(min) => void onUpdateSettings({ idleReminderMinutes: min })}
              />
            </div>
      </RoomModalShell>

      {/* Word Lookup Popover */}
      <WordDetailPopover
        data={wordPopover}
        accent={settings.accent || 'us'}
        speed={settings.ttsSpeed || 1.0}
        isLight={isLight}
        onClose={() => setWordPopover(null)}
      />

      {/* Idle Reminder Modal */}
      <IdleReminderModal
        open={idleOpen}
        idleMinutes={settings.idleReminderMinutes || 5}
        isLight={isLight}
        onContinue={() => {
          lastActivityRef.current = Date.now();
          setIdleOpen(false);
        }}
        onExit={() => {
          stopCurrentSpeech();
          setIdleOpen(false);
          onExit();
        }}
      />
    </div>
  );
};
