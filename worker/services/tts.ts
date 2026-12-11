import type { AppSettingsData, Env } from '../types';

// Hard R2 storage safety ceiling: 9.5 GB (reserving 0.5 GB below Cloudflare R2's 10 GB free tier)
export const R2_MAX_SAFE_BYTES = Math.floor(9.5 * 1024 * 1024 * 1024);

export interface R2UsageStats {
  totalBytes: number;
  objectCount: number;
  updatedAt: string;
}

export async function computeEnenR2Key(
  voice: string,
  text: string,
  speed = 1.0
): Promise<{ hash: string; key: string }> {
  const canonical = JSON.stringify({
    voice: voice || 'ENEN-US',
    text: text.trim(),
    speed: Number(speed.toFixed(2)),
    format: 'mp3',
  });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  const safeVoice = (voice || 'ENEN-US').replace(/[^a-zA-Z0-9_-]/g, '_');
  return { hash: hex, key: `tts/${safeVoice}/${hex}.mp3` };
}

export async function getR2TrackedUsage(db: D1Database): Promise<R2UsageStats> {
  const row = await db
    .prepare(`SELECT value FROM app_settings WHERE key = 'r2_tts_usage'`)
    .first<{ value: string }>();
  if (!row) {
    return { totalBytes: 0, objectCount: 0, updatedAt: '' };
  }
  try {
    const parsed = JSON.parse(row.value) as Partial<R2UsageStats>;
    return {
      totalBytes: Number(parsed.totalBytes) || 0,
      objectCount: Number(parsed.objectCount) || 0,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return { totalBytes: 0, objectCount: 0, updatedAt: '' };
  }
}

async function saveR2TrackedUsage(db: D1Database, stats: R2UsageStats): Promise<void> {
  await db
    .prepare(
      `INSERT INTO app_settings (key, value) VALUES ('r2_tts_usage', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    )
    .bind(JSON.stringify(stats))
    .run();
}

export async function syncR2UsageFromBucket(env: Env): Promise<R2UsageStats> {
  if (!env.TTS_BUCKET) {
    return getR2TrackedUsage(env.DB);
  }
  let totalBytes = 0;
  let objectCount = 0;
  let cursor: string | undefined;
  let pages = 0;
  try {
    do {
      const listed = await env.TTS_BUCKET.list({ prefix: 'tts/', cursor, limit: 1000 });
      for (const obj of listed.objects) {
        totalBytes += obj.size || 0;
        objectCount += 1;
      }
      cursor = listed.truncated ? listed.cursor : undefined;
      pages += 1;
    } while (cursor && pages < 25);
  } catch {
    return getR2TrackedUsage(env.DB);
  }
  const stats: R2UsageStats = {
    totalBytes,
    objectCount,
    updatedAt: new Date().toISOString(),
  };
  await saveR2TrackedUsage(env.DB, stats);
  return stats;
}

export async function putEnenAudioToR2(
  env: Env,
  key: string,
  audioBuf: ArrayBuffer,
  meta: { voice: string; textPreview: string }
): Promise<{ cached: boolean; quotaBlocked?: boolean; totalBytes?: number; alreadyExists?: boolean }> {
  if (!env.TTS_BUCKET) return { cached: false };
  if (audioBuf.byteLength < 256 || audioBuf.byteLength > 15 * 1024 * 1024) {
    return { cached: false };
  }

  try {
    const existing = await env.TTS_BUCKET.head(key);
    if (existing) {
      return { cached: true, alreadyExists: true };
    }
  } catch {
    // proceed to write check
  }

  const usage = await getR2TrackedUsage(env.DB);
  if (usage.totalBytes + audioBuf.byteLength > R2_MAX_SAFE_BYTES) {
    return { cached: false, quotaBlocked: true, totalBytes: usage.totalBytes };
  }

  try {
    await env.TTS_BUCKET.put(key, audioBuf, {
      httpMetadata: {
        contentType: 'audio/mpeg',
        cacheControl: 'public, max-age=31536000, immutable',
      },
      customMetadata: {
        voice: meta.voice,
        text: meta.textPreview.slice(0, 80),
      },
    });
    const nextStats: R2UsageStats = {
      totalBytes: usage.totalBytes + audioBuf.byteLength,
      objectCount: usage.objectCount + 1,
      updatedAt: new Date().toISOString(),
    };
    await saveR2TrackedUsage(env.DB, nextStats);
    return { cached: true, totalBytes: nextStats.totalBytes };
  } catch {
    return { cached: false, totalBytes: usage.totalBytes };
  }
}

export async function fetchEnenFromR2(
  env: Env,
  key: string,
  requestUrl: string
): Promise<Response | null> {
  if (!env.TTS_BUCKET) return null;

  const edgeCache =
    typeof caches !== 'undefined' && 'default' in caches
      ? (caches as unknown as { default: Cache }).default
      : null;
  const cacheReq = new Request(`${new URL(requestUrl).origin}/__enen_r2_cache/${key}`);

  if (edgeCache) {
    try {
      const cached = await edgeCache.match(cacheReq);
      if (cached) return cached;
    } catch {
      // ignore local cache API limitation
    }
  }

  const obj = await env.TTS_BUCKET.get(key);
  if (!obj) return null;

  const audioBuf = await obj.arrayBuffer();
  if (audioBuf.byteLength < 256) return null;

  const out = new Response(audioBuf, {
    status: 200,
    headers: {
      'Content-Type': obj.httpMetadata?.contentType || 'audio/mpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-ENEN-Source': 'r2',
      'X-ENEN-R2-Key': key,
    },
  });

  if (edgeCache) {
    try {
      await edgeCache.put(cacheReq, out.clone());
    } catch {
      // ignore
    }
  }

  return out;
}

// Remember last working remote endpoint path per origin to avoid wasted 404 round-trips
const preferredRemotePathByOrigin = new Map<string, '/v1/audio/speech' | '/api/synthesize'>();

export async function cacheEnenEdgeResponse(
  key: string,
  requestUrl: string,
  audioBuf: ArrayBuffer
): Promise<void> {
  const edgeCache =
    typeof caches !== 'undefined' && 'default' in caches
      ? (caches as unknown as { default: Cache }).default
      : null;
  if (!edgeCache || audioBuf.byteLength < 256) return;
  try {
    const cacheReq = new Request(`${new URL(requestUrl).origin}/__enen_r2_cache/${key}`);
    const out = new Response(audioBuf, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-ENEN-Source': 'r2',
        'X-ENEN-R2-Key': key,
      },
    });
    await edgeCache.put(cacheReq, out);
  } catch {
    // ignore edge cache write errors in local dev
  }
}

export async function synthesizeEnenFromRemote(params: {
  origin: string;
  token?: string;
  text: string;
  voice: string;
  speed: number;
}): Promise<{ ok: true; audioBuf: ArrayBuffer; providerPath: string } | { ok: false; status: number; error: string }> {
  const origin = params.origin.trim().replace(/\/+$/, '');
  if (!origin) {
    return { ok: false, status: 404, error: '未配置远端 ENEN TTS 服务地址' };
  }
  let parsed: URL;
  try {
    parsed = new URL(origin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, status: 400, error: '远端 ENEN TTS 地址必须为 http(s)' };
    }
  } catch {
    return { ok: false, status: 400, error: '远端 ENEN TTS 地址格式无效' };
  }

  const authHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (params.token?.trim()) {
    authHeaders.Authorization = `Bearer ${params.token.trim()}`;
  }

  const openAiAttempt = {
    path: '/v1/audio/speech' as const,
    body: {
      model: 'enen-tts',
      input: params.text,
      voice: params.voice,
      response_format: 'mp3',
      speed: params.speed,
    },
  };
  const customAttempt = {
    path: '/api/synthesize' as const,
    body: {
      text: params.text,
      voice: params.voice,
      engine: 'auto',
      speed: params.speed,
      language: 'english',
      format: 'mp3',
    },
  };
  const preferredPath = preferredRemotePathByOrigin.get(origin);
  const attempts =
    preferredPath === '/api/synthesize'
      ? [customAttempt, openAiAttempt]
      : [openAiAttempt, customAttempt];

  let lastStatus = 502;
  let lastError = '远端 ENEN TTS 合成失败';

  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    try {
      const resp = await fetch(`${origin}${attempt.path}`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(attempt.body),
        signal: AbortSignal.timeout(55_000),
      });
      if (resp.ok) {
        const ct = resp.headers.get('Content-Type') || '';
        const buf = await resp.arrayBuffer();
        if (buf.byteLength >= 256 && (ct.includes('audio') || ct.includes('mpeg') || ct.includes('octet-stream'))) {
          preferredRemotePathByOrigin.set(origin, attempt.path);
          return { ok: true, audioBuf: buf, providerPath: attempt.path };
        }
        lastStatus = 502;
        lastError = `远端返回非音频内容 (${ct || 'unknown'})`;
        continue;
      }
      lastStatus = resp.status;
      const errText = (await resp.text().catch(() => '')).slice(0, 160);
      lastError = `远端返回 HTTP ${resp.status}${errText ? `: ${errText}` : ''}`;
      if (resp.status === 401 || resp.status === 403) {
        return { ok: false, status: resp.status, error: '远端 ENEN TTS 鉴权失败，请检查 Bearer Token' };
      }
      if (resp.status !== 404 && resp.status !== 405 && i === 0) {
        break;
      }
    } catch (err) {
      lastStatus = 504;
      lastError = err instanceof Error ? err.message : '连接远端 ENEN TTS 超时';
      break;
    }
  }

  return { ok: false, status: lastStatus, error: lastError };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function synthesizeSpeech(
  text: string,
  accent: 'us' | 'uk',
  settings: AppSettingsData,
  requestUrl: string,
  env?: Env,
  overrides?: { engine?: string; voice?: string }
): Promise<Response> {
  const cleanText = text.trim().slice(0, 300);
  if (!cleanText) {
    return new Response(JSON.stringify({ error: 'Empty text' }), { status: 400 });
  }

  // Prevent query param override from invoking paid engines unless user actually enabled that engine in settings
  const requestedEngine = overrides?.engine;
  const engine =
    requestedEngine === 'openai' || requestedEngine === 'azure'
      ? settings.ttsEngine === requestedEngine
        ? requestedEngine
        : settings.ttsEngine
      : requestedEngine || settings.ttsEngine;
  const voiceParam = (overrides?.voice || '').trim();
  const resolvedVoiceForCache =
    voiceParam ||
    (engine === 'openai'
      ? settings.openaiTtsVoice || 'nova'
      : engine === 'azure'
        ? settings.azureVoiceName || (accent === 'uk' ? 'en-GB-SoniaNeural' : 'en-US-AndrewNeural')
        : settings.cloudVoiceId || (accent === 'uk' ? 'youdao-uk' : 'youdao-us'));

  const allowFallback = Boolean(settings.ttsAllowFallback);

  // Check Cloudflare Edge Cache when available (includes resolved voice ID so switching voice never serves stale audio!)
  const cacheKey = new Request(
    `${new URL(requestUrl).origin}/__tts_cache?t=${encodeURIComponent(cleanText)}&a=${accent}&e=${encodeURIComponent(engine)}&v=${encodeURIComponent(resolvedVoiceForCache)}&fb=${allowFallback ? '1' : '0'}`
  );
  const edgeCache =
    typeof caches !== 'undefined' && 'default' in caches
      ? (caches as unknown as { default: Cache }).default
      : null;

  if (edgeCache && engine !== 'browser') {
    try {
      const cached = await edgeCache.match(cacheKey);
      if (cached) return cached;
    } catch {
      // ignore local dev cache API limitations
    }
  }

  // 1. Cloudflare Workers AI Deepgram Aura-2 Neural TTS (free on CF deploy!)
  if (engine === 'cloudflare-aura' && env?.AI) {
    const speaker = voiceParam || settings.cloudVoiceId || (accent === 'uk' ? 'pandora' : 'thalia');
    const auraAttempts: Array<{ model: string; payload: Record<string, unknown> }> = [
      { model: '@cf/deepgram/aura-2-en', payload: { text: cleanText, speaker, encoding: 'mp3' } },
      {
        model: '@cf/deepgram/aura-1',
        payload: {
          text: cleanText,
          speaker:
            speaker === 'pandora'
              ? 'athena'
              : speaker === 'draco'
                ? 'helios'
                : speaker === 'apollo'
                  ? 'orion'
                  : speaker === 'thalia'
                    ? 'asteria'
                    : speaker,
        },
      },
    ];
    for (const attempt of auraAttempts) {
      try {
        const aiRes = (await env.AI.run(attempt.model, attempt.payload)) as unknown;
        if (aiRes instanceof ReadableStream || aiRes instanceof ArrayBuffer || aiRes instanceof Uint8Array) {
          const out = new Response(aiRes as BodyInit, {
            status: 200,
            headers: {
              'Content-Type': 'audio/mpeg',
              'Cache-Control': 'public, max-age=86400',
              'X-TTS-Provider': `cf-aura-${speaker}`,
            },
          });
          if (edgeCache) {
            try {
              await edgeCache.put(cacheKey, out.clone());
            } catch {
              // ignore
            }
          }
          return out;
        }
      } catch {
        // try next Aura model
      }
    }
    if (!allowFallback) {
      return new Response(
        JSON.stringify({ error: 'Cloudflare Aura 声源合成失败（已关闭兜底切换）' }),
        { status: 503, headers: { 'Content-Type': 'application/json', 'X-TTS-Strict-Error': 'cloudflare-aura' } }
      );
    }
  } else if (engine === 'cloudflare-aura' && !env?.AI && !allowFallback) {
    return new Response(
      JSON.stringify({ error: '当前环境未启用 Cloudflare Workers AI（已关闭兜底切换）' }),
      { status: 503, headers: { 'Content-Type': 'application/json', 'X-TTS-Strict-Error': 'cloudflare-aura-unbound' } }
    );
  }

  // 2. Optional Pro Engine: OpenAI-compatible TTS (8 selectable voices)
  if (engine === 'openai' && settings.openaiTtsKey) {
    try {
      const base = (settings.openaiTtsBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
      const parsedBase = new URL(base);
      if (parsedBase.protocol !== 'https:' && parsedBase.protocol !== 'http:') {
        throw new Error('Invalid OpenAI TTS URL');
      }
      const voice = voiceParam || settings.openaiTtsVoice || 'nova';
      const resp = await fetch(`${base}/audio/speech`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${settings.openaiTtsKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'tts-1',
          voice,
          input: cleanText,
          response_format: 'mp3',
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (resp.ok) {
        const out = new Response(resp.body, {
          status: 200,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Cache-Control': 'public, max-age=86400',
            'X-TTS-Provider': `openai-${voice}`,
          },
        });
        if (edgeCache) {
          try {
            await edgeCache.put(cacheKey, out.clone());
          } catch {
            // ignore
          }
        }
        return out;
      }
    } catch {
      // Fall back below when allowed
    }
    if (!allowFallback) {
      return new Response(
        JSON.stringify({ error: 'OpenAI TTS 合成失败（已关闭兜底切换）' }),
        { status: 503, headers: { 'Content-Type': 'application/json', 'X-TTS-Strict-Error': 'openai' } }
      );
    }
  } else if (engine === 'openai' && !settings.openaiTtsKey && !allowFallback) {
    return new Response(
      JSON.stringify({ error: '未配置 OpenAI TTS Key（已关闭兜底切换）' }),
      { status: 503, headers: { 'Content-Type': 'application/json', 'X-TTS-Strict-Error': 'openai-missing-key' } }
    );
  }

  // 3. Optional Pro Engine: Azure Cognitive Speech Neural (6+ selectable voices)
  if (
    engine === 'azure' &&
    settings.azureSpeechKey &&
    settings.azureSpeechRegion &&
    /^[a-z0-9-]+$/i.test(settings.azureSpeechRegion.trim())
  ) {
    try {
      const rawVoiceName =
        voiceParam ||
        settings.azureVoiceName ||
        (accent === 'uk' ? 'en-GB-SoniaNeural' : 'en-US-AndrewNeural');
      const voiceName = /^[a-zA-Z0-9-]+$/.test(rawVoiceName)
        ? rawVoiceName
        : accent === 'uk'
          ? 'en-GB-SoniaNeural'
          : 'en-US-AndrewNeural';
      const lang = voiceName.startsWith('en-GB') ? 'en-GB' : 'en-US';
      const ssml = `<speak version='1.0' xml:lang='${escapeXml(lang)}'><voice xml:lang='${escapeXml(lang)}' name='${escapeXml(voiceName)}'>${escapeXml(cleanText)}</voice></speak>`;
      const resp = await fetch(
        `https://${settings.azureSpeechRegion.trim()}.tts.speech.microsoft.com/cognitiveservices/v1`,
        {
          method: 'POST',
          headers: {
            'Ocp-Apim-Subscription-Key': settings.azureSpeechKey,
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
            'User-Agent': 'EnglishPracticeApp/1.0',
          },
          body: ssml,
          signal: AbortSignal.timeout(10000),
        }
      );
      if (resp.ok) {
        const out = new Response(resp.body, {
          status: 200,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Cache-Control': 'public, max-age=86400',
            'X-TTS-Provider': `azure-${voiceName}`,
          },
        });
        if (edgeCache) {
          try {
            await edgeCache.put(cacheKey, out.clone());
          } catch {
            // ignore
          }
        }
        return out;
      }
    } catch {
      // Fall back below when allowed
    }
    if (!allowFallback) {
      return new Response(
        JSON.stringify({ error: 'Azure Neural TTS 合成失败（已关闭兜底切换）' }),
        { status: 503, headers: { 'Content-Type': 'application/json', 'X-TTS-Strict-Error': 'azure' } }
      );
    }
  } else if (engine === 'azure' && !allowFallback) {
    return new Response(
      JSON.stringify({ error: '未配置完整的 Azure Speech Key/Region（已关闭兜底切换）' }),
      { status: 503, headers: { 'Content-Type': 'application/json', 'X-TTS-Strict-Error': 'azure-missing-key' } }
    );
  }

  // 4. HD Free Cloud Voices (Explicit selectable US/UK voices + smart fallback)
  //    - youdao-us / youdao-uk: Youdao Studio Dictionary Human Pronunciation (Qwerty Learner / Eudic standard)
  //    - google-us / google-uk: Google Standard US/UK Pronunciation (words & full sentences)
  //    - baidu-us  / baidu-uk : Baidu Fanyi Standard US/UK Pronunciation (fast CN direct, words & sentences)
  const isRequestedMaleCloud =
    voiceParam.endsWith('-male') || voiceParam === 'apollo' || voiceParam === 'draco';
  const resolvedAccent: 'us' | 'uk' =
    voiceParam.includes('-uk') || voiceParam === 'pandora' || voiceParam === 'draco'
      ? 'uk'
      : voiceParam.includes('-us') || voiceParam === 'thalia' || voiceParam === 'apollo'
        ? 'us'
        : accent;
  const isShortPhrase = cleanText.split(/\s+/).length <= 5;
  const youdaoType = resolvedAccent === 'uk' ? '1' : '2';
  const baiduLan = resolvedAccent === 'uk' ? 'uk' : 'en';
  const googleTl = resolvedAccent === 'uk' ? 'en-GB' : 'en-US';
  const cleanForYoudao = cleanText
    .replace(/[’'“”"]/g, '')
    .replace(/[.!?,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const youdaoCandidate = {
    name: `youdao-${resolvedAccent}`,
    url: `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(cleanForYoudao || cleanText)}&type=${youdaoType}`,
  };
  const googleCandidate = {
    name: `google-${resolvedAccent}`,
    url: `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(cleanText)}&tl=${googleTl}&client=tw-ob`,
  };
  const baiduCandidate = {
    name: `baidu-${resolvedAccent}`,
    url: `https://fanyi.baidu.com/gettts?lan=${baiduLan}&text=${encodeURIComponent(cleanText)}&spd=3&source=web`,
  };

  let freeCandidates: Array<{ name: string; url: string }>;
  if (voiceParam.startsWith('youdao')) {
    freeCandidates = [youdaoCandidate, googleCandidate, baiduCandidate];
  } else if (voiceParam.startsWith('google')) {
    freeCandidates = [googleCandidate, baiduCandidate, youdaoCandidate];
  } else if (voiceParam.startsWith('baidu')) {
    freeCandidates = [baiduCandidate, googleCandidate, youdaoCandidate];
  } else {
    freeCandidates = isShortPhrase
      ? [youdaoCandidate, googleCandidate, baiduCandidate]
      : [googleCandidate, baiduCandidate, youdaoCandidate];
  }

  const candidatesToTry = allowFallback ? freeCandidates : freeCandidates.slice(0, 1);

  for (let idx = 0; idx < candidatesToTry.length; idx += 1) {
    const candidate = candidatesToTry[idx];
    try {
      const resp = await fetch(candidate.url, {
        signal: AbortSignal.timeout(allowFallback ? 5000 : 12000),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        },
      });
      const ct = resp.headers.get('Content-Type') || '';
      if (resp.ok && (ct.includes('audio') || ct.includes('mpeg') || ct.includes('octet-stream'))) {
        const audioBuf = await resp.arrayBuffer();
        if (audioBuf.byteLength > 256) {
          const fellBackFrom =
            engine === 'openai' || engine === 'azure' || engine === 'cloudflare-aura'
              ? engine
              : idx > 0
                ? freeCandidates[0].name
                : '';
          const out = new Response(audioBuf, {
            status: 200,
            headers: {
              'Content-Type': 'audio/mpeg',
              'Cache-Control': 'public, max-age=86400',
              'X-TTS-Provider': candidate.name,
              ...(fellBackFrom ? { 'X-TTS-Fallback-From': fellBackFrom } : {}),
              ...(isRequestedMaleCloud ? { 'X-TTS-Synthesize-Male': '1' } : {}),
            },
          });
          if (edgeCache) {
            try {
              await edgeCache.put(cacheKey, out.clone());
            } catch {
              // ignore
            }
          }
          return out;
        }
      }
    } catch {
      // try next
    }
  }

  if (!allowFallback) {
    return new Response(
      JSON.stringify({
        error: `当前云端声源 (${freeCandidates[0]?.name || resolvedVoiceForCache}) 请求失败（已关闭兜底切换）`,
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json', 'X-TTS-Strict-Error': resolvedVoiceForCache },
      }
    );
  }

  return new Response(null, {
    status: 204,
    headers: { 'X-TTS-Fallback': 'browser' },
  });
}
