import type { AppSettingsData, Env } from '../types';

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

  const engine = overrides?.engine || settings.ttsEngine;
  const voiceParam = overrides?.voice || '';

  // Check Cloudflare Edge Cache when available
  const cacheKey = new Request(
    `${new URL(requestUrl).origin}/__tts_cache?t=${encodeURIComponent(cleanText)}&a=${accent}&e=${engine}&v=${encodeURIComponent(voiceParam)}`
  );
  const edgeCache =
    typeof caches !== 'undefined' && 'default' in caches
      ? (caches as unknown as { default: Cache }).default
      : null;

  if (edgeCache && (engine === 'free-cloud' || engine === 'free' || engine === 'cloudflare-aura')) {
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
                : speaker === 'thalia' || speaker === 'apollo'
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
  }

  // 2. Optional Pro Engine: OpenAI-compatible TTS (8 selectable voices)
  if (engine === 'openai' && settings.openaiTtsKey) {
    try {
      const base = (settings.openaiTtsBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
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
      });
      if (resp.ok) {
        return new Response(resp.body, {
          status: 200,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Cache-Control': 'public, max-age=86400',
            'X-TTS-Provider': `openai-${voice}`,
          },
        });
      }
    } catch {
      // Fall back below
    }
  }

  // 3. Optional Pro Engine: Azure Cognitive Speech Neural (6+ selectable voices)
  if (engine === 'azure' && settings.azureSpeechKey && settings.azureSpeechRegion) {
    try {
      const voiceName =
        voiceParam ||
        settings.azureVoiceName ||
        (accent === 'uk' ? 'en-GB-SoniaNeural' : 'en-US-AndrewNeural');
      const lang = voiceName.startsWith('en-GB') ? 'en-GB' : 'en-US';
      const ssml = `<speak version='1.0' xml:lang='${lang}'><voice xml:lang='${lang}' name='${voiceName}'>${escapeXml(cleanText)}</voice></speak>`;
      const resp = await fetch(
        `https://${settings.azureSpeechRegion}.tts.speech.microsoft.com/cognitiveservices/v1`,
        {
          method: 'POST',
          headers: {
            'Ocp-Apim-Subscription-Key': settings.azureSpeechKey,
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
            'User-Agent': 'EnglishPracticeApp/1.0',
          },
          body: ssml,
        }
      );
      if (resp.ok) {
        return new Response(resp.body, {
          status: 200,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Cache-Control': 'public, max-age=86400',
            'X-TTS-Provider': `azure-${voiceName}`,
          },
        });
      }
    } catch {
      // Fall back below
    }
  }

  // 4. HD Free Cloud Voices (Explicit selectable US/UK voices + smart fallback)
  //    - youdao-us / youdao-uk: Youdao Studio Dictionary Human Pronunciation (Qwerty Learner / Eudic standard)
  //    - google-us / google-uk: Google Standard US/UK Pronunciation (words & full sentences)
  //    - baidu-us  / baidu-uk : Baidu Fanyi Standard US/UK Pronunciation (fast CN direct, words & sentences)
  const resolvedAccent: 'us' | 'uk' = voiceParam.endsWith('-uk')
    ? 'uk'
    : voiceParam.endsWith('-us')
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

  for (const candidate of freeCandidates) {
    try {
      const resp = await fetch(candidate.url, {
        signal: AbortSignal.timeout(5000),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        },
      });
      const ct = resp.headers.get('Content-Type') || '';
      if (resp.ok && (ct.includes('audio') || ct.includes('mpeg') || ct.includes('octet-stream'))) {
        const audioBuf = await resp.arrayBuffer();
        if (audioBuf.byteLength > 256) {
          const out = new Response(audioBuf, {
            status: 200,
            headers: {
              'Content-Type': 'audio/mpeg',
              'Cache-Control': 'public, max-age=86400',
              'X-TTS-Provider': candidate.name,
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

  return new Response(null, {
    status: 204,
    headers: { 'X-TTS-Fallback': 'browser' },
  });
}
