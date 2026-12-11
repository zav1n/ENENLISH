import type { EnenTtsChainItem, EnenTtsNodeId } from '../types';
import { getStoredPasscode } from './api';
import { computeAudioHashKey, getCachedAudioUrl, putCachedAudioBlob } from './audioHashCache';

export const DEFAULT_LOCAL_TTS_URL = 'http://127.0.0.1:8765';

export const DEFAULT_ENEN_TTS_CHAIN: EnenTtsChainItem[] = [
  { id: 'r2', enabled: true },
  { id: 'remote', enabled: true },
  { id: 'local', enabled: true },
];

export type EnenVoiceId = 'ENEN-US' | 'ENEN-UK' | 'ENEN-UK-Classic';
export type LocalCloneEngineId = 'auto' | 'qwen' | 'kokoro' | 'fast' | 'xvec';
export type EnenSourceKind = 'cache' | 'r2' | 'remote' | 'local';

export interface LocalClonedTtsRequest {
  text: string;
  voice: EnenVoiceId;
  engine?: LocalCloneEngineId;
  speed?: number;
  pause?: number;
  shadowing?: boolean;
  repeat?: number;
  format?: 'mp3' | 'wav';
  baseUrl?: string;
  chain?: EnenTtsChainItem[];
  allowFallback?: boolean;
  priority?: 'high' | 'low';
  forceProbe?: boolean;
}

export interface LocalClonedTtsResult {
  url: string;
  hash: string;
  fromCache: boolean;
  source?: EnenSourceKind;
  voice?: string;
  engine?: string;
  durationSec?: number;
  generationSec?: number;
  rtf?: number;
}

export type EnenTtsAttemptResult =
  | { ok: true; result: LocalClonedTtsResult }
  | { ok: false; error: string; trace: string[] };

const VALID_NODES = new Set<EnenTtsNodeId>(['r2', 'remote', 'local']);

export function normalizeEnenTtsChain(raw?: EnenTtsChainItem[] | null): EnenTtsChainItem[] {
  const seen = new Set<EnenTtsNodeId>();
  const out: EnenTtsChainItem[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || !VALID_NODES.has(item.id) || seen.has(item.id)) continue;
      seen.add(item.id);
      out.push({ id: item.id, enabled: item.enabled !== false });
    }
  }
  for (const def of DEFAULT_ENEN_TTS_CHAIN) {
    if (!seen.has(def.id)) {
      out.push({ ...def });
    }
  }
  return out;
}

export function normalizeLocalTtsUrl(url?: string): string {
  const raw = (url || '').trim();
  if (!raw) return DEFAULT_LOCAL_TTS_URL;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return raw.replace(/\/+$/, '');
    }
  } catch {
    // ignore invalid URL
  }
  return DEFAULT_LOCAL_TTS_URL;
}

// Offline cooldown only applies when fallback mode is ON (strict mode always retries on demand)
const OFFLINE_COOLDOWN_MS = 12_000;
let lastLocalOfflineAt = 0;

export function resetLocalTtsOfflineCooldown(): void {
  lastLocalOfflineAt = 0;
}

export async function checkLocalTtsHealth(
  baseUrl?: string,
  timeoutMs = 2500
): Promise<{ online: boolean; voices: string[]; latencyMs?: number; error?: string }> {
  const endpoint = normalizeLocalTtsUrl(baseUrl);
  const t0 = performance.now();
  try {
    const resp = await fetch(`${endpoint}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!resp.ok) {
      return { online: false, voices: [], error: `HTTP ${resp.status}` };
    }
    const data = (await resp.json().catch(() => ({}))) as {
      status?: string;
      voices?: string[];
    };
    const latencyMs = Math.round(performance.now() - t0);
    if (data.status !== 'ok') {
      return { online: false, voices: [], error: '健康检查返回异常' };
    }
    lastLocalOfflineAt = 0;

    let voices: string[] =
      Array.isArray(data.voices) && data.voices.length > 0 ? data.voices : [];
    if (voices.length === 0) {
      try {
        const vResp = await fetch(`${endpoint}/v1/voices`, {
          signal: AbortSignal.timeout(2000),
        });
        if (vResp.ok) {
          const vJson = (await vResp.json()) as { voices?: Array<{ id: string }> };
          if (Array.isArray(vJson.voices) && vJson.voices.length > 0) {
            voices = vJson.voices.map((v) => v.id);
          }
        }
      } catch {
        // ignore
      }
    }
    return {
      online: true,
      voices: voices.length > 0 ? voices : ['ENEN-US', 'ENEN-UK'],
      latencyMs,
    };
  } catch (err) {
    return {
      online: false,
      voices: [],
      error: err instanceof Error ? err.message : '无法连接 ENEN 本地 TTS 服务',
    };
  }
}

// ==================== Priority Queues + In-Flight Deduplication ====================
interface QueueTask {
  priority: 'high' | 'low';
  run: () => Promise<void>;
}

const serialQueue: QueueTask[] = [];
let queueRunning = false;
const inFlightByHash = new Map<string, Promise<EnenTtsAttemptResult>>();

// Priority concurrency queue (max 2 concurrent remote/R2 requests; user-clicked high priority preempts prefetches!)
const remoteQueue: QueueTask[] = [];
let remoteActiveCount = 0;
const MAX_REMOTE_CONCURRENCY = 2;

function enqueueRemote<T>(priority: 'high' | 'low', work: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const task: QueueTask = {
      priority,
      run: async () => {
        try {
          resolve(await work());
        } catch (err) {
          reject(err);
        }
      },
    };
    if (priority === 'high') {
      const firstLowIdx = remoteQueue.findIndex((t) => t.priority === 'low');
      if (firstLowIdx === -1) {
        remoteQueue.push(task);
      } else {
        remoteQueue.splice(firstLowIdx, 0, task);
      }
    } else {
      remoteQueue.push(task);
    }
    drainRemoteQueue();
  });
}

function drainRemoteQueue(): void {
  while (remoteActiveCount < MAX_REMOTE_CONCURRENCY && remoteQueue.length > 0) {
    const next = remoteQueue.shift();
    if (!next) break;
    remoteActiveCount += 1;
    void next.run().finally(() => {
      remoteActiveCount = Math.max(0, remoteActiveCount - 1);
      drainRemoteQueue();
    });
  }
}

let lastWarmSentAt = 0;
const WARM_COOLDOWN_MS = 45_000;

/** Silently wakes up sleeping serverless remote TTS containers (e.g. Modal GPU) in background. */
export function warmEnenRemoteTts(): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastWarmSentAt < WARM_COOLDOWN_MS) return;
  lastWarmSentAt = now;
  void fetch('/api/tts/enen/warm', {
    method: 'POST',
    headers: buildApiHeaders(),
    keepalive: true,
  }).catch(() => undefined);
}

function enqueueSerial<T>(priority: 'high' | 'low', work: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const task: QueueTask = {
      priority,
      run: async () => {
        try {
          resolve(await work());
        } catch (err) {
          reject(err);
        }
      },
    };
    if (priority === 'high') {
      const firstLowIdx = serialQueue.findIndex((t) => t.priority === 'low');
      if (firstLowIdx === -1) {
        serialQueue.push(task);
      } else {
        serialQueue.splice(firstLowIdx, 0, task);
      }
    } else {
      serialQueue.push(task);
    }
    void drainQueue();
  });
}

async function drainQueue(): Promise<void> {
  if (queueRunning) return;
  queueRunning = true;
  try {
    while (serialQueue.length > 0) {
      const next = serialQueue.shift();
      if (next) {
        await next.run();
      }
    }
  } finally {
    queueRunning = false;
  }
}

function buildApiHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  const passcode = getStoredPasscode();
  if (passcode) headers['X-Access-Passcode'] = passcode;
  return headers;
}

async function uploadLocalAudioToR2(
  blob: Blob,
  voice: string,
  text: string,
  speed: number
): Promise<void> {
  try {
    const params = new URLSearchParams({
      voice,
      text: text.trim(),
      speed: String(Number(speed.toFixed(2))),
    });
    await fetch(`/api/tts/enen/r2-cache?${params.toString()}`, {
      method: 'POST',
      headers: buildApiHeaders({ 'Content-Type': blob.type || 'audio/mpeg' }),
      body: blob,
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    // Non-fatal background cache write
  }
}

async function tryCloudEnenStep(params: {
  cleanText: string;
  voice: EnenVoiceId;
  speed: number;
  hash: string;
  step: 'r2' | 'remote' | 'auto';
  saveToR2: boolean;
  allowFallback: boolean;
  priority: 'high' | 'low';
}): Promise<{ ok: true; result: LocalClonedTtsResult } | { ok: false; reason: string }> {
  const { cleanText, voice, speed, hash, step, saveToR2, allowFallback, priority } = params;
  return enqueueRemote(priority, async () => {
    const recheck = await getCachedAudioUrl(hash);
    if (recheck) {
      return {
        ok: true as const,
        result: { url: recheck, hash, fromCache: true, source: 'cache' as const },
      };
    }

    const timeoutMs =
      step === 'r2' ? 15_000 : allowFallback ? 30_000 : 60_000;
    try {
      const resp = await fetch('/api/tts/enen', {
        method: 'POST',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ text: cleanText, voice, speed, step, saveToR2 }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (resp.ok) {
        const ct = resp.headers.get('Content-Type') || '';
        if (ct.includes('audio') || ct.includes('mpeg')) {
          const blob = await resp.blob();
          if (blob.size >= 256) {
            const actualSource = resp.headers.get('X-ENEN-Source') === 'r2' ? 'r2' : 'remote';
            const url = await putCachedAudioBlob(hash, blob, {
              textPreview: cleanText,
              engine: `${voice}/${actualSource}`,
            });
            return {
              ok: true as const,
              result: {
                url,
                hash,
                fromCache: false,
                source: actualSource,
                voice,
                engine: actualSource === 'r2' ? 'r2-cache' : 'remote-enen',
              },
            };
          }
        }
      }
      const errJson = (await resp.json().catch(() => ({}))) as { detail?: string; error?: string };
      return {
        ok: false as const,
        reason: errJson.detail || errJson.error || `HTTP ${resp.status}`,
      };
    } catch (err) {
      return {
        ok: false as const,
        reason:
          err instanceof Error
            ? err.message
            : step === 'r2'
              ? 'R2 查询失败'
              : '远端 ENEN 请求超时',
      };
    }
  });
}

async function tryLocalNode(params: {
  cleanText: string;
  voice: EnenVoiceId;
  engine: LocalCloneEngineId;
  speed: number;
  pause: number;
  shadowing: boolean;
  repeat: number;
  format: 'mp3' | 'wav';
  endpoint: string;
  hash: string;
  priority: 'high' | 'low';
  allowFallback: boolean;
  forceProbe: boolean;
  syncToR2: boolean;
}): Promise<{ ok: true; result: LocalClonedTtsResult } | { ok: false; reason: string }> {
  const {
    cleanText,
    voice,
    engine,
    speed,
    pause,
    shadowing,
    repeat,
    format,
    endpoint,
    hash,
    priority,
    allowFallback,
    forceProbe,
    syncToR2,
  } = params;

  if (
    allowFallback &&
    !forceProbe &&
    lastLocalOfflineAt > 0 &&
    Date.now() - lastLocalOfflineAt < OFFLINE_COOLDOWN_MS
  ) {
    return { ok: false, reason: `本地服务 (${endpoint}) 刚检测离线` };
  }

  return enqueueSerial(priority, async () => {
    const recheck = await getCachedAudioUrl(hash);
    if (recheck) {
      return {
        ok: true as const,
        result: { url: recheck, hash, fromCache: true, source: 'cache' as const },
      };
    }

    const timeoutMs = allowFallback ? 45_000 : 60_000;
    try {
      let resp = await fetch(`${endpoint}/api/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          voice,
          engine,
          speed,
          pause,
          shadowing,
          repeat,
          language: 'english',
          format,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (resp.status === 404 || resp.status === 405) {
        resp = await fetch(`${endpoint}/v1/audio/speech`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'enen-tts',
            input: cleanText,
            voice,
            response_format: format,
            speed,
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      }

      if (!resp.ok) {
        return { ok: false as const, reason: `本地服务返回 HTTP ${resp.status}` };
      }

      const contentType = resp.headers.get('Content-Type') || '';
      if (!contentType.includes('audio') && !contentType.includes('mpeg')) {
        return { ok: false as const, reason: `本地服务返回非音频 (${contentType || 'unknown'})` };
      }

      const blob = await resp.blob();
      if (blob.size < 256) {
        return { ok: false as const, reason: '本地服务返回音频过短' };
      }

      lastLocalOfflineAt = 0;
      const durationSec = Number(resp.headers.get('X-Duration-Seconds') || '') || undefined;
      const generationSec = Number(resp.headers.get('X-Generation-Seconds') || '') || undefined;
      const rtf = Number(resp.headers.get('X-RTF') || '') || undefined;
      const usedVoice = resp.headers.get('X-Voice') || voice;
      const usedEngine = resp.headers.get('X-Engine') || engine;

      const url = await putCachedAudioBlob(hash, blob, {
        textPreview: cleanText,
        engine: `${usedVoice}/${usedEngine}`,
        durationSec,
      });

      // Lazily populate R2 cache in background when R2 node is enabled (backend enforces 9.5 GB ceiling)
      if (syncToR2 && format === 'mp3') {
        void uploadLocalAudioToR2(blob, voice, cleanText, speed);
      }

      return {
        ok: true as const,
        result: {
          url,
          hash,
          fromCache: false,
          source: 'local' as const,
          voice: usedVoice,
          engine: usedEngine,
          durationSec,
          generationSec,
          rtf,
        },
      };
    } catch (err) {
      lastLocalOfflineAt = Date.now();
      const msg = err instanceof Error ? err.message : '无法连接本地 Mac 服务';
      return {
        ok: false as const,
        reason: msg.includes('Failed to fetch')
          ? `未连接本地服务 (${endpoint})，请确认已启动 npm run tts:local`
          : msg,
      };
    }
  });
}

/**
 * Execute the user's ordered ENEN TTS chain (Browser SHA-256 Cache -> User Ordered Chain: R2 / Remote / Local).
 * Returns exact step-by-step trace on failure so strict mode (ttsAllowFallback=false) informs the user clearly.
 */
export async function synthesizeEnenAudio(
  req: LocalClonedTtsRequest
): Promise<EnenTtsAttemptResult> {
  const cleanText = req.text.trim();
  if (!cleanText || !/[A-Za-z]/.test(cleanText)) {
    return { ok: false, error: '内容不包含可朗读的英文文本', trace: ['文本不含英文'] };
  }

  const voice: EnenVoiceId = req.voice || 'ENEN-US';
  const engine: LocalCloneEngineId = req.engine || 'auto';
  const speed = Number((req.speed ?? 1.0).toFixed(2));
  const shadowing = Boolean(req.shadowing);
  const repeat = Math.max(1, Math.min(5, Math.round(req.repeat ?? 1)));
  const format: 'mp3' | 'wav' = req.format || 'mp3';
  const pause = req.pause ?? 0.35;
  const allowFallback = Boolean(req.allowFallback);
  const chain = normalizeEnenTtsChain(req.chain);
  const enabledNodes = chain.filter((n) => n.enabled);
  const r2Enabled = chain.some((n) => n.id === 'r2' && n.enabled);

  const hash = await computeAudioHashKey({
    voice,
    text: cleanText,
    engine,
    speed,
    shadowing,
    repeat,
    format,
  });

  // 1. Instant SHA-256 Browser Cache Hit (Hot RAM -> IndexedDB) — 0ms!
  const cachedUrl = await getCachedAudioUrl(hash);
  if (cachedUrl) {
    return { ok: true, result: { url: cachedUrl, hash, fromCache: true, source: 'cache' } };
  }

  if (enabledNodes.length === 0) {
    return {
      ok: false,
      error: 'ENEN 声源链路已全部关闭，请在设置中至少开启 R2 / 远端 / 本地之一',
      trace: ['所有 ENEN 节点已关闭'],
    };
  }

  // 2. Deduplicate in-flight identical requests
  const existingFlight = inFlightByHash.get(hash);
  if (existingFlight) {
    return existingFlight;
  }

  const endpoint = normalizeLocalTtsUrl(req.baseUrl);
  const priority = req.priority || 'high';
  const forceProbe = Boolean(req.forceProbe);

  const promise = (async (): Promise<EnenTtsAttemptResult> => {
    const trace: string[] = [];

    for (let i = 0; i < enabledNodes.length; i += 1) {
      const node = enabledNodes[i];
      const nextNode = enabledNodes[i + 1];

      // Coalesce adjacent R2 -> Remote into ONE single Worker request (eliminates an entire mobile RTT!)
      if (node.id === 'r2' && nextNode?.id === 'remote') {
        const res = await tryCloudEnenStep({
          cleanText,
          voice,
          speed,
          hash,
          step: 'auto',
          saveToR2: true,
          allowFallback,
          priority,
        });
        if (res.ok) return { ok: true, result: res.result };
        trace.push(`R2 → 远端 ENEN：${res.reason}`);
        i += 1; // consumed both r2 and remote in one shot
      } else if (node.id === 'r2') {
        const res = await tryCloudEnenStep({
          cleanText,
          voice,
          speed,
          hash,
          step: 'r2',
          saveToR2: true,
          allowFallback,
          priority,
        });
        if (res.ok) return { ok: true, result: res.result };
        trace.push(`R2 缓存：${res.reason}`);
      } else if (node.id === 'remote') {
        const res = await tryCloudEnenStep({
          cleanText,
          voice,
          speed,
          hash,
          step: 'remote',
          saveToR2: r2Enabled,
          allowFallback,
          priority,
        });
        if (res.ok) return { ok: true, result: res.result };
        trace.push(`远端 ENEN：${res.reason}`);
      } else if (node.id === 'local') {
        const res = await tryLocalNode({
          cleanText,
          voice,
          engine,
          speed,
          pause,
          shadowing,
          repeat,
          format,
          endpoint,
          hash,
          priority,
          allowFallback,
          forceProbe,
          syncToR2: r2Enabled,
        });
        if (res.ok) return { ok: true, result: res.result };
        trace.push(`本地 Mac：${res.reason}`);
      }
    }

    return {
      ok: false,
      error: trace.join(' → ') || 'ENEN 链路执行失败',
      trace,
    };
  })().finally(() => {
    inFlightByHash.delete(hash);
  });

  inFlightByHash.set(hash, promise);
  return promise;
}

export async function synthesizeLocalClonedAudio(
  req: LocalClonedTtsRequest
): Promise<LocalClonedTtsResult | null> {
  const res = await synthesizeEnenAudio(req);
  return res.ok ? res.result : null;
}
