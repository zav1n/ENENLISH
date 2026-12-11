import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronRight,
  Cloud,
  Cpu,
  Download,
  Gauge,
  Globe,
  GripVertical,
  Keyboard,
  Laptop,
  Loader2,
  Lock,
  Moon,
  Palette,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { clearAudioCache, getAudioCacheStats } from '../lib/audioHashCache';
import {
  checkLocalTtsHealth,
  DEFAULT_LOCAL_TTS_URL,
  normalizeEnenTtsChain,
  normalizeLocalTtsUrl,
  resetLocalTtsOfflineCooldown,
} from '../lib/localClonedTts';
import { formatShortcutLabel } from '../lib/sentence';
import {
  getSfxLabel,
  KEYBOARD_SFX_PROFILES,
  normalizeSfxStyle,
  soundEngine,
} from '../lib/sound';
import {
  getUnifiedUsUkVoiceList,
  playSpeechText,
  resolveDialogueVoice,
  resolvePrimaryVoice,
  type UnifiedVoiceEngine,
  type UnifiedVoiceEntry,
} from '../lib/speech';
import type {
  AIProviderCredential,
  AIProviderId,
  AIProviderPreset,
  AppSettingsData,
  EnenTtsChainItem,
  EnenTtsNodeId,
} from '../types';

type SubView = 'grid' | 'voice' | 'keyboard' | 'personalize' | 'shortcuts' | 'more' | 'ai';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettingsData;
  aiPresets: AIProviderPreset[];
  cloudflareAiBound: boolean;
  onUpdate: (patch: Partial<AppSettingsData>) => Promise<void>;
  onClose: () => void;
  initialSubView?: SubView;
  activeRoomLabel?: string;
}

const FONT_LABELS: Record<AppSettingsData['inputFont'], string> = {
  default: '默认字体',
  modern: '现代无衬线',
  rounded: '圆体字体',
  classic: '古典优雅',
};

type AIProviderConfigMap = Partial<Record<AIProviderId, AIProviderCredential>>;

function buildAiProviderConfigMap(s: AppSettingsData): AIProviderConfigMap {
  const map: AIProviderConfigMap = {};
  if (s.aiProviderConfigs && typeof s.aiProviderConfigs === 'object') {
    for (const [k, v] of Object.entries(s.aiProviderConfigs)) {
      if (v && typeof v === 'object') {
        map[k as AIProviderId] = {
          apiKey: typeof v.apiKey === 'string' ? v.apiKey : '',
          baseUrl: typeof v.baseUrl === 'string' ? v.baseUrl : '',
          model: typeof v.model === 'string' ? v.model : '',
        };
      }
    }
  }
  if (
    s.aiProvider &&
    s.aiProvider !== 'builtin-free' &&
    s.aiProvider !== 'cloudflare-ai' &&
    !map[s.aiProvider] &&
    (s.aiApiKey || s.aiBaseUrl || s.aiModel)
  ) {
    map[s.aiProvider] = {
      apiKey: s.aiApiKey || '',
      baseUrl: s.aiBaseUrl || '',
      model: s.aiModel || '',
    };
  }
  return map;
}

const PREVIEW_SENTENCE = 'Practice makes perfect.';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  aiPresets,
  cloudflareAiBound,
  onUpdate,
  onClose,
  initialSubView = 'grid',
  activeRoomLabel,
}) => {
  const [subView, setSubView] = useState<SubView>(initialSubView);
  const [vpBox, setVpBox] = useState(() => {
    if (typeof window === 'undefined') return { left: 0, top: 0, width: 1280, height: 800 };
    const vv = window.visualViewport;
    return {
      left: Math.round(vv?.offsetLeft ?? 0),
      top: Math.round(vv?.offsetTop ?? 0),
      width: Math.round(vv?.width ?? window.innerWidth),
      height: Math.round(vv?.height ?? window.innerHeight),
    };
  });
  const [recordingKeyFor, setRecordingKeyFor] = useState<keyof AppSettingsData['shortcuts'] | null>(null);

  // Unified US/UK Voice Picker state
  const [voiceList, setVoiceList] = useState<UnifiedVoiceEntry[]>([]);
  const [voiceAccentFilter, setVoiceAccentFilter] = useState<'all' | 'us' | 'uk'>('all');
  const [voiceGenderFilter, setVoiceGenderFilter] = useState<'all' | 'female' | 'male'>('all');
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [loadingPreviewVoiceId, setLoadingPreviewVoiceId] = useState<string | null>(null);

  // Local & Remote ENEN Dual-Accent Male TTS + R2 Quota + Ordered Chain state
  const [localTtsUrlDraft, setLocalTtsUrlDraft] = useState(
    settings.localTtsUrl || DEFAULT_LOCAL_TTS_URL
  );
  const [savingLocalTtsUrl, setSavingLocalTtsUrl] = useState(false);
  const [localTtsSaveMsg, setLocalTtsSaveMsg] = useState<string | null>(null);
  const [localTtsStatus, setLocalTtsStatus] = useState<{
    checked: boolean;
    online: boolean;
    latencyMs?: number;
    voices: string[];
    error?: string;
  }>({ checked: false, online: false, voices: [] });
  const [checkingLocalTts, setCheckingLocalTts] = useState(false);

  const [remoteTtsUrlDraft, setRemoteTtsUrlDraft] = useState(settings.enenRemoteTtsUrl || '');
  const [remoteTtsTokenDraft, setRemoteTtsTokenDraft] = useState(settings.enenRemoteTtsToken || '');
  const [savingRemoteTts, setSavingRemoteTts] = useState(false);
  const [remoteTtsSaveMsg, setRemoteTtsSaveMsg] = useState<string | null>(null);
  const [testingRemoteTts, setTestingRemoteTts] = useState(false);
  const [remoteTtsStatus, setRemoteTtsStatus] = useState<{
    checked: boolean;
    online: boolean;
    latencyMs?: number;
    voices: string[];
    error?: string;
  }>({ checked: false, online: false, voices: [] });

  const [enenStatus, setEnenStatus] = useState<{
    loaded: boolean;
    r2Bound: boolean;
    r2TrackedBytes: number;
    r2ObjectCount: number;
    r2LimitBytes: number;
    remoteConfigured: boolean;
    remoteSource: 'settings' | 'env' | 'none';
  }>({
    loaded: false,
    r2Bound: false,
    r2TrackedBytes: 0,
    r2ObjectCount: 0,
    r2LimitBytes: Math.floor(9.5 * 1024 * 1024 * 1024),
    remoteConfigured: false,
    remoteSource: 'none',
  });
  const [syncingR2Status, setSyncingR2Status] = useState(false);
  const [draggedNodeId, setDraggedNodeId] = useState<EnenTtsNodeId | null>(null);
  const [dragOverNodeId, setDragOverNodeId] = useState<EnenTtsNodeId | null>(null);
  const [showEnenGuide, setShowEnenGuide] = useState(false);

  const [cacheStats, setCacheStats] = useState<{ count: number; totalBytes: number }>({
    count: 0,
    totalBytes: 0,
  });
  const [clearingCache, setClearingCache] = useState(false);

  // Live Keyboard SFX test pad state
  const [recentKeys, setRecentKeys] = useState<string[]>([]);
  const [testTypingText, setTestTypingText] = useState('');

  // AI draft state (strictly isolated per AI provider — switching providers never leaks another provider's key!)
  const [aiDraftProvider, setAiDraftProvider] = useState<AIProviderId>(settings.aiProvider);
  const [aiDraftConfigs, setAiDraftConfigs] = useState<AIProviderConfigMap>(() =>
    buildAiProviderConfigMap(settings)
  );
  const [liveModels, setLiveModels] = useState<Array<{ id: string; label: string }>>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [savingAI, setSavingAI] = useState(false);
  const [saveAiMessage, setSaveAiMessage] = useState<string | null>(null);
  const [testingAI, setTestingAI] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; latencyMs?: number } | null>(null);

  const prevOpenRef = React.useRef(false);

  // Only reset subView & transient test state when modal OPENS (false -> true), NOT when saving AI settings!
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      setSubView(initialSubView);
      setAiDraftProvider(settings.aiProvider);
      setAiDraftConfigs(buildAiProviderConfigMap(settings));
      setLocalTtsUrlDraft(settings.localTtsUrl || DEFAULT_LOCAL_TTS_URL);
      setLocalTtsSaveMsg(null);
      setRemoteTtsUrlDraft(settings.enenRemoteTtsUrl || '');
      setRemoteTtsTokenDraft(settings.enenRemoteTtsToken || '');
      setRemoteTtsSaveMsg(null);
      setRemoteTtsStatus({ checked: false, online: false, voices: [] });
      setTestResult(null);
      setSaveAiMessage(null);
      setLiveModels([]);
      setRecentKeys([]);
      setTestTypingText('');
    }
    prevOpenRef.current = open;
  }, [open, initialSubView, settings]);

  // Probe local 1:1 cloned TTS health + IndexedDB audio hash cache stats when viewing Voice tab
  useEffect(() => {
    if (!open || subView !== 'voice') return;
    let active = true;
    const probeUrl = settings.localTtsUrl || DEFAULT_LOCAL_TTS_URL;
    setCheckingLocalTts(true);
    void checkLocalTtsHealth(probeUrl, 2000).then((res) => {
      if (!active) return;
      setLocalTtsStatus({ checked: true, ...res });
      setCheckingLocalTts(false);
    });
    void getAudioCacheStats().then((st) => {
      if (active) setCacheStats(st);
    });
    void api
      .getEnenTtsStatus(false)
      .then((st) => {
        if (active) {
          setEnenStatus({
            loaded: true,
            r2Bound: st.r2Bound,
            r2TrackedBytes: st.r2TrackedBytes,
            r2ObjectCount: st.r2ObjectCount,
            r2LimitBytes: st.r2LimitBytes,
            remoteConfigured: st.remoteConfigured,
            remoteSource: st.remoteSource,
          });
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open, subView, settings.localTtsUrl]);

  // Keep masked token / AI keys synced after saving without resetting user subView
  useEffect(() => {
    if (!open) return;
    setRemoteTtsTokenDraft(settings.enenRemoteTtsToken || '');
  }, [open, settings.enenRemoteTtsToken]);

  // Discover curated authentic US & UK voices
  useEffect(() => {
    if (!open) return;
    const loadVoices = () => {
      setVoiceList(getUnifiedUsUkVoiceList());
    };
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
      const t = setTimeout(loadVoices, 300);
      return () => {
        clearTimeout(t);
        window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      };
    }
    return undefined;
  }, [open]);

  // Keep SettingsModal locked to live visualViewport & dismiss mobile soft keyboard cleanly on open
  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    if (window.innerWidth < 768) {
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')
      ) {
        active.blur();
      }
    }
    let rafId: number | null = null;
    const sync = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const vv = window.visualViewport;
        const next = {
          left: Math.round(vv?.offsetLeft ?? 0),
          top: Math.round(vv?.offsetTop ?? 0),
          width: Math.round(vv?.width ?? window.innerWidth),
          height: Math.round(vv?.height ?? window.innerHeight),
        };
        setVpBox((prev) =>
          prev.left === next.left &&
          prev.top === next.top &&
          prev.width === next.width &&
          prev.height === next.height
            ? prev
            : next
        );
      });
    };
    sync();
    const vv = window.visualViewport;
    window.addEventListener('resize', sync);
    window.addEventListener('scroll', sync, { passive: true });
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', sync);
      window.removeEventListener('scroll', sync);
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
    };
  }, [open]);

  // Close SettingsModal strictly via ESC key (never via accidental backdrop drag/click!)
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (recordingKeyFor) {
          setRecordingKeyFor(null);
          return;
        }
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, recordingKeyFor, onClose]);

  // Live physical keyboard listener when inside Keyboard SFX picker!
  useEffect(() => {
    if (!open || subView !== 'keyboard') return undefined;
    soundEngine.preloadProfile(settings.typingSfx);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') return;
      const target = e.target as HTMLElement | null;
      const isRange = target?.tagName === 'INPUT' && (target as HTMLInputElement).type === 'range';
      if (isRange) return;

      const kind: 'char' | 'space' | 'enter' | 'backspace' =
        e.key === ' '
          ? 'space'
          : e.key === 'Enter'
            ? 'enter'
            : e.key === 'Backspace'
              ? 'backspace'
              : 'char';
      soundEngine.playKeystroke(settings.typingSfx, settings.sfxVolume, kind);

      const label =
        e.key === ' '
          ? 'Space'
          : e.key === 'Enter'
            ? 'Enter ↵'
            : e.key === 'Backspace'
              ? '⌫'
              : e.key.length === 1
                ? e.key.toUpperCase()
                : e.key;
      setRecentKeys((prev) => [...prev.slice(-9), label]);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, subView, settings.typingSfx, settings.sfxVolume]);

  if (!open) return null;

  const currentPreset = aiPresets.find((p) => p.id === aiDraftProvider) || aiPresets[0];
  const effectiveEngine: 'browser' | 'free-cloud' | 'cloudflare-aura' =
    settings.ttsEngine === 'cloudflare-aura'
      ? 'cloudflare-aura'
      : settings.ttsEngine === 'free-cloud'
        ? 'free-cloud'
        : 'browser';
  const activeSfxNorm = normalizeSfxStyle(settings.typingSfx);
  const hiddenSet = new Set(settings.hiddenVoices || []);
  const activeHiddenUids = (settings.hiddenVoices || []).filter((uid) =>
    voiceList.some((v) => v.uid === uid)
  );

  const visibleVoices = voiceList.filter((v) => {
    if (hiddenSet.has(v.uid)) return false;
    if (voiceAccentFilter !== 'all' && v.accent !== voiceAccentFilter) return false;
    if (voiceGenderFilter !== 'all' && v.gender !== voiceGenderFilter) return false;
    return true;
  });

  const getVoiceSummaryLabel = () => {
    const resolved = resolvePrimaryVoice(settings).entry;
    if (resolved) {
      return `${resolved.code} · ${resolved.name}`;
    }
    if (effectiveEngine === 'cloudflare-aura') {
      return `CF Aura-2 · ${settings.cloudVoiceId || 'thalia'}`;
    }
    if (settings.browserVoiceName) {
      const hit = voiceList.find((v) => v.voiceId === settings.browserVoiceName);
      return hit ? `${hit.code} · ${hit.name}` : settings.browserVoiceName;
    }
    return settings.accent === 'uk' ? '智能优选英音' : '智能优选美音';
  };

  const handleHideVoice = (uid: string) => {
    const nextHidden = Array.from(new Set([...(settings.hiddenVoices || []), uid]));
    const patch: Partial<AppSettingsData> = { hiddenVoices: nextHidden };
    if (settings.primaryVoice === uid) patch.primaryVoice = '';
    if (settings.preferredUsVoice === uid) patch.preferredUsVoice = '';
    if (settings.preferredUkVoice === uid) patch.preferredUkVoice = '';
    if (settings.preferredUsFemaleVoice === uid) patch.preferredUsFemaleVoice = '';
    if (settings.preferredUsMaleVoice === uid) patch.preferredUsMaleVoice = '';
    if (settings.preferredUkFemaleVoice === uid) patch.preferredUkFemaleVoice = '';
    if (settings.preferredUkMaleVoice === uid) patch.preferredUkMaleVoice = '';
    // If removing currently active voice, fall back to auto-best
    if (
      (effectiveEngine === 'browser' && uid === `browser::${settings.browserVoiceName}`) ||
      (effectiveEngine === 'free-cloud' && uid === `cloud::${settings.cloudVoiceId}`) ||
      (effectiveEngine === 'cloudflare-aura' && uid === `cf::${settings.cloudVoiceId}`)
    ) {
      patch.ttsEngine = 'free-cloud';
      patch.browserVoiceName = '';
      patch.cloudVoiceId = settings.accent === 'uk' ? 'google-uk' : 'google-us';
    }
    void onUpdate(patch);
  };

  const handleRestoreAllVoices = () => {
    void onUpdate({ hiddenVoices: [] });
  };

  const cycleAutoPlay = () => {
    const order = [1, 2, 3, 0];
    const next = order[(order.indexOf(settings.autoPlayCount) + 1) % order.length];
    void onUpdate({ autoPlayCount: next });
  };

  const cycleCorrectPlay = () => {
    const order = [1, 2, 0];
    const next = order[(order.indexOf(settings.correctPlayCount) + 1) % order.length];
    void onUpdate({ correctPlayCount: next });
  };

  const cycleSpeed = () => {
    const order = [0.75, 0.9, 1.0, 1.15, 1.25];
    const idx = order.findIndex((s) => Math.abs(s - settings.ttsSpeed) < 0.03);
    const next = order[(idx + 1) % order.length];
    void onUpdate({ ttsSpeed: next });
  };

  const cycleRevealErrors = () => {
    const order = [2, 3, 4, 5];
    const next = order[(order.indexOf(settings.revealAfterErrors) + 1) % order.length];
    void onUpdate({ revealAfterErrors: next });
  };

  // Global shortcut recorder attached to window so it never fails on blur, and blocks bare typing keys!
  useEffect(() => {
    if (!open || !recordingKeyFor) return undefined;
    const onCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRecordingKeyFor(null);
        return;
      }
      if (['Meta', 'Control', 'Shift', 'Alt'].includes(e.key)) return;
      const hasModifier = e.metaKey || e.ctrlKey || e.altKey;
      // Block bare printable single-character keys (e.g. 'a', ' ') so dictation typing is never broken
      if (!hasModifier && (e.key.length === 1 || e.key === ' ')) {
        return;
      }
      const parts: string[] = [];
      if (e.metaKey || e.ctrlKey) parts.push('Mod');
      if (e.altKey) parts.push('Alt');
      if (e.shiftKey) parts.push('Shift');
      const keyName = e.key.length === 1 ? e.key.toUpperCase() : e.key;
      parts.push(keyName);
      const spec = parts.join('+');
      void onUpdate({
        shortcuts: {
          ...settings.shortcuts,
          [recordingKeyFor]: spec,
        },
      });
      setRecordingKeyFor(null);
    };
    window.addEventListener('keydown', onCapture, true);
    return () => window.removeEventListener('keydown', onCapture, true);
  }, [open, recordingKeyFor, onUpdate, settings.shortcuts]);

  const handlePreviewVoice = async (
    previewId: string,
    engine: UnifiedVoiceEngine,
    voice: string,
    accent: 'us' | 'uk'
  ) => {
    setPreviewingVoiceId(previewId);
    if (engine === 'local-clone') {
      resetLocalTtsOfflineCooldown();
    }
    await playSpeechText(PREVIEW_SENTENCE, {
      accent,
      speed: settings.ttsSpeed,
      engineOverride: engine,
      voiceOverride: voice,
      forceProbe: engine === 'local-clone',
      onLoadingChange: (loading) => {
        setLoadingPreviewVoiceId(loading ? previewId : null);
      },
      onEnd: () => {
        setPreviewingVoiceId((cur) => (cur === previewId ? null : cur));
        setLoadingPreviewVoiceId((cur) => (cur === previewId ? null : cur));
        if (engine === 'local-clone') {
          void getAudioCacheStats().then(setCacheStats);
        }
      },
    });
  };

  const enenChain = normalizeEnenTtsChain(settings.enenTtsChain);

  const handleReorderEnenChain = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= enenChain.length || toIdx >= enenChain.length) {
      return;
    }
    const next: EnenTtsChainItem[] = enenChain.map((item) => ({ ...item }));
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    void onUpdate({ enenTtsChain: next });
  };

  const handleToggleEnenNode = (nodeId: EnenTtsNodeId) => {
    const next = enenChain.map((item) =>
      item.id === nodeId ? { ...item, enabled: !item.enabled } : { ...item }
    );
    void onUpdate({ enenTtsChain: next });
  };

  const handleRefreshR2Status = async () => {
    setSyncingR2Status(true);
    try {
      const st = await api.getEnenTtsStatus(true);
      setEnenStatus({
        loaded: true,
        r2Bound: st.r2Bound,
        r2TrackedBytes: st.r2TrackedBytes,
        r2ObjectCount: st.r2ObjectCount,
        r2LimitBytes: st.r2LimitBytes,
        remoteConfigured: st.remoteConfigured,
        remoteSource: st.remoteSource,
      });
    } catch {
      // ignore
    } finally {
      setSyncingR2Status(false);
    }
  };

  const handleSaveLocalTtsUrl = async () => {
    const cleanUrl = normalizeLocalTtsUrl(localTtsUrlDraft);
    setLocalTtsUrlDraft(cleanUrl);
    setSavingLocalTtsUrl(true);
    setLocalTtsSaveMsg(null);
    try {
      await onUpdate({ localTtsUrl: cleanUrl });
      resetLocalTtsOfflineCooldown();
      setLocalTtsSaveMsg('已保存本地地址');
    } catch (err) {
      setLocalTtsSaveMsg(err instanceof Error ? `保存失败：${err.message}` : '保存失败');
    } finally {
      setSavingLocalTtsUrl(false);
    }
  };

  const handleCheckLocalTts = async () => {
    const cleanUrl = normalizeLocalTtsUrl(localTtsUrlDraft);
    resetLocalTtsOfflineCooldown();
    setCheckingLocalTts(true);
    try {
      const res = await checkLocalTtsHealth(cleanUrl, 3000);
      setLocalTtsStatus({ checked: true, ...res });
    } finally {
      setCheckingLocalTts(false);
    }
  };

  const handleSaveRemoteTts = async () => {
    setSavingRemoteTts(true);
    setRemoteTtsSaveMsg(null);
    try {
      const cleanUrl = remoteTtsUrlDraft.trim().replace(/\/+$/, '');
      setRemoteTtsUrlDraft(cleanUrl);
      await onUpdate({
        enenRemoteTtsUrl: cleanUrl,
        enenRemoteTtsToken: remoteTtsTokenDraft,
      });
      setRemoteTtsSaveMsg('已保存远端配置（Token 仅写不回显）');
      void handleRefreshR2Status();
    } catch (err) {
      setRemoteTtsSaveMsg(err instanceof Error ? `保存失败：${err.message}` : '保存失败');
    } finally {
      setSavingRemoteTts(false);
    }
  };

  const handleTestRemoteTts = async () => {
    setTestingRemoteTts(true);
    try {
      const res = await api.testRemoteEnenTts({
        url: remoteTtsUrlDraft.trim(),
        token: remoteTtsTokenDraft,
      });
      setRemoteTtsStatus({
        checked: true,
        online: res.online,
        latencyMs: res.latencyMs,
        voices: res.voices || [],
        error: res.error,
      });
    } catch (err) {
      setRemoteTtsStatus({
        checked: true,
        online: false,
        voices: [],
        error: err instanceof Error ? err.message : '测试连接失败',
      });
    } finally {
      setTestingRemoteTts(false);
    }
  };

  const handleClearAudioCache = async () => {
    if (clearingCache) return;
    setClearingCache(true);
    try {
      await clearAudioCache();
      setCacheStats({ count: 0, totalBytes: 0 });
    } finally {
      setClearingCache(false);
    }
  };

  const resolveProviderDraft = (
    providerId: AIProviderId,
    configs: AIProviderConfigMap
  ): { apiKey: string; baseUrl: string; model: string } => {
    const saved = configs[providerId];
    const preset = aiPresets.find((p) => p.id === providerId);
    return {
      apiKey:
        providerId === 'builtin-free' || providerId === 'cloudflare-ai'
          ? ''
          : saved?.apiKey ?? '',
      baseUrl:
        providerId === 'custom'
          ? saved?.baseUrl ?? ''
          : saved?.baseUrl || preset?.baseUrl || '',
      model:
        providerId === 'custom'
          ? saved?.model ?? ''
          : saved?.model || preset?.models[0]?.id || '',
    };
  };

  const activeAiDraft = resolveProviderDraft(aiDraftProvider, aiDraftConfigs);
  const aiDraftBaseUrl = activeAiDraft.baseUrl;
  const aiDraftApiKey = activeAiDraft.apiKey;
  const aiDraftModel = activeAiDraft.model;

  const updateActiveAiDraft = (patch: Partial<AIProviderCredential>) => {
    setAiDraftConfigs((prev) => {
      const cur = resolveProviderDraft(aiDraftProvider, prev);
      return {
        ...prev,
        [aiDraftProvider]: {
          apiKey: patch.apiKey !== undefined ? patch.apiKey : cur.apiKey,
          baseUrl: patch.baseUrl !== undefined ? patch.baseUrl : cur.baseUrl,
          model: patch.model !== undefined ? patch.model : cur.model,
        },
      };
    });
    setSaveAiMessage(null);
  };

  // AI handlers (Save and Test are strictly separated; each provider keeps its own key/url/model!)
  const handleSelectAIProvider = (providerId: AIProviderId) => {
    setAiDraftProvider(providerId);
    setLiveModels([]);
    setTestResult(null);
    setSaveAiMessage(null);
  };

  const handleSaveAI = async () => {
    setSavingAI(true);
    setSaveAiMessage(null);
    try {
      const nextConfigs: AIProviderConfigMap = {
        ...aiDraftConfigs,
        [aiDraftProvider]: {
          apiKey: aiDraftApiKey,
          baseUrl: aiDraftBaseUrl,
          model: aiDraftModel,
        },
      };
      await onUpdate({
        aiProvider: aiDraftProvider,
        aiBaseUrl: aiDraftBaseUrl,
        aiApiKey: aiDraftApiKey,
        aiModel: aiDraftModel,
        aiProviderConfigs: nextConfigs,
      });
      const maskedDraftKey =
        aiDraftApiKey.trim() && !aiDraftApiKey.includes('••••')
          ? aiDraftApiKey.trim().length <= 6
            ? '••••••'
            : aiDraftApiKey.trim().length <= 12
              ? `${aiDraftApiKey.trim().slice(0, 2)}••••${aiDraftApiKey.trim().slice(-2)}`
              : `${aiDraftApiKey.trim().slice(0, 4)}••••${aiDraftApiKey.trim().slice(-4)}`
          : aiDraftApiKey;
      setAiDraftConfigs({
        ...nextConfigs,
        [aiDraftProvider]: {
          apiKey: maskedDraftKey,
          baseUrl: aiDraftBaseUrl,
          model: aiDraftModel,
        },
      });
      setSaveAiMessage('已保存 AI 配置（Key 已安全保存并仅显示掩码）');
    } catch (err) {
      setSaveAiMessage(err instanceof Error ? `保存失败：${err.message}` : '保存失败');
    } finally {
      setSavingAI(false);
    }
  };

  const handleFetchLiveModels = async () => {
    setFetchingModels(true);
    setTestResult(null);
    try {
      const res = await api.fetchAIModels({
        provider: aiDraftProvider,
        baseUrl: aiDraftBaseUrl,
        apiKey: aiDraftApiKey,
        model: aiDraftModel,
      });
      if (res.ok && res.models.length > 0) {
        setLiveModels(res.models);
        if (!res.models.some((m) => m.id === aiDraftModel)) {
          const picked = res.models[0].id;
          updateActiveAiDraft({ model: picked });
        }
        setTestResult({
          ok: true,
          message: `已拉取 ${res.models.length} 个可用模型（选好后请点「保存配置」生效）`,
        });
      } else {
        setTestResult({
          ok: false,
          message: res.error || '未拉取到可用模型列表',
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : '拉取模型失败',
      });
    } finally {
      setFetchingModels(false);
    }
  };

  const handleTestAI = async () => {
    setTestingAI(true);
    setTestResult(null);
    try {
      const res = await api.testAI({
        provider: aiDraftProvider,
        baseUrl: aiDraftBaseUrl,
        apiKey: aiDraftApiKey,
        model: aiDraftModel,
      });
      setTestResult(res);
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : '测试失败',
      });
    } finally {
      setTestingAI(false);
    }
  };

  const savedAiConfigMap = buildAiProviderConfigMap(settings);
  const allCompareProviderIds = new Set<AIProviderId>([
    aiDraftProvider,
    settings.aiProvider,
    ...(Object.keys(aiDraftConfigs) as AIProviderId[]),
    ...(Object.keys(savedAiConfigMap) as AIProviderId[]),
  ]);
  const hasUnsavedAiChanges =
    aiDraftProvider !== settings.aiProvider ||
    Array.from(allCompareProviderIds).some((pid) => {
      const draftC = resolveProviderDraft(pid, aiDraftConfigs);
      const savedC = resolveProviderDraft(pid, savedAiConfigMap);
      return (
        draftC.apiKey !== savedC.apiKey ||
        draftC.baseUrl !== savedC.baseUrl ||
        draftC.model !== savedC.model
      );
    });

  const combinedModelOptions =
    liveModels.length > 0 ? liveModels : currentPreset?.models || [];

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        left: `${vpBox.left}px`,
        top: `${vpBox.top}px`,
        width: `${vpBox.width}px`,
        height: `${vpBox.height}px`,
      }}
      className="z-[80] flex items-center justify-center bg-black/65 backdrop-blur-sm select-text px-3 sm:px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="w-full max-w-2xl max-h-full flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0c0f16] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-800/90 bg-[#0c0f16]/95 px-4 sm:px-6 py-3.5 sm:py-4 backdrop-blur-md">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              {subView !== 'grid' && (
                <button
                  onClick={() => {
                    setSubView('grid');
                    setRecordingKeyFor(null);
                  }}
                  aria-label="返回设置主页"
                  className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  ←<span className="hidden md:inline ml-1">返回</span>
                </button>
              )}
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                {subView === 'grid' && '系统设置'}
                {subView === 'voice' && '英/美发音声音列表（带编号与试听/移除）'}
                {subView === 'keyboard' && '键盘音效选择（选中后直接敲键盘试听）'}
                {subView === 'personalize' && '个性化输入样式'}
                {subView === 'shortcuts' && '自定义快捷键'}
                {subView === 'more' && '更多显示与动效开关'}
                {subView === 'ai' && 'AI 模型与自定义接口配置'}
              </h2>
            </div>
            {activeRoomLabel && (
              <div className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-md border border-cyan-400/25 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                <span className="truncate">当前Room模式: {activeRoomLabel}</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭系统设置"
            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {/* 3x4 Compact Settings Card Grid */}
          {subView === 'grid' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {/* 1. 显示风格 */}
              <button
                onClick={() => void onUpdate({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left hover:border-cyan-500/50 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <div className="flex w-full items-center justify-between">
                  {settings.theme === 'dark' ? (
                    <Moon className="h-4 w-4 text-cyan-400" />
                  ) : (
                    <Sun className="h-4 w-4 text-amber-400" />
                  )}
                  <span className="text-[11px] text-slate-500">点击切换</span>
                </div>
                <div>
                  <div className="text-xs text-slate-400">显示风格</div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    {settings.theme === 'dark' ? '深色模式' : '浅色模式'}
                  </div>
                </div>
              </button>

              {/* 2. 发音声音列表 (US/UK Only) */}
              <button
                onClick={() => setSubView('voice')}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-950/25 p-3 text-left hover:border-cyan-400 hover:bg-cyan-950/40 transition cursor-pointer"
              >
                <div className="flex w-full items-center justify-between">
                  <Volume2 className="h-4 w-4 text-cyan-400" />
                  <ChevronRight className="h-4 w-4 text-cyan-400" />
                </div>
                <div className="w-full min-w-0">
                  <div className="text-xs text-cyan-300/80">英/美发音声源</div>
                  <div className="mt-0.5 text-xs font-semibold text-white truncate">
                    {getVoiceSummaryLabel()}
                  </div>
                </div>
              </button>

              {/* 3. 键盘打字音效 (7 switches + live typing pad) */}
              <button
                onClick={() => setSubView('keyboard')}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3 text-left hover:border-emerald-400 hover:bg-emerald-950/40 transition cursor-pointer"
              >
                <div className="flex w-full items-center justify-between">
                  <Keyboard className="h-4 w-4 text-emerald-400" />
                  <ChevronRight className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="w-full min-w-0">
                  <div className="text-xs text-emerald-300/80">键盘音效（按键试听）</div>
                  <div className="mt-0.5 text-xs font-semibold text-white truncate">
                    {getSfxLabel(settings.typingSfx)}
                  </div>
                </div>
              </button>

              {/* 4. 自动播放次数 */}
              <button
                onClick={cycleAutoPlay}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left hover:border-cyan-500/50 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <RefreshCw className="h-4 w-4 text-sky-400" />
                <div>
                  <div className="text-xs text-slate-400">进题自动播放</div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    {settings.autoPlayCount === 0 ? '关闭' : `${settings.autoPlayCount} 次`}
                  </div>
                </div>
              </button>

              {/* 5. 答对播放次数 */}
              <button
                onClick={cycleCorrectPlay}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left hover:border-cyan-500/50 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <Check className="h-4 w-4 text-emerald-400" />
                <div>
                  <div className="text-xs text-slate-400">答对自动朗读</div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    {settings.correctPlayCount === 0 ? '关闭' : `${settings.correctPlayCount}X`}
                  </div>
                </div>
              </button>

              {/* 6. 播放语速 */}
              <button
                onClick={cycleSpeed}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left hover:border-cyan-500/50 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <Gauge className="h-4 w-4 text-violet-400" />
                <div>
                  <div className="text-xs text-slate-400">朗读语速</div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    {settings.ttsSpeed.toFixed(2)}x
                  </div>
                </div>
              </button>

              {/* 7. 缩写兼容 */}
              <button
                onClick={() => void onUpdate({ ignoreApostrophe: !settings.ignoreApostrophe })}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left hover:border-cyan-500/50 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <span className={`text-xs font-bold ${settings.ignoreApostrophe ? 'text-emerald-400' : 'text-slate-400'}`}>
                  {settings.ignoreApostrophe ? 'ON' : 'OFF'}
                </span>
                <div>
                  <div className="text-xs text-slate-400">忽略缩写撇号</div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    {settings.ignoreApostrophe ? "dont = Don't" : '严格匹配'}
                  </div>
                </div>
              </button>

              {/* 8. 错几次显示整句 */}
              <button
                onClick={cycleRevealErrors}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left hover:border-cyan-500/50 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-amber-400" />
                <div>
                  <div className="text-xs text-slate-400">错几次显整句</div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    连续 {settings.revealAfterErrors} 次
                  </div>
                </div>
              </button>

              {/* 9. 自动下一句 */}
              <button
                onClick={() => void onUpdate({ autoNext: !settings.autoNext })}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left hover:border-cyan-500/50 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <span className={`text-xs font-bold ${settings.autoNext ? 'text-cyan-400' : 'text-slate-500'}`}>
                  {settings.autoNext ? 'ON' : 'OFF'}
                </span>
                <div>
                  <div className="text-xs text-slate-400">答对自动下一句</div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    {settings.autoNext ? '已开启' : '手动按回车'}
                  </div>
                </div>
              </button>

              {/* 10. 个性化 */}
              <button
                onClick={() => setSubView('personalize')}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left hover:border-cyan-500/50 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <div className="flex w-full items-center justify-between">
                  <Palette className="h-4 w-4 text-pink-400" />
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                </div>
                <div className="w-full min-w-0">
                  <div className="text-xs text-slate-400">个性化</div>
                  <div className="mt-0.5 text-xs font-semibold text-white truncate">
                    {FONT_LABELS[settings.inputFont]} · {settings.inputFontSize}rem ·{' '}
                    {settings.inputStyle === 'underline' ? '横线' : '方框'}
                  </div>
                </div>
              </button>

              {/* 11. 自定义快捷键 */}
              <button
                onClick={() => setSubView('shortcuts')}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left hover:border-cyan-500/50 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <div className="flex w-full items-center justify-between">
                  <Keyboard className="h-4 w-4 text-cyan-400" />
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                </div>
                <div>
                  <div className="text-xs text-slate-400">自定义快捷键</div>
                  <div className="mt-0.5 text-sm font-semibold text-white">⌘+P / A / U</div>
                </div>
              </button>

              {/* 12. AI模型配置 */}
              <button
                onClick={() => setSubView('ai')}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-blue-500/40 bg-blue-950/30 p-3 text-left hover:border-blue-400 hover:bg-blue-950/50 transition cursor-pointer"
              >
                <div className="flex w-full items-center justify-between">
                  <Cpu className="h-4 w-4 text-blue-400" />
                  <ChevronRight className="h-4 w-4 text-blue-400" />
                </div>
                <div className="w-full min-w-0">
                  <div className="text-xs text-blue-300/80">AI 模型与接口</div>
                  <div className="mt-0.5 text-xs font-semibold text-white truncate">
                    {currentPreset?.name || '自定义接口'}
                  </div>
                </div>
              </button>

              {/* Extra row button */}
              <button
                onClick={() => setSubView('more')}
                className="col-span-2 sm:col-span-3 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-2.5 text-xs font-medium text-slate-300 hover:border-slate-700 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-slate-400" />
                  更多开关与挂机暂停提醒（{(settings.idleReminderEnabled ?? true) ? `${settings.idleReminderMinutes || 5} 分钟无操作暂停` : '挂机提醒已关闭'} / 烟花 / 音标）
                </span>
                <ChevronRight className="h-4 w-4 text-slate-500" />
              </button>
            </div>
          )}

          {/* ================= UNIFIED US/UK VOICE LIST (1 PRIMARY + 4 ROLE VOICES) ================= */}
          {subView === 'voice' && (
            <div className="space-y-4">
              {/* Filter Bar (Accent + Gender) + Speed Slider */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="flex items-center gap-1">
                    {(
                      [
                        ['all', `全部 (${voiceList.filter((v) => !hiddenSet.has(v.uid)).length})`],
                        ['us', '🇺🇸 美音'],
                        ['uk', '🇬🇧 英音'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setVoiceAccentFilter(id)}
                        className={`rounded-lg px-2.5 py-1.5 font-semibold transition cursor-pointer ${
                          voiceAccentFilter === id
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                            : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="h-4 w-px bg-slate-800 hidden sm:block" />
                  <div className="flex items-center gap-1">
                    {(
                      [
                        ['all', '全部性别'],
                        ['female', '♀ 女声'],
                        ['male', '♂ 男声'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setVoiceGenderFilter(id)}
                        className={`rounded-lg px-2.5 py-1.5 font-semibold transition cursor-pointer ${
                          voiceGenderFilter === id
                            ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                            : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 text-xs">
                  <span className="text-slate-400">语速</span>
                  <input
                    type="range"
                    min={0.65}
                    max={1.45}
                    step={0.05}
                    value={settings.ttsSpeed}
                    onChange={(e) => void onUpdate({ ttsSpeed: Number(e.target.value) })}
                    className="w-24 accent-cyan-400 cursor-pointer"
                  />
                  <span className="w-10 font-mono font-bold text-cyan-400">
                    {settings.ttsSpeed.toFixed(2)}x
                  </span>
                </div>
              </div>

              {/* 1 Primary Voice + 4 Accent × Gender Voices Summary */}
              {(() => {
                const primaryEntry = resolvePrimaryVoice(settings).entry;
                const usFemale = resolveDialogueVoice('us', 'female', settings).entry;
                const usMale = resolveDialogueVoice('us', 'male', settings).entry;
                const ukFemale = resolveDialogueVoice('uk', 'female', settings).entry;
                const ukMale = resolveDialogueVoice('uk', 'male', settings).entry;
                const fourSlots = [
                  { key: 'us-f', title: '🇺🇸 美式女声', acc: 'us' as const, entry: usFemale },
                  { key: 'us-m', title: '🇺🇸 美式男声', acc: 'us' as const, entry: usMale },
                  { key: 'uk-f', title: '🇬🇧 英式女声', acc: 'uk' as const, entry: ukFemale },
                  { key: 'uk-m', title: '🇬🇧 英式男声', acc: 'uk' as const, entry: ukMale },
                ];
                return (
                  <div className="space-y-2.5">
                    {/* Single Primary Voice Banner */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/50 bg-amber-500/10 px-4 py-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-amber-300">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          <span>主音源（唯一 · 单词 / 句子 / 文章等大部分场景默认使用）</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-extrabold text-white">
                          <span className="truncate">
                            {primaryEntry ? `${primaryEntry.code} · ${primaryEntry.name}` : '自动匹配最佳声源'}
                          </span>
                          {primaryEntry && (
                            <span className="rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                              {primaryEntry.accentLabel} · {primaryEntry.genderLabel}
                            </span>
                          )}
                        </div>
                      </div>
                      {primaryEntry && (
                        <button
                          type="button"
                          onClick={() =>
                            void handlePreviewVoice(
                              primaryEntry.uid,
                              primaryEntry.engine,
                              primaryEntry.voiceId,
                              primaryEntry.accent
                            )
                          }
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          试听
                        </button>
                      )}
                    </div>

                    {/* 4-Slot Accent × Gender Grid (US F/M + UK F/M) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {fourSlots.map((slot) => (
                        <div
                          key={slot.key}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-400">{slot.title}</div>
                            <div className="mt-0.5 truncate text-xs font-extrabold text-white">
                              {slot.entry ? `${slot.entry.code} · ${slot.entry.name}` : '自动匹配'}
                            </div>
                          </div>
                          {slot.entry && (
                            <button
                              type="button"
                              onClick={() =>
                                void handlePreviewVoice(
                                  slot.entry!.uid,
                                  slot.entry!.engine,
                                  slot.entry!.voiceId,
                                  slot.acc
                                )
                              }
                              className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-2 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
                            >
                              <Play className="h-3 w-3 fill-current" />
                              试听
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Strict Voice Mode / Fallback Switch (Default OFF: strictly honors chosen voice!) */}
              <div
                className={`rounded-xl border px-4 py-3 transition ${
                  settings.ttsAllowFallback
                    ? 'border-amber-500/40 bg-amber-950/20'
                    : 'border-cyan-500/35 bg-cyan-950/20'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-white">
                      <ShieldAlert
                        className={`h-4 w-4 ${
                          settings.ttsAllowFallback ? 'text-amber-400' : 'text-cyan-400'
                        }`}
                      />
                      <span>允许兜底音源切换</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          settings.ttsAllowFallback
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                            : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                        }`}
                      >
                        {settings.ttsAllowFallback ? '已开启 · 异常时切换并弹窗提示' : '已关闭（默认）· 严格仅用当前设定音源'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                      {settings.ttsAllowFallback
                        ? '当前允许在设定音源请求报错或超时后自动改用浏览器/备用声源，每次切换都会在底部弹窗明确告知。'
                        : '严格模式：无论加载慢还是报错，都绝不偷偷切换成其他声源；若最终失败会在页面底部弹出明确错误原因。'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(settings.ttsAllowFallback)}
                    onClick={() => void onUpdate({ ttsAllowFallback: !settings.ttsAllowFallback })}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      settings.ttsAllowFallback
                        ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50 hover:bg-amber-500/35'
                        : 'bg-slate-900 text-slate-300 border border-slate-700 hover:border-cyan-400/50'
                    }`}
                  >
                    {settings.ttsAllowFallback ? '已开启' : '已关闭'}
                  </button>
                </div>
              </div>

              {/* Ordered ENEN TTS Execution Chain (Drag-to-Reorder + Toggle + R2 Quota + Remote/Local Setup) */}
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/15 px-4 py-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-white">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          localTtsStatus.online || remoteTtsStatus.online || enenStatus.r2Bound
                            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                            : 'bg-slate-500'
                        }`}
                      />
                      <span>ENEN 声源执行链路（按顺序依次尝试 · 支持拖动排序）</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      每次播放先查浏览器 SHA-256 缓存（0ms），未命中则严格按以下顺序执行；拖动左侧把手或点 ↑↓ 即可调整优先级。
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-1 text-slate-300">
                      {enenStatus.r2Bound ? (
                        <>
                          R2：
                          <strong className="text-emerald-300">
                            {(enenStatus.r2TrackedBytes / 1024 / 1024).toFixed(2)} MB
                          </strong>{' '}
                          / 9.50 GB ({enenStatus.r2ObjectCount} 条)
                        </>
                      ) : (
                        'R2 缓存：未绑定'
                      )}
                    </span>
                    <button
                      type="button"
                      disabled={syncingR2Status}
                      onClick={() => void handleRefreshR2Status()}
                      title="刷新 R2 实时容量统计"
                      className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-emerald-400/50 hover:text-emerald-300 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${syncingR2Status ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Draggable Chain List */}
                <div className="space-y-1.5" data-testid="enen-tts-chain-list">
                  {enenChain.map((node, idx) => {
                    const meta =
                      node.id === 'r2'
                        ? {
                            title: 'Cloudflare R2 云端缓存',
                            badge: enenStatus.r2Bound ? '已绑定' : '未绑定',
                            badgeOk: enenStatus.r2Bound,
                            desc: '手机/电脑共享已读句子，命中 50ms 秒播；写入严格封顶 9.5 GB（预留 0.5 GB 防超额）',
                            icon: Cloud,
                          }
                        : node.id === 'remote'
                          ? {
                              title: '远端 ENEN TTS（Colab / 云端隧道）',
                              badge: remoteTtsStatus.checked
                                ? remoteTtsStatus.online
                                  ? `在线${remoteTtsStatus.latencyMs ? ` · ${remoteTtsStatus.latencyMs}ms` : ''}`
                                  : '连接失败'
                                : enenStatus.remoteConfigured || remoteTtsUrlDraft.trim()
                                  ? '已填地址'
                                  : '未配置',
                              badgeOk:
                                remoteTtsStatus.online ||
                                (!remoteTtsStatus.checked &&
                                  Boolean(enenStatus.remoteConfigured || remoteTtsUrlDraft.trim())),
                              desc: '手机/外网未命中 R2 时调用，合成后自动回写 R2，下次关闭 Colab 也能免费听',
                              icon: Globe,
                            }
                          : {
                              title: '本地 Mac ENEN TTS（Apple Silicon MLX）',
                              badge: checkingLocalTts
                                ? '检测中...'
                                : localTtsStatus.online
                                  ? `在线${localTtsStatus.latencyMs ? ` · ${localTtsStatus.latencyMs}ms` : ''}`
                                  : '未启动',
                              badgeOk: localTtsStatus.online,
                              desc: '直连本机 127.0.0.1:8765 实时合成；若上方已开启 R2，会自动同步备份到云端',
                              icon: Laptop,
                            };
                    const NodeIcon = meta.icon;
                    const isDragged = draggedNodeId === node.id;
                    const isDragOver = dragOverNodeId === node.id && draggedNodeId !== node.id;

                    return (
                      <div
                        key={node.id}
                        draggable
                        data-chain-node={node.id}
                        onDragStart={(e) => {
                          setDraggedNodeId(node.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', node.id);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverNodeId !== node.id) setDragOverNodeId(node.id);
                        }}
                        onDragLeave={() => {
                          if (dragOverNodeId === node.id) setDragOverNodeId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const fromId = (draggedNodeId || e.dataTransfer.getData('text/plain')) as EnenTtsNodeId;
                          const fromIdx = enenChain.findIndex((item) => item.id === fromId);
                          if (fromIdx !== -1 && fromIdx !== idx) {
                            handleReorderEnenChain(fromIdx, idx);
                          }
                          setDraggedNodeId(null);
                          setDragOverNodeId(null);
                        }}
                        onDragEnd={() => {
                          setDraggedNodeId(null);
                          setDragOverNodeId(null);
                        }}
                        className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition select-none ${
                          isDragOver
                            ? 'border-cyan-400 border-dashed bg-cyan-500/15'
                            : node.enabled
                              ? 'border-slate-700/90 bg-slate-900/80 hover:border-emerald-400/40'
                              : 'border-slate-800/80 bg-slate-950/60 opacity-60'
                        } ${isDragged ? 'opacity-40 scale-[0.99]' : ''}`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            title="按住拖动排序"
                            className="shrink-0 cursor-grab active:cursor-grabbing text-slate-500 hover:text-slate-200"
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>
                          <span className="shrink-0 rounded-md bg-emerald-500/20 border border-emerald-400/35 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-emerald-300">
                            #{idx + 1}
                          </span>
                          <NodeIcon className="h-4 w-4 shrink-0 text-cyan-300" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-white">{meta.title}</span>
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                  meta.badgeOk
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                                }`}
                              >
                                {meta.badge}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                              {meta.desc}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            title="上移优先级"
                            onClick={() => handleReorderEnenChain(idx, idx - 1)}
                            className="rounded-lg border border-slate-700 bg-slate-950 p-1 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === enenChain.length - 1}
                            title="下移优先级"
                            onClick={() => handleReorderEnenChain(idx, idx + 1)}
                            className="rounded-lg border border-slate-700 bg-slate-950 p-1 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleEnenNode(node.id)}
                            className={`ml-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                              node.enabled
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                : 'bg-slate-800 text-slate-400 border border-slate-700'
                            }`}
                          >
                            {node.enabled ? '已开启' : '已关闭'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Remote Colab / Cloud Tunnel ENEN TTS Config (Save & Test Separated) */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-200">
                    <span className="flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-cyan-400" />
                      远端 ENEN TTS 地址（Colab / 云端隧道）
                    </span>
                    {remoteTtsStatus.checked && (
                      <span
                        className={`text-[11px] font-semibold ${
                          remoteTtsStatus.online ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {remoteTtsStatus.online
                          ? `连接正常${remoteTtsStatus.latencyMs ? ` (${remoteTtsStatus.latencyMs}ms)` : ''}`
                          : remoteTtsStatus.error || '连接失败'}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={remoteTtsUrlDraft}
                      onChange={(e) => {
                        setRemoteTtsUrlDraft(e.target.value);
                        setRemoteTtsSaveMsg(null);
                      }}
                      placeholder="https://xxxx.trycloudflare.com（可选）"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type={remoteTtsTokenDraft.includes('••••') ? 'text' : 'password'}
                        value={remoteTtsTokenDraft}
                        onFocus={(e) => {
                          if (e.target.value.includes('••••')) e.currentTarget.select();
                        }}
                        onChange={(e) => {
                          setRemoteTtsTokenDraft(e.target.value);
                          setRemoteTtsSaveMsg(null);
                        }}
                        placeholder="Bearer Token（可选 · 加密保存仅显掩码）"
                        className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                      />
                      {remoteTtsTokenDraft && (
                        <button
                          type="button"
                          onClick={() => {
                            setRemoteTtsTokenDraft('');
                            setRemoteTtsSaveMsg(null);
                          }}
                          className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-400 hover:border-rose-400/50 hover:text-rose-300 cursor-pointer"
                        >
                          清除
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingRemoteTts}
                      onClick={() => void handleSaveRemoteTts()}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer disabled:opacity-50"
                    >
                      {savingRemoteTts && <Loader2 className="h-3 w-3 animate-spin" />}
                      保存远端配置
                    </button>
                    <button
                      type="button"
                      disabled={testingRemoteTts}
                      onClick={() => void handleTestRemoteTts()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-cyan-400/50 cursor-pointer disabled:opacity-50"
                    >
                      {testingRemoteTts ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3 w-3" />
                      )}
                      测试远端连接
                    </button>
                    {remoteTtsSaveMsg && (
                      <span
                        className={`text-[11px] font-medium ${
                          remoteTtsSaveMsg.startsWith('保存失败') ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {remoteTtsSaveMsg}
                      </span>
                    )}
                  </div>
                </div>

                {/* Local Mac ENEN TTS Config (Save & Test Separated) + Browser SHA-256 Cache */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                      <Laptop className="h-3.5 w-3.5 text-emerald-400" />
                      本地 Mac ENEN TTS 地址
                    </span>
                    <div className="flex items-center gap-2 text-[11px] text-slate-300">
                      <span>
                        浏览器缓存：<strong className="text-emerald-300">{cacheStats.count}</strong> 条
                        {cacheStats.totalBytes > 0
                          ? ` (${(cacheStats.totalBytes / 1024 / 1024).toFixed(2)} MB)`
                          : ''}
                      </span>
                      {cacheStats.count > 0 && (
                        <button
                          type="button"
                          disabled={clearingCache}
                          onClick={() => void handleClearAudioCache()}
                          className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-rose-400/60 hover:text-rose-300 cursor-pointer disabled:opacity-50"
                        >
                          {clearingCache ? '清空中...' : '清空缓存'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={localTtsUrlDraft}
                      onChange={(e) => {
                        setLocalTtsUrlDraft(e.target.value);
                        setLocalTtsSaveMsg(null);
                      }}
                      placeholder="http://127.0.0.1:8765"
                      className="flex-1 min-w-[180px] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-emerald-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={savingLocalTtsUrl}
                      onClick={() => void handleSaveLocalTtsUrl()}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer disabled:opacity-50"
                    >
                      {savingLocalTtsUrl && <Loader2 className="h-3 w-3 animate-spin" />}
                      保存本地地址
                    </button>
                    <button
                      type="button"
                      disabled={checkingLocalTts}
                      onClick={() => void handleCheckLocalTts()}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50"
                    >
                      {checkingLocalTts ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      检测连接
                    </button>
                  </div>
                  {localTtsSaveMsg && (
                    <div
                      className={`text-[11px] font-medium ${
                        localTtsSaveMsg.startsWith('保存失败') ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {localTtsSaveMsg}
                    </div>
                  )}
                </div>

                {/* Built-in Local & Remote Setup Guide */}
                <div className="rounded-xl border border-slate-800/90 bg-slate-950/50">
                  <button
                    type="button"
                    onClick={() => setShowEnenGuide((v) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
                      ENEN 本地 Mac / Colab 远端接入与使用说明
                    </span>
                    <ChevronRight
                      className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                        showEnenGuide ? 'rotate-90' : ''
                      }`}
                    />
                  </button>
                  {showEnenGuide && (
                    <div className="border-t border-slate-800/80 px-3 py-2.5 text-[11px] text-slate-400 space-y-2 leading-relaxed">
                      <div>
                        <strong className="text-emerald-300">1. 本地 Mac 接入（开发/在家电脑学习）：</strong>
                        在项目根目录运行{' '}
                        <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                          npm run tts:local
                        </code>
                        （可通过 <code className="font-mono text-[10px] text-slate-300">VOICE_TTS_DIR</code> 指定{' '}
                        <code className="font-mono text-[10px] text-slate-300">voiceTTS</code> 路径），默认监听{' '}
                        <code className="font-mono text-[10px] text-slate-300">http://127.0.0.1:8765</code>
                        。点击「检测连接」变绿后即可使用；若同时开启了 R2 节点，本地读过的句子会自动缓存到 Cloudflare R2 供手机免开机秒播。
                      </div>
                      <div>
                        <strong className="text-cyan-300">2. 手机 / 外网免费接入（Google Colab / 云端隧道）：</strong>
                        在 Colab GPU 或任意云主机启动兼容{' '}
                        <code className="font-mono text-[10px] text-slate-300">GET /health</code> +{' '}
                        <code className="font-mono text-[10px] text-slate-300">POST /v1/audio/speech</code>（或{' '}
                        <code className="font-mono text-[10px] text-slate-300">/api/synthesize</code>）的 ENEN TTS
                        服务并开启 HTTPS 公网隧道，填入上方「远端 ENEN TTS 地址」与可选 Bearer Token，点「保存远端配置」→「测试远端连接」。
                      </div>
                      <div>
                        <strong className="text-amber-300">3. 懒缓存与 9.5 GB 安全红线：</strong>
                        读一句存一句（不批量预生成），首次合成约 0.5–3 秒，之后同一句在任意设备均从浏览器缓存（0ms）或
                        Cloudflare R2（~50ms）秒播；当 R2 累计容量逼近 9.5 GB 时会自动拦截新写入，绝不触发付费超额。
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="text-[11px] text-slate-400 px-1 leading-relaxed">
                <strong className="text-amber-300">主音源</strong>只能选 1 个（可独立从任意声音中挑选，用于单词、句子、单人文章等场景）；
                <strong className="text-cyan-300">4 个角色音源</strong>（美男 / 美女 / 英男 / 英女）用于双人对话区分男女声线。
              </div>

              {/* Unified Voice List */}
              <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
                {visibleVoices.map((v) => {
                  const primaryUid = resolvePrimaryVoice(settings).entry?.uid;
                  const usFemaleUid = resolveDialogueVoice('us', 'female', settings).entry?.uid;
                  const usMaleUid = resolveDialogueVoice('us', 'male', settings).entry?.uid;
                  const ukFemaleUid = resolveDialogueVoice('uk', 'female', settings).entry?.uid;
                  const ukMaleUid = resolveDialogueVoice('uk', 'male', settings).entry?.uid;

                  const isPrimary = primaryUid === v.uid;
                  const isSlotSelected =
                    (v.accent === 'us' && v.gender === 'female' && usFemaleUid === v.uid) ||
                    (v.accent === 'us' && v.gender === 'male' && usMaleUid === v.uid) ||
                    (v.accent === 'uk' && v.gender === 'female' && ukFemaleUid === v.uid) ||
                    (v.accent === 'uk' && v.gender === 'male' && ukMaleUid === v.uid);

                  const slotShortLabel =
                    v.accent === 'us'
                      ? v.gender === 'male'
                        ? '美男'
                        : '美女'
                      : v.gender === 'male'
                        ? '英男'
                        : '英女';

                  const tagStyle =
                    v.qualityTag === '1:1 克隆'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                      : v.qualityTag === '高清云音'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/35'
                        : v.qualityTag === '高清'
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                          : v.qualityTag === '推荐'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : v.qualityTag === 'CF 神经音'
                              ? 'bg-violet-500/20 text-violet-300 border-violet-500/30'
                              : 'bg-slate-800 text-slate-400 border-slate-700';

                  const assignPrimary = () => {
                    void onUpdate({
                      primaryVoice: v.uid,
                      accent: v.accent,
                      ...(v.engine === 'local-clone'
                        ? { ttsEngine: 'local-clone' as const, cloudVoiceId: v.voiceId }
                        : v.engine === 'browser'
                          ? { ttsEngine: 'browser' as const, browserVoiceName: v.voiceId }
                          : v.engine === 'free-cloud'
                            ? { ttsEngine: 'free-cloud' as const, cloudVoiceId: v.voiceId }
                            : { ttsEngine: 'cloudflare-aura' as const, cloudVoiceId: v.voiceId }),
                    });
                  };

                  const assignDialogueSlot = () => {
                    if (v.accent === 'us' && v.gender === 'female') {
                      void onUpdate({ preferredUsFemaleVoice: v.uid, preferredUsVoice: v.uid });
                    } else if (v.accent === 'us' && v.gender === 'male') {
                      void onUpdate({ preferredUsMaleVoice: v.uid });
                    } else if (v.accent === 'uk' && v.gender === 'female') {
                      void onUpdate({ preferredUkFemaleVoice: v.uid, preferredUkVoice: v.uid });
                    } else {
                      void onUpdate({ preferredUkMaleVoice: v.uid });
                    }
                  };

                  return (
                    <div
                      key={v.uid}
                      className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                        isPrimary
                          ? 'border-amber-400/75 bg-amber-500/10'
                          : isSlotSelected
                            ? 'border-cyan-400/60 bg-cyan-500/8'
                            : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`shrink-0 rounded-lg border px-2 py-1 font-mono text-xs font-extrabold ${
                            isPrimary
                              ? 'border-amber-400 bg-amber-400 text-slate-950'
                              : isSlotSelected
                                ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                                : 'border-slate-700 bg-slate-950 text-cyan-300'
                          }`}
                        >
                          {v.code}
                        </span>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-white">{v.name}</span>
                            <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200">
                              {v.accentLabel}
                            </span>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                v.gender === 'male'
                                  ? 'bg-sky-500/20 text-sky-300'
                                  : 'bg-pink-500/20 text-pink-300'
                              }`}
                            >
                              {v.gender === 'male' ? '♂ 男声' : '♀ 女声'}
                            </span>
                            <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${tagStyle}`}>
                              {v.qualityTag}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-400">
                            {v.sourceNote}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={assignPrimary}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                            isPrimary
                              ? 'border-amber-400 bg-amber-400 text-slate-950'
                              : 'border-slate-700 bg-slate-950 text-amber-300 hover:border-amber-400/60 hover:bg-amber-500/15'
                          }`}
                        >
                          <Star className={`h-3 w-3 ${isPrimary ? 'fill-current' : ''}`} />
                          {isPrimary ? '主音源' : '设为主音源'}
                        </button>

                        <button
                          type="button"
                          onClick={assignDialogueSlot}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                            isSlotSelected
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                              : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300'
                          }`}
                        >
                          {isSlotSelected && <Check className="h-3 w-3" />}
                          {isSlotSelected ? `已选${slotShortLabel}` : `设为${slotShortLabel}`}
                        </button>

                        <button
                          type="button"
                          onClick={() => void handlePreviewVoice(v.uid, v.engine, v.voiceId, v.accent)}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 py-1.5 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
                        >
                          {loadingPreviewVoiceId === v.uid ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Play className="h-3 w-3 fill-current" />
                          )}
                          {loadingPreviewVoiceId === v.uid
                            ? '合成中'
                            : previewingVoiceId === v.uid
                              ? '播放中'
                              : '试听'}
                        </button>

                        <button
                          type="button"
                          title={`移除 ${v.code} ${v.name}`}
                          onClick={() => handleHideVoice(v.uid)}
                          className="rounded-lg border border-slate-800 bg-slate-950 p-1.5 text-slate-500 hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-400 transition cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeHiddenUids.length > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2 text-xs text-slate-400">
                  <span>已移除 {activeHiddenUids.length} 个不喜欢的声源</span>
                  <button
                    type="button"
                    onClick={handleRestoreAllVoices}
                    className="inline-flex items-center gap-1 font-semibold text-cyan-400 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    恢复全部声源
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ================= 7-PROFILE KEYBOARD SFX + LIVE PHYSICAL KEYBOARD TEST ================= */}
          {subView === 'keyboard' && (
            <div className="space-y-4">
              {/* Live Interactive Physical Keyboard Test Box */}
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <Keyboard className="h-4 w-4" />
                    实时按键试听区（当前：{getSfxLabel(settings.typingSfx)}）
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-400">音量</span>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={settings.sfxVolume}
                      onChange={(e) => void onUpdate({ sfxVolume: Number(e.target.value) })}
                      className="w-24 accent-emerald-400 cursor-pointer"
                    />
                    <span className="w-9 font-mono font-bold text-emerald-400">
                      {Math.round(settings.sfxVolume * 100)}%
                    </span>
                  </div>
                </div>

                <input
                  type="text"
                  value={testTypingText}
                  onChange={(e) => setTestTypingText(e.target.value)}
                  placeholder="选中下方任意轴体后，直接按键盘任意字母、空格或回车即可实时试听音效..."
                  className="w-full rounded-xl border border-emerald-500/30 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />

                {recentKeys.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] text-slate-400">实时按键：</span>
                    {recentKeys.map((k, i) => (
                      <kbd
                        key={`${k}-${i}`}
                        className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold transition ${
                          i === recentKeys.length - 1
                            ? 'border-emerald-400 bg-emerald-400/20 text-emerald-200 scale-105'
                            : 'border-slate-700 bg-slate-900 text-slate-400'
                        }`}
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                )}
              </div>

              {/* Upgraded Real-Recorded & Soft-Tech Switch Cards (Single-Click 1x Preview) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {KEYBOARD_SFX_PROFILES.map((prof) => {
                  const active = activeSfxNorm === prof.id;
                  return (
                    <div
                      key={prof.id}
                      onClick={() => {
                        void onUpdate({ typingSfx: prof.id });
                        if (prof.id !== 'off') {
                          soundEngine.previewSingle(prof.id, settings.sfxVolume);
                        }
                      }}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition cursor-pointer ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/12'
                          : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{prof.name}</span>
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            {prof.tag}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">{prof.desc}</p>
                      </div>
                      {prof.id !== 'off' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void onUpdate({ typingSfx: prof.id });
                            soundEngine.previewSingle(prof.id, settings.sfxVolume);
                          }}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          试听
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Personalization Sub-view */}
          {subView === 'personalize' && (
            <div className="space-y-5">
              <div>
                <label className="text-xs font-semibold text-slate-400">输入框字体</label>
                <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(['default', 'modern', 'rounded', 'classic'] as const).map((font) => (
                    <button
                      key={font}
                      onClick={() => void onUpdate({ inputFont: font })}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition cursor-pointer font-input-${font} ${
                        settings.inputFont === font
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {FONT_LABELS[font]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                  <span>字号大小</span>
                  <span className="font-mono text-cyan-400">{settings.inputFontSize.toFixed(1)} rem</span>
                </div>
                <input
                  type="range"
                  min={1.6}
                  max={3.2}
                  step={0.2}
                  value={settings.inputFontSize}
                  onChange={(e) => void onUpdate({ inputFontSize: Number(e.target.value) })}
                  className="mt-2 w-full accent-cyan-400 cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                  <span>小</span>
                  <span>中</span>
                  <span>大</span>
                  <span>超大</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400">输入框样式</label>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <button
                    onClick={() => void onUpdate({ inputStyle: 'underline' })}
                    className={`rounded-xl border p-3.5 text-center transition cursor-pointer ${
                      settings.inputStyle === 'underline'
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-slate-900/60 text-slate-300'
                    }`}
                  >
                    <div className="mx-auto w-24 border-b-2 border-current pb-1 text-base font-semibold">
                      towel
                    </div>
                    <div className="mt-2 text-xs">极简横线（经典）</div>
                  </button>
                  <button
                    onClick={() => void onUpdate({ inputStyle: 'box' })}
                    className={`rounded-xl border p-3.5 text-center transition cursor-pointer ${
                      settings.inputStyle === 'box'
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-slate-900/60 text-slate-300'
                    }`}
                  >
                    <div className="mx-auto w-24 rounded-lg border border-current/50 bg-black/40 py-0.5 text-base font-semibold">
                      towel
                    </div>
                    <div className="mt-2 text-xs">暗黑方框</div>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-black/70 p-6 text-center">
                <div className="text-xs text-slate-500 mb-2">实时预览效果</div>
                <span
                  className={`inline-block font-semibold text-white font-input-${settings.inputFont} ${
                    settings.inputStyle === 'underline'
                      ? 'border-b-2 border-cyan-400 px-3 pb-1'
                      : 'rounded-xl border border-slate-700 bg-[#0d0d12] px-5 py-1.5'
                  }`}
                  style={{ fontSize: `${settings.inputFontSize}rem` }}
                >
                  Hello
                </span>
              </div>
            </div>
          )}

          {/* Shortcuts Sub-view */}
          {subView === 'shortcuts' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                点击右侧按键槽后，直接按下新的组合键即可修改（已自动拦截浏览器打印/全选默认行为）。
              </p>
              {(
                [
                  ['playAudio', '播放句子语音'],
                  ['showAnswer', '显示/隐藏答案提示'],
                  ['favorite', '收藏/取消收藏当前句子'],
                  ['prev', '切换上一句'],
                  ['next', '切换下一句'],
                ] as Array<[keyof AppSettingsData['shortcuts'], string]>
              ).map(([key, label]) => {
                const isRec = recordingKeyFor === key;
                const tokens = formatShortcutLabel(settings.shortcuts[key]);
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3"
                  >
                    <span className="text-sm font-medium text-slate-200">{label}</span>
                    <button
                      onClick={() => setRecordingKeyFor(isRec ? null : key)}
                      className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        isRec
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 animate-pulse'
                          : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      {isRec ? (
                        '请按下快捷键...'
                      ) : (
                        tokens.map((t, i) => (
                          <React.Fragment key={i}>
                            {i > 0 && <span className="text-slate-500">+</span>}
                            <kbd className="rounded bg-slate-950 px-1.5 py-0.5 font-mono text-[11px]">{t}</kbd>
                          </React.Fragment>
                        ))
                      )}
                    </button>
                  </div>
                );
              })}

              <button
                onClick={() =>
                  void onUpdate({
                    shortcuts: {
                      playAudio: 'Mod+P',
                      showAnswer: 'Mod+A',
                      favorite: 'Mod+U',
                      prev: 'Mod+ArrowLeft',
                      next: 'Mod+ArrowRight',
                    },
                  })
                }
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                恢复默认快捷键
              </button>
            </div>
          )}

          {/* AI Provider & Live Model Fetcher */}
          {subView === 'ai' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-blue-500/30 bg-blue-950/25 p-3.5 text-xs text-blue-200/90 leading-relaxed">
                支持一键切换多种<strong>免费 AI 模型</strong>或接入<strong>自定义 OpenAI 兼容接口</strong>，可用于「多课节建课」和「课节一键 AI 扩充至 100 句」。
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {aiPresets.map((preset) => {
                  const active = aiDraftProvider === preset.id;
                  const hasSavedKey =
                    preset.requiresKey && Boolean((aiDraftConfigs[preset.id]?.apiKey || '').trim());
                  return (
                    <button
                      key={preset.id}
                      onClick={() => handleSelectAIProvider(preset.id)}
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/12'
                          : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{preset.name}</span>
                        <div className="flex shrink-0 items-center gap-1">
                          {hasSavedKey && (
                            <span className="rounded-full bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                              已填 Key
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              preset.isFree
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-violet-500/20 text-violet-300'
                            }`}
                          >
                            {preset.badge}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{preset.hint}</p>
                    </button>
                  );
                })}
              </div>

              {currentPreset && currentPreset.id !== 'builtin-free' && (
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                  {currentPreset.id === 'custom' && (
                    <div>
                      <label className="text-xs font-medium text-slate-400">
                        API Base URL（OpenAI 兼容地址）
                      </label>
                      <input
                        type="text"
                        value={aiDraftBaseUrl}
                        onChange={(e) => {
                          updateActiveAiDraft({ baseUrl: e.target.value });
                        }}
                        placeholder="例如 https://api.deepseek.com/v1 或 http://localhost:11434/v1"
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                  )}

                  {currentPreset.requiresKey && (
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                          <span>API Key（仅用于 {currentPreset.name}，各服务商独立存储）</span>
                          {aiDraftApiKey.includes('••••') && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                              <Lock className="h-2.5 w-2.5" />
                              {settings.secretMeta?.encryptionActive ? 'AES-256 已加密保存' : '已安全保存（仅显掩码）'}
                            </span>
                          )}
                        </label>
                        {currentPreset.keyUrl && (
                          <a
                            href={currentPreset.keyUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-cyan-400 hover:underline shrink-0"
                          >
                            免费申请 Key →
                          </a>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          type={aiDraftApiKey.includes('••••') ? 'text' : 'password'}
                          value={aiDraftApiKey}
                          onFocus={(e) => {
                            if (e.target.value.includes('••••')) e.currentTarget.select();
                          }}
                          onChange={(e) => {
                            updateActiveAiDraft({ apiKey: e.target.value });
                          }}
                          placeholder={`粘贴 ${currentPreset.name} 专属 API Key（点击下方保存配置生效）`}
                          className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none font-mono"
                        />
                        {aiDraftApiKey && (
                          <button
                            type="button"
                            onClick={() => updateActiveAiDraft({ apiKey: '' })}
                            className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-slate-300 hover:border-rose-400/50 hover:text-rose-300 cursor-pointer"
                          >
                            清除 Key
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-400">
                        模型选择 {liveModels.length > 0 ? `（已实时拉取 ${liveModels.length} 个在线模型）` : ''}
                      </label>
                      {currentPreset.id !== 'cloudflare-ai' && (
                        <button
                          type="button"
                          onClick={() => void handleFetchLiveModels()}
                          disabled={fetchingModels}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50 cursor-pointer"
                        >
                          {fetchingModels ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Download className="h-3 w-3" />
                          )}
                          拉取账号可用模型
                        </button>
                      )}
                    </div>

                    {combinedModelOptions.length > 0 && (
                      <select
                        value={combinedModelOptions.some((m) => m.id === aiDraftModel) ? aiDraftModel : '__manual__'}
                        onChange={(e) => {
                          if (e.target.value !== '__manual__') {
                            updateActiveAiDraft({ model: e.target.value });
                          }
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                      >
                        {combinedModelOptions.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                        {!combinedModelOptions.some((m) => m.id === aiDraftModel) && (
                          <option value="__manual__">手动输入：{aiDraftModel || '(空)'}</option>
                        )}
                      </select>
                    )}

                    <input
                      type="text"
                      value={aiDraftModel}
                      onChange={(e) => {
                        updateActiveAiDraft({ model: e.target.value });
                      }}
                      placeholder="也可直接手动输入任意模型 ID（如 openai/gpt-oss-20b）"
                      className="w-full rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 font-mono text-xs text-slate-300 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleSaveAI()}
                  disabled={savingAI}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 transition cursor-pointer"
                >
                  {savingAI && <Loader2 className="h-4 w-4 animate-spin" />}
                  保存配置
                </button>
                <button
                  type="button"
                  onClick={() => void handleTestAI()}
                  disabled={testingAI}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-cyan-400/60 hover:text-white disabled:opacity-60 transition cursor-pointer"
                >
                  {testingAI && <Loader2 className="h-4 w-4 animate-spin" />}
                  测试连接
                </button>
                {hasUnsavedAiChanges && !saveAiMessage && (
                  <span className="text-xs font-medium text-amber-400">有未保存的更改</span>
                )}
                {saveAiMessage && (
                  <span
                    className={`text-xs font-medium ${
                      saveAiMessage.startsWith('保存失败') ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {saveAiMessage}
                  </span>
                )}
                {testResult && (
                  <span
                    className={`text-xs font-medium leading-relaxed ${
                      testResult.ok ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {testResult.message}
                    {testResult.latencyMs ? ` (${testResult.latencyMs}ms)` : ''}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* More Display & Idle Reminder Settings */}
          {subView === 'more' && (
            <div className="space-y-4">
              {/* Idle Auto-Pause Reminder Setting */}
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white">无操作挂机弹窗提醒（自动暂停耗时）</div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      在练句、背单词或语法学习模式超过设定时间无输入时弹出提示，自动暂停耗时统计（阅读/查看模式下不生效）
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void onUpdate({ idleReminderEnabled: !(settings.idleReminderEnabled ?? true) })
                    }
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold cursor-pointer ${
                      (settings.idleReminderEnabled ?? true)
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-500 border border-slate-700'
                    }`}
                  >
                    {(settings.idleReminderEnabled ?? true) ? '已开启' : '已关闭'}
                  </button>
                </div>

                {(settings.idleReminderEnabled ?? true) && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs text-slate-400">超时时间：</span>
                    {[1, 3, 5, 10, 15, 30].map((min) => {
                      const active = (settings.idleReminderMinutes || 5) === min;
                      return (
                        <button
                          key={min}
                          type="button"
                          onClick={() => void onUpdate({ idleReminderMinutes: min })}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                            active
                              ? 'bg-blue-600 text-white shadow-sm'
                              : 'bg-slate-900/80 text-slate-300 border border-slate-700 hover:border-blue-500/60'
                          }`}
                        >
                          {min} 分钟{min === 5 ? '（默认）' : ''}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(
                  [
                    ['showPhonetics', '显示音标'],
                    ['showChinese', '显示中文释义'],
                    ['showNextPreview', '显示下一句预览'],
                    ['showFireworks', '答对烟花特效'],
                    ['showShortcutHints', '顶部快捷键提示栏'],
                  ] as Array<[keyof AppSettingsData, string]>
                ).map(([field, label]) => {
                  const checked = Boolean(settings[field]);
                  return (
                    <button
                      key={field}
                      onClick={() => void onUpdate({ [field]: !checked })}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-sm hover:border-slate-700 cursor-pointer"
                    >
                      <span className="text-slate-200">{label}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          checked
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-500'
                        }`}
                      >
                        {checked ? '已开启' : '已关闭'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
