import type { AppSettingsData, Env } from '../types';
import { AI_PROVIDER_PRESETS, callLLM, resolveProviderEndpoint, type AIRequestConfig } from './aiParser';

export interface ChatPhraseSpec {
  phrase: string;
  meaningCn: string;
  matchPatterns?: string[];
}

export interface ChatTurnHistoryItem {
  role: 'partner' | 'user';
  en: string;
}

export interface ChatTurnInput {
  courseTitle: string;
  chapterTitle: string;
  level: string;
  scenarioDesc: string;
  partnerName: string;
  partnerRole: string;
  phrases: ChatPhraseSpec[];
  history: ChatTurnHistoryItem[];
  userMessage: string;
  fallbackReply?: {
    en: string;
    cn: string;
    hint: {
      tipCn: string;
      starterHint: string;
      keyPhrases: string[];
      referenceAnswer: string;
    };
  };
}

export interface ChatTutorCorrection {
  wrong: string;
  right: string;
  explanation: string;
  category?: string;
}

export interface ChatChineseWordNote {
  cn: string;
  en: string;
  ipa?: string;
  explanation: string;
}

export interface ChatTurnOutput {
  tutorCheck: {
    understood: boolean;
    headline: string;
    praise: string;
    corrections: ChatTutorCorrection[];
    chineseWords: ChatChineseWordNote[];
    naturalExpression: string;
    naturalExpressionCn: string;
  };
  matchedPhrases: string[];
  partnerReply: {
    en: string;
    cn: string;
    hint: {
      tipCn: string;
      sampleCn: string;
      starterHint: string;
      keyPhrases: string[];
      referenceAnswer: string;
    };
  };
  usedAiLabel: string;
}

export interface ChatSummaryOutput {
  totalTurns: number;
  clearTurns: number;
  correctionCount: number;
  matchedPhrasesCount: number;
  strengthsCn: string;
  improvementsCn: string;
  naturalHighlights: Array<{ cn: string; en: string }>;
  usedAiLabel: string;
}

function getActiveAIConfig(settings: AppSettingsData): { config: AIRequestConfig; label: string; isExternalAI: boolean } {
  const provider = settings.aiProvider || 'builtin-free';
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === provider);
  const config: AIRequestConfig = {
    provider,
    baseUrl: settings.aiBaseUrl,
    apiKey: settings.aiApiKey,
    model: settings.aiModel,
  };
  const resolved = resolveProviderEndpoint(config);
  const hasUsableKey =
    provider === 'cloudflare-ai' ||
    Boolean(resolved.apiKey) ||
    resolved.baseUrl.includes('localhost') ||
    resolved.baseUrl.includes('127.0.0.1');

  if (provider === 'builtin-free' || !hasUsableKey) {
    return {
      config: { provider: 'builtin-free' },
      label: '默认免费助教引擎',
      isExternalAI: false,
    };
  }
  const providerShort =
    provider === 'groq-free'
      ? 'Groq'
      : provider === 'gemini-free'
        ? 'Gemini'
        : provider === 'zhipu-free'
          ? '智谱 BigModel'
          : provider === 'siliconflow-free'
            ? '硅基流动'
            : provider === 'cloudflare-ai'
              ? 'Cloudflare AI'
              : preset?.name || '自定义 AI';
  const modelName = resolved.model || preset?.models[0]?.id || 'default';
  return {
    config,
    label: `${providerShort} · ${modelName}`,
    isExternalAI: true,
  };
}

export function getSpeakingChatEngineInfo(
  settings: AppSettingsData,
  env: Env
): { activeAiLabel: string; activeSttLabel: string; hasCloudStt: boolean } {
  const ai = getActiveAIConfig(settings);
  const activeAiLabel =
    !ai.isExternalAI || (ai.config.provider === 'cloudflare-ai' && !env.AI)
      ? '默认免费助教引擎'
      : ai.label;

  const provider = settings.aiProvider || 'builtin-free';
  const apiKey = (settings.aiApiKey || '').trim();
  const openaiKey = (settings.openaiTtsKey || '').trim();

  if (provider === 'groq-free' && apiKey) {
    return { activeAiLabel, activeSttLabel: 'Groq · Whisper large-v3-turbo', hasCloudStt: true };
  }
  if (provider === 'siliconflow-free' && apiKey) {
    return { activeAiLabel, activeSttLabel: '硅基流动 · SenseVoiceSmall', hasCloudStt: true };
  }
  if (provider === 'custom' && settings.aiBaseUrl && apiKey) {
    return { activeAiLabel, activeSttLabel: '自定义 AI · Whisper', hasCloudStt: true };
  }
  if (openaiKey) {
    return { activeAiLabel, activeSttLabel: 'OpenAI · Whisper-1', hasCloudStt: true };
  }
  if (env.AI) {
    return { activeAiLabel, activeSttLabel: 'Cloudflare AI · Whisper', hasCloudStt: true };
  }
  return { activeAiLabel, activeSttLabel: '浏览器免费语音识别', hasCloudStt: false };
}

function extractJsonFromText(raw: string): Record<string, unknown> | null {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function detectMatchedPhrases(text: string, phrases: ChatPhraseSpec[]): string[] {
  const norm = text.toLowerCase().replace(/[’']/g, "'");
  const matched: string[] = [];
  for (const p of phrases) {
    const patterns = [p.phrase, ...(p.matchPatterns || [])];
    const hit = patterns.some((pat) => {
      const cleanPat = pat.toLowerCase().trim();
      if (!cleanPat) return false;
      const escaped = cleanPat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
      return new RegExp(`\\b${escaped}\\b`, 'i').test(norm);
    });
    if (hit) matched.push(p.phrase);
  }
  return matched;
}

function buildBuiltinFallbackTurn(input: ChatTurnInput): ChatTurnOutput {
  const userMsg = input.userMessage.trim();
  const matchedPhrases = detectMatchedPhrases(userMsg, input.phrases);
  const corrections: ChatTutorCorrection[] = [];
  let improved = userMsg;

  const commonFixes: Array<{
    re: RegExp;
    wrong: string;
    right: string;
    explanation: string;
    category: string;
  }> = [
    {
      re: /\bon weekend\b/i,
      wrong: 'on weekend',
      right: 'on weekends',
      explanation: '表示经常性的习惯时，weekend 要用复数 on weekends。',
      category: '单复数',
    },
    {
      re: /\bplay to (?:the )?game\b/i,
      wrong: 'play to the game',
      right: 'play games',
      explanation: 'play 是及物动词，后面直接接宾语 games，不需要加 to。',
      category: '动词搭配',
    },
    {
      re: /\bi am go\b/i,
      wrong: 'I am go',
      right: 'I go / I am going',
      explanation: 'am 后面不能直接接动词原形 go，习惯用 I go，正在进行用 I am going。',
      category: '时态',
    },
    {
      re: /\bi'm get\b/i,
      wrong: "I'm get",
      right: "I'll get",
      explanation: 'am 后面不能直接接动词原形 get，表示打算/将会用 I’ll get。',
      category: '时态',
    },
    {
      re: /\bvery like\b/i,
      wrong: 'very like',
      right: 'really like',
      explanation: '英文中修饰动词 like 通常用 really like 或 like ... very much，不用 very like。',
      category: '表达习惯',
    },
    {
      re: /\bthank you share\b/i,
      wrong: 'thank you share',
      right: 'thank you for sharing',
      explanation: '固定搭配是 thank you for + 动名词（-ing）。',
      category: '介词搭配',
    },
  ];

  for (const rule of commonFixes) {
    if (rule.re.test(improved)) {
      corrections.push({
        wrong: rule.wrong,
        right: rule.right,
        explanation: rule.explanation,
        category: rule.category,
      });
      improved = improved.replace(rule.re, rule.right);
    }
  }

  // Capitalize first letter & ensure ending punctuation
  if (improved.length > 0) {
    improved = improved[0].toUpperCase() + improved.slice(1);
    if (!/[.!?]$/.test(improved)) improved += '.';
  }

  const fb = input.fallbackReply || {
    en: "That sounds really interesting! Could you tell me a bit more about it?",
    cn: '听起来挺有意思的！能再多和我聊聊吗？',
    hint: {
      tipCn: '可以顺着刚才的话题补充一个具体细节或感受',
      sampleCn: '其实我挺喜欢的，忙碌一天后它能帮我放松下来。',
      starterHint: 'Actually, I usually ...',
      keyPhrases: ['pretty much', 'most of the time', 'feel relaxed'],
      referenceAnswer: 'Actually, I really enjoy it because it helps me unwind after a busy day.',
    },
  };

  const chineseMatches = Array.from(new Set(userMsg.match(/[\u4e00-\u9fff]+/g) || []));
  const chineseWords: ChatChineseWordNote[] = chineseMatches.map((cn) => ({
    cn,
    en: '(接入 AI 后自动给出精准英文表达)',
    explanation: `你在句子中夹杂了中文「${cn}」，建议配置免费 AI（如 Groq / Gemini / 智谱）以获取贴合语境的地道英文单词与解释。`,
  }));

  return {
    tutorCheck: {
      understood: true,
      headline:
        corrections.length === 0 && chineseWords.length === 0
          ? '意思传达到了'
          : '意思传达到了，有几处可以更地道',
      praise:
        corrections.length === 0 && chineseWords.length === 0
          ? '表达清晰自然，继续保持这种大胆开口的节奏！'
          : '核心意思已经清楚表达出来了，改掉下面的小细节会更像母语者！',
      corrections,
      chineseWords,
      naturalExpression: improved || userMsg,
      naturalExpressionCn: '更自然地道的口语表达参考',
    },
    matchedPhrases,
    partnerReply: {
      ...fb,
      hint: {
        ...fb.hint,
        sampleCn: (fb.hint as { sampleCn?: string }).sampleCn || fb.hint.tipCn,
      },
    },
    usedAiLabel: '默认免费助教引擎',
  };
}

/**
 * Shrinks overly long LLM-returned clause diffs down to just the minimal erroneous word/phrase!
 * Example: "by the way I learning vocabulary" -> "by the way I'm learning vocabulary"
 * becomes: "I learning" -> "I'm learning"
 */
function trimMinimalCorrectionSpan(wrong: string, right: string): { wrong: string; right: string } {
  const cleanW = wrong.trim();
  const cleanR = right.trim();
  const wTokens = cleanW.split(/\s+/).filter(Boolean);
  const rTokens = cleanR.split(/\s+/).filter(Boolean);
  if (wTokens.length <= 3 && rTokens.length <= 3) {
    return { wrong: cleanW, right: cleanR };
  }

  const norm = (s: string) => s.toLowerCase().replace(/^[,.;:!?]+|[,.;:!?]+$/g, '');
  let start = 0;
  while (
    start < wTokens.length &&
    start < rTokens.length &&
    norm(wTokens[start]) === norm(rTokens[start])
  ) {
    start++;
  }

  let wEnd = wTokens.length - 1;
  let rEnd = rTokens.length - 1;
  while (
    wEnd >= start &&
    rEnd >= start &&
    norm(wTokens[wEnd]) === norm(rTokens[rEnd])
  ) {
    wEnd--;
    rEnd--;
  }

  // If one side became empty (pure insertion or deletion), keep 1 adjacent context word for clarity
  if (wEnd < start || rEnd < start) {
    if (start > 0) {
      start -= 1;
    } else if (wEnd + 1 < wTokens.length && rEnd + 1 < rTokens.length) {
      wEnd += 1;
      rEnd += 1;
    }
  } else if (wEnd === start && rEnd === start && wTokens.length > 3) {
    // Pure 1-word swap (e.g. "So, it just adjust" -> "So, I just adjust"): keep just that single word!
    // (or if it's a tiny pronoun like "it" -> "I", adding 1 following verb like "it adjust" helps slightly only when needed,
    // actually single word "it" -> "I" is super clear!)
  }

  const nextW = wTokens.slice(start, wEnd + 1).join(' ').replace(/^[,;:]+|[,;:]+$/g, '').trim();
  const nextR = rTokens.slice(start, rEnd + 1).join(' ').replace(/^[,;:]+|[,;:]+$/g, '').trim();
  if (!nextW || !nextR) return { wrong: cleanW, right: cleanR };
  return { wrong: nextW, right: nextR };
}

export async function generateSpeakingChatTurn(
  input: ChatTurnInput,
  settings: AppSettingsData,
  env: Env
): Promise<ChatTurnOutput> {
  const { config, label, isExternalAI } = getActiveAIConfig(settings);
  const localMatched = detectMatchedPhrases(input.userMessage, input.phrases);

  if (!isExternalAI || (config.provider === 'cloudflare-ai' && !env.AI)) {
    return buildBuiltinFallbackTurn(input);
  }

  const levelGuide =
    input.level === '初级'
      ? 'Keep partner replies warm, friendly, simple A2/B1 everyday English (1-2 short sentences).'
      : input.level === '高级'
        ? 'Keep partner replies natural, thoughtful B2/C1 conversational English (2-3 sentences) with follow-up depth.'
        : 'Keep partner replies natural everyday B1/B2 conversational English (1-2 natural sentences).';

  const phraseListText = input.phrases.map((p) => `- "${p.phrase}" (${p.meaningCn})`).join('\n');
  const historyText = input.history
    .slice(-8)
    .map((m) => `${m.role === 'partner' ? input.partnerName : 'Learner'}: ${m.en}`)
    .join('\n');

  const systemPrompt = `You are BOTH:
1. A warm, authentic English chat partner named ${input.partnerName} (${input.partnerRole}) chatting on WeChat/WhatsApp about "${input.chapterTitle}" (${input.scenarioDesc}).
2. A sharp, encouraging Chinese-speaking English speaking tutor ("助教检查") who checks the learner's latest English reply.

CRITICAL RULES:
- Respond DIRECTLY and NATURALLY to what the learner ACTUALLY said — even if they completely ignored any previous Tip!
- ${levelGuide}
- In tutorCheck:
  - Check real grammar, spelling, word choice, collocation, or tense mistakes in the learner's message (0 to 3 most impactful corrections only; if already natural, return corrections: []).
  - CRITICAL for "corrections": "wrong" and "right" MUST be ONLY the minimal erroneous word or 1-4 word phrase — NEVER copy the whole sentence or long unchanged clause!
    - BAD: { "wrong": "by the way I learning vocabulary", "right": "by the way I'm learning vocabulary" }
    - GOOD: { "wrong": "I learning", "right": "I'm learning" }
    - BAD: { "wrong": "So, it just adjust my pronunciation", "right": "So, I just adjust my pronunciation" }
    - GOOD: { "wrong": "it just adjust", "right": "I just adjust" }
  - CRITICAL for mixed Chinese words ("chineseWords"): Learners sometimes type or edit Chinese words inside their English sentence when they don't know the English word (e.g. "I went to the 博物馆 today" or "I like 慢跑"). If the learner's message contains ANY Chinese characters/words/phrases, you MUST extract EVERY Chinese word/phrase into "chineseWords": [{ "cn": "中文词", "en": "best natural English word/phrase", "ipa": "/optional IPA/", "explanation": "简明中文解释用法及搭配" }], and seamlessly use those English equivalents in "naturalExpression"! If there are no Chinese words in the learner's message, return "chineseWords": [].
  - Provide a concise, natural native-speaker upgrade in "naturalExpression" and its Chinese meaning in "naturalExpressionCn".
  - Keep explanations concise and learner-friendly in Simplified Chinese.
- Check if the learner naturally used any of these optional bonus phrases (exact or inflected form):
${phraseListText || '(none)'}
- For the partner's NEXT reply, also generate helpful learner hints ("tipCn", "sampleCn", "starterHint", "keyPhrases" [2-3 phrases], "referenceAnswer") that fit the partner's new question.
  - IMPORTANT: "sampleCn" MUST be the exact, natural Chinese sentence corresponding 1-to-1 with "referenceAnswer" (shown to the user as "你可以这样说：{sampleCn}"), and "starterHint" & "keyPhrases" must match "referenceAnswer"!
- Return STRICT JSON ONLY matching this exact schema:
{
  "tutorCheck": {
    "understood": true,
    "headline": "意思传达到了",
    "praise": "简短鼓励（中文1句）",
    "corrections": [
      { "wrong": "仅限错误单词或1-4词短语", "right": "最小正确修改", "explanation": "一句简明中文解析", "category": "时态|介词|单复数|搭配|拼写|语序" }
    ],
    "chineseWords": [
      { "cn": "用户夹杂的中文词（若无则空数组）", "en": "natural English word/phrase", "ipa": "/ipa/", "explanation": "简明中文释义与用法提示" }
    ],
    "naturalExpression": "Most natural native way to express what the learner meant.",
    "naturalExpressionCn": "这句自然表达的中文意思"
  },
  "matchedPhrases": [],
  "partnerReply": {
    "en": "Natural contextual English reply + follow-up question.",
    "cn": "对方这句英文的自然中文翻译",
    "hint": {
      "tipCn": "给用户的中文回答思路方向（简短）",
      "sampleCn": "你可以这样说的完整中文例句（必须与 referenceAnswer 严丝合缝对应）",
      "starterHint": "Short English starter matching referenceAnswer",
      "keyPhrases": ["phrase 1", "phrase 2"],
      "referenceAnswer": "One natural complete English sample reply matching sampleCn."
    }
  }
}`;

  const userPrompt = `Course: ${input.courseTitle} (Level: ${input.level})
Chapter: ${input.chapterTitle}
Conversation so far:
${historyText}

Learner's latest reply:
${input.userMessage}

Return strict JSON now.`;

  try {
    const raw = await callLLM(systemPrompt, userPrompt, config, env, true, 1600);
    const parsed = extractJsonFromText(raw);
    if (!parsed) {
      return buildBuiltinFallbackTurn(input);
    }

    const tc = (parsed.tutorCheck || {}) as Record<string, unknown>;
    const pr = (parsed.partnerReply || {}) as Record<string, unknown>;
    const prHint = (pr.hint || {}) as Record<string, unknown>;

    const rawCorrections = Array.isArray(tc.corrections) ? tc.corrections : [];
    const corrections: ChatTutorCorrection[] = rawCorrections
      .map((item) => {
        const obj = item as Record<string, unknown>;
        const trimmed = trimMinimalCorrectionSpan(
          String(obj.wrong || '').trim(),
          String(obj.right || '').trim()
        );
        return {
          wrong: trimmed.wrong,
          right: trimmed.right,
          explanation: String(obj.explanation || '').trim(),
          category: obj.category ? String(obj.category).trim() : undefined,
        };
      })
      .filter((c) => c.wrong && c.right && c.wrong.toLowerCase() !== c.right.toLowerCase());

    const rawChineseWords = Array.isArray(tc.chineseWords) ? tc.chineseWords : [];
    const chineseWords: ChatChineseWordNote[] = rawChineseWords
      .map((item) => {
        const obj = item as Record<string, unknown>;
        return {
          cn: String(obj.cn || '').trim(),
          en: String(obj.en || '').trim(),
          ipa: obj.ipa ? String(obj.ipa).trim() : undefined,
          explanation: String(obj.explanation || '').trim(),
        };
      })
      .filter((cw) => cw.cn && cw.en);

    const aiMatched = Array.isArray(parsed.matchedPhrases)
      ? parsed.matchedPhrases.map((x) => String(x)).filter((p) => input.phrases.some((sp) => sp.phrase === p))
      : [];
    const mergedMatched = Array.from(new Set([...localMatched, ...aiMatched]));

    const partnerEn = String(pr.en || '').trim();
    if (!partnerEn) {
      return buildBuiltinFallbackTurn(input);
    }

    return {
      tutorCheck: {
        understood: tc.understood !== false,
        headline: String(tc.headline || (tc.understood === false ? '意思有点模糊，我帮你理顺一下' : '意思传达到了')),
        praise: String(
          tc.praise ||
            (corrections.length === 0 && chineseWords.length === 0
              ? '表达很自然，意思完全清楚！'
              : '意思表达得很清楚，继续加油！')
        ),
        corrections,
        chineseWords,
        naturalExpression: String(tc.naturalExpression || input.userMessage).trim(),
        naturalExpressionCn: String(tc.naturalExpressionCn || '').trim(),
      },
      matchedPhrases: mergedMatched,
      partnerReply: {
        en: partnerEn,
        cn: String(pr.cn || '').trim(),
        hint: {
          tipCn: String(prHint.tipCn || '可以顺着对方的问题聊聊你的真实经历或想法').trim(),
          sampleCn: String(prHint.sampleCn || '').trim(),
          starterHint: String(prHint.starterHint || 'Actually, ...').trim(),
          keyPhrases: Array.isArray(prHint.keyPhrases)
            ? prHint.keyPhrases.map((x) => String(x).trim()).filter(Boolean).slice(0, 4)
            : [],
          referenceAnswer: String(prHint.referenceAnswer || '').trim(),
        },
      },
      usedAiLabel: label,
    };
  } catch {
    return buildBuiltinFallbackTurn(input);
  }
}

export async function generateSpeakingChatSummary(
  params: {
    courseTitle: string;
    chapterTitle: string;
    level: string;
    messages: Array<{
      role: 'partner' | 'user';
      en: string;
      tutorCheck?: {
        understood: boolean;
        corrections: ChatTutorCorrection[];
        naturalExpression: string;
        naturalExpressionCn: string;
      };
    }>;
    matchedPhrases: string[];
  },
  settings: AppSettingsData,
  env: Env
): Promise<ChatSummaryOutput> {
  const userMsgs = params.messages.filter((m) => m.role === 'user');
  const totalTurns = userMsgs.length;
  const clearTurns = userMsgs.filter((m) => m.tutorCheck?.understood !== false).length;
  const correctionCount = userMsgs.reduce(
    (acc, m) => acc + (m.tutorCheck?.corrections?.length || 0),
    0
  );
  const naturalHighlights = userMsgs
    .filter((m) => m.tutorCheck?.naturalExpression)
    .slice(0, 4)
    .map((m) => ({
      cn: m.tutorCheck?.naturalExpressionCn || '本次对话地道说法',
      en: m.tutorCheck?.naturalExpression || m.en,
    }));

  const fallbackSummary: ChatSummaryOutput = {
    totalTurns,
    clearTurns,
    correctionCount,
    matchedPhrasesCount: params.matchedPhrases.length,
    strengthsCn:
      totalTurns > 0
        ? `你在「${params.chapterTitle}」主题下完成了 ${totalTurns} 轮英文互动，其中 ${clearTurns} 句意思一次传达清楚，敢于开口围绕真实生活展开交流！`
        : '迈出了开口练习的第一步，下次可以多聊几轮！',
    improvementsCn:
      correctionCount > 0
        ? `本次共发现 ${correctionCount} 处语法或搭配小修正，建议回看下方自然表达并多跟读两遍，形成口腔肌肉记忆。`
        : '本轮几乎没有语法失误！下次可以尝试加入更多细节描述或连接词，让句子更丰富。',
    naturalHighlights,
    usedAiLabel: '默认免费助教引擎',
  };

  if (totalTurns === 0) return fallbackSummary;

  const { config, label, isExternalAI } = getActiveAIConfig(settings);
  if (!isExternalAI || (config.provider === 'cloudflare-ai' && !env.AI)) {
    return fallbackSummary;
  }

  const transcript = userMsgs
    .map((m, i) => {
      const errs = (m.tutorCheck?.corrections || []).map((c) => `${c.wrong} -> ${c.right} (${c.explanation})`).join('; ');
      return `Turn ${i + 1}: Learner="${m.en}" | Natural="${m.tutorCheck?.naturalExpression || m.en}" | Fixes="${errs || 'none'}"`;
    })
    .join('\n');

  const systemPrompt = `You are a supportive senior English speaking coach writing a crisp end-of-conversation summary in Simplified Chinese.
Return STRICT JSON ONLY:
{
  "strengthsCn": "具体夸奖用户这次聊得好的地方（引用用户说出的真实亮点表达，2句以内）",
  "improvementsCn": "提炼本次最值得改进的 1 个高频语法/表达习惯，并给出一句可立刻照做的开口小口诀（2-3句）",
  "naturalHighlights": [
    { "cn": "这句的中文含义", "en": "Most natural native English sentence worth shadowing" }
  ]
}`;

  try {
    const raw = await callLLM(
      systemPrompt,
      `Topic: ${params.chapterTitle} (${params.level})\nMatched bonus phrases: ${params.matchedPhrases.join(', ') || 'none'}\n${transcript}`,
      config,
      env,
      true,
      1000
    );
    const parsed = extractJsonFromText(raw);
    if (!parsed) return fallbackSummary;

    const highlights = Array.isArray(parsed.naturalHighlights)
      ? parsed.naturalHighlights
          .map((h) => {
            const o = h as Record<string, unknown>;
            return { cn: String(o.cn || '').trim(), en: String(o.en || '').trim() };
          })
          .filter((h) => h.en)
          .slice(0, 4)
      : naturalHighlights;

    return {
      totalTurns,
      clearTurns,
      correctionCount,
      matchedPhrasesCount: params.matchedPhrases.length,
      strengthsCn: String(parsed.strengthsCn || fallbackSummary.strengthsCn).trim(),
      improvementsCn: String(parsed.improvementsCn || fallbackSummary.improvementsCn).trim(),
      naturalHighlights: highlights.length > 0 ? highlights : naturalHighlights,
      usedAiLabel: label,
    };
  } catch {
    return fallbackSummary;
  }
}

export async function transcribeSpeakingAudio(
  audioFile: File,
  settings: AppSettingsData,
  env: Env
): Promise<{ ok: boolean; text: string; usedSttLabel: string; fallbackBrowser?: boolean; error?: string }> {
  const provider = settings.aiProvider || 'builtin-free';
  const apiKey = (settings.aiApiKey || '').trim();
  const openaiKey = (settings.openaiTtsKey || '').trim();

  // Read audio bytes once so Workers FormData preserves exact MIME + filename extension (.mp4/.m4a/.webm/.ogg)
  const rawBytes = await audioFile.arrayBuffer();
  if (rawBytes.byteLength < 256) {
    return {
      ok: false,
      text: '',
      usedSttLabel: provider === 'groq-free' ? 'Groq · Whisper large-v3-turbo' : '云端语音转写',
      error: '录音数据过短，请靠近麦克风清晰说一句英文后重试。',
    };
  }
  const rawMime = (audioFile.type || '').toLowerCase();
  const safeFileName = (() => {
    const incoming = (audioFile.name || '').trim();
    if (incoming && /\.(mp4|m4a|webm|ogg|wav|mp3)$/i.test(incoming)) return incoming;
    if (rawMime.includes('mp4') || rawMime.includes('m4a') || rawMime.includes('aac')) return 'speech.mp4';
    if (rawMime.includes('ogg')) return 'speech.ogg';
    if (rawMime.includes('wav')) return 'speech.wav';
    if (rawMime.includes('mpeg') || rawMime.includes('mp3')) return 'speech.mp3';
    return 'speech.webm';
  })();
  const normalizedBlob = new Blob([rawBytes], {
    type: audioFile.type || (safeFileName.endsWith('.mp4') ? 'audio/mp4' : 'audio/webm'),
  });

  // 1. User configured Groq Cloud -> ultra-fast Whisper large-v3-turbo
  if (provider === 'groq-free' && apiKey) {
    try {
      const form = new FormData();
      form.append('file', normalizedBlob, safeFileName);
      form.append('model', 'whisper-large-v3-turbo');
      form.append('language', 'en');
      const resp = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` },
        body: form,
        signal: AbortSignal.timeout(25000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { text?: string };
        return {
          ok: true,
          text: (data.text || '').trim(),
          usedSttLabel: 'Groq · Whisper large-v3-turbo',
        };
      }
      const errDetail = (await resp.text().catch(() => '')).slice(0, 180);
      return {
        ok: false,
        text: '',
        usedSttLabel: 'Groq · Whisper large-v3-turbo',
        error:
          resp.status === 401 || resp.status === 403
            ? 'Groq API Key 无效或已过期，请在设置中重新检查。'
            : `Groq 语音转写失败 (HTTP ${resp.status}${errDetail ? `: ${errDetail}` : ''})`,
      };
    } catch (err) {
      return {
        ok: false,
        text: '',
        usedSttLabel: 'Groq · Whisper large-v3-turbo',
        error: err instanceof Error ? `Groq 连接超时或异常：${err.message}` : 'Groq 语音转写请求失败',
      };
    }
  }

  // 2. User configured SiliconFlow -> FunAudioLLM/SenseVoiceSmall
  if (provider === 'siliconflow-free' && apiKey) {
    try {
      const form = new FormData();
      form.append('file', normalizedBlob, safeFileName);
      form.append('model', 'FunAudioLLM/SenseVoiceSmall');
      const resp = await fetch('https://api.siliconflow.cn/v1/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` },
        body: form,
        signal: AbortSignal.timeout(25000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { text?: string };
        return {
          ok: true,
          text: (data.text || '').trim(),
          usedSttLabel: '硅基流动 · SenseVoiceSmall',
        };
      }
    } catch {
      // fall through
    }
  }

  // 3. User configured Custom OpenAI-compatible AI or OpenAI Key -> /audio/transcriptions
  const customBase =
    provider === 'custom' && settings.aiBaseUrl
      ? settings.aiBaseUrl.replace(/\/+$/, '')
      : openaiKey
        ? (settings.openaiTtsBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '')
        : '';
  const customKey = provider === 'custom' ? apiKey : openaiKey;
  if (customBase && customKey) {
    try {
      const form = new FormData();
      form.append('file', normalizedBlob, safeFileName);
      form.append('model', 'whisper-1');
      form.append('language', 'en');
      const resp = await fetch(`${customBase}/audio/transcriptions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${customKey}` },
        body: form,
        signal: AbortSignal.timeout(25000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { text?: string };
        return {
          ok: true,
          text: (data.text || '').trim(),
          usedSttLabel: provider === 'custom' ? '自定义 AI · Whisper' : 'OpenAI · Whisper-1',
        };
      }
    } catch {
      // fall through
    }
  }

  // 4. Cloudflare Workers AI bound -> free @cf/openai/whisper-tiny-en
  if (env.AI) {
    try {
      const res = (await env.AI.run('@cf/openai/whisper-tiny-en', {
        audio: Array.from(new Uint8Array(rawBytes)),
      })) as { text?: string };
      if (res?.text) {
        return {
          ok: true,
          text: res.text.trim(),
          usedSttLabel: 'Cloudflare AI · Whisper',
        };
      }
    } catch {
      // fall through
    }
  }

  // 5. Fallback cleanly to free browser Web Speech API
  return {
    ok: false,
    text: '',
    fallbackBrowser: true,
    usedSttLabel: '浏览器免费语音识别',
  };
}

export async function generateSpeakingChatChapterWithAI(
  params: {
    courseTitle: string;
    level: string;
    topic: string;
    customHint?: string;
    orderIndex: number;
  },
  settings: AppSettingsData,
  env: Env
): Promise<{
  chapter: Record<string, unknown>;
  usedAiLabel: string;
}> {
  const { config, label, isExternalAI } = getActiveAIConfig(settings);
  if (!isExternalAI || (config.provider === 'cloudflare-ai' && !env.AI)) {
    throw new Error('请先在设置中配置并启用 AI 模型（如免费 Groq / Gemini / 智谱），再使用 AI 生成话题章节');
  }

  const systemPrompt = `You are a senior English curriculum designer creating a realistic WeChat/WhatsApp speaking chat chapter.
Course: ${params.courseTitle} | Difficulty: ${params.level}
Return STRICT JSON ONLY:
{
  "title": "Natural English Topic Title (3-6 words)",
  "titleCn": "简明中文话题标题（4-10字）",
  "topicTag": "2-4字话题标签",
  "scenarioDesc": "1-2句中文场景背景介绍",
  "partnerName": "A natural English first name (e.g. Alex, Sophie, Ryan)",
  "partnerRole": "简短对话伙伴身份（中文）",
  "phrases": [
    { "phrase": "idiomatic phrase 1", "meaningCn": "中文释义", "matchPatterns": ["phrase 1", "inflected form"] },
    { "phrase": "idiomatic phrase 2", "meaningCn": "中文释义", "matchPatterns": ["phrase 2"] },
    { "phrase": "idiomatic phrase 3", "meaningCn": "中文释义", "matchPatterns": ["phrase 3"] }
  ],
  "openingTurn": {
    "en": "Natural friendly opening question in English matching the difficulty.",
    "cn": "开场白的自然中文翻译",
    "hint": {
      "tipCn": "简短中文回答思路方向",
      "sampleCn": "你可以这样说的完整中文例句（必须与 referenceAnswer 1对1对应）",
      "starterHint": "Short English starter matching referenceAnswer",
      "keyPhrases": ["phrase 1", "phrase 2", "phrase 3"],
      "referenceAnswer": "Complete natural English sample answer matching sampleCn."
    }
  },
  "fallbackTurns": [
    {
      "en": "Follow-up 1",
      "cn": "中文翻译1",
      "hint": { "tipCn": "...", "sampleCn": "...", "starterHint": "...", "keyPhrases": ["..."], "referenceAnswer": "..." }
    },
    {
      "en": "Follow-up 2",
      "cn": "中文翻译2",
      "hint": { "tipCn": "...", "sampleCn": "...", "starterHint": "...", "keyPhrases": ["..."], "referenceAnswer": "..." }
    },
    {
      "en": "Follow-up 3",
      "cn": "中文翻译3",
      "hint": { "tipCn": "...", "sampleCn": "...", "starterHint": "...", "keyPhrases": ["..."], "referenceAnswer": "..." }
    }
  ]
}`;

  const userPrompt = `Generate 1 new speaking chat chapter about: "${params.topic}".
${params.customHint ? `Extra requirements: ${params.customHint}` : ''}
Difficulty: ${params.level}. Return strict JSON only.`;

  const raw = await callLLM(systemPrompt, userPrompt, config, env, true, 2400);
  const parsed = extractJsonFromText(raw);
  if (!parsed || !parsed.openingTurn) {
    throw new Error('AI 返回的章节格式无效，请重试');
  }

  const id = `chat-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const ot = parsed.openingTurn as Record<string, unknown>;
  const otHint = (ot.hint || {}) as Record<string, unknown>;
  const rawPhrases = Array.isArray(parsed.phrases) ? parsed.phrases : [];
  const phrases = rawPhrases
    .slice(0, 3)
    .map((p) => {
      const o = p as Record<string, unknown>;
      const ph = String(o.phrase || '').trim();
      return {
        phrase: ph,
        meaningCn: String(o.meaningCn || '').trim() || '实用词组',
        matchPatterns: Array.isArray(o.matchPatterns)
          ? o.matchPatterns.map((x) => String(x).trim()).filter(Boolean)
          : [ph],
      };
    })
    .filter((p) => p.phrase);

  const rawFallbacks = Array.isArray(parsed.fallbackTurns) ? parsed.fallbackTurns : [];
  const fallbackTurns = rawFallbacks.slice(0, 3).map((t) => {
    const o = t as Record<string, unknown>;
    const h = (o.hint || {}) as Record<string, unknown>;
    return {
      en: String(o.en || '').trim(),
      cn: String(o.cn || '').trim(),
      hint: {
        tipCn: String(h.tipCn || '顺着问题聊聊你的看法').trim(),
        sampleCn: String(h.sampleCn || '').trim(),
        starterHint: String(h.starterHint || 'Actually, ...').trim(),
        keyPhrases: Array.isArray(h.keyPhrases) ? h.keyPhrases.map(String) : [],
        referenceAnswer: String(h.referenceAnswer || '').trim(),
      },
    };
  });

  const chapter = {
    id,
    orderIndex: params.orderIndex,
    title: String(parsed.title || params.topic).trim(),
    titleCn: String(parsed.titleCn || params.topic).trim(),
    topicTag: String(parsed.topicTag || '自定义话题').trim(),
    scenarioDesc: String(parsed.scenarioDesc || `围绕「${params.topic}」展开真实英文对话。`).trim(),
    partnerName: String(parsed.partnerName || 'Alex').trim(),
    partnerRole: String(parsed.partnerRole || '对话伙伴').trim(),
    phrases:
      phrases.length > 0
        ? phrases
        : [{ phrase: 'to be honest', meaningCn: '说实话', matchPatterns: ['to be honest'] }],
    openingTurn: {
      en: String(ot.en || `Hey! I'd love to chat about ${params.topic}. What do you think about it?`).trim(),
      cn: String(ot.cn || `嗨！想和你聊聊「${params.topic}」，你怎么看？`).trim(),
      hint: {
        tipCn: String(otHint.tipCn || '结合自己的经历聊一两句想法').trim(),
        sampleCn: String(otHint.sampleCn || '').trim(),
        starterHint: String(otHint.starterHint || 'Actually, I think ...').trim(),
        keyPhrases: Array.isArray(otHint.keyPhrases) ? otHint.keyPhrases.map(String) : [],
        referenceAnswer: String(otHint.referenceAnswer || '').trim(),
      },
    },
    fallbackTurns: fallbackTurns.length > 0 ? fallbackTurns : [
      {
        en: 'That makes a lot of sense! What part of it interests you the most?',
        cn: '很有道理！这里面最吸引你的部分是什么？',
        hint: {
          tipCn: '挑一个最吸引你的细节继续展开',
          sampleCn: '对我来说最有意思的是它能让人学到新东西。',
          starterHint: 'For me, the most interesting part is...',
          keyPhrases: ['interesting part', 'learn something new'],
          referenceAnswer: 'For me, the most interesting part is how much you can learn from it.',
        },
      },
    ],
    isCustom: true,
  };

  return { chapter, usedAiLabel: label };
}

export async function generateArticleUnitWithAI(
  params: {
    courseTitle: string;
    level: string;
    topic: string;
    articleStyle: 'passage' | 'dialogue';
    customHint?: string;
    orderIndex: number;
  },
  settings: AppSettingsData,
  env: Env
): Promise<{
  article: Record<string, unknown>;
  usedAiLabel: string;
}> {
  const { config, label, isExternalAI } = getActiveAIConfig(settings);
  if (!isExternalAI || (config.provider === 'cloudflare-ai' && !env.AI)) {
    throw new Error('请先在设置中配置并启用 AI 模型（如免费 Groq / Gemini / 智谱），再使用 AI 生成文章');
  }

  const wordTarget =
    params.level === '初级'
      ? '130-170 English words (6-8 clear sentences across 2-3 paragraphs)'
      : params.level === '高级'
        ? '250-320 English words (10-12 rich sentences across 3 paragraphs)'
        : '180-240 English words (8-10 natural sentences across 3 paragraphs)';

  const styleNote =
    params.articleStyle === 'dialogue'
      ? 'Write a natural two-speaker dialogue (speakers: e.g. Maya [female] and Ben [male]). Every sentence MUST include "speaker": "Maya" or "Ben".'
      : 'Write a cohesive, engaging English article passage (no speaker field needed).';

  const systemPrompt = `You are a senior English listening & reading editor.
Create ONE complete English listening/reading unit with EXACTLY 5 English multiple-choice comprehension questions.
Course: ${params.courseTitle} | Level: ${params.level} | Length: ${wordTarget}
${styleNote}
Return STRICT JSON ONLY:
{
  "title": "Engaging English Title",
  "titleCn": "简明中文标题",
  "topicTag": "2-4字标签",
  "summaryCn": "1-2句中文导读",
  "speakers": [{ "name": "Maya", "roleCn": "主持人", "gender": "female" }, { "name": "Ben", "roleCn": "嘉宾", "gender": "male" }],
  "paragraphs": [
    {
      "id": "p1",
      "sentences": [
        { "id": "s1", "speaker": "optional only for dialogue", "en": "English sentence.", "cn": "自然中文译文。" }
      ]
    }
  ],
  "questions": [
    {
      "id": "q1",
      "type": "main|detail|inference|vocab|paraphrase",
      "question": "English comprehension question?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answerIndex": 0,
      "evidenceSentenceId": "s1",
      "explanationCn": "简明中文解析，指出原文依据。"
    }
  ]
}`;

  const userPrompt = `Topic: "${params.topic}"
Style: ${params.articleStyle}
${params.customHint ? `Extra guidance: ${params.customHint}` : ''}
Make sure there are exactly 5 English questions with 4 options each and accurate answerIndex (0-3). Return strict JSON only.`;

  const raw = await callLLM(systemPrompt, userPrompt, config, env, true, 3200);
  const parsed = extractJsonFromText(raw);
  if (!parsed || !Array.isArray(parsed.paragraphs) || parsed.paragraphs.length === 0) {
    throw new Error('AI 生成文章格式不完整，请重试');
  }

  const unitId = `art-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  let sCounter = 1;
  const sentenceIdMap = new Map<string, string>();
  const paragraphs = (parsed.paragraphs as Array<Record<string, unknown>>).map((p, pi) => {
    const rawSents = Array.isArray(p.sentences) ? (p.sentences as Array<Record<string, unknown>>) : [];
    return {
      id: `${unitId}-p${pi + 1}`,
      sentences: rawSents
        .map((s) => {
          const oldId = String(s.id || `s${sCounter}`);
          const newId = `${unitId}-s${sCounter++}`;
          sentenceIdMap.set(oldId, newId);
          return {
            id: newId,
            ...(params.articleStyle === 'dialogue' && s.speaker ? { speaker: String(s.speaker) } : {}),
            en: String(s.en || '').trim(),
            cn: String(s.cn || '').trim(),
          };
        })
        .filter((s) => s.en),
    };
  }).filter((p) => p.sentences.length > 0);

  if (paragraphs.length === 0) {
    throw new Error('AI 未生成有效英文段落，请重试');
  }

  const allEn = paragraphs.flatMap((p) => p.sentences.map((s) => s.en)).join(' ');
  const wordCount = allEn.split(/\s+/).filter(Boolean).length;
  const firstSentId = paragraphs[0].sentences[0].id;

  const rawQs = Array.isArray(parsed.questions) ? (parsed.questions as Array<Record<string, unknown>>) : [];
  const validTypes = new Set(['detail', 'main', 'inference', 'vocab', 'paraphrase']);
  const questions = rawQs.slice(0, 5).map((q, qi) => {
    const opts = Array.isArray(q.options) ? q.options.map((x) => String(x).trim()).filter(Boolean) : [];
    const safeOpts = opts.length >= 4 ? opts.slice(0, 4) : [...opts, 'A', 'B', 'C', 'D'].slice(0, 4);
    const ansIdx = Math.max(0, Math.min(3, Number(q.answerIndex) || 0));
    const rawType = String(q.type || 'detail');
    return {
      id: `${unitId}-q${qi + 1}`,
      type: validTypes.has(rawType) ? rawType : 'detail',
      question: String(q.question || 'What is the main point of this passage?').trim(),
      options: safeOpts,
      answerIndex: ansIdx,
      evidenceSentenceId: sentenceIdMap.get(String(q.evidenceSentenceId || '')) || firstSentId,
      explanationCn: String(q.explanationCn || '请结合原文相关句子理解。').trim(),
    };
  });

  const article = {
    id: unitId,
    orderIndex: params.orderIndex,
    title: String(parsed.title || params.topic).trim(),
    titleCn: String(parsed.titleCn || params.topic).trim(),
    articleStyle: params.articleStyle,
    topicTag: String(parsed.topicTag || 'AI定制').trim(),
    wordCount,
    summaryCn: String(parsed.summaryCn || `围绕「${params.topic}」生成的英文精听精读篇目。`).trim(),
    ...(params.articleStyle === 'dialogue' && Array.isArray(parsed.speakers) ? { speakers: parsed.speakers } : {}),
    paragraphs,
    questions,
    isCustom: true,
  };

  return { article, usedAiLabel: label };
}
