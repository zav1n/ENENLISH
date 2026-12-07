import type { AppSettingsData } from '../types';
import { getStoredPasscode } from './api';

export interface CuratedBrowserVoice {
  name: string;
  lang: string;
  label: string;
  accentTag: string;
  tier: 'premium' | 'natural' | 'standard';
}

export const CLOUD_HD_VOICES: Array<{
  id: string;
  name: string;
  accent: 'us' | 'uk';
  desc: string;
}> = [
  {
    id: 'youdao-us',
    name: '有道词典 · 真人美音',
    accent: 'us',
    desc: 'Qwerty Learner / 欧路等主流背词软件同款标准真人美音（单词/短语极清晰，长句自动衔接 Google 美音）',
  },
  {
    id: 'google-us',
    name: 'Google · 标准美音',
    accent: 'us',
    desc: '全球最通用标准美式高清女声 · 吐字清晰自然，单词与长句全支持',
  },
  {
    id: 'youdao-uk',
    name: '有道词典 · 真人英音',
    accent: 'uk',
    desc: '主流背词软件同款牛津/BBC 质感真人词典英音（单词/短语极清晰，长句自动衔接 Google 英音）',
  },
  {
    id: 'google-uk',
    name: 'Google · 标准英音',
    accent: 'uk',
    desc: '全球最通用纯正标准英式高清女声 · 单词与长句全支持',
  },
];

export const CLOUD_AURA_VOICES: Array<{
  id: string;
  name: string;
  accent: 'us' | 'uk';
  tag: string;
  desc: string;
}> = [
  {
    id: 'thalia',
    name: '美式神经音 (Thalia)',
    accent: 'us',
    tag: '🇺🇸 美式神经音',
    desc: '部署至 Cloudflare 并开启 AI 绑定后启用原生 Aura-2 美式神经音（本地预览自动回落至云端标准美音）',
  },
  {
    id: 'pandora',
    name: '英式神经音 (Pandora)',
    accent: 'uk',
    tag: '🇬🇧 英式神经音',
    desc: '部署至 Cloudflare 并开启 AI 绑定后启用原生 Aura-2 英式神经音（本地预览自动回落至云端标准英音）',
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

export interface UnifiedVoiceEntry {
  uid: string;          // Unique persistent ID e.g. "cloud::youdao-us" | "browser::Google US English" | "cf::thalia"
  code: string;         // Friendly short identifier e.g. "V01", "V02" for easy selection/removal
  engine: 'browser' | 'free-cloud' | 'cloudflare-aura';
  voiceId: string;
  name: string;
  accent: 'us' | 'uk';
  accentLabel: string;  // "🇺🇸 美音" | "🇬🇧 英音"
  qualityTag: '高清云音' | '高清' | '推荐' | 'CF 神经音' | '标准';
  sourceNote: string;
}

// Strict whitelist/scoring for popular, authentic US & UK English voices ONLY
// (Excludes novelty, Daniel, and Eloquence robot voices like Flo/Eddy/Reed/Sandy/Shelley)
const NOVELTY_VOICE_REGEX =
  /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Ralph|Junior|Kathy|Grandma|Grandpa|Agnes|Bruce|Vicki|Victoria|Princess|Flo|Eddy|Reed|Sandy|Shelley|Daniel/i;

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
  if (/^(Samantha|Ava|Allison|Zoe|Alex|Serena|Oliver|Kate|Arthur|Martha|Aaron|Nicky)(\s|\(|$)/i.test(n)) {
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
    // Keep only recognized authentic/popular US & UK voices (score >= 50)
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
        tier,
      };
    });
}

export function getUnifiedUsUkVoiceList(): UnifiedVoiceEntry[] {
  const browser = getCuratedBrowserEnglishVoices();
  const entries: Omit<UnifiedVoiceEntry, 'code'>[] = [];

  // 1. Most popular HD Cloud Standard Voices (3 US + 3 UK, ready immediately both locally & on Cloudflare!)
  for (const hd of CLOUD_HD_VOICES) {
    entries.push({
      uid: `cloud::${hd.id}`,
      engine: 'free-cloud',
      voiceId: hd.id,
      name: hd.name,
      accent: hd.accent,
      accentLabel: hd.accent === 'uk' ? '🇬🇧 英音' : '🇺🇸 美音',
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
      accentLabel: acc === 'uk' ? '🇬🇧 英音' : '🇺🇸 美音',
      qualityTag: v.tier === 'premium' ? '高清' : v.tier === 'natural' ? '推荐' : '标准',
      sourceNote: v.tier === 'premium' ? '浏览器高清自然人声 · 零延迟' : '系统正宗原声 · 零延迟',
    });
  }

  // 3. Cloudflare Workers AI Deepgram Aura-2 Neural Voices (1 US + 1 UK merged)
  for (const cf of CLOUD_AURA_VOICES) {
    entries.push({
      uid: `cf::${cf.id}`,
      engine: 'cloudflare-aura',
      voiceId: cf.id,
      name: `CF Aura-2 · ${cf.name}`,
      accent: cf.accent,
      accentLabel: cf.accent === 'uk' ? '🇬🇧 英音' : '🇺🇸 美音',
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
  cloudVoiceId: 'youdao-us',
  preferredUsVoice: '',
  preferredUkVoice: '',
  hiddenVoices: [],
  openaiTtsVoice: 'nova',
  azureVoiceName: 'en-US-AndrewNeural',
  ttsSpeed: 1.0,
};

export function syncSpeechSettings(settings: AppSettingsData): void {
  activeSettingsRef = {
    ttsEngine: settings.ttsEngine,
    accent: settings.accent,
    browserVoiceName: settings.browserVoiceName,
    cloudVoiceId: settings.cloudVoiceId,
    preferredUsVoice: settings.preferredUsVoice,
    preferredUkVoice: settings.preferredUkVoice,
    hiddenVoices: settings.hiddenVoices,
    openaiTtsVoice: settings.openaiTtsVoice,
    azureVoiceName: settings.azureVoiceName,
    ttsSpeed: settings.ttsSpeed,
  };
}

const blobUrlCache = new Map<string, string>();
let activeAudio: HTMLAudioElement | null = null;
let playbackSeq = 0;

function cacheKey(text: string, accent: 'us' | 'uk', engine: string, voice: string): string {
  return `${engine}::${voice}::${accent}::${text.trim().toLowerCase()}`;
}

async function fetchAudioBlobUrl(
  text: string,
  accent: 'us' | 'uk',
  engine: string,
  voice: string
): Promise<string | null> {
  const key = cacheKey(text, accent, engine, voice);
  const existing = blobUrlCache.get(key);
  if (existing) return existing;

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
    if (!resp.ok || resp.status === 204) return null;
    const contentType = resp.headers.get('Content-Type') || '';
    if (!contentType.includes('audio')) return null;
    const blob = await resp.blob();
    if (blob.size < 256) return null;
    const url = URL.createObjectURL(blob);
    blobUrlCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}

export function prefetchSpeech(text: string, accent: 'us' | 'uk' = 'us'): void {
  if (!text.trim()) return;
  const resolved = resolvePreferredVoiceForAccent(accent, activeSettingsRef);
  const engine =
    activeSettingsRef.ttsEngine === 'openai' || activeSettingsRef.ttsEngine === 'azure'
      ? activeSettingsRef.ttsEngine
      : resolved.engine;
  if (engine === 'browser') return; // Browser voices are instant and zero-network
  const voice =
    engine === 'openai'
      ? activeSettingsRef.openaiTtsVoice || ''
      : engine === 'azure'
        ? activeSettingsRef.azureVoiceName || ''
        : resolved.voiceId;
  const key = cacheKey(text, accent, engine, voice);
  if (blobUrlCache.has(key)) return;
  void fetchAudioBlobUrl(text, accent, engine, voice);
}

export function stopCurrentSpeech(): void {
  playbackSeq += 1;
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function normalizeVoiceUid(uid?: string): string {
  if (!uid) return '';
  if (uid === 'cloud::baidu-us') return 'cloud::google-us';
  if (uid === 'cloud::baidu-uk' || uid === 'browser::Daniel') return 'cloud::google-uk';
  if (['cf::asteria', 'cf::apollo', 'cf::orion', 'cf::luna', 'cf::arcas'].includes(uid)) {
    return 'cf::thalia';
  }
  if (['cf::draco', 'cf::athena', 'cf::helios'].includes(uid)) {
    return 'cf::pandora';
  }
  return uid;
}

export function resolvePreferredVoiceForAccent(
  accent: 'us' | 'uk',
  settings: Partial<AppSettingsData> = activeSettingsRef
): { engine: 'browser' | 'free-cloud' | 'cloudflare-aura'; voiceId: string; entry: UnifiedVoiceEntry | null } {
  const all = getUnifiedUsUkVoiceList();
  const hiddenSet = new Set(settings.hiddenVoices || []);
  const visible = all.filter((v) => !hiddenSet.has(v.uid));
  const pool = visible.length > 0 ? visible : all;

  const explicitUid = normalizeVoiceUid(
    accent === 'uk' ? settings.preferredUkVoice : settings.preferredUsVoice
  );
  if (explicitUid) {
    const found = pool.find((v) => v.uid === explicitUid);
    if (found) return { engine: found.engine, voiceId: found.voiceId, entry: found };
  }

  // Fallback to currently active global voice IF its accent matches
  const activeEngine: 'browser' | 'free-cloud' | 'cloudflare-aura' =
    settings.ttsEngine === 'cloudflare-aura'
      ? 'cloudflare-aura'
      : settings.ttsEngine === 'free-cloud'
        ? 'free-cloud'
        : 'browser';
  const activeId =
    activeEngine === 'browser' ? settings.browserVoiceName : settings.cloudVoiceId;
  if (activeId) {
    const activeEntry = pool.find(
      (v) => v.engine === activeEngine && v.voiceId === activeId && v.accent === accent
    );
    if (activeEntry) {
      return { engine: activeEntry.engine, voiceId: activeEntry.voiceId, entry: activeEntry };
    }
  }

  // Otherwise pick the #1 highest-quality non-hidden HD cloud or browser voice for that accent
  const bestLocalOrCloud = pool.find(
    (v) => (v.engine === 'free-cloud' || v.engine === 'browser') && v.accent === accent
  );
  if (bestLocalOrCloud) {
    return {
      engine: bestLocalOrCloud.engine,
      voiceId: bestLocalOrCloud.voiceId,
      entry: bestLocalOrCloud,
    };
  }
  const bestAny = pool.find((v) => v.accent === accent) || pool[0] || null;
  if (bestAny) {
    return { engine: bestAny.engine, voiceId: bestAny.voiceId, entry: bestAny };
  }
  return { engine: 'free-cloud', voiceId: accent === 'uk' ? 'youdao-uk' : 'youdao-us', entry: null };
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
  preferredVoiceName?: string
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
    utter.onend = () => resolve();
    utter.onerror = () => resolve();
    window.speechSynthesis.speak(utter);
  });
}

export async function playSpeechText(
  text: string,
  options: {
    accent?: 'us' | 'uk';
    speed?: number;
    repeat?: number;
    engineOverride?: AppSettingsData['ttsEngine'];
    voiceOverride?: string;
    onStart?: () => void;
    onEnd?: () => void;
  } = {}
): Promise<void> {
  const clean = text.trim();
  if (!clean) return;

  const accent = options.accent || activeSettingsRef.accent || 'us';
  const speed = options.speed || activeSettingsRef.ttsSpeed || 1.0;
  const repeat = Math.max(1, options.repeat || 1);

  let engine: AppSettingsData['ttsEngine'];
  let voice: string;

  if (options.engineOverride !== undefined || options.voiceOverride !== undefined) {
    const rawEngine = options.engineOverride || activeSettingsRef.ttsEngine || 'browser';
    engine = rawEngine === 'free' ? 'browser' : rawEngine;
    voice =
      options.voiceOverride !== undefined
        ? options.voiceOverride
        : engine === 'browser'
          ? activeSettingsRef.browserVoiceName || ''
          : engine === 'cloudflare-aura'
            ? activeSettingsRef.cloudVoiceId || 'asteria'
            : '';
  } else {
    // Always honor user's pre-configured US / UK voice from Global Settings (never hidden voices!)
    const resolved = resolvePreferredVoiceForAccent(accent, activeSettingsRef);
    engine = resolved.engine;
    voice = resolved.voiceId;
  }

  stopCurrentSpeech();
  const mySeq = playbackSeq;
  options.onStart?.();

  try {
    // 1. Browser High-Quality Multi-Voice Mode (instant, natural human voices on macOS/Chrome/Edge!)
    if (engine === 'browser') {
      for (let i = 0; i < repeat; i++) {
        if (mySeq !== playbackSeq) return;
        await speakWithBrowser(clean, accent, speed, voice);
        if (mySeq !== playbackSeq) return;
        if (i < repeat - 1) {
          await new Promise((r) => setTimeout(r, 280));
        }
      }
      return;
    }

    // 2. Cloud TTS Mode (HD Cloud: Youdao/Google/Baidu | CF Deepgram Aura-2 | OpenAI | Azure) with Browser Fallback
    const blobUrl = await fetchAudioBlobUrl(clean, accent, engine, voice);
    if (mySeq !== playbackSeq) return;

    for (let i = 0; i < repeat; i++) {
      if (mySeq !== playbackSeq) return;
      if (blobUrl) {
        await new Promise<void>((resolve) => {
          if (mySeq !== playbackSeq) {
            resolve();
            return;
          }
          const audio = new Audio(blobUrl);
          audio.playbackRate = Math.max(0.6, Math.min(1.6, speed));
          activeAudio = audio;
          audio.onended = () => {
            if (activeAudio === audio) activeAudio = null;
            resolve();
          };
          audio.onerror = () => {
            if (activeAudio === audio) activeAudio = null;
            if (mySeq !== playbackSeq) {
              resolve();
              return;
            }
            void speakWithBrowser(clean, accent, speed).then(resolve);
          };
          audio.play().catch(() => {
            if (activeAudio === audio) activeAudio = null;
            if (mySeq !== playbackSeq) {
              resolve();
              return;
            }
            void speakWithBrowser(clean, accent, speed).then(resolve);
          });
        });
      } else {
        await speakWithBrowser(clean, accent, speed);
      }
      if (mySeq !== playbackSeq) return;
      if (i < repeat - 1) {
        await new Promise((r) => setTimeout(r, 320));
      }
    }
  } finally {
    if (mySeq === playbackSeq) {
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

function normalizeSpokenWord(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function evaluateSpokenTranscript(expectedSentence: string, transcript: string): {
  score: number;
  wordResults: Array<{ expected: string; matched: boolean }>;
} {
  const expectedWords = expectedSentence.match(/[A-Za-z0-9']+/g) || [];
  const spokenSet = (transcript.match(/[A-Za-z0-9']+/g) || []).map(normalizeSpokenWord);

  let pointer = 0;
  let matchedCount = 0;
  const wordResults = expectedWords.map((exp) => {
    const normExp = normalizeSpokenWord(exp);
    const idx = spokenSet.findIndex((tok, i) => i >= pointer && i <= pointer + 3 && tok === normExp);
    if (idx !== -1) {
      pointer = idx + 1;
      matchedCount++;
      return { expected: exp, matched: true };
    }
    if (normExp === 'dont' && spokenSet.join(' ').includes('do not')) {
      matchedCount++;
      return { expected: exp, matched: true };
    }
    if (normExp === 'lets' && spokenSet.join(' ').includes('let us')) {
      matchedCount++;
      return { expected: exp, matched: true };
    }
    return { expected: exp, matched: false };
  });

  const score = expectedWords.length > 0 ? Math.round((matchedCount / expectedWords.length) * 100) : 0;
  return { score, wordResults };
}
