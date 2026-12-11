import type {
  ArticleCourseStateItem,
  EnglishArticleCourseMeta,
  EnglishArticleUnit,
} from '../types';

export const BUILTIN_ARTICLE_COURSES: EnglishArticleCourseMeta[] = [
  {
    id: 'article-daily-beginner',
    title: '日常英文微短文精听精读',
    subtitle: '6 篇生活叙事、习惯独白与场景对话 · 130–180 词/篇 · 每篇配 5 道英文理解题',
    description:
      '专为初级学习者打造的可理解输入短文集：以柔和清晰的日常英语文章与独白为主，穿插真实旅行对话。支持盲听隐藏原文、变速进度拖动、逐词滚动高亮与点词查词。',
    category: '精听精读',
    level: '初级',
    coverTheme: 'article-emerald',
    contentTypes: ['article'],
    roomModes: ['listen', 'read'],
    dataUrl: '/data/articles/beginner.json',
    articleCount: 6,
    isCustom: false,
  },
  {
    id: 'article-modern-intermediate',
    title: '现代生活与职场英文精选',
    subtitle: '6 篇科普短文、职场协作与播客对谈 · 210–290 词/篇 · 每篇配 5 道英文理解题',
    description:
      '聚焦注意力管理、空间设计、远程协作、慢旅行与习惯养成等现代高频话题，兼顾连贯文章与双人播客访谈，帮助学习者从单句走向完整篇章听读。',
    category: '精听精读',
    level: '中级',
    coverTheme: 'article-teal',
    contentTypes: ['article'],
    roomModes: ['listen', 'read'],
    dataUrl: '/data/articles/intermediate.json',
    articleCount: 6,
    isCustom: false,
  },
  {
    id: 'article-academic-advanced',
    title: '深度思辨与学术英文精听文库',
    subtitle: '6 篇深度评论、演讲稿与圆桌对谈 · 280–360 词/篇 · 每篇配 5 道英文理解题',
    description:
      '对标雅思高分与深度原版播客语篇，精选选择悖论、城市生态、自动化与工艺、公共图书馆与安静的价值等长难句语篇，每篇配备 5 道细节/主旨/推理/词义/同义替换全英文测验。',
    category: '精听精读',
    level: '高级',
    coverTheme: 'article-violet',
    contentTypes: ['article'],
    roomModes: ['listen', 'read'],
    dataUrl: '/data/articles/advanced.json',
    articleCount: 6,
    isCustom: false,
  },
];

const articleUnitCache = new Map<string, EnglishArticleUnit[]>();

export async function loadArticleCourseUnits(
  course: EnglishArticleCourseMeta,
  extraArticles: EnglishArticleUnit[] = []
): Promise<EnglishArticleUnit[]> {
  let base: EnglishArticleUnit[] = [];
  if (Array.isArray(course.articles) && course.articles.length > 0) {
    base = course.articles;
  } else if (course.dataUrl) {
    const cached = articleUnitCache.get(course.dataUrl);
    if (cached) {
      base = cached;
    } else {
      const res = await fetch(course.dataUrl);
      if (!res.ok) {
        throw new Error(`无法加载文章课程数据 (${res.status})`);
      }
      const data = (await res.json()) as { articles?: EnglishArticleUnit[] } | EnglishArticleUnit[];
      base = Array.isArray(data) ? data : data.articles || [];
      articleUnitCache.set(course.dataUrl, base);
    }
  }
  if (!extraArticles.length) return base;
  const seen = new Set(base.map((u) => u.id));
  const merged = [...base];
  for (const art of extraArticles) {
    if (art && art.id && !seen.has(art.id)) {
      merged.push({ ...art, isCustom: true });
      seen.add(art.id);
    }
  }
  return merged;
}

export function mergeArticleCoursesWithState(
  customCourses: EnglishArticleCourseMeta[],
  states: Record<string, ArticleCourseStateItem> = {}
): EnglishArticleCourseMeta[] {
  const builtins = BUILTIN_ARTICLE_COURSES.map((c) => {
    const st = states[c.id];
    const extraCount = st?.extraArticles?.length || 0;
    return {
      ...c,
      articleCount: c.articleCount + extraCount,
      isJoined: Boolean(st?.isJoined),
      joinedAt: st?.joinedAt || null,
      lastPracticedAt: st?.lastPracticedAt || null,
    };
  });

  const customs = customCourses.map((c) => {
    const st = states[c.id];
    const extraCount = st?.extraArticles?.length || 0;
    return {
      ...c,
      articleCount: (c.articleCount || c.articles?.length || 0) + extraCount,
      isCustom: true,
      isJoined: Boolean(st?.isJoined ?? c.isJoined ?? true),
      joinedAt: st?.joinedAt || c.joinedAt || null,
      lastPracticedAt: st?.lastPracticedAt || c.lastPracticedAt || null,
    };
  });

  return [...customs, ...builtins];
}
