import type { AppSettingsData } from '../types';
import { getStoredPasscode } from './api';
import { computeAudioHashKey, getCachedAudioUrl, putCachedAudioBlob } from './audioHashCache';
import {
  DEFAULT_ENEN_TTS_CHAIN,
  DEFAULT_LOCAL_TTS_URL,
  normalizeEnenTtsChain,
  synthesizeEnenAudio,
  warmEnenRemoteTts,
  type EnenVoiceId,
} from './localClonedTts';

export interface TtsStatusNotice {
  id: number;
  kind: 'loading' | 'fallback' | 'error';
  title: string;
  detail: string;
  openVoiceSettings?: boolean;
  autoHideMs?: number;
}

type TtsStatusListener = (notice: TtsStatusNotice | null) => void;
const ttsStatusListeners = new Set<TtsStatusListener>();
let currentTtsNotice: TtsStatusNotice | null = null;
let ttsNoticeSeq = 0;
let ttsNoticeHideTimer: number | null = null;

export function emitTtsStatusNotice(
  notice: Omit<TtsStatusNotice, 'id'> | null
): number | null {
  if (ttsNoticeHideTimer !== null) {
    window.clearTimeout(ttsNoticeHideTimer);
    ttsNoticeHideTimer = null;
  }
  if (!notice) {
    currentTtsNotice = null;
    ttsStatusListeners.forEach((fn) => fn(null));
    return null;
  }
  const next: TtsStatusNotice = { ...notice, id: ++ttsNoticeSeq };
  currentTtsNotice = next;
  ttsStatusListeners.forEach((fn) => fn(next));
  if (typeof window !== 'undefined' && next.autoHideMs && next.autoHideMs > 0) {
    const id = next.id;
    ttsNoticeHideTimer = window.setTimeout(() => {
      if (currentTtsNotice?.id === id) {
        currentTtsNotice = null;
        ttsStatusListeners.forEach((fn) => fn(null));
      }
    }, next.autoHideMs);
  }
  return next.id;
}

export function dismissTtsStatusNotice(id?: number): void {
  if (id !== undefined && currentTtsNotice?.id !== id) return;
  emitTtsStatusNotice(null);
}

export function subscribeTtsStatusNotice(listener: TtsStatusListener): () => void {
  ttsStatusListeners.add(listener);
  listener(currentTtsNotice);
  return () => {
    ttsStatusListeners.delete(listener);
  };
}

export type VoiceGender = 'female' | 'male';

export interface CuratedBrowserVoice {
  name: string;
  lang: string;
  label: string;
  accentTag: string;
  gender: VoiceGender;
  tier: 'premium' | 'natural' | 'standard';
}

export const LOCAL_CLONED_VOICES: Array<{
  id: EnenVoiceId;
  name: string;
  accent: 'us' | 'uk';
  gender: 'male';
  desc: string;
}> = [
  {
    id: 'ENEN-US',
    name: 'ENEN · 美式男声',
    accent: 'us',
    gender: 'male',
    desc: '本地 Apple Silicon MLX 1:1 克隆美式男声（Qwen3-TTS 谱包络 0.9945）· SHA-256 缓存秒播',
  },
  {
    id: 'ENEN-UK',
    name: 'ENEN · 英式男声',
    accent: 'uk',
    gender: 'male',
    desc: '本地 Apple Silicon MLX 现代 BBC/剑桥 RP 英式男声（Kokoro 16–19x 实时）· SHA-256 缓存秒播',
  },
];

export const CLOUD_HD_VOICES: Array<{
  id: string;
  name: string;
  accent: 'us' | 'uk';
  gender: VoiceGender;
  desc: string;
}> = [
  {
    id: 'google-us',
    name: 'Google · 美式女声',
    accent: 'us',
    gender: 'female',
    desc: '标准美式高清女声 · 吐字清晰自然，单词与长文章全支持',
  },
  {
    id: 'google-us-male',
    name: 'Google · 美式男声',
    accent: 'us',
    gender: 'male',
    desc: '标准美式沉稳男声 · 低沉自然原速输出，适合双人对话与篇章精听',
  },
  {
    id: 'youdao-us',
    name: '有道词典 · 美式女声',
    accent: 'us',
    gender: 'female',
    desc: '经典词典真人美音女声（网络不佳时自动衔接 Google 美音）',
  },
  {
    id: 'google-uk',
    name: 'Google · 英式女声',
    accent: 'uk',
    gender: 'female',
    desc: '纯正标准英式高清女声 · 单词与长文章全支持',
  },
  {
    id: 'google-uk-male',
    name: 'Google · 英式男声',
    accent: 'uk',
    gender: 'male',
    desc: '纯正英伦绅士男声 · 原速低沉声线，适合英音对话与听力训练',
  },
  {
    id: 'youdao-uk',
    name: '有道词典 · 英式女声',
    accent: 'uk',
    gender: 'female',
    desc: '牛津/BBC 质感词典真人英音女声（自动衔接 Google 英音）',
  },
];

export const CLOUD_AURA_VOICES: Array<{
  id: string;
  name: string;
  accent: 'us' | 'uk';
  gender: VoiceGender;
  tag: string;
  desc: string;
}> = [
  {
    id: 'thalia',
    name: '美式女声 (Thalia)',
    accent: 'us',
    gender: 'female',
    tag: '🇺🇸 美式女声',
    desc: 'Cloudflare Aura-2 原生美式女声神经音（本地预览自动平滑衔接云端美音女声）',
  },
  {
    id: 'apollo',
    name: '美式男声 (Apollo)',
    accent: 'us',
    gender: 'male',
    tag: '🇺🇸 美式男声',
    desc: 'Cloudflare Aura-2 原生美式男声神经音（本地预览自动平滑衔接云端美音男声）',
  },
];

export const OPENAI_TTS_VOICES = [
  { id: 'nova', name: 'Nova', tag: '自然女声', desc: '清脆灵动，英语学习首选' },
  { id: 'alloy', name: 'Alloy', tag: '中性平衡', desc: '清晰标准，适合跟读模仿' },
  { id: 'echo', name: 'Echo', tag: '温暖男声', desc: '磁性低沉，对话感强' },
  { id: 'onyx', name: 'Onyx', tag: '深沉男声', desc: '新闻播报级浑厚声线' },
  { id: 'shimmer', name: 'Shimmer', tag: '柔和女声', desc: '温柔细腻，吐字清晰' },
  { id: 'fable', name: 'Fable', tag: '英伦叙事', desc: '富有表现力的英式风格' },
  { id: 'coral', name: 'Coral', tag: '活泼女声', desc: '现代口语感强' },
  { id: 'sage', name: 'Sage', tag: '知性中性', desc: '沉静专业，适合职场与学术' },
];

export const AZURE_NEURAL_VOICES = [
  { id: 'en-US-AndrewNeural', name: 'Andrew', tag: '🇺🇸 美式磁性男声', desc: 'Azure 顶级多语种自然男声' },
  { id: 'en-US-AriaNeural', name: 'Aria', tag: '🇺🇸 美式自然女声', desc: '生动有情感，最受欢迎美音女声' },
  { id: 'en-US-AvaNeural', name: 'Ava', tag: '🇺🇸 美式清亮女声', desc: '发音饱满清晰，极具亲和力' },
  { id: 'en-US-BrianNeural', name: 'Brian', tag: '🇺🇸 美式沉稳男声', desc: '温和播客风格男声' },
  { id: 'en-GB-SoniaNeural', name: 'Sonia', tag: '🇬🇧 英式优雅女声', desc: '标准 BBC 英伦女声' },
  { id: 'en-GB-RyanNeural', name: 'Ryan', tag: '🇬🇧 英式绅士男声', desc: '清晰自然的现代英音男声' },
];

export type UnifiedVoiceEngine = 'browser' | 'free-cloud' | 'cloudflare-aura' | 'local-clone';

export interface UnifiedVoiceEntry {
  uid: string;          // Unique persistent ID e.g. "local::qwen" | "cloud::google-us" | "browser::Aaron" | "cf::apollo"
  code: string;         // Friendly short identifier e.g. "V01", "V02"
  engine: UnifiedVoiceEngine;
  voiceId: string;
  name: string;
  accent: 'us' | 'uk';
  gender: VoiceGender;
  accentLabel: string;  // "🇺🇸 美音" | "🇬🇧 英音"
  genderLabel: string;  // "女声" | "男声"
  qualityTag: '1:1 克隆' | '高清云音' | '高清' | '推荐' | 'CF 神经音' | '标准';
  sourceNote: string;
}

// Strict whitelist/scoring for popular, authentic US & UK English voices ONLY
const NOVELTY_VOICE_REGEX =
  /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Ralph|Junior|Kathy|Grandma|Grandpa|Agnes|Bruce|Vicki|Victoria|Princess|Flo|Eddy|Reed|Rocko|Sandy|Shelley|Daniel/i;

const MALE_VOICE_NAME_REGEX =
  /\b(Male|Alex|Aaron|Evan|Nathan|Tom|Oliver|Arthur|Jamie|Malcolm|Andrew|Brian|Guy|Ryan|George|Christopher|Eric|Steffan|Roger|Davis|Tony|Brandon|Jason|Jacob|Liam|Noah|Thomas|Alfie)\b/i;

function inferBrowserVoiceGender(name: string): VoiceGender {
  if (/Female/i.test(name)) return 'female';
  if (MALE_VOICE_NAME_REGEX.test(name)) return 'male';
  return 'female';
}

function isUsOrUkLang(lang: string): 'us' | 'uk' | null {
  const norm = lang.replace('_', '-').toLowerCase();
  if (norm === 'en-us' || norm.startsWith('en-us-')) return 'us';
  if (norm === 'en-gb' || norm.startsWith('en-gb-')) return 'uk';
  return null;
}

function scoreVoiceQuality(v: SpeechSynthesisVoice): number {
  let score = 0;
  const n = v.name;
  if (/Natural|Neural|Online/i.test(n)) score += 120;
  if (/Google US English|Google UK English/i.test(n)) score += 110;
  if (/Siri|Enhanced|Premium/i.test(n)) score += 100;
  if (
    /^(Samantha|Ava|Allison|Zoe|Alex|Serena|Oliver|Kate|Arthur|Martha|Aaron|Nicky|Evan|Nathan|Tom|Jamie|Malcolm|George|Guy|Andrew|Brian|Ryan|Aria|Jenny|Sonia|Libby)(\s|\(|$)/i.test(
      n
    )
  ) {
    score += 85;
  }
  return score;
}

export function getCuratedBrowserEnglishVoices(): CuratedBrowserVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const raw = window.speechSynthesis.getVoices() || [];
  const usUkOnly = raw.filter((v) => {
    const acc = isUsOrUkLang(v.lang);
    if (!acc) return false;
    if (NOVELTY_VOICE_REGEX.test(v.name)) return false;
    return scoreVoiceQuality(v) >= 50;
  });

  const dedup = new Map<string, SpeechSynthesisVoice>();
  for (const v of usUkOnly) {
    if (!dedup.has(v.name)) dedup.set(v.name, v);
  }

  return Array.from(dedup.values())
    .sort((a, b) => scoreVoiceQuality(b) - scoreVoiceQuality(a) || a.name.localeCompare(b.name))
    .map((v) => {
      const score = scoreVoiceQuality(v);
      const tier: CuratedBrowserVoice['tier'] =
        score >= 100 ? 'premium' : score >= 80 ? 'natural' : 'standard';
      const acc = isUsOrUkLang(v.lang) || 'us';
      return {
        name: v.name,
        lang: v.lang,
        label: v.name,
        accentTag: acc === 'uk' ? '🇬🇧 英音' : '🇺🇸 美音',
        gender: inferBrowserVoiceGender(v.name),
        tier,
      };
    });
}

export function getUnifiedUsUkVoiceList(): UnifiedVoiceEntry[] {
  const browser = getCuratedBrowserEnglishVoices();
  const entries: Omit<UnifiedVoiceEntry, 'code'>[] = [];

  // 0. Local ENEN Dual-Accent Male Voices (ENEN-US + ENEN-UK, SHA-256 cached!)
  for (const loc of LOCAL_CLONED_VOICES) {
    entries.push({
      uid: `local::${loc.id}`,
      engine: 'local-clone',
      voiceId: loc.id,
      name: loc.name,
      accent: loc.accent,
      gender: loc.gender,
      accentLabel: loc.accent === 'uk' ? '🇬🇧 英音' : '🇺🇸 美音',
      genderLabel: '男声',
      qualityTag: '1:1 克隆',
      sourceNote: loc.desc,
    });
  }

  // 1. HD Cloud Standard Voices (US Female/Male + UK Female/Male, ready locally & on Cloudflare!)
  for (const hd of CLOUD_HD_VOICES) {
    entries.push({
      uid: `cloud::${hd.id}`,
      engine: 'free-cloud',
      voiceId: hd.id,
      name: hd.name,
      accent: hd.accent,
      gender: hd.gender,
      accentLabel: hd.accent === 'uk' ? '🇬🇧 英音' : '🇺🇸 美音',
      genderLabel: hd.gender === 'male' ? '男声' : '女声',
      qualityTag: '高清云音',
      sourceNote: hd.desc,
    });
  }

  // 2. Curated Browser / System English Voices (zero network latency)
  for (const v of browser) {
    const acc: 'us' | 'uk' = v.accentTag.includes('英') ? 'uk' : 'us';
    entries.push({
      uid: `browser::${v.name}`,
      engine: 'browser',
      voiceId: v.name,
      name: v.label,
      accent: acc,
      gender: v.gender,
      accentLabel: acc === 'uk' ? '🇬🇧 英音' : '🇺🇸 美音',
      genderLabel: v.gender === 'male' ? '男声' : '女声',
      qualityTag: v.tier === 'premium' ? '高清' : v.tier === 'natural' ? '推荐' : '标准',
      sourceNote: v.tier === 'premium' ? '浏览器高清自然人声 · 零延迟' : '系统正宗原声 · 零延迟',
    });
  }

  // 3. Cloudflare Workers AI Deepgram Aura-2 Neural Voices (US F/M + UK F/M)
  for (const cf of CLOUD_AURA_VOICES) {
    entries.push({
      uid: `cf::${cf.id}`,
      engine: 'cloudflare-aura',
      voiceId: cf.id,
      name: `CF Aura-2 · ${cf.name}`,
      accent: cf.accent,
      gender: cf.gender,
      accentLabel: cf.accent === 'uk' ? '🇬🇧 英音' : '🇺🇸 美音',
      genderLabel: cf.gender === 'male' ? '男声' : '女声',
      qualityTag: 'CF 神经音',
      sourceNote: cf.desc,
    });
  }

  return entries.map((e, idx) => ({
    ...e,
    code: `V${String(idx + 1).padStart(2, '0')}`,
  }));
}

// Active global settings reference so every page uses the user's chosen voice seamlessly
let activeSettingsRef: Partial<AppSettingsData> = {
  ttsEngine: 'free-cloud',
  accent: 'us',
  browserVoiceName: '',
  cloudVoiceId: 'google-us',
  localTtsUrl: DEFAULT_LOCAL_TTS_URL,
  primaryVoice: '',
  preferredUsVoice: '',
  preferredUkVoice: '',
  preferredUsFemaleVoice: '',
  preferredUsMaleVoice: '',
  preferredUkFemaleVoice: '',
  preferredUkMaleVoice: '',
  hiddenVoices: [],
  openaiTtsVoice: 'nova',
  azureVoiceName: 'en-US-AndrewNeural',
  ttsSpeed: 1.0,
  ttsAllowFallback: false,
  enenRemoteTtsUrl: '',
  enenTtsChain: DEFAULT_ENEN_TTS_CHAIN.map((item) => ({ ...item })),
};

export function syncSpeechSettings(settings: AppSettingsData): void {
  activeSettingsRef = {
    ttsEngine: settings.ttsEngine,
    accent: settings.accent,
    browserVoiceName: settings.browserVoiceName,
    cloudVoiceId: settings.cloudVoiceId,
    localTtsUrl: settings.localTtsUrl || DEFAULT_LOCAL_TTS_URL,
    ttsAllowFallback: Boolean(settings.ttsAllowFallback),
    enenRemoteTtsUrl: settings.enenRemoteTtsUrl || '',
    enenTtsChain: normalizeEnenTtsChain(settings.enenTtsChain),
    primaryVoice: settings.primaryVoice,
    preferredUsVoice: settings.preferredUsVoice,
    preferredUkVoice: settings.preferredUkVoice,
    preferredUsFemaleVoice: settings.preferredUsFemaleVoice,
    preferredUsMaleVoice: settings.preferredUsMaleVoice,
    preferredUkFemaleVoice: settings.preferredUkFemaleVoice,
    preferredUkMaleVoice: settings.preferredUkMaleVoice,
    hiddenVoices: settings.hiddenVoices,
    openaiTtsVoice: settings.openaiTtsVoice,
    azureVoiceName: settings.azureVoiceName,
    ttsSpeed: settings.ttsSpeed,
  };
  warmActiveTtsIfNeeded();
}

/** Proactively warms up sleeping remote ENEN GPU containers (e.g. Modal) when ENEN voice + remote node are enabled. */
export function warmActiveTtsIfNeeded(): void {
  const chain = normalizeEnenTtsChain(activeSettingsRef.enenTtsChain);
  const remoteEnabled = chain.some((n) => n.id === 'remote' && n.enabled);
  if (!remoteEnabled) return;

  const primary = resolvePrimaryVoice(activeSettingsRef);
  const usesEnen =
    primary.engine === 'local-clone' ||
    activeSettingsRef.ttsEngine === 'local-clone' ||
    [
      activeSettingsRef.primaryVoice,
      activeSettingsRef.preferredUsVoice,
      activeSettingsRef.preferredUkVoice,
      activeSettingsRef.preferredUsMaleVoice,
      activeSettingsRef.preferredUkMaleVoice,
    ].some((uid) => typeof uid === 'string' && uid.startsWith('local::'));

  if (usesEnen) {
    warmEnenRemoteTts();
  }
}

interface CachedAudioItem {
  url: string;
  needsMaleShift: boolean;
  fallbackNotice?: string;
}

interface FetchAudioResult {
  item: CachedAudioItem | null;
  error?: string;
  fallbackNotice?: string;
}

const blobUrlCache = new Map<string, CachedAudioItem>();
const inFlightCloudByKey = new Map<string, Promise<FetchAudioResult>>();
const MAX_BLOB_CACHE_SIZE = 140;
let activeAudio: HTMLAudioElement | null = null;
let activeRafId: number | null = null;
let activeCleanupGraph: (() => void) | null = null;
let sharedAudioCtx: AudioContext | null = null;
let playbackSeq = 0;

function setBlobUrlCache(key: string, item: CachedAudioItem): void {
  if (blobUrlCache.size >= MAX_BLOB_CACHE_SIZE) {
    const oldestKey = blobUrlCache.keys().next().value;
    if (oldestKey) {
      const oldest = blobUrlCache.get(oldestKey);
      blobUrlCache.delete(oldestKey);
      if (oldest?.url) {
        try {
          URL.revokeObjectURL(oldest.url);
        } catch {
          // ignore
        }
      }
    }
  }
  blobUrlCache.set(key, item);
}

/**
 * Tempo-preserving Web Audio Jungle Pitch Shifter (-4.8 semitones) used ONLY when
 * a male cloud voice falls back to a free female cloud TTS stream locally.
 */
function attachMalePitchShifter(audio: HTMLAudioElement): (() => void) | null {
  try {
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtxCtor();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const source = ctx.createMediaElementSource(audio);
    const delayTime = 0.08;
    const bufferTime = 0.1;
    const sampleRate = ctx.sampleRate;
    const fadeLen = Math.floor(sampleRate * bufferTime);

    // Sawtooth LFO buffer (downward pitch shift)
    const sawLen = Math.floor(sampleRate * bufferTime);
    const sawBuf = ctx.createBuffer(1, sawLen, sampleRate);
    const sawData = sawBuf.getChannelData(0);
    for (let i = 0; i < sawLen; i++) {
      sawData[i] = i / sawLen;
    }

    // Triangular crossfade window buffer
    const fadeBuf = ctx.createBuffer(1, fadeLen, sampleRate);
    const fadeData = fadeBuf.getChannelData(0);
    const half = fadeLen / 2;
    for (let i = 0; i < fadeLen; i++) {
      fadeData[i] = i < half ? i / half : (fadeLen - i) / half;
    }

    const mod1 = ctx.createBufferSource();
    mod1.buffer = sawBuf;
    mod1.loop = true;

    const mod2 = ctx.createBufferSource();
    mod2.buffer = sawBuf;
    mod2.loop = true;

    const fade1 = ctx.createBufferSource();
    fade1.buffer = fadeBuf;
    fade1.loop = true;

    const fade2 = ctx.createBufferSource();
    fade2.buffer = fadeBuf;
    fade2.loop = true;

    const modGain1 = ctx.createGain();
    const modGain2 = ctx.createGain();
    // Pitch down by ~4.8 semitones (ratio ~0.758 => modGain = (1 - 0.758) * bufferTime)
    const shiftGain = 0.245 * bufferTime;
    modGain1.gain.value = shiftGain;
    modGain2.gain.value = shiftGain;

    const delay1 = ctx.createDelay(delayTime * 2);
    const delay2 = ctx.createDelay(delayTime * 2);
    delay1.delayTime.value = 0.01;
    delay2.delayTime.value = 0.01;

    const fadeGain1 = ctx.createGain();
    const fadeGain2 = ctx.createGain();
    fadeGain1.gain.value = 0;
    fadeGain2.gain.value = 0;

    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 210;
    lowShelf.gain.value = 3.0;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 1.05;

    mod1.connect(modGain1);
    modGain1.connect(delay1.delayTime);
    mod2.connect(modGain2);
    modGain2.connect(delay2.delayTime);

    fade1.connect(fadeGain1.gain);
    fade2.connect(fadeGain2.gain);

    source.connect(delay1);
    source.connect(delay2);
    delay1.connect(fadeGain1);
    delay2.connect(fadeGain2);
    fadeGain1.connect(lowShelf);
    fadeGain2.connect(lowShelf);
    lowShelf.connect(masterGain);
    masterGain.connect(ctx.destination);

    const t0 = ctx.currentTime + 0.01;
    const tHalf = t0 + bufferTime / 2;
    mod1.start(t0);
    fade1.start(t0);
    mod2.start(tHalf);
    fade2.start(tHalf);

    return () => {
      try {
        mod1.stop();
        mod2.stop();
        fade1.stop();
        fade2.stop();
        source.disconnect();
        delay1.disconnect();
        delay2.disconnect();
        fadeGain1.disconnect();
        fadeGain2.disconnect();
        lowShelf.disconnect();
        masterGain.disconnect();
      } catch {
        // ignore cleanup errors
      }
    };
  } catch {
    return null;
  }
}

function cacheKey(text: string, accent: 'us' | 'uk', engine: string, voice: string): string {
  return `${engine}::${voice}::${accent}::${text.trim().toLowerCase()}`;
}

function describeVoiceLabel(engine: string, voice: string, accent: 'us' | 'uk'): string {
  if (engine === 'local-clone') {
    return voice === 'ENEN-UK' || voice === 'ENEN-UK-Classic'
      ? 'ENEN · 英式男声'
      : 'ENEN · 美式男声';
  }
  if (engine === 'openai') return `OpenAI TTS (${voice || 'nova'})`;
  if (engine === 'azure') return `Azure Neural (${voice || 'default'})`;
  if (engine === 'cloudflare-aura') return `Cloudflare Aura (${voice || 'thalia'})`;
  if (engine === 'free-cloud') {
    const found = CLOUD_HD_VOICES.find((v) => v.id === voice);
    return found ? found.name : `云端声源 (${voice || accent.toUpperCase()})`;
  }
  return voice || '当前设定音源';
}

async function fetchAudioBlobUrl(
  text: string,
  accent: 'us' | 'uk',
  engine: string,
  voice: string,
  opts?: { priority?: 'high' | 'low'; forceProbe?: boolean }
): Promise<FetchAudioResult> {
  // Ordered ENEN Dual-Accent Chain (Browser SHA-256 Cache -> User Drag-Ordered Chain: R2 / Remote / Local)
  if (engine === 'local-clone') {
    const enenVoice: EnenVoiceId =
      voice === 'ENEN-UK' || voice === 'ENEN-UK-Classic'
        ? voice
        : voice === 'ENEN-US' || voice === 'qwen' || voice === 'fast'
          ? 'ENEN-US'
          : accent === 'uk'
            ? 'ENEN-UK'
            : 'ENEN-US';
    const res = await synthesizeEnenAudio({
      text,
      voice: enenVoice,
      engine: 'auto',
      speed: 1.0,
      shadowing: false,
      repeat: 1,
      format: 'mp3',
      baseUrl: activeSettingsRef.localTtsUrl,
      chain: activeSettingsRef.enenTtsChain,
      allowFallback: Boolean(activeSettingsRef.ttsAllowFallback),
      priority: opts?.priority || 'high',
      forceProbe: opts?.forceProbe,
    });
    if (!res.ok) {
      return { item: null, error: res.error };
    }
    return { item: { url: res.result.url, needsMaleShift: false } };
  }

  const key = cacheKey(text, accent, engine, voice);
  const existing = blobUrlCache.get(key);
  if (existing) {
    return { item: existing, fallbackNotice: existing.fallbackNotice };
  }

  // Deduplicate concurrent fetches (e.g., background prefetch + immediate user click!)
  const inFlight = inFlightCloudByKey.get(key);
  if (inFlight) {
    return inFlight;
  }

  const work = (async (): Promise<FetchAudioResult> => {
    // Check persistent IndexedDB cache for all cloud TTS voices too (0ms instant replay across reloads!)
    const persistHash = await computeAudioHashKey({
      voice: `${engine}::${voice || accent}`,
      text: text.trim(),
      engine,
      speed: 1.0,
      shadowing: false,
      repeat: 1,
      format: 'mp3',
    });
    const persistedUrl = await getCachedAudioUrl(persistHash);
    if (persistedUrl) {
      const item: CachedAudioItem = { url: persistedUrl, needsMaleShift: false };
      setBlobUrlCache(key, item);
      return { item };
    }

    try {
      const headers: Record<string, string> = {};
      const passcode = getStoredPasscode();
      if (passcode) headers['X-Access-Passcode'] = passcode;

      const params = new URLSearchParams({
        text: text.trim(),
        accent,
        engine,
      });
      if (voice) params.set('voice', voice);

      const resp = await fetch(`/api/tts?${params.toString()}`, { headers });
      if (!resp.ok || resp.status === 204) {
        let errMsg = `HTTP ${resp.status}`;
        try {
          const ct = resp.headers.get('Content-Type') || '';
          if (ct.includes('json')) {
            const j = (await resp.json()) as { error?: string };
            if (j.error) errMsg = j.error;
          }
        } catch {
          // ignore
        }
        return { item: null, error: errMsg };
      }
      const contentType = resp.headers.get('Content-Type') || '';
      if (!contentType.includes('audio')) {
        return { item: null, error: '声源返回了非音频数据' };
      }
      const needsMaleShift = resp.headers.get('X-TTS-Synthesize-Male') === '1';
      const fellBackFrom = resp.headers.get('X-TTS-Fallback-From') || '';
      const actualProvider = resp.headers.get('X-TTS-Provider') || '';
      const fallbackNotice =
        fellBackFrom && actualProvider
          ? `原声源 (${fellBackFrom}) 不可用，已兜底切换为 ${actualProvider}`
          : undefined;
      const blob = await resp.blob();
      if (blob.size < 256) return { item: null, error: '音频数据为空' };
      // Only persist clean non-fallback non-pitchshifted blobs into IndexedDB
      const url =
        !needsMaleShift && !fallbackNotice
          ? await putCachedAudioBlob(persistHash, blob, {
              textPreview: text.trim(),
              engine: `${engine}/${voice || accent}`,
            })
          : URL.createObjectURL(blob);
      const item: CachedAudioItem = { url, needsMaleShift, fallbackNotice };
      setBlobUrlCache(key, item);
      return { item, fallbackNotice };
    } catch (err) {
      return { item: null, error: err instanceof Error ? err.message : '网络请求失败' };
    }
  })().finally(() => {
    inFlightCloudByKey.delete(key);
  });

  inFlightCloudByKey.set(key, work);
  return work;
}

export function stopCurrentSpeech(): void {
  playbackSeq += 1;
  if (activeRafId !== null) {
    cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (activeCleanupGraph) {
    activeCleanupGraph();
    activeCleanupGraph = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function normalizeVoiceUid(uid?: string): string {
  if (!uid) return '';
  if (uid === 'local::qwen' || uid === 'local::fast') return 'local::ENEN-US';
  if (uid === 'cloud::baidu-us') return 'cloud::google-us';
  if (uid === 'cloud::baidu-uk' || uid === 'cf::pandora' || uid === 'cf::athena') {
    return 'cloud::google-uk';
  }
  if (uid === 'cf::draco' || uid === 'cf::helios' || uid === 'browser::Daniel') {
    return 'cloud::google-uk-male';
  }
  if (['cf::asteria', 'cf::luna', 'cf::arcas'].includes(uid)) {
    return 'cf::thalia';
  }
  if (uid === 'cf::orion') return 'cf::apollo';
  return uid;
}

/** Resolve the single Primary Voice (主音源) used for words, sentences, prose articles, etc. */
export function resolvePrimaryVoice(
  settings: Partial<AppSettingsData> = activeSettingsRef
): { engine: UnifiedVoiceEngine; voiceId: string; entry: UnifiedVoiceEntry | null } {
  const all = getUnifiedUsUkVoiceList();
  const hiddenSet = new Set(settings.hiddenVoices || []);
  const visible = all.filter((v) => !hiddenSet.has(v.uid));
  const pool = visible.length > 0 ? visible : all;
  const nonLocalPool = pool.filter((v) => v.engine !== 'local-clone');

  // 1. Explicit primaryVoice takes #1 precedence (independent of the 4 dialogue voices!)
  const explicitPrimary = normalizeVoiceUid(settings.primaryVoice);
  if (explicitPrimary) {
    const found = pool.find((v) => v.uid === explicitPrimary);
    if (found) return { engine: found.engine, voiceId: found.voiceId, entry: found };
  }

  // 2. Smooth migration from legacy active engine + voiceId
  const activeEngine: UnifiedVoiceEngine =
    settings.ttsEngine === 'local-clone'
      ? 'local-clone'
      : settings.ttsEngine === 'cloudflare-aura'
        ? 'cloudflare-aura'
        : settings.ttsEngine === 'browser'
          ? 'browser'
          : 'free-cloud';
  const activeId =
    activeEngine === 'browser' ? settings.browserVoiceName : settings.cloudVoiceId;
  if (activeId) {
    const found = pool.find((v) => v.engine === activeEngine && v.voiceId === activeId);
    if (found) return { engine: found.engine, voiceId: found.voiceId, entry: found };
  }

  // 3. Fallback to legacy preferred accent voice or #1 available non-local voice
  const acc = settings.accent === 'uk' ? 'uk' : 'us';
  const legacyPref = normalizeVoiceUid(
    acc === 'uk' ? settings.preferredUkVoice : settings.preferredUsVoice
  );
  if (legacyPref) {
    const found = pool.find((v) => v.uid === legacyPref);
    if (found) return { engine: found.engine, voiceId: found.voiceId, entry: found };
  }

  const fallbackPool = nonLocalPool.length > 0 ? nonLocalPool : pool;
  const best = fallbackPool.find((v) => v.accent === acc) || fallbackPool[0] || null;
  if (best) return { engine: best.engine, voiceId: best.voiceId, entry: best };
  return { engine: 'free-cloud', voiceId: acc === 'uk' ? 'google-uk' : 'google-us', entry: null };
}

/** Resolve one of the 4 Accent × Gender Dialogue Voices (美男 / 美女 / 英男 / 英女) */
export function resolveDialogueVoice(
  accent: 'us' | 'uk',
  gender: VoiceGender,
  settings: Partial<AppSettingsData> = activeSettingsRef
): { engine: UnifiedVoiceEngine; voiceId: string; entry: UnifiedVoiceEntry | null } {
  const all = getUnifiedUsUkVoiceList();
  const hiddenSet = new Set(settings.hiddenVoices || []);
  const visible = all.filter((v) => !hiddenSet.has(v.uid));
  const pool = visible.length > 0 ? visible : all;
  const nonLocalPool = pool.filter((v) => v.engine !== 'local-clone');

  const rawUid =
    accent === 'us'
      ? gender === 'male'
        ? settings.preferredUsMaleVoice
        : settings.preferredUsFemaleVoice || settings.preferredUsVoice
      : gender === 'male'
        ? settings.preferredUkMaleVoice
        : settings.preferredUkFemaleVoice || settings.preferredUkVoice;

  const explicitUid = normalizeVoiceUid(rawUid);
  if (explicitUid) {
    const found = pool.find((v) => v.uid === explicitUid);
    if (found) return { engine: found.engine, voiceId: found.voiceId, entry: found };
  }

  // Pick best non-local voice matching exact (accent, gender) unless user explicitly assigned local clone
  const fallbackPool = nonLocalPool.length > 0 ? nonLocalPool : pool;
  const exactMatch = fallbackPool.find((v) => v.accent === accent && v.gender === gender);
  if (exactMatch) {
    return { engine: exactMatch.engine, voiceId: exactMatch.voiceId, entry: exactMatch };
  }

  const accentMatch = fallbackPool.find((v) => v.accent === accent) || fallbackPool[0] || null;
  if (accentMatch) {
    return { engine: accentMatch.engine, voiceId: accentMatch.voiceId, entry: accentMatch };
  }
  return {
    engine: 'free-cloud',
    voiceId: `${accent === 'uk' ? 'google-uk' : 'google-us'}${gender === 'male' ? '-male' : ''}`,
    entry: null,
  };
}

export function resolvePreferredVoiceForAccent(
  accent: 'us' | 'uk',
  settings: Partial<AppSettingsData> = activeSettingsRef
): { engine: UnifiedVoiceEngine; voiceId: string; entry: UnifiedVoiceEntry | null } {
  const primary = resolvePrimaryVoice(settings);
  if (primary.entry && primary.entry.accent === accent) {
    return primary;
  }
  return resolveDialogueVoice(accent, primary.entry?.gender || 'female', settings);
}

export function prefetchSpeech(
  text: string,
  accent: 'us' | 'uk' = 'us',
  options?: {
    role?: 'primary' | 'dialogue';
    speakerGender?: VoiceGender;
    explicitAccent?: boolean;
    voiceOverride?: string;
  }
): void {
  if (!text.trim()) return;
  let engine: AppSettingsData['ttsEngine'];
  let voice: string;

  if (options?.voiceOverride) {
    engine = activeSettingsRef.ttsEngine === 'browser' ? 'browser' : activeSettingsRef.ttsEngine || 'free-cloud';
    voice = options.voiceOverride;
  } else if (options?.role === 'dialogue' && options.speakerGender) {
    const resolved = resolveDialogueVoice(accent, options.speakerGender, activeSettingsRef);
    engine = resolved.engine;
    voice = resolved.voiceId;
  } else if (activeSettingsRef.ttsEngine === 'openai' || activeSettingsRef.ttsEngine === 'azure') {
    engine = activeSettingsRef.ttsEngine;
    voice =
      engine === 'openai'
        ? activeSettingsRef.openaiTtsVoice || ''
        : activeSettingsRef.azureVoiceName || '';
  } else {
    const primary = resolvePrimaryVoice(activeSettingsRef);
    const resolved =
      options?.explicitAccent && primary.entry && primary.entry.accent !== accent
        ? resolveDialogueVoice(accent, primary.entry.gender, activeSettingsRef)
        : primary;
    engine = resolved.engine;
    voice = resolved.voiceId;
  }

  if (engine === 'browser') return;
  if (engine === 'local-clone') {
    void fetchAudioBlobUrl(text, accent, engine, voice, { priority: 'low' });
    return;
  }
  const key = cacheKey(text, accent, engine, voice);
  if (blobUrlCache.has(key)) return;
  void fetchAudioBlobUrl(text, accent, engine, voice);
}

export function setActiveSpeechRate(speed: number): void {
  if (activeAudio) {
    activeAudio.playbackRate = Math.max(0.6, Math.min(1.6, speed));
  }
}

interface WordTimingSlot {
  index: number;
  startChar: number;
  endChar: number;
  startRatio: number;
  endRatio: number;
}

function buildWordTimingSlots(text: string): WordTimingSlot[] {
  const regex = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;
  const raw: Array<{ index: number; startChar: number; endChar: number; weight: number }> = [];
  let m: RegExpExecArray | null;
  let idx = 0;
  while ((m = regex.exec(text)) !== null) {
    const word = m[0];
    const endChar = m.index + word.length;
    const nextChar = text[endChar] || '';
    // Realistic natural speaking pause weights so highlight holds calmly during commas/dashes/periods
    const pauseBonus = /[,;:—–]/.test(nextChar) ? 5.0 : /[.!?]/.test(nextChar) ? 6.0 : 0;
    raw.push({
      index: idx++,
      startChar: m.index,
      endChar,
      weight: Math.max(2.2, word.length * 0.85 + 1.2 + pauseBonus),
    });
  }
  const total = raw.reduce((a, b) => a + b.weight, 0) || 1;
  let acc = 0;
  return raw.map((item) => {
    const startRatio = acc / total;
    acc += item.weight;
    const endRatio = acc / total;
    return {
      index: item.index,
      startChar: item.startChar,
      endChar: item.endChar,
      startRatio,
      endRatio,
    };
  });
}

function ratioToWordIndex(slots: WordTimingSlot[], ratio: number): number {
  if (slots.length === 0) return -1;
  const clamped = Math.max(0, Math.min(0.9999, ratio));
  for (let i = 0; i < slots.length; i++) {
    if (clamped < slots[i].endRatio) return slots[i].index;
  }
  return slots[slots.length - 1].index;
}

function charIndexToWordIndex(slots: WordTimingSlot[], charIdx: number): number {
  if (slots.length === 0) return -1;
  for (let i = 0; i < slots.length; i++) {
    if (charIdx <= slots[i].endChar) return slots[i].index;
  }
  return slots[slots.length - 1].index;
}

function pickBestBrowserVoice(accent: 'us' | 'uk', preferredVoiceName?: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const hiddenSet = new Set(activeSettingsRef.hiddenVoices || []);

  if (preferredVoiceName) {
    const exact = voices.find((v) => v.name === preferredVoiceName);
    if (exact) return exact;
  }

  const targetPrefix = accent === 'uk' ? 'en-GB' : 'en-US';
  const filtered = voices.filter(
    (v) =>
      /^en[-_]/i.test(v.lang) &&
      !NOVELTY_VOICE_REGEX.test(v.name) &&
      !hiddenSet.has(`browser::${v.name}`)
  );
  const accentMatched = filtered.filter((v) =>
    v.lang.replace('_', '-').toLowerCase().startsWith(targetPrefix.toLowerCase())
  );
  const pool = accentMatched.length > 0 ? accentMatched : filtered;
  if (pool.length === 0) return voices.find((v) => /^en/i.test(v.lang)) || null;
  return [...pool].sort((a, b) => scoreVoiceQuality(b) - scoreVoiceQuality(a))[0];
}

function speakWithBrowser(
  text: string,
  accent: 'us' | 'uk',
  speed: number,
  preferredVoiceName?: string,
  wordSlots?: WordTimingSlot[],
  onWordIndex?: (wordIdx: number) => void
): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = accent === 'uk' ? 'en-GB' : 'en-US';
    utter.rate = Math.max(0.5, Math.min(1.8, speed));
    const chosen = pickBestBrowserVoice(accent, preferredVoiceName);
    if (chosen) {
      utter.voice = chosen;
      utter.lang = chosen.lang;
    }
    let receivedBoundary = false;
    let fallbackTimer: number | null = null;
    if (onWordIndex && wordSlots && wordSlots.length > 0) {
      onWordIndex(0);
      utter.onboundary = (ev) => {
        if (typeof ev.charIndex === 'number') {
          receivedBoundary = true;
          onWordIndex(charIndexToWordIndex(wordSlots, ev.charIndex));
        }
      };
      const estMs = Math.max(700, (wordSlots.length / Math.max(0.5, speed)) * 400);
      const startAt = Date.now();
      fallbackTimer = window.setInterval(() => {
        if (receivedBoundary) return;
        const r = Math.min(0.98, (Date.now() - startAt) / estMs);
        onWordIndex(ratioToWordIndex(wordSlots, r));
      }, 75);
    }
    const finish = () => {
      if (fallbackTimer !== null) window.clearInterval(fallbackTimer);
      resolve();
    };
    utter.onend = finish;
    utter.onerror = finish;
    window.speechSynthesis.speak(utter);
  });
}

export async function playSpeechText(
  text: string,
  options: {
    accent?: 'us' | 'uk';
    speed?: number;
    repeat?: number;
    role?: 'primary' | 'dialogue';
    speakerGender?: VoiceGender;
    explicitAccent?: boolean;
    engineOverride?: AppSettingsData['ttsEngine'];
    voiceOverride?: string;
    forceProbe?: boolean;
    startRatio?: number;
    onProgress?: (ratio: number) => void;
    onWordIndex?: (wordIdx: number) => void;
    onLoadingChange?: (loading: boolean) => void;
    onStart?: () => void;
    onEnd?: () => void;
  } = {}
): Promise<void> {
  const clean = text.trim();
  if (!clean) return;

  const accent = options.accent || activeSettingsRef.accent || 'us';
  const speed = options.speed || activeSettingsRef.ttsSpeed || 1.0;
  const repeat = Math.max(1, options.repeat || 1);
  const wordSlots = options.onWordIndex ? buildWordTimingSlots(clean) : undefined;

  let engine: AppSettingsData['ttsEngine'];
  let voice: string;
  let resolvedAccent = accent;

  if (options.engineOverride !== undefined || options.voiceOverride !== undefined) {
    const rawEngine = options.engineOverride || activeSettingsRef.ttsEngine || 'browser';
    engine = rawEngine === 'free' ? 'browser' : rawEngine;
    voice =
      options.voiceOverride !== undefined
        ? options.voiceOverride
        : engine === 'browser'
          ? activeSettingsRef.browserVoiceName || ''
          : engine === 'cloudflare-aura'
            ? activeSettingsRef.cloudVoiceId || 'thalia'
            : '';
  } else if (options.role === 'dialogue' && options.speakerGender) {
    // Dual-speaker dialogues always resolve from the 4 Accent × Gender slots (美男/美女/英男/英女)!
    const resolved = resolveDialogueVoice(accent, options.speakerGender, activeSettingsRef);
    engine = resolved.engine;
    voice = resolved.voiceId;
    resolvedAccent = resolved.entry?.accent || accent;
  } else if (activeSettingsRef.ttsEngine === 'openai' || activeSettingsRef.ttsEngine === 'azure') {
    engine = activeSettingsRef.ttsEngine;
    voice =
      engine === 'openai'
        ? activeSettingsRef.openaiTtsVoice || 'nova'
        : activeSettingsRef.azureVoiceName || '';
  } else {
    // Primary voice (主音源) powers most scenarios: words, sentences, articles, grammar!
    const primary = resolvePrimaryVoice(activeSettingsRef);
    const resolved =
      options.explicitAccent && primary.entry && primary.entry.accent !== accent
        ? resolveDialogueVoice(accent, primary.entry.gender, activeSettingsRef)
        : primary;
    engine = resolved.engine;
    voice = resolved.voiceId;
    resolvedAccent = resolved.entry?.accent || accent;
  }

  stopCurrentSpeech();
  const mySeq = playbackSeq;
  options.onStart?.();

  try {
    // 1. Browser High-Quality Multi-Voice Mode (instant, natural human voices on macOS/Chrome/Edge!)
    if (engine === 'browser') {
      for (let i = 0; i < repeat; i++) {
        if (mySeq !== playbackSeq) return;
        const wordCount = Math.max(2, clean.split(/\s+/).length);
        const estMs = Math.max(900, (wordCount / Math.max(0.5, speed)) * 410);
        const startAt = Date.now();
        const progTimer = options.onProgress
          ? window.setInterval(() => {
              if (mySeq !== playbackSeq) return;
              const r = Math.min(0.96, (Date.now() - startAt) / estMs);
              options.onProgress?.(r);
            }, 100)
          : null;
        try {
          await speakWithBrowser(clean, resolvedAccent, speed, voice, wordSlots, (wIdx) => {
            if (mySeq === playbackSeq) options.onWordIndex?.(wIdx);
          });
        } finally {
          if (progTimer !== null) window.clearInterval(progTimer);
        }
        if (mySeq !== playbackSeq) return;
        options.onProgress?.(1);
        if (i < repeat - 1) {
          await new Promise((r) => setTimeout(r, 280));
        }
      }
      return;
    }

    // 2. Ordered ENEN Chain / Cloud TTS Mode (Strictly respects ttsAllowFallback!)
    const allowFallback = Boolean(activeSettingsRef.ttsAllowFallback);
    const voiceLabel = describeVoiceLabel(engine, voice, resolvedAccent);

    options.onLoadingChange?.(true);
    let loadingNoticeId: number | null = null;
    const loadingNoticeTimer = window.setTimeout(() => {
      if (mySeq !== playbackSeq) return;
      loadingNoticeId = emitTtsStatusNotice({
        kind: 'loading',
        title: `正在请求 ${voiceLabel}…`,
        detail: allowFallback
          ? '首次合成或跨网请求可能需要数秒，完成后将自动缓存秒播。'
          : '当前为严格声源模式（已关闭兜底切换），将耐心等待设定音源返回。',
      });
    }, 550);

    let audioResult: FetchAudioResult = { item: null };
    try {
      audioResult = await fetchAudioBlobUrl(clean, resolvedAccent, engine, voice, {
        priority: 'high',
        forceProbe: options.forceProbe,
      });
    } finally {
      window.clearTimeout(loadingNoticeTimer);
      if (loadingNoticeId !== null) dismissTtsStatusNotice(loadingNoticeId);
      if (mySeq === playbackSeq) options.onLoadingChange?.(false);
    }
    if (mySeq !== playbackSeq) return;

    const audioItem = audioResult.item;
    if (audioItem && audioResult.fallbackNotice) {
      emitTtsStatusNotice({
        kind: 'fallback',
        title: '已使用兜底音源播报',
        detail: audioResult.fallbackNotice,
        openVoiceSettings: true,
        autoHideMs: 5500,
      });
    }

    for (let i = 0; i < repeat; i++) {
      if (mySeq !== playbackSeq) return;
      if (audioItem) {
        await new Promise<void>((resolve) => {
          if (mySeq !== playbackSeq) {
            resolve();
            return;
          }
          const audio = new Audio(audioItem.url);
          audio.playbackRate = Math.max(0.6, Math.min(1.6, speed));
          (audio as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean }).preservesPitch = true;
          (audio as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean }).webkitPreservesPitch = true;
          activeAudio = audio;

          // Apply tempo-preserving male voice pitch-shifter ONLY for synthesized free-cloud male fallback
          if (audioItem.needsMaleShift) {
            activeCleanupGraph = attachMalePitchShifter(audio);
          }

          const stopRaf = () => {
            if (activeRafId !== null) {
              cancelAnimationFrame(activeRafId);
              activeRafId = null;
            }
          };

          const cleanupNode = () => {
            stopRaf();
            if (activeCleanupGraph) {
              activeCleanupGraph();
              activeCleanupGraph = null;
            }
          };

          const tickProgress = () => {
            if (mySeq !== playbackSeq || activeAudio !== audio) return;
            if (audio.paused || audio.ended) {
              stopRaf();
              return;
            }
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
              const r = Math.min(1, audio.currentTime / audio.duration);
              options.onProgress?.(r);
              if (wordSlots && options.onWordIndex) {
                const wordRatio = Math.min(0.9999, r);
                options.onWordIndex(ratioToWordIndex(wordSlots, wordRatio));
              }
            }
            if (!audio.paused && !audio.ended) {
              activeRafId = requestAnimationFrame(tickProgress);
            }
          };

          const applyStartRatio = () => {
            if (
              typeof options.startRatio === 'number' &&
              options.startRatio > 0 &&
              options.startRatio < 0.95 &&
              Number.isFinite(audio.duration) &&
              audio.duration > 0
            ) {
              audio.currentTime = audio.duration * options.startRatio;
            }
          };
          audio.onloadedmetadata = applyStartRatio;
          audio.onplay = () => {
            if (wordSlots && options.onWordIndex) {
              options.onWordIndex(
                ratioToWordIndex(wordSlots, typeof options.startRatio === 'number' ? options.startRatio : 0)
              );
            }
            stopRaf();
            activeRafId = requestAnimationFrame(tickProgress);
          };
          audio.onended = () => {
            cleanupNode();
            if (activeAudio === audio) activeAudio = null;
            if (mySeq === playbackSeq) options.onProgress?.(1);
            resolve();
          };
          const handlePlayFailure = (reason: string) => {
            cleanupNode();
            if (activeAudio === audio) activeAudio = null;
            if (mySeq !== playbackSeq) {
              resolve();
              return;
            }
            if (!allowFallback) {
              emitTtsStatusNotice({
                kind: 'error',
                title: `${voiceLabel} 播放失败`,
                detail: `${reason}（已关闭兜底切换，未改用其他声源）`,
                openVoiceSettings: true,
                autoHideMs: 7000,
              });
              resolve();
              return;
            }
            const browserVoice = pickBestBrowserVoice(resolvedAccent);
            emitTtsStatusNotice({
              kind: 'fallback',
              title: `已兜底切换为浏览器朗读`,
              detail: `${voiceLabel} 播放异常（${reason}），本次已改用系统声源：${browserVoice?.name || '默认浏览器英文语音'}`,
              openVoiceSettings: true,
              autoHideMs: 6000,
            });
            void speakWithBrowser(clean, resolvedAccent, speed, undefined, wordSlots, options.onWordIndex).then(
              resolve
            );
          };
          audio.onerror = () => handlePlayFailure('音频解码或播放出错');
          audio.play().catch((err) =>
            handlePlayFailure(err instanceof Error ? err.message : '浏览器阻止自动播放或音频不可播')
          );
        });
      } else {
        if (!allowFallback) {
          emitTtsStatusNotice({
            kind: 'error',
            title: `当前设定音源（${voiceLabel}）暂不可用`,
            detail: `${audioResult.error || '声源请求失败'}（已关闭兜底切换，不会自动切换其他声源）`,
            openVoiceSettings: true,
            autoHideMs: 9000,
          });
          break;
        }
        const browserVoice = pickBestBrowserVoice(resolvedAccent);
        emitTtsStatusNotice({
          kind: 'fallback',
          title: `已兜底切换为浏览器朗读`,
          detail: `${voiceLabel} 暂不可用（${audioResult.error || '请求失败'}），本次已改用系统声源：${browserVoice?.name || '默认浏览器英文语音'}`,
          openVoiceSettings: true,
          autoHideMs: 6500,
        });
        await speakWithBrowser(clean, resolvedAccent, speed, undefined, wordSlots, options.onWordIndex);
      }
      if (mySeq !== playbackSeq) return;
      if (i < repeat - 1) {
        await new Promise((r) => setTimeout(r, 320));
      }
    }
  } finally {
    if (mySeq === playbackSeq) {
      options.onLoadingChange?.(false);
      options.onEnd?.();
    }
  }
}

// Spoken English Evaluation (Browser Web Speech Recognition + MediaRecorder playback)
export interface SpeakingEvalResult {
  transcript: string;
  score: number;
  wordResults: Array<{ expected: string; matched: boolean }>;
  recordingUrl: string | null;
  error?: string;
}

const CONTRACTION_EXPANSIONS: Record<string, string> = {
  dont: 'do not',
  doesnt: 'does not',
  didnt: 'did not',
  cant: 'can not',
  cannot: 'can not',
  wont: 'will not',
  isnt: 'is not',
  arent: 'are not',
  wasnt: 'was not',
  werent: 'were not',
  havent: 'have not',
  hasnt: 'has not',
  hadnt: 'had not',
  wouldnt: 'would not',
  couldnt: 'could not',
  shouldnt: 'should not',
  im: 'i am',
  youre: 'you are',
  were: 'we are',
  theyre: 'they are',
  hes: 'he is',
  shes: 'she is',
  its: 'it is',
  thats: 'that is',
  theres: 'there is',
  whats: 'what is',
  lets: 'let us',
  ive: 'i have',
  youve: 'you have',
  weve: 'we have',
  theyve: 'they have',
  ill: 'i will',
  youll: 'you will',
  hell: 'he will',
  shell: 'she will',
  well: 'we will',
  theyll: 'they will',
  id: 'i would',
  youd: 'you would',
  hed: 'he would',
  shed: 'she would',
  wed: 'we would',
  theyd: 'they would',
};

const NUMBER_WORDS: Record<string, string> = {
  '0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four',
  '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine',
  '10': 'ten', '11': 'eleven', '12': 'twelve', '13': 'thirteen', '14': 'fourteen',
  '15': 'fifteen', '16': 'sixteen', '17': 'seventeen', '18': 'eighteen', '19': 'nineteen',
  '20': 'twenty', '30': 'thirty', '40': 'forty', '50': 'fifty',
  '60': 'sixty', '70': 'seventy', '80': 'eighty', '90': 'ninety', '100': 'hundred',
};

function normalizeSpokenWord(w: string): string {
  const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '');
  return NUMBER_WORDS[clean] || clean;
}

function expandTranscriptString(tokens: string[]): string {
  return tokens.map((t) => CONTRACTION_EXPANSIONS[t] || t).join(' ');
}

export function evaluateSpokenTranscript(expectedSentence: string, transcript: string): {
  score: number;
  wordResults: Array<{ expected: string; matched: boolean }>;
} {
  const expectedWords = expectedSentence.match(/[A-Za-z0-9']+/g) || [];
  const spokenTokens = (transcript.match(/[A-Za-z0-9']+/g) || []).map(normalizeSpokenWord);
  const spokenExpanded = expandTranscriptString(spokenTokens);

  let pointer = 0;
  let matchedCount = 0;
  const wordResults = expectedWords.map((exp) => {
    const normExp = normalizeSpokenWord(exp);
    const idx = spokenTokens.findIndex((tok, i) => i >= pointer && i <= pointer + 4 && tok === normExp);
    if (idx !== -1) {
      pointer = idx + 1;
      matchedCount++;
      return { expected: exp, matched: true };
    }
    const expanded = CONTRACTION_EXPANSIONS[normExp];
    if (expanded && spokenExpanded.includes(expanded)) {
      matchedCount++;
      return { expected: exp, matched: true };
    }
    // Also match when expected is expanded ("do not") and transcript contracted ("don't")
    if (spokenExpanded.split(' ').includes(normExp)) {
      matchedCount++;
      return { expected: exp, matched: true };
    }
    return { expected: exp, matched: false };
  });

  const score = expectedWords.length > 0 ? Math.round((matchedCount / expectedWords.length) * 100) : 0;
  return { score, wordResults };
}
