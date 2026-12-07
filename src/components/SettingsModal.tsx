import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronRight,
  Cpu,
  Download,
  Gauge,
  Keyboard,
  Loader2,
  Moon,
  Palette,
  Play,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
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
  resolvePreferredVoiceForAccent,
  type UnifiedVoiceEntry,
} from '../lib/speech';
import type { AIProviderId, AIProviderPreset, AppSettingsData } from '../types';

type SubView = 'grid' | 'voice' | 'keyboard' | 'personalize' | 'shortcuts' | 'more' | 'ai';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettingsData;
  aiPresets: AIProviderPreset[];
  cloudflareAiBound: boolean;
  onUpdate: (patch: Partial<AppSettingsData>) => Promise<void>;
  onClose: () => void;
  initialSubView?: SubView;
}

const FONT_LABELS: Record<AppSettingsData['inputFont'], string> = {
  default: '默认字体',
  modern: '现代无衬线',
  rounded: '圆体字体',
  classic: '古典优雅',
};

const PREVIEW_SENTENCE = 'Practice makes perfect.';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  aiPresets,
  cloudflareAiBound,
  onUpdate,
  onClose,
  initialSubView = 'grid',
}) => {
  const [subView, setSubView] = useState<SubView>(initialSubView);
  const [recordingKeyFor, setRecordingKeyFor] = useState<keyof AppSettingsData['shortcuts'] | null>(null);

  // Unified US/UK Voice Picker state
  const [voiceList, setVoiceList] = useState<UnifiedVoiceEntry[]>([]);
  const [voiceAccentFilter, setVoiceAccentFilter] = useState<'all' | 'us' | 'uk'>('all');
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);

  // Live Keyboard SFX test pad state
  const [recentKeys, setRecentKeys] = useState<string[]>([]);
  const [testTypingText, setTestTypingText] = useState('');

  // AI draft state
  const [aiDraftProvider, setAiDraftProvider] = useState<AIProviderId>(settings.aiProvider);
  const [aiDraftBaseUrl, setAiDraftBaseUrl] = useState(settings.aiBaseUrl);
  const [aiDraftApiKey, setAiDraftApiKey] = useState(settings.aiApiKey);
  const [aiDraftModel, setAiDraftModel] = useState(settings.aiModel);
  const [liveModels, setLiveModels] = useState<Array<{ id: string; label: string }>>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [testingAI, setTestingAI] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; latencyMs?: number } | null>(null);

  useEffect(() => {
    if (open) {
      setSubView(initialSubView);
      setAiDraftProvider(settings.aiProvider);
      setAiDraftBaseUrl(settings.aiBaseUrl);
      setAiDraftApiKey(settings.aiApiKey);
      setAiDraftModel(settings.aiModel);
      setTestResult(null);
      setLiveModels([]);
      setRecentKeys([]);
      setTestTypingText('');
    }
  }, [open, initialSubView, settings.aiProvider, settings.aiBaseUrl, settings.aiApiKey, settings.aiModel]);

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
    return true;
  });

  const getVoiceSummaryLabel = () => {
    const resolved = resolvePreferredVoiceForAccent(settings.accent, settings).entry;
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
    if (settings.preferredUsVoice === uid) patch.preferredUsVoice = '';
    if (settings.preferredUkVoice === uid) patch.preferredUkVoice = '';
    // If removing currently active voice, fall back to auto-best
    if (
      (effectiveEngine === 'browser' && uid === `browser::${settings.browserVoiceName}`) ||
      (effectiveEngine === 'free-cloud' && uid === `cloud::${settings.cloudVoiceId}`) ||
      (effectiveEngine === 'cloudflare-aura' && uid === `cf::${settings.cloudVoiceId}`)
    ) {
      patch.ttsEngine = 'free-cloud';
      patch.browserVoiceName = '';
      patch.cloudVoiceId = settings.accent === 'uk' ? 'youdao-uk' : 'youdao-us';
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

  const handleShortcutCapture = (e: React.KeyboardEvent) => {
    if (!recordingKeyFor) return;
    e.preventDefault();
    e.stopPropagation();
    if (['Meta', 'Control', 'Shift', 'Alt'].includes(e.key)) return;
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

  const handlePreviewVoice = async (
    previewId: string,
    engine: 'browser' | 'free-cloud' | 'cloudflare-aura',
    voice: string,
    accent: 'us' | 'uk'
  ) => {
    setPreviewingVoiceId(previewId);
    await playSpeechText(PREVIEW_SENTENCE, {
      accent,
      speed: settings.ttsSpeed,
      engineOverride: engine,
      voiceOverride: voice,
      onEnd: () => setPreviewingVoiceId((cur) => (cur === previewId ? null : cur)),
    });
  };

  // AI handlers
  const handleSelectAIProvider = (providerId: AIProviderId) => {
    const preset = aiPresets.find((p) => p.id === providerId);
    const nextBaseUrl = providerId === 'custom' ? aiDraftBaseUrl : preset?.baseUrl || '';
    const nextModel = providerId === 'custom' ? aiDraftModel : preset?.models[0]?.id || '';
    setAiDraftProvider(providerId);
    setAiDraftBaseUrl(nextBaseUrl);
    setAiDraftModel(nextModel);
    setLiveModels([]);
    setTestResult(null);
    void onUpdate({
      aiProvider: providerId,
      aiBaseUrl: nextBaseUrl,
      aiModel: nextModel,
    });
  };

  const commitAiDraft = async () => {
    await onUpdate({
      aiProvider: aiDraftProvider,
      aiBaseUrl: aiDraftBaseUrl,
      aiApiKey: aiDraftApiKey,
      aiModel: aiDraftModel,
    });
  };

  const handleFetchLiveModels = async () => {
    setFetchingModels(true);
    setTestResult(null);
    try {
      await commitAiDraft();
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
          setAiDraftModel(picked);
          await onUpdate({ aiModel: picked });
        }
        setTestResult({
          ok: true,
          message: `已成功拉取 ${res.models.length} 个当前账号可用模型！`,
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
      await commitAiDraft();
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

  const combinedModelOptions =
    liveModels.length > 0 ? liveModels : currentPreset?.models || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm select-text"
      onKeyDown={recordingKeyFor ? handleShortcutCapture : undefined}
    >
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto animate-fade-up rounded-2xl border border-slate-800 bg-[#0c0f16] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800/90 bg-[#0c0f16]/95 px-6 py-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            {subView !== 'grid' && (
              <button
                onClick={() => {
                  setSubView('grid');
                  setRecordingKeyFor(null);
                }}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                ← 返回
              </button>
            )}
            <h2 className="text-lg font-bold text-white">
              {subView === 'grid' && '系统设置'}
              {subView === 'voice' && '英/美发音声音列表（带编号与试听/移除）'}
              {subView === 'keyboard' && '键盘音效选择（选中后直接敲键盘试听）'}
              {subView === 'personalize' && '个性化输入样式'}
              {subView === 'shortcuts' && '自定义快捷键'}
              {subView === 'more' && '更多显示与动效开关'}
              {subView === 'ai' && 'AI 模型与自定义接口配置'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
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

          {/* ================= UNIFIED US/UK VOICE LIST (NO OPENAI/AZURE) ================= */}
          {subView === 'voice' && (
            <div className="space-y-4">
              {/* Filter Bar + Speed Slider */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
                <div className="flex items-center gap-1.5 text-xs">
                  {(
                    [
                      ['all', `全部英/美 (${voiceList.filter((v) => !hiddenSet.has(v.uid)).length})`],
                      ['us', '🇺🇸 仅美音'],
                      ['uk', '🇬🇧 仅英音'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setVoiceAccentFilter(id)}
                      className={`rounded-lg px-3 py-1.5 font-semibold transition cursor-pointer ${
                        voiceAccentFilter === id
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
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
                    className="w-28 accent-cyan-400 cursor-pointer"
                  />
                  <span className="w-10 font-mono font-bold text-cyan-400">
                    {settings.ttsSpeed.toFixed(2)}x
                  </span>
                </div>
              </div>

              {/* Pre-configured Default US & UK Voice Summary Cards */}
              {(() => {
                const resolvedUs = resolvePreferredVoiceForAccent('us', settings).entry;
                const resolvedUk = resolvePreferredVoiceForAccent('uk', settings).entry;
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(
                      [
                        ['us', '🇺🇸 美式默认声源', resolvedUs],
                        ['uk', '🇬🇧 英式默认声源', resolvedUk],
                      ] as const
                    ).map(([acc, title, entry]) => (
                      <div
                        key={acc}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                          settings.accent === acc
                            ? 'border-cyan-500/50 bg-cyan-500/10'
                            : 'border-slate-800 bg-slate-900/70'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                            <span>{title}</span>
                            {settings.accent === acc && (
                              <span className="rounded bg-cyan-500/20 px-1.5 py-0.2 text-[9px] text-cyan-300">
                                当前口音
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-xs font-extrabold text-white">
                            {entry ? `${entry.code} · ${entry.name}` : '自动匹配最佳声源'}
                          </div>
                        </div>
                        {entry && (
                          <button
                            type="button"
                            onClick={() =>
                              void handlePreviewVoice(entry.uid, entry.engine, entry.voiceId, acc)
                            }
                            className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            试听
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })()}

              <div className="text-[11px] text-slate-400 px-1">
                分别点选一条 <strong className="text-slate-200">🇺🇸 美音</strong> 与一条 <strong className="text-slate-200">🇬🇧 英音</strong> 即可预设为全局及背单词默认声源；试听后可点右侧 <strong className="text-rose-300">移除</strong> 彻底屏蔽不喜欢的声音。
              </div>

              {/* Unified Flat List */}
              <div className="max-h-[340px] overflow-y-auto space-y-2 pr-1">
                {visibleVoices.map((v) => {
                  const isActive =
                    (v.engine === 'browser' &&
                      effectiveEngine === 'browser' &&
                      settings.browserVoiceName === v.voiceId) ||
                    (v.engine === 'free-cloud' &&
                      effectiveEngine === 'free-cloud' &&
                      settings.cloudVoiceId === v.voiceId) ||
                    (v.engine === 'cloudflare-aura' &&
                      effectiveEngine === 'cloudflare-aura' &&
                      settings.cloudVoiceId === v.voiceId);
                  const isDefaultUs =
                    v.accent === 'us' &&
                    resolvePreferredVoiceForAccent('us', settings).entry?.uid === v.uid;
                  const isDefaultUk =
                    v.accent === 'uk' &&
                    resolvePreferredVoiceForAccent('uk', settings).entry?.uid === v.uid;

                  const tagStyle =
                    v.qualityTag === '高清云音'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/35'
                      : v.qualityTag === '高清'
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                        : v.qualityTag === '推荐'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                          : v.qualityTag === 'CF 神经音'
                            ? 'bg-violet-500/20 text-violet-300 border-violet-500/30'
                            : 'bg-slate-800 text-slate-400 border-slate-700';

                  return (
                    <div
                      key={v.uid}
                      onClick={() =>
                        void onUpdate({
                          ...(v.engine === 'browser'
                            ? { ttsEngine: 'browser' as const, browserVoiceName: v.voiceId }
                            : v.engine === 'free-cloud'
                              ? { ttsEngine: 'free-cloud' as const, cloudVoiceId: v.voiceId }
                              : { ttsEngine: 'cloudflare-aura' as const, cloudVoiceId: v.voiceId }),
                          accent: v.accent,
                          ...(v.accent === 'us'
                            ? { preferredUsVoice: v.uid }
                            : { preferredUkVoice: v.uid }),
                        })
                      }
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition cursor-pointer ${
                        isActive || isDefaultUs || isDefaultUk
                          ? 'border-cyan-400/75 bg-cyan-500/10'
                          : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {/* Permanent short code badge */}
                        <span
                          className={`shrink-0 rounded-lg border px-2 py-1 font-mono text-xs font-extrabold ${
                            isActive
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
                            <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${tagStyle}`}>
                              {v.qualityTag}
                            </span>
                            {isDefaultUs && (
                              <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                                ✓ 默认美音
                              </span>
                            )}
                            {isDefaultUk && (
                              <span className="shrink-0 rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-bold text-blue-300">
                                ✓ 默认英音
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-400">
                            {v.sourceNote}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handlePreviewVoice(v.uid, v.engine, v.voiceId, v.accent);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          {previewingVoiceId === v.uid ? '播放中' : '试听'}
                        </button>
                        <button
                          type="button"
                          title={`移除 ${v.code} ${v.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleHideVoice(v.uid);
                          }}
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
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            preset.isFree
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-violet-500/20 text-violet-300'
                          }`}
                        >
                          {preset.badge}
                        </span>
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
                        onChange={(e) => setAiDraftBaseUrl(e.target.value)}
                        onBlur={() => void commitAiDraft()}
                        placeholder="例如 https://api.deepseek.com/v1 或 http://localhost:11434/v1"
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                  )}

                  {currentPreset.requiresKey && (
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-400">API Key</label>
                        {currentPreset.keyUrl && (
                          <a
                            href={currentPreset.keyUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-cyan-400 hover:underline"
                          >
                            免费申请 Key →
                          </a>
                        )}
                      </div>
                      <input
                        type="password"
                        value={aiDraftApiKey}
                        onChange={(e) => setAiDraftApiKey(e.target.value)}
                        onBlur={() => void commitAiDraft()}
                        placeholder="粘贴对应平台的 API Key（自动保存在本地 D1）"
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                      />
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
                            setAiDraftModel(e.target.value);
                            void onUpdate({ aiModel: e.target.value });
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
                      onChange={(e) => setAiDraftModel(e.target.value)}
                      onBlur={() => void commitAiDraft()}
                      placeholder="也可直接手动输入任意模型 ID（如 openai/gpt-oss-20b）"
                      className="w-full rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 font-mono text-xs text-slate-300 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => void handleTestAI()}
                  disabled={testingAI}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 transition cursor-pointer"
                >
                  {testingAI && <Loader2 className="h-4 w-4 animate-spin" />}
                  保存并测试连接
                </button>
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
    </div>
  );
};
