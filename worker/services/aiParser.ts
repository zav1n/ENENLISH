import type {
  AIProviderId,
  Env,
  GrammarFragment,
  GrammarNotes,
  SeedSentence,
  SyntacticRole,
  WordPhonetic,
  WordTokenAnalysis,
} from '../types';

export interface AIProviderPreset {
  id: AIProviderId;
  name: string;
  badge: string;
  requiresKey: boolean;
  isFree: boolean;
  baseUrl: string;
  keyUrl?: string;
  models: Array<{ id: string; label: string }>;
  hint: string;
}

export const AI_PROVIDER_PRESETS: AIProviderPreset[] = [
  {
    id: 'builtin-free',
    name: '内置免 Key 智能解析',
    badge: '免费 · 零配置',
    requiresKey: false,
    isFree: true,
    baseUrl: '',
    models: [{ id: 'builtin-smart-parser', label: '内置词典 + 语法规则智能拆句引擎' }],
    hint: '无需任何 API Key，开箱即用自动拆分单词、补全音标与基础词性；随时可切换免费大模型精修。',
  },
  {
    id: 'cloudflare-ai',
    name: 'Cloudflare Workers AI',
    badge: 'CF 免费 · 免外部 Key',
    requiresKey: false,
    isFree: true,
    baseUrl: '',
    models: [
      { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', label: 'Llama 3.3 70B Instruct (推荐)' },
      { id: '@cf/qwen/qwen2.5-coder-32b-instruct', label: 'Qwen 2.5 32B Instruct' },
      { id: '@cf/meta/llama-3.1-8b-instruct-fast', label: 'Llama 3.1 8B Fast' },
    ],
    hint: 'Cloudflare 免费套餐每天赠送 10,000 Neurons。部署到 CF 并取消 wrangler.jsonc 中 ai 绑定注释后免 Key 生效。',
  },
  {
    id: 'zhipu-free',
    name: '智谱 BigModel（国内直连）',
    badge: '国内免费',
    requiresKey: true,
    isFree: true,
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    keyUrl: 'https://open.bigmodel.cn/',
    models: [
      { id: 'glm-4-flash', label: 'GLM-4-Flash (永久免费)' },
      { id: 'glm-4-flash-250414', label: 'GLM-4-Flash-250414 (免费新版)' },
    ],
    hint: '国内网络直连免代理，GLM-4-Flash 永久免费，中文语法讲解非常自然。',
  },
  {
    id: 'siliconflow-free',
    name: '硅基流动 SiliconFlow（国内直连）',
    badge: '国内免费',
    requiresKey: true,
    isFree: true,
    baseUrl: 'https://api.siliconflow.cn/v1',
    keyUrl: 'https://cloud.siliconflow.cn/',
    models: [
      { id: 'Qwen/Qwen2.5-7B-Instruct', label: 'Qwen2.5-7B-Instruct (免费)' },
      { id: 'THUDM/glm-4-9b-chat', label: 'GLM-4-9B-Chat (免费)' },
      { id: 'internlm/internlm2_5-7b-chat', label: 'InternLM2.5-7B (免费)' },
    ],
    hint: '国内直连，多款 7B/9B 开源大模型免费调用，速度快且稳定。',
  },
  {
    id: 'gemini-free',
    name: 'Google Gemini (AI Studio)',
    badge: '海外免费 · 推荐',
    requiresKey: true,
    isFree: true,
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    keyUrl: 'https://aistudio.google.com/apikey',
    models: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (精度最高)' },
      { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
    ],
    hint: '免费额度慷慨，中英语法成分、双角色标注与 IPA 音标拆解准确度最高。',
  },
  {
    id: 'groq-free',
    name: 'Groq Cloud（极速推理）',
    badge: '海外免费',
    requiresKey: true,
    isFree: true,
    baseUrl: 'https://api.groq.com/openai/v1',
    keyUrl: 'https://console.groq.com/keys',
    models: [
      { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (推荐 · 最新)' },
      { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (高精度)' },
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile' },
      { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B' },
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant' },
    ],
    hint: '免费极速推理；若提示模型 404，可点击「拉取可用模型」自动同步你账号下最新在线模型。',
  },
  {
    id: 'custom',
    name: '自定义接入（OpenAI 兼容接口）',
    badge: '自定义',
    requiresKey: true,
    isFree: false,
    baseUrl: '',
    models: [],
    hint: '支持 DeepSeek、OpenAI、OpenRouter、本地 Ollama（http://localhost:11434/v1）或任意 One-API / New-API。',
  },
];

export interface AIRequestConfig {
  provider: AIProviderId;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

const VALID_ROLES = new Set<SyntacticRole>([
  'subject',
  'predicate',
  'object',
  'attributive',
  'adverbial',
  'complement',
  'predicative',
  'conjunction',
  'interjection',
]);

const PRONOUNS = new Set([
  'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
  'my', 'your', 'his', 'its', 'our', 'their', 'this', 'that', 'these', 'those', 'what', 'who', 'where',
]);
const AUXILIARIES = new Set([
  'do', 'does', 'did', "don't", "doesn't", "didn't", 'am', 'is', 'are', 'was', 'were',
  'have', 'has', 'had', 'can', "can't", 'could', 'will', "won't", 'would', 'should', 'must', 'may', 'might',
]);
const ARTICLES = new Set(['a', 'an', 'the']);
const PREPOSITIONS = new Set([
  'in', 'on', 'at', 'to', 'for', 'with', 'of', 'from', 'by', 'about', 'before', 'after', 'over', 'under', 'between', 'into', 'out', 'off', 'up', 'down',
]);
const CONJUNCTIONS = new Set(['and', 'but', 'or', 'so', 'because', 'if', 'while', 'when', 'although', 'that']);
const COMMON_CN_WORDS: Record<string, { pos: string; meaning: string; ipa: string }> = {
  i: { pos: '代词', meaning: '我', ipa: '/aɪ/' },
  you: { pos: '代词', meaning: '你', ipa: '/juː/' },
  we: { pos: '代词', meaning: '我们', ipa: '/wiː/' },
  they: { pos: '代词', meaning: '他们', ipa: '/ðeɪ/' },
  he: { pos: '代词', meaning: '他', ipa: '/hiː/' },
  she: { pos: '代词', meaning: '她', ipa: '/ʃiː/' },
  it: { pos: '代词', meaning: '它', ipa: '/ɪt/' },
  the: { pos: '冠词', meaning: '这/那', ipa: '/ðə/' },
  a: { pos: '冠词', meaning: '一个', ipa: '/ə/' },
  an: { pos: '冠词', meaning: '一个', ipa: '/æn/' },
  my: { pos: '代词', meaning: '我的', ipa: '/maɪ/' },
  your: { pos: '代词', meaning: '你的', ipa: '/jʊr/' },
  this: { pos: '代词', meaning: '这个', ipa: '/ðɪs/' },
  that: { pos: '代词', meaning: '那个', ipa: '/ðæt/' },
  please: { pos: '感叹词', meaning: '请', ipa: '/pliːz/' },
  to: { pos: '介词', meaning: '到/向', ipa: '/tuː/' },
  in: { pos: '介词', meaning: '在……里', ipa: '/ɪn/' },
  on: { pos: '介词', meaning: '在……上', ipa: '/ɑːn/' },
  for: { pos: '介词', meaning: '为了', ipa: '/fɔːr/' },
  with: { pos: '介词', meaning: '和/用', ipa: '/wɪð/' },
  and: { pos: '连词', meaning: '和', ipa: '/ænd/' },
  but: { pos: '连词', meaning: '但是', ipa: '/bʌt/' },
  not: { pos: '副词', meaning: '不', ipa: '/nɑːt/' },
  very: { pos: '副词', meaning: '非常', ipa: '/ˈveri/' },
  today: { pos: '副词', meaning: '今天', ipa: '/təˈdeɪ/' },
  tomorrow: { pos: '副词', meaning: '明天', ipa: '/təˈmɔːroʊ/' },
};

export function splitInputLines(rawText: string): Array<{ en: string; cn: string }> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const pairs: Array<{ en: string; cn: string }> = [];
  for (const line of lines) {
    // Support formats: "English | 中文", "English\t中文", "English --- 中文"
    const sepMatch = line.match(/^(.+?)(?:\s*[|｜\t]\s*|\s+---\s+)(.+)$/);
    if (sepMatch) {
      pairs.push({ en: sepMatch[1].trim(), cn: sepMatch[2].trim() });
    } else {
      // Split multi-sentence paragraph if long
      const chunks = line.match(/[^.!?]+[.!?]*/g) || [line];
      for (const c of chunks) {
        const clean = c.trim();
        if (clean.length >= 2) {
          pairs.push({ en: clean, cn: '' });
        }
      }
    }
  }
  return pairs.slice(0, 30);
}

async function fetchQuickGloss(word: string): Promise<{ ipa: string; meaning: string }> {
  const lower = word.toLowerCase();
  if (COMMON_CN_WORDS[lower]) {
    return { ipa: COMMON_CN_WORDS[lower].ipa, meaning: COMMON_CN_WORDS[lower].meaning };
  }
  try {
    const resp = await fetch(
      `https://dict.youdao.com/suggest?num=1&ver=3.0&doctype=json&cache=false&le=en&q=${encodeURIComponent(lower)}`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(4500) }
    );
    if (resp.ok) {
      const data = (await resp.json()) as { data?: { entries?: Array<{ entry: string; explain: string }> } };
      const explain = data.data?.entries?.[0]?.explain || '';
      const shortMeaning = explain.replace(/^[a-z]+\.\s*/i, '').split(/[;；，,]/)[0]?.trim() || '';
      return { ipa: `/${lower}/`, meaning: shortMeaning || lower };
    }
  } catch {
    // ignore
  }
  return { ipa: `/${lower}/`, meaning: lower };
}

export async function builtinSmartParse(
  pairs: Array<{ en: string; cn: string }>
): Promise<Omit<SeedSentence, 'id'>[]> {
  const results: Omit<SeedSentence, 'id'>[] = [];

  // Deduplicate unknown gloss lookups across ALL pairs and cap at 25 outbound subrequests
  // so Cloudflare Workers Free-tier 50-subrequest limit is never exceeded!
  const allCandidateWords: string[] = [];
  const seenCandidate = new Set<string>();
  for (const pair of pairs) {
    const tokens = pair.en.trim().match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || [];
    for (const tok of tokens) {
      const lower = tok.toLowerCase();
      if (!seenCandidate.has(lower) && !COMMON_CN_WORDS[lower]) {
        seenCandidate.add(lower);
        allCandidateWords.push(lower);
      }
    }
  }

  const sharedGlossMap = new Map<string, { ipa: string; meaning: string }>();
  const batchToFetch = allCandidateWords.slice(0, 25);
  await Promise.all(
    batchToFetch.map(async (w) => {
      const g = await fetchQuickGloss(w);
      sharedGlossMap.set(w, g);
    })
  );

  for (const pair of pairs) {
    const cleanEn = pair.en.trim();
    const rawTokens = cleanEn.match(/[A-Za-z0-9]+(?:'[A-Za-z]+)?|[.,!?;:]/g) || [];
    const wordTokens: WordTokenAnalysis[] = [];
    const phonetics: WordPhonetic[] = [];
    const fragments: GrammarFragment[] = [];

    const glossMap = new Map<string, { ipa: string; meaning: string }>();
    for (const tok of rawTokens) {
      if (!/[A-Za-z]/.test(tok)) continue;
      const lower = tok.toLowerCase();
      if (COMMON_CN_WORDS[lower]) {
        glossMap.set(lower, {
          ipa: COMMON_CN_WORDS[lower].ipa,
          meaning: COMMON_CN_WORDS[lower].meaning,
        });
      } else if (sharedGlossMap.has(lower)) {
        glossMap.set(lower, sharedGlossMap.get(lower)!);
      } else {
        glossMap.set(lower, { ipa: `/${lower}/`, meaning: lower });
      }
    }

    let seenVerb = false;
    const isQuestion = cleanEn.endsWith('?');
    const firstWordLower = (rawTokens[0] || '').toLowerCase();
    const isImperative = !isQuestion && !PRONOUNS.has(firstWordLower) && !ARTICLES.has(firstWordLower);

    for (let i = 0; i < rawTokens.length; i++) {
      const tok = rawTokens[i];
      if (/^[.,!?;:]$/.test(tok)) {
        wordTokens.push({ word: tok, pos: '标点', ipa: '', meaning: '', isPunctuation: true });
        continue;
      }

      const lower = tok.toLowerCase();
      const gloss = glossMap.get(lower) || { ipa: `/${lower}/`, meaning: lower };
      let pos = '名词';
      if (COMMON_CN_WORDS[lower]) pos = COMMON_CN_WORDS[lower].pos;
      else if (PRONOUNS.has(lower)) pos = '代词';
      else if (AUXILIARIES.has(lower)) pos = '助动词';
      else if (ARTICLES.has(lower)) pos = '冠词';
      else if (PREPOSITIONS.has(lower)) pos = '介词';
      else if (CONJUNCTIONS.has(lower)) pos = '连词';
      else if (lower.endsWith('ly')) pos = '副词';
      else if (i === 0 && isImperative) pos = '动词';
      else if (!seenVerb && (i === 1 || i === 2)) pos = '动词';

      if (tok.includes("'")) {
        const [base, suffix] = tok.split("'");
        wordTokens.push({ word: base, pos: AUXILIARIES.has(lower) ? '助动词' : '动词', ipa: gloss.ipa, meaning: gloss.meaning });
        wordTokens.push({
          word: `'${suffix}`,
          pos: suffix === 't' ? '副词' : suffix === 's' ? '代词' : '助动词',
          ipa: '',
          meaning: suffix === 't' ? '不 (not缩写)' : suffix === 's' ? '缩写' : `'${suffix}`,
        });
      } else {
        wordTokens.push({ word: tok, pos, ipa: gloss.ipa, meaning: gloss.meaning });
      }

      phonetics.push({ word: tok, us: gloss.ipa, uk: gloss.ipa });

      let role: SyntacticRole = 'object';
      if (i === 0 && !isImperative && (PRONOUNS.has(lower) || pos === '名词' || ARTICLES.has(lower))) {
        role = 'subject';
      } else if (pos === '动词' || pos === '助动词') {
        role = 'predicate';
        seenVerb = true;
      } else if (pos === '副词' || pos === '介词') {
        role = 'adverbial';
      } else if (pos === '冠词' || pos === '形容词') {
        role = 'attributive';
      } else if (pos === '连词') {
        role = 'conjunction';
      } else if (!seenVerb) {
        role = 'subject';
      }

      fragments.push({
        text: tok,
        roles: [role],
        ipa: gloss.ipa,
        meaning: gloss.meaning,
      });
    }

    const cnText =
      pair.cn ||
      fragments
        .map((f) => f.meaning)
        .filter(Boolean)
        .join(' ');

    const grammarNotes: GrammarNotes = {
      tense: '一般现在时',
      structure: isQuestion ? '疑问句' : isImperative ? '祈使句' : '陈述句',
      points: ['由内置免 Key 智能引擎自动拆解（可配置免费大模型 API 一键精修更精准的句法标注）'],
    };

    results.push({
      originalText: cleanEn,
      translationCN: cnText || cleanEn,
      fragments,
      wordAnalysis: wordTokens,
      phonetics,
      grammarNotes,
    });
  }

  return results;
}

const SYSTEM_PROMPT = `你是英语语言学句法分析器。将输入英语句子解析为严格 JSON 对象：{"sentences":[...]}。
每个元素字段：
- originalText: 原英语句子
- translationCN: 自然中文翻译
- fragments: [{"text":"意群","roles":["predicate"],"ipa":"/ipa/","meaning":"意群中文"}]（roles仅限 subject/predicate/object/attributive/adverbial/complement/predicative/conjunction/interjection，缩写如Let's可给["predicate","object"]）
- wordAnalysis: [{"word":"词","pos":"动词","ipa":"/ipa/","meaning":"词义"}]（pos用中文：名词/动词/代词/形容词/副词/冠词/介词/助动词/连词/感叹词）
- grammarNotes: {"tense":"时态","structure":"句型","points":["1-2条简短语法要点"]}
只输出合法 JSON，不要解释。`;

function extractJsonArray(raw: string): unknown[] {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  // First try parsing as {"sentences": [...]} object
  const objStart = candidate.indexOf('{');
  const objEnd = candidate.lastIndexOf('}');
  if (objStart !== -1 && objEnd > objStart) {
    try {
      const obj = JSON.parse(candidate.slice(objStart, objEnd + 1)) as { sentences?: unknown[] };
      if (Array.isArray(obj.sentences)) return obj.sentences;
    } catch {
      // fall through to array extraction
    }
  }
  const start = candidate.indexOf('[');
  const end = candidate.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('模型未返回有效的 JSON 结构');
  }
  const parsed = JSON.parse(candidate.slice(start, end + 1));
  if (!Array.isArray(parsed)) throw new Error('JSON 根节点不是数组');
  return parsed;
}

function normalizeParsedSentence(item: Record<string, unknown>, fallbackEn: string, fallbackCn: string): Omit<SeedSentence, 'id'> {
  const originalText = typeof item.originalText === 'string' && item.originalText.trim() ? item.originalText.trim() : fallbackEn;
  const translationCN = typeof item.translationCN === 'string' && item.translationCN.trim() ? item.translationCN.trim() : (fallbackCn || originalText);

  const rawFragments = Array.isArray(item.fragments) ? item.fragments : [];
  const fragments: GrammarFragment[] = rawFragments
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
    .map((f) => {
      const rolesRaw = Array.isArray(f.roles) ? f.roles : typeof f.role === 'string' ? [f.role] : ['object'];
      const roles = rolesRaw
        .map((r) => String(r).toLowerCase() as SyntacticRole)
        .filter((r) => VALID_ROLES.has(r));
      return {
        text: String(f.text || ''),
        roles: roles.length > 0 ? roles : (['object'] as SyntacticRole[]),
        ipa: String(f.ipa || ''),
        meaning: String(f.meaning || ''),
      };
    })
    .filter((f) => f.text.trim().length > 0);

  const rawWords = Array.isArray(item.wordAnalysis) ? item.wordAnalysis : [];
  const wordAnalysis: WordTokenAnalysis[] = rawWords
    .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
    .map((w) => {
      const word = String(w.word || '');
      const isPunct = Boolean(w.isPunctuation) || /^[.,!?;:]$/.test(word);
      return {
        word,
        pos: isPunct ? '标点' : String(w.pos || '词汇'),
        ipa: String(w.ipa || ''),
        meaning: String(w.meaning || ''),
        ...(isPunct ? { isPunctuation: true } : {}),
      };
    })
    .filter((w) => w.word.length > 0);

  const rawPhonetics = Array.isArray(item.phonetics) ? item.phonetics : [];
  let phonetics: WordPhonetic[] = rawPhonetics
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
    .map((p) => ({
      word: String(p.word || ''),
      us: String(p.us || ''),
      uk: String(p.uk || p.us || ''),
    }))
    .filter((p) => p.word.length > 0);
  if (phonetics.length === 0 && wordAnalysis.length > 0) {
    phonetics = wordAnalysis
      .filter((w) => !w.isPunctuation && w.ipa)
      .map((w) => ({ word: w.word, us: w.ipa, uk: w.ipa }));
  }

  const rawNotes = (item.grammarNotes && typeof item.grammarNotes === 'object'
    ? item.grammarNotes
    : {}) as Record<string, unknown>;
  const grammarNotes: GrammarNotes = {
    tense: String(rawNotes.tense || '一般现在时'),
    structure: String(rawNotes.structure || '常用句型'),
    points: Array.isArray(rawNotes.points)
      ? rawNotes.points.map((x) => String(x)).filter(Boolean).slice(0, 5)
      : [],
  };

  return { originalText, translationCN, fragments, wordAnalysis, phonetics, grammarNotes };
}

function normalizeBaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/models$/i, '')
    .replace(/\/+$/, '');
}

function validateExternalApiUrl(urlStr: string): string | null {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') {
      return 'API Base URL 仅支持 http/https 协议';
    }
    const host = u.hostname.toLowerCase();
    // Block cloud metadata endpoints & link-local SSRF targets (allow localhost/127.0.0.1 for local Ollama/LMStudio)
    if (
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host === 'metadata.goog' ||
      host.startsWith('169.254.') ||
      host === '0.0.0.0'
    ) {
      return '出于安全考虑，不允许访问内网元数据地址';
    }
    return null;
  } catch {
    return 'API Base URL 格式无效';
  }
}

export function resolveProviderEndpoint(config: AIRequestConfig): { baseUrl: string; model: string; apiKey: string } {
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  // For named presets (e.g. groq-free, gemini-free, zhipu-free), always use the canonical preset URL
  // to avoid stale Base URLs left over from another provider causing 404s!
  const rawBase =
    config.provider === 'custom'
      ? config.baseUrl || ''
      : preset?.baseUrl || config.baseUrl || '';
  const baseUrl = normalizeBaseUrl(rawBase);
  const model = config.model?.trim() || preset?.models[0]?.id || '';
  const apiKey = config.apiKey?.trim() || '';
  return { baseUrl, model, apiKey };
}

export async function fetchProviderModels(
  config: AIRequestConfig
): Promise<{ ok: boolean; models: Array<{ id: string; label: string }>; error?: string }> {
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  if (config.provider === 'builtin-free' || config.provider === 'cloudflare-ai') {
    return { ok: true, models: preset?.models || [] };
  }

  const { baseUrl, apiKey } = resolveProviderEndpoint(config);
  if (!baseUrl) return { ok: false, models: [], error: '请先填写 API Base URL' };
  const urlErr = validateExternalApiUrl(baseUrl);
  if (urlErr) return { ok: false, models: [], error: urlErr };
  if (!apiKey && !baseUrl.includes('localhost') && !baseUrl.includes('127.0.0.1')) {
    return { ok: false, models: [], error: '请先填写 API Key 再拉取模型列表' };
  }

  try {
    const headers: Record<string, string> = {};
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const resp = await fetch(`${baseUrl}/models`, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      return {
        ok: false,
        models: [],
        error: `拉取模型失败 (HTTP ${resp.status})：${errText.slice(0, 180)}`,
      };
    }
    const json = (await resp.json()) as { data?: Array<{ id?: string }> };
    const ids = (json.data || [])
      .map((m) => m.id || '')
      .filter(Boolean)
      .filter((id) => !/whisper|tts|audio|guard|safeguard|embed|vision-preview|moderation|dall-e|sora|orpheus/i.test(id))
      .sort((a, b) => a.localeCompare(b));

    return {
      ok: true,
      models: ids.map((id) => ({ id, label: id })),
    };
  } catch (err) {
    return {
      ok: false,
      models: [],
      error: err instanceof Error ? err.message : '拉取模型列表超时或网络失败',
    };
  }
}

export async function callLLM(
  systemPrompt: string,
  userPrompt: string,
  config: AIRequestConfig,
  env: Env,
  expectJson = false,
  maxTokensOverride?: number
): Promise<string> {
  if (config.provider === 'cloudflare-ai') {
    if (!env.AI) {
      throw new Error(
        '当前本地环境未启用 Cloudflare Workers AI 绑定。部署到 Cloudflare 并取消 wrangler.jsonc 中 ai 注释后即可免 Key 免费使用；本地测试请先选择「内置免 Key 智能解析」或「智谱/硅基流动/Gemini/Groq」免费模型。'
      );
    }
    const model = config.model?.trim() || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
    const res = await env.AI.run(model, {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 4096,
      temperature: 0.2,
    });
    const text = typeof res.response === 'string' ? res.response : JSON.stringify(res);
    return text;
  }

  const { baseUrl, model, apiKey } = resolveProviderEndpoint(config);
  if (!baseUrl) throw new Error('请填写有效的 API Base URL（例如 https://api.openai.com/v1）');
  if (!model) throw new Error('请选择或填写模型名称');
  if (!apiKey && !baseUrl.includes('localhost') && !baseUrl.includes('127.0.0.1')) {
    throw new Error('请填写对应服务商的 API Key（本地 Ollama 除外）');
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const endpointUrl = `${baseUrl}/chat/completions`;
  const reqPayload: Record<string, unknown> = {
    model,
    temperature: 0.1,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  };

  if (expectJson) {
    reqPayload.response_format = { type: 'json_object' };
  }

  const isReasoningModel = /gpt-oss|o1|o3|o4|qwen3|deepseek-r1/i.test(model);
  if (isReasoningModel && (baseUrl.includes('groq.com') || baseUrl.includes('openai.com'))) {
    reqPayload.max_completion_tokens = maxTokensOverride || (expectJson ? 2500 : 128);
    if (/gpt-oss/i.test(model)) {
      reqPayload.reasoning_effort = 'low';
    }
  } else {
    reqPayload.max_tokens = maxTokensOverride || (expectJson ? 3072 : 128);
  }

  const resp = await fetch(endpointUrl, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify(reqPayload),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    if (resp.status === 404) {
      // Auto-discover available models to give the user an instant fix hint!
      const live = await fetchProviderModels(config);
      const suggestions = live.ok && live.models.length > 0
        ? `；检测到你当前账号可用模型：${live.models.slice(0, 5).map((m) => m.id).join('、')}（可点击「拉取可用模型」一键切换）`
        : '';
      throw new Error(
        `AI 接口返回 HTTP 404（请求：${endpointUrl}，模型：${model}）：${errText.slice(0, 160)}${suggestions}`
      );
    }
    throw new Error(`AI 接口返回 HTTP ${resp.status}（模型：${model}）：${errText.slice(0, 220)}`);
  }

  const json = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string | null; reasoning?: string | null; reasoning_content?: string | null } }>;
  };
  const msg = json.choices?.[0]?.message;
  const content = (msg?.content || msg?.reasoning_content || msg?.reasoning || '').trim();
  if (!content) throw new Error('AI 接口返回内容为空，请切换其他模型（如 qwen/qwen3.8-27b 或内置免 Key 解析）重试');
  return content;
}

export async function parseSentencesWithAI(
  rawText: string,
  config: AIRequestConfig,
  env: Env
): Promise<{ sentences: Omit<SeedSentence, 'id'>[]; usedProvider: string; note?: string }> {
  const pairs = splitInputLines(rawText);
  if (pairs.length === 0) {
    throw new Error('请至少输入一句英文句子');
  }

  if (config.provider === 'builtin-free') {
    const parsed = await builtinSmartParse(pairs);
    return {
      sentences: parsed,
      usedProvider: '内置免 Key 智能解析',
    };
  }

  const promptLines = pairs
    .map((p, idx) => `${idx + 1}. ${p.en}${p.cn ? ` | 中文参考：${p.cn}` : ''}`)
    .join('\n');

  const rawOutput = await callLLM(
    SYSTEM_PROMPT,
    `解析以下 ${pairs.length} 句并返回 JSON 对象 {"sentences":[...]}：\n${promptLines}`,
    config,
    env,
    true
  );

  const arr = extractJsonArray(rawOutput);
  const normalized: Omit<SeedSentence, 'id'>[] = [];

  for (let i = 0; i < pairs.length; i++) {
    const item = arr[i];
    if (item && typeof item === 'object') {
      const s = normalizeParsedSentence(item as Record<string, unknown>, pairs[i].en, pairs[i].cn);
      if (s.fragments.length === 0 || s.wordAnalysis.length === 0) {
        const [fb] = await builtinSmartParse([pairs[i]]);
        normalized.push({
          ...s,
          fragments: s.fragments.length ? s.fragments : fb.fragments,
          wordAnalysis: s.wordAnalysis.length ? s.wordAnalysis : fb.wordAnalysis,
          phonetics: s.phonetics.length ? s.phonetics : fb.phonetics,
        });
      } else {
        normalized.push(s);
      }
    } else {
      const [fb] = await builtinSmartParse([pairs[i]]);
      normalized.push(fb);
    }
  }

  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  return {
    sentences: normalized,
    usedProvider: `${preset?.name || '自定义接口'} (${config.model || preset?.models[0]?.id || ''})`,
  };
}

export async function generateLessonSentencesWithAI(
  params: {
    courseTitle: string;
    lessonTitle: string;
    lessonDescription?: string;
    level: string;
    count: number;
    style?: string;
    customHint?: string;
    existingSentences: string[];
  },
  config: AIRequestConfig,
  env: Env
): Promise<{ sentences: Omit<SeedSentence, 'id'>[]; usedProvider: string }> {
  const safeCount = Math.max(1, Math.min(12, Math.round(params.count || 8)));
  if (config.provider === 'builtin-free') {
    throw new Error(
      'AI 生成新句子需要连接大模型（如你已配置的 Groq、智谱、硅基流动、Gemini 或 Cloudflare Workers AI），请先在「全局与 AI 设置」中切换至任意免费或自定义大模型。'
    );
  }

  const existingPreview = params.existingSentences.slice(-40).join(' | ');
  const level = (params.level || '初级').trim();
  const wordCountRule =
    level === '高级'
      ? '【严格字数要求】高级难度：每句必须为完整地道长句，最低 8 个英文单词（推荐 8–16 词，可包含从句、高频搭配或逻辑连接词），严禁输出少于 8 词的短句！'
      : level === '中级'
        ? '【严格字数要求】中级难度：每句严格控制在 4–8 个英文单词（不少于 4 词且不超过 8 词，自然地道日常/职场表达）！'
        : '【严格字数要求】初级难度：每句严格控制在 2–5 个英文单词（不少于 2 词且不超过 5 词，短平快易开口，例如 "Good morning.", "I am on my way.", "Can you help me?"）！';

  const styleDesc =
    params.style === 'long'
      ? '完整场景表达与自然衔接'
      : params.style === 'business'
        ? '职场专业会议与沟通表达'
        : params.style === 'exam'
          ? '雅思托福高分逻辑句型'
          : '地道实用日常口语，自然口语化';

  const userPrompt = `请为英语学习课程《${params.courseTitle}》的课节「${params.lessonTitle}」原创生成 ${safeCount} 条全新的、高频实用的英语句子。
要求：
1. 当前难度：${level}。${wordCountRule}
2. 内容风格：${styleDesc}。${params.lessonDescription?.trim() ? `\n3. 课节目录简介：${params.lessonDescription.trim()}。` : ''}
4. 严禁与以下已有句子重复或高度雷同：${existingPreview || '（暂无）'}。
${params.customHint?.trim() ? `5. 额外主题偏好：${params.customHint.trim()}。\n` : ''}6. 必须严格返回 JSON 对象 {"sentences":[...]}，每条都包含完整的 originalText、translationCN、fragments、wordAnalysis、grammarNotes。`;

  const rawOutput = await callLLM(SYSTEM_PROMPT, userPrompt, config, env, true);
  const arr = extractJsonArray(rawOutput);
  const existingLower = new Set(params.existingSentences.map((s) => s.trim().toLowerCase()));
  const seenBatch = new Set<string>();
  const normalized: Omit<SeedSentence, 'id'>[] = [];

  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawEn = typeof obj.originalText === 'string' ? obj.originalText.trim() : '';
    if (!rawEn || rawEn.length < 3) continue;
    const key = rawEn.toLowerCase();
    if (existingLower.has(key) || seenBatch.has(key)) continue;
    seenBatch.add(key);

    const s = normalizeParsedSentence(obj, rawEn, String(obj.translationCN || ''));
    if (s.fragments.length === 0 || s.wordAnalysis.length === 0) {
      const [fb] = await builtinSmartParse([{ en: s.originalText, cn: s.translationCN }]);
      normalized.push({
        ...s,
        fragments: s.fragments.length ? s.fragments : fb.fragments,
        wordAnalysis: s.wordAnalysis.length ? s.wordAnalysis : fb.wordAnalysis,
        phonetics: s.phonetics.length ? s.phonetics : fb.phonetics,
      });
    } else {
      normalized.push(s);
    }
  }

  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  return {
    sentences: normalized,
    usedProvider: `${preset?.name || '自定义接口'} (${config.model || preset?.models[0]?.id || ''})`,
  };
}

export interface GeneratedGrammarDeckPayload {
  title: string;
  subtitle: string;
  description: string;
  deckType: 'confusion' | 'reading';
  modeTag: string;
  category: string;
  coverTheme: string;
  chapters: Array<Record<string, unknown>>;
}

function toChineseChapterNum(n: number): string {
  const digits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (!Number.isFinite(n) || n < 1 || n >= 100) return String(Math.max(1, Math.floor(n || 1)));
  const num = Math.floor(n);
  if (num < 10) return digits[num];
  if (num === 10) return '十';
  if (num < 20) return `十${digits[num - 10]}`;
  const tens = Math.floor(num / 10);
  const ones = num % 10;
  return `${digits[tens]}十${ones > 0 ? digits[ones] : ''}`;
}

export async function generateGrammarDeckWithAI(
  params: {
    topicOrContent: string;
    templateMode: 'smart' | 'confusion' | 'reading';
    customPrompt?: string;
    targetCount?: number | 'auto';
    chapterOrderIndex?: number;
    existingContrastSets?: string[];
    existingTitles?: string[];
  },
  config: AIRequestConfig,
  env: Env
): Promise<{ deck: GeneratedGrammarDeckPayload; usedProvider: string }> {
  if (config.provider === 'builtin-free') {
    throw new Error(
      '当前 AI 模型为「内置免 Key 解析」，不支持自动生成新语法专题。请先在左下角「设置」中配置免费大模型（如 Groq / Gemini / 智谱 / 硅基流动），或使用「MD 模版直导」本地零延迟导入。'
    );
  }

  const input = params.topicOrContent.trim();
  if (!input) {
    throw new Error('请输入语法主题、易混词清单，或粘贴待整理的语法资料 / JSON');
  }

  const isAutoCount =
    params.targetCount === 'auto' ||
    params.targetCount === undefined ||
    params.targetCount === null;
  const safeCount = isAutoCount
    ? 8
    : Math.max(1, Math.min(12, Math.floor(Number(params.targetCount) || 8)));
  const startChapterOrder = Math.max(1, Math.floor(Number(params.chapterOrderIndex) || 1));
  const chapterLabelExample = `第${toChineseChapterNum(startChapterOrder)}章：...`;

  const existingAvoidList = [
    ...(params.existingContrastSets || []).slice(0, 100),
    ...(params.existingTitles || []).slice(0, 60),
  ];
  const dedupDirective =
    existingAvoidList.length > 0
      ? `\n严格去重约束（绝对禁止重复或仅调换词序重复）：以下词组或小节已经存在于本专题中，严禁再次生成（例如已有 to/for 则不可再生成 for/to）：\n${existingAvoidList.join('、')}`
      : '';
  const extraSkill = params.customPrompt?.trim()
    ? `\n用户附加 Skill / 要求：${params.customPrompt.trim()}`
    : '';

  const modeDirective = isAutoCount
    ? params.templateMode === 'confusion'
      ? `必须输出 deckType = "confusion"（单词混淆解析 · 学习/阅读双模式）。数量模式为「自动」：若用户粘贴了 JSON、词表、例句清单或具体资料（即使没有任何额外文字描述），请严格忠实解析并完整提取资料中的全部有效易混词组与例句（不遗漏、不凭空凑数）；若用户仅给了简短主题描述，则智能生成最合适的高频核心词组（约 6~10 组，每组 2~4 句，绝不硬凑）。`
      : params.templateMode === 'reading'
        ? `必须输出 deckType = "reading"（结构化语法精读 · 阅读模式）。数量模式为「自动」：若用户粘贴了 JSON、笔记或具体语法资料（即使没有任何额外文字描述），请严格忠实梳理并完整保留其中的全部核心知识点小节（不遗漏、不凭空凑数）；若用户仅给了简短主题描述，则智能拆解为最合理的 5~8 个结构化精读小节（带公式、核心摘要、要点、2~3 条地道中英例句与易错警示）。`
        : `智能判断模式（数量自动）：\n1) 类型判断：若用户输入的是易混词对/介词对比/动词辨析/填空题 JSON 或清单，则输出 deckType = "confusion"；若用户输入的是系统语法主题、长篇笔记、教程资料或知识卡片 JSON，则输出 deckType = "reading"。\n2) 数量自动：若用户粘贴了具体 JSON、词表或语法资料（即使没有任何描述说明），请严格依据导入资料的实际内容完整提取并转换为规范结构，有多少有效条目就生成多少（不遗漏、不凭空凑数）；若仅给了简短主题描述，则智能生成最合适的高频核心数量（约 6~10 组或 5~8 节，绝不硬凑）。`
    : params.templateMode === 'confusion'
      ? `必须输出 deckType = "confusion"（单词混淆解析 · 学习/阅读双模式），严格生成 ${safeCount} 组高辨识度易混词对比组，每组 2~4 句地道英文挖空例句。`
      : params.templateMode === 'reading'
        ? `必须输出 deckType = "reading"（结构化语法精读 · 阅读模式），严格生成 ${safeCount} 个结构清晰的语法精读小节（带公式、核心摘要、要点、2~3 条地道中英例句与易错警示）。`
        : `智能判断模式：若用户输入的是易混词对/介词对比/动词辨析（如 affect vs effect、时态对比填空），则输出 deckType = "confusion"；若用户输入的是系统语法主题、长篇笔记、从句/虚拟语气/教程资料，则输出 deckType = "reading"。生成约 ${safeCount} 组或小节。`;

  const chapterTitleRule =
    startChapterOrder > 1
      ? `\n章节编号要求：当前正在为课本新增第 ${startChapterOrder} 章，chapters[0].title 必须以「第${toChineseChapterNum(startChapterOrder)}章：」开头（绝不可写成“第一章：”）。`
      : '';

  const systemPrompt = `你是资深英语教研与语法设计师。请严格返回单个合法 JSON 对象（不要任何 Markdown 代码块以外的解释文字）。
${modeDirective}${chapterTitleRule}${dedupDirective}${extraSkill}

JSON 结构要求（二选一，由 deckType 决定）：
1. 当 deckType = "confusion" 时：
{
  "title": "简洁中文专题标题",
  "subtitle": "一句话副标题",
  "description": "1~2 句专题介绍",
  "deckType": "confusion",
  "category": "易混辨析",
  "chapters": [
    {
      "title": "${chapterLabelExample}",
      "subtitle": "章节简介",
      "groups": [
        {
          "contrastWords": ["wordA", "wordB"],
          "options": ["wordA", "wordB"],
          "mnemonic": "核心区别 ➡️ wordA　｜　另一区别 ➡️ wordB（严禁出现“记口诀”三个字）",
          "tag": "简短分类标签",
          "sentences": [
            {
              "template": "Full natural English sentence with single ___ blank.",
              "answer": "wordA",
              "fullSentence": "Full natural English sentence with single wordA blank.",
              "translationCn": "自然准确中文翻译",
              "contextLabel": "简短语境标签",
              "explanation": "直击痛点的中文语境解析"
            }
          ]
        }
      ]
    }
  ]
}
硬性约束：每句 template 必须恰好含有一个 ___，answer 必须严格等于 options 中的某一项，fullSentence 必须等于把 ___ 替换为 answer 后的完整英文句子；绝不可硬加冷门重复词组。

2. 当 deckType = "reading" 时：
{
  "title": "简洁中文专题标题",
  "subtitle": "一句话副标题",
  "description": "1~2 句专题介绍",
  "deckType": "reading",
  "category": "语法阅读",
  "chapters": [
    {
      "title": "${chapterLabelExample}",
      "subtitle": "章节简介",
      "readingSections": [
        {
          "title": "小节标题",
          "formula": "核心句型公式或结构对比（可选）",
          "summary": "简明扼要的核心规则讲解",
          "keyPoints": ["要点1", "要点2"],
          "examples": [
            { "en": "Natural English sentence.", "cn": "准确中文翻译", "note": "简短语境注释" }
          ],
          "pitfall": "中式英语常见误区与纠正"
        }
      ]
    }
  ]
}`;

  const raw = await callLLM(
    systemPrompt,
    `用户输入主题或语法资料 / JSON：\n${input.slice(0, 12000)}`,
    config,
    env,
    true,
    4096
  );

  // Extract JSON object
  const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const startIdx = stripped.indexOf('{');
  const endIdx = stripped.lastIndexOf('}');
  if (startIdx === -1 || endIdx <= startIdx) {
    throw new Error('AI 返回内容不是有效 JSON，请重试或切换模型');
  }
  const parsed = JSON.parse(stripped.slice(startIdx, endIdx + 1)) as Record<string, unknown>;
  const deckType: 'confusion' | 'reading' =
    params.templateMode === 'confusion'
      ? 'confusion'
      : params.templateMode === 'reading'
        ? 'reading'
        : parsed.deckType === 'reading'
          ? 'reading'
          : 'confusion';

  const rawChapters = Array.isArray(parsed.chapters) ? parsed.chapters : [];
  const ts = Date.now();
  const cleanedChapters: Array<Record<string, unknown>> = [];

  if (deckType === 'confusion') {
    rawChapters.forEach((chObj, cIdx) => {
      if (!chObj || typeof chObj !== 'object') return;
      const ch = chObj as Record<string, unknown>;
      const chId = `ch${cIdx + 1}`;
      const rawGroups = Array.isArray(ch.groups) ? ch.groups : [];
      const cleanedGroups: Array<Record<string, unknown>> = [];

      rawGroups.forEach((gObj, gIdx) => {
        if (!gObj || typeof gObj !== 'object') return;
        const g = gObj as Record<string, unknown>;
        const gId = `ai-g-${ts}-${cIdx + 1}-${gIdx + 1}`;
        const rawSents = Array.isArray(g.sentences) ? g.sentences : [];
        const optionsSet = new Set<string>(
          Array.isArray(g.options)
            ? g.options.map((x) => String(x || '').trim()).filter(Boolean)
            : []
        );
        const contrastWords = Array.isArray(g.contrastWords)
          ? g.contrastWords.map((x) => String(x || '').trim()).filter(Boolean)
          : Array.from(optionsSet);

        const cleanedSents: Array<Record<string, unknown>> = [];
        rawSents.forEach((sObj, sIdx) => {
          if (!sObj || typeof sObj !== 'object') return;
          const s = sObj as Record<string, unknown>;
          let template = String(s.template || '').trim();
          const answer = String(s.answer || '').trim();
          if (!template || !answer) return;
          if (!template.includes('___')) {
            const re = new RegExp(`\\b${answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
            if (re.test(template)) {
              template = template.replace(re, '___');
            } else {
              return;
            }
          }
          optionsSet.add(answer);
          const fullSentence = template.replace('___', answer);
          cleanedSents.push({
            id: `${gId}-s${sIdx + 1}`,
            template,
            answer,
            fullSentence,
            translationCn: String(s.translationCn || '').trim(),
            contextLabel: String(s.contextLabel || '').trim() || undefined,
            explanation: String(s.explanation || '').trim() || `此处语境应使用 ${answer}。`,
          });
        });

        if (cleanedSents.length === 0) return;
        const finalOptions = Array.from(optionsSet);
        const finalContrast = contrastWords.length > 0 ? contrastWords : finalOptions;
        const rawMnemonic = String(g.mnemonic || '')
          .replace(/^记口诀[:：]?\s*/, '')
          .trim();

        cleanedGroups.push({
          id: gId,
          chapterId: chId,
          orderIndex: cleanedGroups.length + 1,
          contrastWords: finalContrast,
          options: finalOptions,
          mnemonic:
            rawMnemonic || finalContrast.map((w) => `语境区分 ➡️ ${w}`).join('　｜　'),
          tag: String(g.tag || '易混辨析').trim(),
          sentences: cleanedSents,
        });
      });

      if (cleanedGroups.length > 0) {
        const resolvedOrder = startChapterOrder + cleanedChapters.length;
        const rawChTitle = String(ch.title || '').trim();
        const strippedTitle = rawChTitle
          .replace(/^第\s*[0-9一二三四五六七八九十百零两]+\s*章\s*[:：\-—]?\s*/, '')
          .trim();
        const finalChTitle =
          startChapterOrder > 1 || !rawChTitle
            ? `第${toChineseChapterNum(resolvedOrder)}章：${strippedTitle || '易混词辨析'}`
            : rawChTitle;
        cleanedChapters.push({
          id: chId,
          orderIndex: resolvedOrder,
          title: finalChTitle,
          subtitle: String(ch.subtitle || `共 ${cleanedGroups.length} 组对比练习`).trim(),
          description: String(ch.description || ch.subtitle || '').trim(),
          groups: cleanedGroups,
        });
      }
    });
  } else {
    rawChapters.forEach((chObj, cIdx) => {
      if (!chObj || typeof chObj !== 'object') return;
      const ch = chObj as Record<string, unknown>;
      const chId = `ch${cIdx + 1}`;
      const rawSecs = Array.isArray(ch.readingSections)
        ? ch.readingSections
        : Array.isArray(ch.sections)
          ? ch.sections
          : [];
      const cleanedSecs: Array<Record<string, unknown>> = [];

      rawSecs.forEach((secObj, sIdx) => {
        if (!secObj || typeof secObj !== 'object') return;
        const sec = secObj as Record<string, unknown>;
        const title = String(sec.title || '').trim();
        const summary = String(sec.summary || '').trim();
        const keyPoints = Array.isArray(sec.keyPoints)
          ? sec.keyPoints.map((x) => String(x || '').trim()).filter(Boolean)
          : [];
        const rawEx = Array.isArray(sec.examples) ? sec.examples : [];
        const examples = rawEx
          .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
          .map((e) => ({
            en: String(e.en || '').trim(),
            cn: String(e.cn || '').trim(),
            note: String(e.note || '').trim() || undefined,
          }))
          .filter((e) => e.en.length > 0);

        if (!title && !summary && examples.length === 0) return;
        cleanedSecs.push({
          id: `ai-sec-${ts}-${cIdx + 1}-${sIdx + 1}`,
          orderIndex: cleanedSecs.length + 1,
          title: title || `核心知识点 ${sIdx + 1}`,
          formula: String(sec.formula || '').trim() || undefined,
          summary,
          keyPoints,
          examples,
          pitfall: String(sec.pitfall || '').trim() || undefined,
        });
      });

      if (cleanedSecs.length > 0) {
        const resolvedOrder = startChapterOrder + cleanedChapters.length;
        const rawChTitle = String(ch.title || '').trim();
        const strippedTitle = rawChTitle
          .replace(/^第\s*[0-9一二三四五六七八九十百零两]+\s*章\s*[:：\-—]?\s*/, '')
          .trim();
        const finalChTitle =
          startChapterOrder > 1 || !rawChTitle
            ? `第${toChineseChapterNum(resolvedOrder)}章：${strippedTitle || '核心语法精读'}`
            : rawChTitle;
        cleanedChapters.push({
          id: chId,
          orderIndex: resolvedOrder,
          title: finalChTitle,
          subtitle: String(ch.subtitle || `共 ${cleanedSecs.length} 节结构化精读`).trim(),
          description: String(ch.description || ch.subtitle || '').trim(),
          groups: [],
          readingSections: cleanedSecs,
        });
      }
    });
  }

  if (cleanedChapters.length === 0) {
    throw new Error('AI 未生成出有效语法章节，请补充更明确的主题描述后重试');
  }

  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === config.provider);
  return {
    deck: {
      title: String(parsed.title || input.slice(0, 22)).trim(),
      subtitle: String(parsed.subtitle || (deckType === 'reading' ? 'AI 结构化语法精读手册' : 'AI 定制高频易混词辨析')).trim(),
      description: String(parsed.description || parsed.subtitle || '').trim(),
      deckType,
      modeTag: deckType === 'reading' ? '阅读' : '学习/阅读',
      category: String(parsed.category || (deckType === 'reading' ? '语法阅读' : '易混辨析')).trim(),
      coverTheme: deckType === 'reading' ? 'daily-select' : 'custom-ai',
      chapters: cleanedChapters,
    },
    usedProvider: `${preset?.name || '自定义接口'} (${config.model || preset?.models[0]?.id || ''})`,
  };
}

export async function testAIConnection(
  config: AIRequestConfig,
  env: Env
): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const start = Date.now();
  if (config.provider === 'builtin-free') {
    return {
      ok: true,
      latencyMs: Date.now() - start,
      message: '内置免 Key 智能解析引擎已就绪（离线零配置即可拆句建课）。',
    };
  }

  try {
    const reply = await callLLM(
      'Reply with exactly: OK',
      'Ping test. Reply OK.',
      config,
      env
    );
    return {
      ok: true,
      latencyMs: Date.now() - start,
      message: `连接成功！模型响应：${reply.trim().slice(0, 60)}`,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      message: err instanceof Error ? err.message : String(err),
    };
  }
}
