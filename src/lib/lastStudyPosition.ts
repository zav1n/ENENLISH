export interface GrammarLastPosition {
  chapterId: string;
  chapterOrderIndex: number;
  groupIndex: number; // 0-based
  updatedAt: string;
}

export interface CourseLastPosition {
  lessonId: string;
  lessonOrderIndex: number;
  sentenceIndex: number; // 0-based
  updatedAt: string;
}

const GRAMMAR_POS_PREFIX = 'grammar_last_pos_v1::';
const COURSE_POS_PREFIX = 'course_last_pos_v1::';

export function getGrammarLastPos(deckId: string): GrammarLastPosition | null {
  try {
    const raw = localStorage.getItem(GRAMMAR_POS_PREFIX + deckId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GrammarLastPosition>;
    if (
      typeof parsed.chapterId === 'string' &&
      typeof parsed.chapterOrderIndex === 'number' &&
      typeof parsed.groupIndex === 'number' &&
      parsed.groupIndex >= 0
    ) {
      return {
        chapterId: parsed.chapterId,
        chapterOrderIndex: parsed.chapterOrderIndex,
        groupIndex: Math.floor(parsed.groupIndex),
        updatedAt: String(parsed.updatedAt || ''),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveGrammarLastPos(
  deckId: string,
  pos: Omit<GrammarLastPosition, 'updatedAt'>
): void {
  try {
    const payload: GrammarLastPosition = {
      ...pos,
      groupIndex: Math.max(0, Math.floor(pos.groupIndex)),
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(GRAMMAR_POS_PREFIX + deckId, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function getCourseLastPos(courseId: string): CourseLastPosition | null {
  try {
    const raw = localStorage.getItem(COURSE_POS_PREFIX + courseId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CourseLastPosition>;
    if (
      typeof parsed.lessonId === 'string' &&
      typeof parsed.lessonOrderIndex === 'number' &&
      typeof parsed.sentenceIndex === 'number' &&
      parsed.sentenceIndex >= 0
    ) {
      return {
        lessonId: parsed.lessonId,
        lessonOrderIndex: parsed.lessonOrderIndex,
        sentenceIndex: Math.floor(parsed.sentenceIndex),
        updatedAt: String(parsed.updatedAt || ''),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCourseLastPos(
  courseId: string,
  pos: Omit<CourseLastPosition, 'updatedAt'>
): void {
  try {
    const payload: CourseLastPosition = {
      ...pos,
      sentenceIndex: Math.max(0, Math.floor(pos.sentenceIndex)),
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(COURSE_POS_PREFIX + courseId, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}
