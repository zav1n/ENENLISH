import { getDeckTotals, type GrammarDeckMeta } from '../data/grammarConfusionData';
import { normalizeCourseTags, normalizeLevel, SENTENCE_ROOM_MODES } from './courseTaxonomy';
import type {
  ArticleCourseProgressResponse,
  CourseContentType,
  CourseSummary,
  EnglishArticleCourseMeta,
  GrammarProgressResponse,
  RoomModeId,
  SpeakingChatCourseMeta,
  SpeakingChatCourseStateItem,
} from '../types';

export type CatalogItemKind = 'sentence' | 'grammar' | 'article' | 'speaking-chat';

export interface UnifiedCatalogItem {
  id: string;
  kind: CatalogItemKind;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: '初级' | '中级' | '高级';
  coverTheme: string;
  contentTypes: CourseContentType[];
  roomModes: RoomModeId[];
  isJoined: boolean;
  isCustom: boolean;
  joinedAt: string | null;
  lastPracticedAt: string | null;
  totalUnits: number;
  completedUnits: number;
  progressPercent: number;
  metaText: string;
  progressText: string;
  sentenceCourse?: CourseSummary;
  grammarDeck?: GrammarDeckMeta;
  articleCourse?: EnglishArticleCourseMeta;
  speakingChatCourse?: SpeakingChatCourseMeta;
}

export const TOPIC_CATEGORIES = [
  '实用口语',
  '职场商务',
  '应试备考',
  '精听精读',
  '语法辨析',
  '我的自建',
] as const;

export interface CatalogFilterState {
  search: string;
  categories: string[];
  contentTypes: CourseContentType[];
  roomModes: RoomModeId[];
  levels: Array<'初级' | '中级' | '高级'>;
}

export const EMPTY_CATALOG_FILTERS: CatalogFilterState = {
  search: '',
  categories: [],
  contentTypes: [],
  roomModes: [],
  levels: [],
};

export function buildUnifiedCatalog(params: {
  sentenceCourses: CourseSummary[];
  grammarDecks: GrammarDeckMeta[];
  articleCourses: EnglishArticleCourseMeta[];
  speakingChatCourses?: SpeakingChatCourseMeta[];
  grammarProgressMap?: Record<string, GrammarProgressResponse>;
  articleProgressMap?: Record<string, ArticleCourseProgressResponse>;
  speakingChatStates?: Record<string, SpeakingChatCourseStateItem>;
}): UnifiedCatalogItem[] {
  const {
    sentenceCourses,
    grammarDecks,
    articleCourses,
    speakingChatCourses = [],
    grammarProgressMap = {},
    articleProgressMap = {},
    speakingChatStates = {},
  } = params;

  const sentenceItems: UnifiedCatalogItem[] = sentenceCourses.map((c) => {
    const tags = normalizeCourseTags({
      contentTypes: c.contentTypes?.length ? c.contentTypes : ['sentence'],
      roomModes: c.roomModes?.length ? c.roomModes : [...SENTENCE_ROOM_MODES],
    });
    return {
      id: c.id,
      kind: 'sentence',
      title: c.title,
      subtitle: c.subtitle,
      description: c.description || c.subtitle,
      category: c.isCustom ? '我的自建' : c.category || '实用口语',
      level: normalizeLevel(c.level),
      coverTheme: c.coverTheme,
      contentTypes: tags.contentTypes,
      roomModes: tags.roomModes,
      isJoined: c.isJoined,
      isCustom: c.isCustom,
      joinedAt: c.joinedAt,
      lastPracticedAt: c.lastPracticedAt,
      totalUnits: c.totalLessons,
      completedUnits: c.completedLessons,
      progressPercent: c.progressPercent,
      metaText: `${c.totalLessons} 章节 · ${c.totalSentences} 句`,
      progressText: `${c.completedLessons}/${c.totalLessons} 章 · ${c.completedSentences}/${c.totalSentences} 句`,
      sentenceCourse: c,
    };
  });

  const articleItems: UnifiedCatalogItem[] = articleCourses.map((a) => {
    const prog = articleProgressMap[a.id];
    const completed = prog?.summary.completedArticles || 0;
    const total = a.articleCount || a.articles?.length || 0;
    const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
    const tags = normalizeCourseTags({
      contentTypes: a.contentTypes?.length ? a.contentTypes : ['article'],
      roomModes: a.roomModes?.length ? a.roomModes : ['listen', 'read'],
    });
    return {
      id: a.id,
      kind: 'article',
      title: a.title,
      subtitle: a.subtitle,
      description: a.description || a.subtitle,
      category: a.isCustom ? '我的自建' : a.category || '精听精读',
      level: normalizeLevel(a.level),
      coverTheme: a.coverTheme,
      contentTypes: tags.contentTypes,
      roomModes: tags.roomModes,
      isJoined: Boolean(a.isJoined),
      isCustom: Boolean(a.isCustom),
      joinedAt: a.joinedAt || null,
      lastPracticedAt: a.lastPracticedAt || null,
      totalUnits: total,
      completedUnits: completed,
      progressPercent: pct,
      metaText: `${total} 篇文章 · 每篇 5 题`,
      progressText: `已完成 ${completed}/${total} 篇${prog?.summary.avgQuizPercent ? ` · 均分 ${prog.summary.avgQuizPercent}%` : ''}`,
      articleCourse: a,
    };
  });

  const grammarItems: UnifiedCatalogItem[] = grammarDecks.map((deck) => {
    const totals = getDeckTotals(deck);
    const prog = grammarProgressMap[deck.id];
    const isArticle = deck.readingLayout === 'article';
    const isWordlink = deck.readingLayout === 'wordlink';
    const isChapterUnit = isArticle || isWordlink;
    const completedChapters =
      prog?.summary.completedChapters ??
      Object.values(prog?.progress || {}).filter(
        (it) => it.isCompleted && it.groupId === it.chapterId
      ).length;
    const doneUnits = isChapterUnit ? completedChapters : prog?.summary.completedGroups || 0;
    const unitTotal = isChapterUnit ? totals.totalChapters : totals.totalGroups;
    const pct = unitTotal > 0 ? Math.min(100, Math.round((doneUnits / unitTotal) * 100)) : 0;
    const tags = normalizeCourseTags({
      contentTypes: deck.contentTypes?.length
        ? deck.contentTypes
        : isArticle
          ? ['article']
          : ['word'],
      roomModes: deck.roomModes?.length
        ? deck.roomModes
        : isArticle
          ? ['read']
          : ['fill', 'read'],
      isPureChineseArticle: isArticle,
    });
    return {
      id: deck.id,
      kind: 'grammar',
      title: deck.title,
      subtitle: deck.subtitle,
      description: deck.description || deck.subtitle,
      category: deck.isCustom ? '我的自建' : '语法辨析',
      level: normalizeLevel(deck.level),
      coverTheme: deck.coverTheme,
      contentTypes: tags.contentTypes,
      roomModes: tags.roomModes,
      isJoined: Boolean(deck.isJoined),
      isCustom: Boolean(deck.isCustom),
      joinedAt: deck.joinedAt || null,
      lastPracticedAt: null,
      totalUnits: totals.totalChapters,
      completedUnits: isChapterUnit
        ? completedChapters
        : deck.chapters.filter(
            (ch) =>
              ch.groups.length > 0 &&
              ch.groups.every((g) => Boolean(prog?.progress?.[g.id]?.isCompleted))
          ).length,
      progressPercent: pct,
      metaText: isArticle
        ? `${totals.totalChapters} 章节 · 图文攻略`
        : isWordlink
          ? `${totals.totalChapters} 章节 · ${(totals.totalWords || 25308).toLocaleString()} 词`
          : `${totals.totalChapters} 章节 · ${totals.totalGroups} 组`,
      progressText: isArticle || isWordlink
        ? `已读 ${doneUnits}/${totals.totalChapters} 章`
        : `已掌握 ${doneUnits}/${totals.totalGroups} 组`,
      grammarDeck: deck,
    };
  });

  const speakingChatItems: UnifiedCatalogItem[] = speakingChatCourses.map((sc) => {
    const st = speakingChatStates[sc.id];
    const completed = st?.completedChapterIds?.length || 0;
    const total = sc.chapterCount || 6;
    const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
    const sessionCount = st?.sessionCount || 0;
    const tags = normalizeCourseTags({
      contentTypes: sc.contentTypes?.length ? sc.contentTypes : ['sentence'],
      roomModes: sc.roomModes?.length ? sc.roomModes : ['speaking'],
    });
    return {
      id: sc.id,
      kind: 'speaking-chat',
      title: sc.title,
      subtitle: sc.subtitle,
      description: sc.description || sc.subtitle,
      category: sc.category || '实用口语',
      level: normalizeLevel(sc.level),
      coverTheme: sc.coverTheme,
      contentTypes: tags.contentTypes,
      roomModes: tags.roomModes,
      isJoined: Boolean(sc.isJoined),
      isCustom: false,
      joinedAt: sc.joinedAt || null,
      lastPracticedAt: sc.lastPracticedAt || null,
      totalUnits: total,
      completedUnits: completed,
      progressPercent: pct,
      metaText: `${total} 个话题 · 情景口语实聊`,
      progressText: `已聊 ${completed}/${total} 话题${sessionCount > 0 ? ` · ${sessionCount} 场存档` : ''}`,
      speakingChatCourse: sc,
    };
  });

  return [...speakingChatItems, ...articleItems, ...sentenceItems, ...grammarItems];
}

export function matchesCatalogFilters(
  item: UnifiedCatalogItem,
  filters: CatalogFilterState,
  omitDimension?: 'category' | 'contentType' | 'roomMode' | 'level'
): boolean {
  const q = filters.search.trim().toLowerCase();
  if (
    q &&
    !item.title.toLowerCase().includes(q) &&
    !item.subtitle.toLowerCase().includes(q) &&
    !item.description.toLowerCase().includes(q)
  ) {
    return false;
  }

  if (omitDimension !== 'category' && filters.categories.length > 0) {
    const matchedCat = filters.categories.some((cat) =>
      cat === '我的自建' ? item.isCustom || item.category === '我的自建' : item.category === cat
    );
    if (!matchedCat) return false;
  }

  if (omitDimension !== 'contentType' && filters.contentTypes.length > 0) {
    if (!filters.contentTypes.some((t) => item.contentTypes.includes(t))) {
      return false;
    }
  }

  if (omitDimension !== 'roomMode' && filters.roomModes.length > 0) {
    if (!filters.roomModes.some((m) => item.roomModes.includes(m))) {
      return false;
    }
  }

  if (omitDimension !== 'level' && filters.levels.length > 0) {
    if (!filters.levels.includes(item.level)) {
      return false;
    }
  }

  return true;
}

export function toggleMultiSelectValue<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}
