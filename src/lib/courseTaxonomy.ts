import type { CourseContentType, PracticeMode, RoomModeId } from '../types';

export const ALL_CONTENT_TYPES: CourseContentType[] = ['article', 'sentence', 'word'];

export const ALL_ROOM_MODES: RoomModeId[] = [
  'listen',
  'read',
  'fill',
  'dictation',
  'blind',
  'shadow',
  'puzzle',
  'speaking',
];

export const COURSE_LEVELS = ['初级', '中级', '高级'] as const;
export type CourseDifficultyLevel = (typeof COURSE_LEVELS)[number];

export const SENTENCE_ROOM_MODES: RoomModeId[] = [
  'dictation',
  'blind',
  'shadow',
  'puzzle',
  'speaking',
];

export const WORD_PRACTICE_ROOM_MODES: RoomModeId[] = [
  'dictation',
  'blind',
  'shadow',
  'speaking',
];

export const PRACTICE_MODE_SET = new Set<RoomModeId>([
  'dictation',
  'blind',
  'shadow',
  'puzzle',
  'speaking',
]);

export const CONTENT_TYPE_META: Record<
  CourseContentType,
  {
    id: CourseContentType;
    label: string;
    desc: string;
    lightClass: string;
    darkClass: string;
  }
> = {
  article: {
    id: 'article',
    label: '文章',
    desc: '纯文章 / 图文 / 英文篇章或对话文本',
    lightClass: 'content-type-article bg-indigo-600 text-white border border-transparent',
    darkClass: 'bg-indigo-500/20 text-indigo-300 border border-transparent',
  },
  sentence: {
    id: 'sentence',
    label: '句子',
    desc: '逐条口语短句、职场与考试句型',
    lightClass: 'content-type-sentence bg-blue-600 text-white border border-transparent',
    darkClass: 'bg-blue-500/20 text-blue-300 border border-transparent',
  },
  word: {
    id: 'word',
    label: '单词',
    desc: '单词辨析、词组搭配与固定搭配',
    lightClass: 'content-type-word bg-violet-600 text-white border border-transparent',
    darkClass: 'bg-violet-500/20 text-violet-300 border border-transparent',
  },
};

export const ROOM_MODE_META: Record<
  RoomModeId,
  {
    id: RoomModeId;
    label: string;
    desc: string;
    lightClass: string;
    darkClass: string;
  }
> = {
  listen: {
    id: 'listen',
    label: '听力',
    desc: '盲听原文、变速调进度与 5 题理解测验',
    lightClass: 'bg-amber-50 text-amber-700 border border-transparent',
    darkClass: 'bg-amber-500/15 text-amber-300 border border-transparent',
  },
  read: {
    id: 'read',
    label: '阅读',
    desc: '护眼排版精读、点词查词与译文对照',
    lightClass: 'bg-emerald-50 text-emerald-700 border border-transparent',
    darkClass: 'bg-emerald-500/15 text-emerald-300 border border-transparent',
  },
  fill: {
    id: 'fill',
    label: '填空',
    desc: '易混词与形近搭子语境填空辨析',
    lightClass: 'bg-fuchsia-50 text-fuchsia-700 border border-transparent',
    darkClass: 'bg-fuchsia-500/15 text-fuchsia-300 border border-transparent',
  },
  dictation: {
    id: 'dictation',
    label: '听写',
    desc: '看中文 + 听音逐词输入',
    lightClass: 'bg-sky-50 text-sky-700 border border-transparent',
    darkClass: 'bg-sky-500/15 text-sky-300 border border-transparent',
  },
  blind: {
    id: 'blind',
    label: '盲听',
    desc: '隐藏中文纯听音默写',
    lightClass: 'bg-cyan-50 text-cyan-700 border border-transparent',
    darkClass: 'bg-cyan-500/15 text-cyan-300 border border-transparent',
  },
  shadow: {
    id: 'shadow',
    label: '跟打',
    desc: '下划线显示半透明英文引导',
    lightClass: 'bg-teal-50 text-teal-700 border border-transparent',
    darkClass: 'bg-teal-500/15 text-teal-300 border border-transparent',
  },
  puzzle: {
    id: 'puzzle',
    label: '拼图',
    desc: '点击乱序单词卡片组成句子',
    lightClass: 'bg-orange-50 text-orange-700 border border-transparent',
    darkClass: 'bg-orange-500/15 text-orange-300 border border-transparent',
  },
  speaking: {
    id: 'speaking',
    label: '口语',
    desc: '展示整句直接麦克风跟读打分',
    lightClass: 'bg-rose-50 text-rose-700 border border-transparent',
    darkClass: 'bg-rose-500/15 text-rose-300 border border-transparent',
  },
};

export function normalizeCourseTags(input: {
  contentTypes?: CourseContentType[];
  roomModes?: RoomModeId[];
  isPureChineseArticle?: boolean;
}): { contentTypes: CourseContentType[]; roomModes: RoomModeId[] } {
  const validTypes = Array.from(
    new Set((input.contentTypes || []).filter((t): t is CourseContentType => t in CONTENT_TYPE_META))
  );
  const contentTypes: CourseContentType[] = validTypes.length > 0 ? validTypes : ['sentence'];

  const hasSentence = contentTypes.includes('sentence');
  const isOnlySentence = contentTypes.length === 1 && contentTypes[0] === 'sentence';

  let validModes = Array.from(
    new Set((input.roomModes || []).filter((m): m is RoomModeId => m in ROOM_MODE_META))
  );

  // Enforce strict domain constraints:
  // 1. Puzzle is only for sentence courses (never for pure word/collocation or article courses)
  if (!hasSentence) {
    validModes = validModes.filter((m) => m !== 'puzzle');
  }
  // 2. Sentence courses never carry the article-level 'listen' Room tag
  if (isOnlySentence) {
    validModes = validModes.filter((m) => m !== 'listen');
  }
  // 3. Pure Chinese articles never carry 'listen'
  if (input.isPureChineseArticle) {
    validModes = validModes.filter((m) => m !== 'listen');
  }

  if (validModes.length === 0) {
    if (contentTypes.includes('sentence')) {
      validModes = [...SENTENCE_ROOM_MODES];
    } else if (contentTypes.includes('word')) {
      validModes = ['fill', 'read'];
    } else {
      validModes = input.isPureChineseArticle ? ['read'] : ['listen', 'read'];
    }
  }

  return { contentTypes, roomModes: validModes };
}

/** Detect whether an article contains substantial English prose (eligible for both Read + Listen) */
export function detectHasEnglishArticleContent(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  // Require at least 20 English words and at least 2 English sentences of >= 5 words
  const sentences = clean.split(/[.!?。\n]+/).filter((s) => (s.match(/[A-Za-z]+/g) || []).length >= 5);
  const totalEnWords = (clean.match(/[A-Za-z]{2,}/g) || []).length;
  const totalCnChars = (clean.match(/[\u4e00-\u9fa5]/g) || []).length;
  // Pure Chinese guide with occasional English examples should NOT be treated as English listening article
  if (totalCnChars > 0 && totalEnWords < totalCnChars * 0.35 && sentences.length < 4) {
    return false;
  }
  return totalEnWords >= 20 && sentences.length >= 2;
}

export function extractAllowedPracticeModes(
  contentTypes: CourseContentType[],
  roomModes: RoomModeId[]
): PracticeMode[] {
  const allowPuzzle = contentTypes.includes('sentence');
  const filtered = roomModes.filter(
    (m): m is PracticeMode =>
      PRACTICE_MODE_SET.has(m) && (allowPuzzle || m !== 'puzzle')
  );
  if (filtered.length > 0) return filtered;
  return allowPuzzle
    ? ['dictation', 'blind', 'shadow', 'puzzle', 'speaking']
    : ['dictation', 'blind', 'shadow', 'speaking'];
}

export function normalizeLevel(raw?: string): CourseDifficultyLevel {
  const v = (raw || '').trim();
  if (v === '初级' || v === '中级' || v === '高级') return v;
  return '中级';
}
