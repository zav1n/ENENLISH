import { Hono } from 'hono';
import {
  ensureDatabaseInitialized,
  getAllSeedLessonIds,
  getSettings,
  saveSettings,
} from './db/schema';
import {
  AI_PROVIDER_PRESETS,
  fetchProviderModels,
  generateGrammarDeckWithAI,
  generateLessonSentencesWithAI,
  parseSentencesWithAI,
  testAIConnection,
  type AIRequestConfig,
} from './services/aiParser';
import { lookupWord } from './services/dictionary';
import { synthesizeSpeech } from './services/tts';
import type { AppSettingsData, Env, SeedSentence } from './types';

const app = new Hono<{ Bindings: Env }>();

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function safeJsonParse<T>(str: string | null | undefined, fallback: T): T {
  if (!str) return fallback;
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}

// Middleware: initialize D1 schema & seed automatically + optional passcode check
app.use('/api/*', async (c, next) => {
  await ensureDatabaseInitialized(c.env.DB);

  // Optional personal passcode protection when deployed to public Cloudflare URL
  const requiredPasscode = c.env.ACCESS_PASSCODE?.trim();
  if (requiredPasscode && c.req.path !== '/api/auth/status' && c.req.path !== '/api/auth/verify') {
    const provided = c.req.header('X-Access-Passcode') || c.req.query('passcode') || '';
    if (provided !== requiredPasscode) {
      return c.json({ error: '需要输入个人访问口令', requirePasscode: true }, 401);
    }
  }

  return next();
});

app.get('/api/auth/status', (c) => {
  return c.json({ requirePasscode: Boolean(c.env.ACCESS_PASSCODE?.trim()) });
});

app.post('/api/auth/verify', async (c) => {
  const body = await c.req.json<{ passcode?: string }>().catch(() => ({ passcode: '' }));
  const required = c.env.ACCESS_PASSCODE?.trim() || '';
  if (!required || body.passcode === required) {
    return c.json({ ok: true });
  }
  return c.json({ ok: false, error: '访问口令错误' }, 401);
});

// Bootstrap endpoint
app.get('/api/bootstrap', async (c) => {
  const settings = await getSettings(c.env.DB);
  return c.json({
    settings,
    aiPresets: AI_PROVIDER_PRESETS,
    cloudflareAiBound: Boolean(c.env.AI),
    requirePasscode: Boolean(c.env.ACCESS_PASSCODE?.trim()),
  });
});

// Settings
app.get('/api/settings', async (c) => {
  const settings = await getSettings(c.env.DB);
  return c.json({ settings });
});

app.put('/api/settings', async (c) => {
  const patch = await c.req.json<Partial<AppSettingsData>>();
  const settings = await saveSettings(c.env.DB, patch);
  return c.json({ settings });
});

// Dashboard / Home Stats
app.get('/api/dashboard', async (c) => {
  const db = c.env.DB;
  const today = getTodayDateString();

  const todayLog = await db
    .prepare(`SELECT * FROM study_logs WHERE study_date = ?`)
    .bind(today)
    .first<{
      study_date: string;
      duration_seconds: number;
      sentences_practiced: number;
      mistakes_made: number;
      courses_practiced_json: string;
      words_new?: number;
      words_reviewed?: number;
      grammar_groups?: number;
      reading_seconds?: number;
    }>();

  const totals = await db
    .prepare(
      `SELECT
         COALESCE(SUM(duration_seconds), 0) AS total_seconds,
         COALESCE(SUM(sentences_practiced), 0) AS total_sentences,
         COALESCE(SUM(mistakes_made), 0) AS total_mistakes,
         COALESCE(SUM(grammar_groups), 0) AS total_grammar_groups,
         COALESCE(SUM(reading_seconds), 0) AS total_reading_seconds
       FROM study_logs`
    )
    .first<{
      total_seconds: number;
      total_sentences: number;
      total_mistakes: number;
      total_grammar_groups: number;
      total_reading_seconds: number;
    }>();

  const recentLogsRes = await db
    .prepare(`SELECT * FROM study_logs ORDER BY study_date DESC LIMIT 366`)
    .all<{
      study_date: string;
      duration_seconds: number;
      sentences_practiced: number;
      mistakes_made: number;
      words_new?: number;
      words_reviewed?: number;
      grammar_groups?: number;
      reading_seconds?: number;
    }>();
  const logs = recentLogsRes.results || [];

  // Calculate current study streak days (sentence OR vocab OR grammar OR reading OR duration activity)
  let streakDays = 0;
  const logDates = new Set(
    logs
      .filter(
        (l) =>
          l.sentences_practiced > 0 ||
          l.duration_seconds > 0 ||
          (l.words_new || 0) > 0 ||
          (l.words_reviewed || 0) > 0 ||
          (l.grammar_groups || 0) > 0 ||
          (l.reading_seconds || 0) > 0
      )
      .map((l) => l.study_date)
  );
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
    if (logDates.has(key)) {
      streakDays++;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Calculate vocab-specific streak days
  let vocabStreakDays = 0;
  const vocabDates = new Set(
    logs.filter((l) => (l.words_new || 0) > 0 || (l.words_reviewed || 0) > 0).map((l) => l.study_date)
  );
  const vCursor = new Date();
  for (let i = 0; i < 365; i++) {
    const key = `${vCursor.getFullYear()}-${String(vCursor.getMonth() + 1).padStart(2, '0')}-${String(vCursor.getDate()).padStart(2, '0')}`;
    if (vocabDates.has(key)) {
      vocabStreakDays++;
      vCursor.setDate(vCursor.getDate() - 1);
    } else if (i === 0) {
      vCursor.setDate(vCursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Mistake & favorite counts
  const mistakeStats = await db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN is_mistake = 1 AND is_mastered = 0 THEN 1 ELSE 0 END), 0) AS active_mistakes,
        COALESCE(SUM(CASE WHEN is_favorite = 1 THEN 1 ELSE 0 END), 0) AS favorite_sentences,
        COALESCE(SUM(CASE WHEN is_mistake = 1 AND is_mastered = 1 THEN 1 ELSE 0 END), 0) AS mastered_mistakes
       FROM sentence_progress`
    )
    .first<{ active_mistakes: number; favorite_sentences: number; mastered_mistakes: number }>();

  const vocabStats = await db
    .prepare(
      `SELECT
        COUNT(*) AS total_words,
        COALESCE(SUM(CASE WHEN book_id = 'my-vocab' OR is_favorite = 1 THEN 1 ELSE 0 END), 0) AS saved_words,
        COALESCE(SUM(CASE WHEN last_reviewed_at IS NOT NULL OR mastery_level > 0 THEN 1 ELSE 0 END), 0) AS learned_words,
        COALESCE(SUM(CASE WHEN mastery_level >= 2 THEN 1 ELSE 0 END), 0) AS mastered_words
       FROM vocab_items`
    )
    .first<{ total_words: number; saved_words: number; learned_words: number; mastered_words: number }>();

  const planVocabStats = await db
    .prepare(
      `SELECT
        COUNT(DISTINCT LOWER(word)) AS learned_words,
        COUNT(DISTINCT CASE WHEN is_mastered = 1 OR mastery_level >= 2 THEN LOWER(word) END) AS mastered_words
       FROM vocab_word_progress
       WHERE COALESCE(is_ignored, 0) = 0`
    )
    .first<{ learned_words: number; mastered_words: number }>();

  const planTotalStats = await db
    .prepare(`SELECT COALESCE(SUM(total_words), 0) AS total_plan_words FROM vocab_plans WHERE is_active = 1`)
    .first<{ total_plan_words: number }>();

  // Recent active joined course
  const recentCourse = await db
    .prepare(
      `SELECT * FROM courses WHERE is_joined = 1 ORDER BY COALESCE(last_practiced_at, joined_at, created_at) DESC LIMIT 1`
    )
    .first<Record<string, unknown>>();

  let continueInfo: Record<string, unknown> | null = null;
  if (recentCourse) {
    const courseId = String(recentCourse.id);
    const lessonsRes = await db
      .prepare(
        `SELECT l.id, l.title, l.order_index,
           (SELECT COUNT(*) FROM sentences s WHERE s.lesson_id = l.id) AS total_sentences,
           (SELECT COUNT(*) FROM sentence_progress sp WHERE sp.lesson_id = l.id AND sp.completed = 1) AS completed_sentences
         FROM lessons l WHERE l.course_id = ? ORDER BY l.order_index ASC`
      )
      .bind(courseId)
      .all<{ id: string; title: string; order_index: number; total_sentences: number; completed_sentences: number }>();

    const lessonRows = lessonsRes.results || [];
    const activeLesson =
      lessonRows.find((l) => l.completed_sentences < l.total_sentences) || lessonRows[0] || null;
    const completedLessons = lessonRows.filter(
      (l) => l.total_sentences > 0 && l.completed_sentences >= l.total_sentences
    ).length;

    continueInfo = {
      courseId,
      courseTitle: recentCourse.title,
      coverTheme: recentCourse.cover_theme,
      level: recentCourse.level,
      totalLessons: lessonRows.length,
      completedLessons,
      progressPercent: lessonRows.length > 0 ? Math.round((completedLessons / lessonRows.length) * 100) : 0,
      lastPracticedAt: recentCourse.last_practiced_at,
      activeLesson: activeLesson
        ? {
            id: activeLesson.id,
            orderIndex: activeLesson.order_index,
            title: activeLesson.title,
            totalSentences: activeLesson.total_sentences,
            completedSentences: activeLesson.completed_sentences,
          }
        : null,
    };
  }

  const learnedWords = (planVocabStats?.learned_words || 0) + (vocabStats?.learned_words || 0);
  const masteredWords = (planVocabStats?.mastered_words || 0) + (vocabStats?.mastered_words || 0);
  const vocabMasteryRate = learnedWords > 0 ? Math.round((masteredWords / learnedWords) * 100) : 0;

  return c.json({
    today: {
      date: today,
      durationSeconds: todayLog?.duration_seconds || 0,
      durationMinutes: Math.round((todayLog?.duration_seconds || 0) / 60),
      sentencesPracticed: todayLog?.sentences_practiced || 0,
      coursesPracticedCount: safeJsonParse<string[]>(todayLog?.courses_practiced_json, []).length,
      grammarGroups: todayLog?.grammar_groups || 0,
      readingSeconds: todayLog?.reading_seconds || 0,
      readingMinutes: Number(((todayLog?.reading_seconds || 0) / 60).toFixed(1)),
    },
    totals: {
      durationSeconds: totals?.total_seconds || 0,
      durationHours: Number(((totals?.total_seconds || 0) / 3600).toFixed(1)),
      sentencesPracticed: totals?.total_sentences || 0,
      mistakesMade: totals?.total_mistakes || 0,
      streakDays,
      grammarGroups: totals?.total_grammar_groups || 0,
      readingSeconds: totals?.total_reading_seconds || 0,
      readingMinutes: Number(((totals?.total_reading_seconds || 0) / 60).toFixed(1)),
    },
    mistakes: {
      active: mistakeStats?.active_mistakes || 0,
      favoriteSentences: mistakeStats?.favorite_sentences || 0,
      mastered: mistakeStats?.mastered_mistakes || 0,
    },
    vocab: {
      totalWords: (planTotalStats?.total_plan_words || 0) || (vocabStats?.total_words || 0),
      savedWords: vocabStats?.saved_words || 0,
      learnedWords,
      masteredWords,
      todayNewWords: todayLog?.words_new || 0,
      todayReviewedWords: todayLog?.words_reviewed || 0,
      streakDays: vocabStreakDays,
      masteryRate: vocabMasteryRate,
    },
    studyLogs: logs.map((l) => ({
      date: l.study_date,
      sentences: l.sentences_practiced || 0,
      durationSeconds: l.duration_seconds || 0,
      minutes: Number(((l.duration_seconds || 0) / 60).toFixed(2)),
      wordsNew: l.words_new || 0,
      wordsReviewed: l.words_reviewed || 0,
      grammarGroups: l.grammar_groups || 0,
      readingSeconds: l.reading_seconds || 0,
      readingMinutes: Number(((l.reading_seconds || 0) / 60).toFixed(1)),
    })),
    continueInfo,
  });
});

// List courses with computed progress
app.get('/api/courses', async (c) => {
  const db = c.env.DB;
  const joinedOnly = c.req.query('joined') === '1';

  const coursesRes = await db
    .prepare(
      joinedOnly
        ? `SELECT * FROM courses WHERE is_joined = 1 ORDER BY COALESCE(joined_at, created_at) DESC`
        : `SELECT * FROM courses ORDER BY is_custom DESC, learner_count DESC`
    )
    .all<Record<string, unknown>>();

  const lessonsRes = await db
    .prepare(
      `SELECT l.id, l.course_id, l.order_index, l.title,
         (SELECT COUNT(*) FROM sentences s WHERE s.lesson_id = l.id) AS total_sentences,
         (SELECT COUNT(*) FROM sentence_progress sp WHERE sp.lesson_id = l.id AND sp.completed = 1) AS completed_sentences
       FROM lessons l ORDER BY l.order_index ASC`
    )
    .all<{
      id: string;
      course_id: string;
      order_index: number;
      title: string;
      total_sentences: number;
      completed_sentences: number;
    }>();

  const lessonsByCourse = new Map<string, typeof lessonsRes.results>();
  for (const l of lessonsRes.results || []) {
    const arr = lessonsByCourse.get(l.course_id) || [];
    arr.push(l);
    lessonsByCourse.set(l.course_id, arr);
  }

  const courses = (coursesRes.results || []).map((row) => {
    const cid = String(row.id);
    const ls = lessonsByCourse.get(cid) || [];
    const totalLessons = ls.length;
    const completedLessons = ls.filter((l) => l.total_sentences > 0 && l.completed_sentences >= l.total_sentences).length;
    const totalSentences = ls.reduce((acc, l) => acc + l.total_sentences, 0);
    const completedSentences = ls.reduce((acc, l) => acc + l.completed_sentences, 0);
    const activeLesson = ls.find((l) => l.completed_sentences < l.total_sentences) || ls[0] || null;
    const progressPercent = totalSentences > 0 ? Math.round((completedSentences / totalSentences) * 100) : 0;

    return {
      id: cid,
      title: String(row.title),
      subtitle: String(row.subtitle || ''),
      description: String(row.description || ''),
      category: String(row.category),
      level: String(row.level),
      coverTheme: String(row.cover_theme),
      isJoined: Boolean(row.is_joined),
      isCustom: Boolean(row.is_custom),
      learnerCount: Number(row.learner_count || 0),
      joinedAt: row.joined_at ? String(row.joined_at) : null,
      lastPracticedAt: row.last_practiced_at ? String(row.last_practiced_at) : null,
      totalLessons,
      completedLessons,
      totalSentences,
      completedSentences,
      progressPercent,
      activeLesson: activeLesson
        ? {
            id: activeLesson.id,
            orderIndex: activeLesson.order_index,
            title: activeLesson.title,
            totalSentences: activeLesson.total_sentences,
            completedSentences: activeLesson.completed_sentences,
          }
        : null,
    };
  });

  return c.json({ courses });
});

// Course Detail
app.get('/api/courses/:id', async (c) => {
  const db = c.env.DB;
  const courseId = c.req.param('id');
  const course = await db.prepare(`SELECT * FROM courses WHERE id = ?`).bind(courseId).first<Record<string, unknown>>();
  if (!course) return c.json({ error: '课程不存在' }, 404);

  const lessonsRes = await db
    .prepare(
      `SELECT l.id, l.order_index, l.title, l.description, l.is_custom,
         (SELECT COUNT(*) FROM sentences s WHERE s.lesson_id = l.id) AS total_sentences,
         (SELECT COUNT(*) FROM sentence_progress sp WHERE sp.lesson_id = l.id AND sp.completed = 1) AS completed_sentences
       FROM lessons l WHERE l.course_id = ? ORDER BY l.order_index ASC`
    )
    .bind(courseId)
    .all<{
      id: string;
      order_index: number;
      title: string;
      description: string;
      is_custom: number;
      total_sentences: number;
      completed_sentences: number;
    }>();

  const stats = await db
    .prepare(
      `SELECT
         COALESCE(SUM(practice_count), 0) AS practice_times,
         COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed_sentences,
         COALESCE(SUM(CASE WHEN is_mistake = 1 AND is_mastered = 0 THEN 1 ELSE 0 END), 0) AS mistake_count
       FROM sentence_progress WHERE course_id = ?`
    )
    .bind(courseId)
    .first<{ practice_times: number; completed_sentences: number; mistake_count: number }>();

  const seedLessonIds = getAllSeedLessonIds();
  const isCustomCourse = Boolean(course.is_custom);
  const lessons = (lessonsRes.results || []).map((l) => ({
    id: l.id,
    orderIndex: l.order_index,
    title: l.title,
    description: l.description || '',
    totalSentences: l.total_sentences,
    completedSentences: l.completed_sentences,
    isCompleted: l.total_sentences > 0 && l.completed_sentences >= l.total_sentences,
    isCustom: Boolean(l.is_custom) || isCustomCourse || !seedLessonIds.has(String(l.id)),
  }));

  const completedLessons = lessons.filter((l) => l.isCompleted).length;
  const totalSentences = lessons.reduce((acc, l) => acc + l.totalSentences, 0);
  const completedSentences = lessons.reduce((acc, l) => acc + l.completedSentences, 0);

  return c.json({
    course: {
      id: String(course.id),
      title: String(course.title),
      subtitle: String(course.subtitle || ''),
      description: String(course.description || ''),
      category: String(course.category),
      level: String(course.level),
      coverTheme: String(course.cover_theme),
      isJoined: Boolean(course.is_joined),
      isCustom: Boolean(course.is_custom),
      learnerCount: Number(course.learner_count || 0),
      totalLessons: lessons.length,
      completedLessons,
      totalSentences,
      completedSentences,
      progressPercent: totalSentences > 0 ? Math.round((completedSentences / totalSentences) * 100) : 0,
    },
    stats: {
      practiceTimes: stats?.practice_times || 0,
      completedSentences: stats?.completed_sentences || 0,
      mistakeCount: stats?.mistake_count || 0,
      estimatedMinutes: Math.round(((stats?.practice_times || 0) * 18) / 60),
    },
    lessons,
  });
});

// Join / Unjoin Course
app.post('/api/courses/:id/join', async (c) => {
  const courseId = c.req.param('id');
  const now = new Date().toISOString();
  await c.env.DB.prepare(`UPDATE courses SET is_joined = 1, joined_at = COALESCE(joined_at, ?) WHERE id = ?`)
    .bind(now, courseId)
    .run();
  return c.json({ ok: true });
});

app.delete('/api/courses/:id/join', async (c) => {
  const courseId = c.req.param('id');
  await c.env.DB.prepare(`UPDATE courses SET is_joined = 0 WHERE id = ?`).bind(courseId).run();
  return c.json({ ok: true });
});

// Create Custom / AI Course (supports single lesson OR multi-lesson packages!)
app.post('/api/courses', async (c) => {
  const body = await c.req.json<{
    title: string;
    subtitle?: string;
    description?: string;
    category?: string;
    level?: string;
    coverTheme?: string;
    lessonTitle?: string;
    sentences?: Array<Omit<SeedSentence, 'id'>>;
    lessons?: Array<{
      title: string;
      description?: string;
      sentences: Array<Omit<SeedSentence, 'id'>>;
    }>;
  }>();

  const normalizedLessons =
    Array.isArray(body.lessons) && body.lessons.length > 0
      ? body.lessons.filter((l) => Array.isArray(l.sentences) && l.sentences.length > 0)
      : Array.isArray(body.sentences) && body.sentences.length > 0
        ? [
            {
              title: body.lessonTitle?.trim() || 'Lesson 1 · 精选句群',
              description: `共 ${body.sentences.length} 句`,
              sentences: body.sentences,
            },
          ]
        : [];

  if (!body.title?.trim() || normalizedLessons.length === 0) {
    return c.json({ error: '课程标题与至少一个课节的句子列表不能为空' }, 400);
  }

  const ts = Date.now();
  const courseId = `course-custom-${ts}`;
  const now = new Date().toISOString();
  const totalSentenceCount = normalizedLessons.reduce((acc, l) => acc + l.sentences.length, 0);

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO courses (id, title, subtitle, description, category, level, cover_theme, is_joined, is_custom, learner_count, joined_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 1, ?)`
    ).bind(
      courseId,
      body.title.trim(),
      body.subtitle?.trim() || `共 ${normalizedLessons.length} 个课节 · ${totalSentenceCount} 句`,
      body.description?.trim() || '由个人语料导入并自动拆解生成的专属听写口语课程。',
      body.category || '我的自建',
      body.level || '初级',
      body.coverTheme || 'custom-ai',
      now
    ),
  ];

  let firstLessonId = '';
  normalizedLessons.forEach((lesson, lIdx) => {
    const lessonId = `lesson-custom-${ts}-${lIdx + 1}`;
    if (lIdx === 0) firstLessonId = lessonId;

    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO lessons (id, course_id, order_index, title, description, is_custom) VALUES (?, ?, ?, ?, ?, 1)`
      ).bind(
        lessonId,
        courseId,
        lIdx + 1,
        lesson.title?.trim() || `Lesson ${lIdx + 1}`,
        lesson.description?.trim() || `共 ${lesson.sentences.length} 句`
      )
    );

    lesson.sentences.forEach((s, sIdx) => {
      const sid = `s-custom-${ts}-${lIdx + 1}-${sIdx + 1}`;
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO sentences
          (id, lesson_id, course_id, order_index, original_text, translation_cn, fragments_json, word_analysis_json, phonetics_json, grammar_notes_json)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          sid,
          lessonId,
          courseId,
          sIdx + 1,
          s.originalText,
          s.translationCN,
          JSON.stringify(s.fragments || []),
          JSON.stringify(s.wordAnalysis || []),
          JSON.stringify(s.phonetics || []),
          JSON.stringify(s.grammarNotes || { tense: '一般现在时', structure: '常用句型', points: [] })
        )
      );
    });
  });

  const CHUNK = 40;
  for (let i = 0; i < stmts.length; i += CHUNK) {
    await c.env.DB.batch(stmts.slice(i, i + CHUNK));
  }

  return c.json({
    ok: true,
    courseId,
    lessonId: firstLessonId,
    lessonCount: normalizedLessons.length,
    sentenceCount: totalSentenceCount,
  });
});

app.delete('/api/courses/:id', async (c) => {
  const courseId = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT is_custom FROM courses WHERE id = ?`).bind(courseId).first<{ is_custom: number }>();
  if (!existing) return c.json({ error: '课程不存在' }, 404);
  if (!existing.is_custom) return c.json({ error: '内置课程不可删除，可选择移出我的课程' }, 400);
  await c.env.DB.batch([
    c.env.DB.prepare(`DELETE FROM sentence_progress WHERE course_id = ?`).bind(courseId),
    c.env.DB.prepare(`DELETE FROM sentences WHERE course_id = ?`).bind(courseId),
    c.env.DB.prepare(`DELETE FROM lessons WHERE course_id = ?`).bind(courseId),
    c.env.DB.prepare(`DELETE FROM courses WHERE id = ?`).bind(courseId),
  ]);
  return c.json({ ok: true });
});

// Practice session for a lesson
app.get('/api/lessons/:lessonId/practice', async (c) => {
  const db = c.env.DB;
  const lessonId = c.req.param('lessonId');

  const lesson = await db
    .prepare(
      `SELECT l.id, l.title, l.order_index, l.course_id, c.title AS course_title
       FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?`
    )
    .bind(lessonId)
    .first<{ id: string; title: string; order_index: number; course_id: string; course_title: string }>();

  if (!lesson) return c.json({ error: '课节不存在' }, 404);

  const rows = await db
    .prepare(
      `SELECT s.*,
         COALESCE(sp.completed, 0) AS completed,
         COALESCE(sp.is_favorite, 0) AS is_favorite,
         COALESCE(sp.is_mistake, 0) AS is_mistake,
         COALESCE(sp.mistake_count, 0) AS mistake_count,
         COALESCE(sp.best_speaking_score, 0) AS best_speaking_score
       FROM sentences s
       LEFT JOIN sentence_progress sp ON sp.sentence_id = s.id
       WHERE s.lesson_id = ?
       ORDER BY s.order_index ASC`
    )
    .bind(lessonId)
    .all<Record<string, unknown>>();

  const sentences = (rows.results || []).map((r) => ({
    id: String(r.id),
    lessonId: String(r.lesson_id),
    courseId: String(r.course_id),
    orderIndex: Number(r.order_index),
    originalText: String(r.original_text),
    translationCN: String(r.translation_cn),
    fragments: safeJsonParse(String(r.fragments_json), []),
    wordAnalysis: safeJsonParse(String(r.word_analysis_json), []),
    phonetics: safeJsonParse(String(r.phonetics_json), []),
    grammarNotes: safeJsonParse(String(r.grammar_notes_json), { tense: '', structure: '', points: [] }),
    completed: Boolean(r.completed),
    isFavorite: Boolean(r.is_favorite),
    isMistake: Boolean(r.is_mistake),
    mistakeCount: Number(r.mistake_count || 0),
    bestSpeakingScore: Number(r.best_speaking_score || 0),
  }));

  const firstUncompletedIdx = sentences.findIndex((s) => !s.completed);

  const nextLessonRow = await db
    .prepare(
      `SELECT id, title, order_index
       FROM lessons
       WHERE course_id = ? AND order_index > ?
       ORDER BY order_index ASC
       LIMIT 1`
    )
    .bind(lesson.course_id, lesson.order_index)
    .first<{ id: string; title: string; order_index: number }>();

  return c.json({
    lesson: {
      id: lesson.id,
      title: lesson.title,
      orderIndex: lesson.order_index,
      courseId: lesson.course_id,
      courseTitle: lesson.course_title,
    },
    nextLesson: nextLessonRow
      ? {
          id: nextLessonRow.id,
          title: nextLessonRow.title,
          orderIndex: nextLessonRow.order_index,
        }
      : null,
    startIndex: firstUncompletedIdx >= 0 ? firstUncompletedIdx : 0,
    sentences,
  });
});

// Mistake / Favorites virtual practice session
app.get('/api/mistakes/practice', async (c) => {
  const db = c.env.DB;
  const scope = c.req.query('scope') || 'mistakes'; // mistakes | favorites | all

  let whereClause = 'sp.is_mistake = 1 AND sp.is_mastered = 0';
  if (scope === 'favorites') whereClause = 'sp.is_favorite = 1';
  else if (scope === 'all') whereClause = '(sp.is_mistake = 1 AND sp.is_mastered = 0) OR sp.is_favorite = 1';

  const rows = await db
    .prepare(
      `SELECT s.*, c.title AS course_title,
         COALESCE(sp.completed, 0) AS completed,
         COALESCE(sp.is_favorite, 0) AS is_favorite,
         COALESCE(sp.is_mistake, 0) AS is_mistake,
         COALESCE(sp.mistake_count, 0) AS mistake_count,
         COALESCE(sp.best_speaking_score, 0) AS best_speaking_score
       FROM sentence_progress sp
       JOIN sentences s ON s.id = sp.sentence_id
       JOIN courses c ON c.id = s.course_id
       WHERE ${whereClause}
       ORDER BY sp.last_practiced_at DESC
       LIMIT 100`
    )
    .all<Record<string, unknown>>();

  const sentences = (rows.results || []).map((r, idx) => ({
    id: String(r.id),
    lessonId: String(r.lesson_id),
    courseId: String(r.course_id),
    orderIndex: idx + 1,
    originalText: String(r.original_text),
    translationCN: String(r.translation_cn),
    fragments: safeJsonParse(String(r.fragments_json), []),
    wordAnalysis: safeJsonParse(String(r.word_analysis_json), []),
    phonetics: safeJsonParse(String(r.phonetics_json), []),
    grammarNotes: safeJsonParse(String(r.grammar_notes_json), { tense: '', structure: '', points: [] }),
    completed: Boolean(r.completed),
    isFavorite: Boolean(r.is_favorite),
    isMistake: Boolean(r.is_mistake),
    mistakeCount: Number(r.mistake_count || 0),
    bestSpeakingScore: Number(r.best_speaking_score || 0),
  }));

  return c.json({
    lesson: {
      id: `review-${scope}`,
      title: scope === 'favorites' ? '收藏句子专项复习' : '智能错题专项复习',
      orderIndex: 1,
      courseId: 'mistake-book',
      courseTitle: '错题本',
    },
    startIndex: 0,
    sentences,
  });
});

// Record sentence progress / mistake / speaking score / study time
app.post('/api/progress/sentence', async (c) => {
  const db = c.env.DB;
  const body = await c.req.json<{
    sentenceId: string;
    lessonId: string;
    courseId: string;
    completed?: boolean;
    mistakeTriggered?: boolean;
    durationSeconds?: number;
    speakingScore?: number;
    markMasteredIfReview?: boolean;
  }>();

  const now = new Date().toISOString();
  const today = getTodayDateString();
  const nextReview = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

  const existing = await db
    .prepare(`SELECT * FROM sentence_progress WHERE sentence_id = ?`)
    .bind(body.sentenceId)
    .first<{
      completed: number;
      practice_count: number;
      mistake_count: number;
      is_mistake: number;
      is_mastered: number;
      is_favorite: number;
      best_speaking_score: number;
    }>();

  const newCompleted = body.completed ? 1 : existing?.completed || 0;
  const newPracticeCount = (existing?.practice_count || 0) + (body.completed ? 1 : 0);
  const newMistakeCount = (existing?.mistake_count || 0) + (body.mistakeTriggered ? 1 : 0);
  const newIsMistake = body.mistakeTriggered ? 1 : existing?.is_mistake || 0;
  const newIsMastered =
    body.mistakeTriggered
      ? 0
      : body.markMasteredIfReview && body.completed && existing?.is_mistake
        ? 1
        : existing?.is_mastered || 0;
  const newBestScore = Math.max(existing?.best_speaking_score || 0, body.speakingScore || 0);

  await db
    .prepare(
      `INSERT INTO sentence_progress
       (sentence_id, lesson_id, course_id, completed, practice_count, mistake_count, is_mistake, is_mastered, is_favorite, best_speaking_score, last_practiced_at, next_review_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(sentence_id) DO UPDATE SET
         completed = excluded.completed,
         practice_count = excluded.practice_count,
         mistake_count = excluded.mistake_count,
         is_mistake = excluded.is_mistake,
         is_mastered = excluded.is_mastered,
         best_speaking_score = excluded.best_speaking_score,
         last_practiced_at = excluded.last_practiced_at,
         next_review_at = excluded.next_review_at`
    )
    .bind(
      body.sentenceId,
      body.lessonId,
      body.courseId,
      newCompleted,
      newPracticeCount,
      newMistakeCount,
      newIsMistake,
      newIsMastered,
      existing?.is_favorite || 0,
      newBestScore,
      now,
      nextReview
    )
    .run();

  if (body.courseId && body.courseId !== 'mistake-book') {
    await db
      .prepare(`UPDATE courses SET last_practiced_at = ?, is_joined = 1, joined_at = COALESCE(joined_at, ?) WHERE id = ?`)
      .bind(now, now, body.courseId)
      .run();
  }

  // Update daily study_logs
  const currentLog = await db
    .prepare(`SELECT * FROM study_logs WHERE study_date = ?`)
    .bind(today)
    .first<{
      duration_seconds: number;
      sentences_practiced: number;
      mistakes_made: number;
      courses_practiced_json: string;
    }>();

  const coursesSet = new Set(safeJsonParse<string[]>(currentLog?.courses_practiced_json, []));
  if (body.courseId && body.courseId !== 'mistake-book') coursesSet.add(body.courseId);

  const addSec = Math.max(0, Math.min(300, Math.round(body.durationSeconds || 0)));
  await db
    .prepare(
      `INSERT INTO study_logs (study_date, duration_seconds, sentences_practiced, mistakes_made, courses_practiced_json)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(study_date) DO UPDATE SET
         duration_seconds = duration_seconds + excluded.duration_seconds,
         sentences_practiced = sentences_practiced + excluded.sentences_practiced,
         mistakes_made = mistakes_made + excluded.mistakes_made,
         courses_practiced_json = excluded.courses_practiced_json`
    )
    .bind(
      today,
      addSec,
      body.completed ? 1 : 0,
      body.mistakeTriggered ? 1 : 0,
      JSON.stringify(Array.from(coursesSet))
    )
    .run();

  return c.json({ ok: true });
});

// Heartbeat to persist study & reading seconds cleanly
app.post('/api/study-logs/ping', async (c) => {
  const body = await c.req
    .json<{ seconds?: number; courseId?: string; readingSeconds?: number }>()
    .catch(() => ({ seconds: 0, courseId: undefined, readingSeconds: 0 }));
  const addSec = Math.max(0, Math.min(600, Math.round(body.seconds || 0)));
  const addReadingSec = Math.max(0, Math.min(600, Math.round(body.readingSeconds || 0)));
  const totalAddSec = Math.max(addSec, addReadingSec);
  if (totalAddSec <= 0 && addReadingSec <= 0) return c.json({ ok: true });
  const today = getTodayDateString();
  const currentLog = await c.env.DB.prepare(`SELECT courses_practiced_json FROM study_logs WHERE study_date = ?`)
    .bind(today)
    .first<{ courses_practiced_json: string }>();
  const set = new Set(safeJsonParse<string[]>(currentLog?.courses_practiced_json, []));
  if (body.courseId && body.courseId !== 'mistake-book') set.add(body.courseId);

  await c.env.DB.prepare(
    `INSERT INTO study_logs (study_date, duration_seconds, sentences_practiced, mistakes_made, courses_practiced_json, reading_seconds)
     VALUES (?, ?, 0, 0, ?, ?)
     ON CONFLICT(study_date) DO UPDATE SET
       duration_seconds = duration_seconds + excluded.duration_seconds,
       reading_seconds = reading_seconds + excluded.reading_seconds,
       courses_practiced_json = excluded.courses_practiced_json`
  )
    .bind(today, totalAddSec, JSON.stringify(Array.from(set)), addReadingSec)
    .run();

  return c.json({ ok: true });
});

// Toggle favorite sentence
app.post('/api/favorites/sentence/:sentenceId', async (c) => {
  const db = c.env.DB;
  const sentenceId = c.req.param('sentenceId');
  const sentence = await db
    .prepare(`SELECT id, lesson_id, course_id FROM sentences WHERE id = ?`)
    .bind(sentenceId)
    .first<{ id: string; lesson_id: string; course_id: string }>();
  if (!sentence) return c.json({ error: '句子不存在' }, 404);

  const existing = await db
    .prepare(`SELECT is_favorite FROM sentence_progress WHERE sentence_id = ?`)
    .bind(sentenceId)
    .first<{ is_favorite: number }>();

  const nextFav = existing?.is_favorite ? 0 : 1;
  await db
    .prepare(
      `INSERT INTO sentence_progress (sentence_id, lesson_id, course_id, is_favorite, last_practiced_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(sentence_id) DO UPDATE SET is_favorite = excluded.is_favorite`
    )
    .bind(sentenceId, sentence.lesson_id, sentence.course_id, nextFav, new Date().toISOString())
    .run();

  return c.json({ isFavorite: Boolean(nextFav) });
});

// Mistake Book & Favorites
app.get('/api/mistakes', async (c) => {
  const db = c.env.DB;
  const rowsRes = await db
    .prepare(
      `SELECT sp.*, s.original_text, s.translation_cn, s.fragments_json, s.word_analysis_json, s.grammar_notes_json,
              c.title AS course_title, l.title AS lesson_title
       FROM sentence_progress sp
       JOIN sentences s ON s.id = sp.sentence_id
       JOIN courses c ON c.id = s.course_id
       JOIN lessons l ON l.id = s.lesson_id
       WHERE sp.is_mistake = 1 OR sp.is_favorite = 1
       ORDER BY COALESCE(sp.last_practiced_at, '') DESC`
    )
    .all<Record<string, unknown>>();

  const favWordsRes = await db
    .prepare(`SELECT * FROM vocab_items WHERE book_id = 'my-vocab' OR is_favorite = 1 ORDER BY created_at DESC`)
    .all<Record<string, unknown>>();

  const items = (rowsRes.results || []).map((r) => ({
    sentenceId: String(r.sentence_id),
    lessonId: String(r.lesson_id),
    courseId: String(r.course_id),
    courseTitle: String(r.course_title),
    lessonTitle: String(r.lesson_title),
    originalText: String(r.original_text),
    translationCN: String(r.translation_cn),
    fragments: safeJsonParse(String(r.fragments_json), []),
    wordAnalysis: safeJsonParse(String(r.word_analysis_json), []),
    grammarNotes: safeJsonParse(String(r.grammar_notes_json), { tense: '', structure: '', points: [] }),
    isMistake: Boolean(r.is_mistake),
    isMastered: Boolean(r.is_mastered),
    isFavorite: Boolean(r.is_favorite),
    mistakeCount: Number(r.mistake_count || 0),
    lastPracticedAt: r.last_practiced_at ? String(r.last_practiced_at) : null,
  }));

  const favoriteWords = (favWordsRes.results || []).map((w) => ({
    id: String(w.id),
    word: String(w.word),
    ipaUs: String(w.ipa_us || ''),
    ipaUk: String(w.ipa_uk || ''),
    pos: String(w.pos || ''),
    meaningCn: String(w.meaning_cn || ''),
    exampleEn: String(w.example_en || ''),
    exampleCn: String(w.example_cn || ''),
    masteryLevel: Number(w.mastery_level || 0),
  }));

  const activeMistakes = items.filter((i) => i.isMistake && !i.isMastered);
  const masteredMistakes = items.filter((i) => i.isMistake && i.isMastered);
  const favSentences = items.filter((i) => i.isFavorite);
  const totalMistakes = activeMistakes.length + masteredMistakes.length;
  const masteryRate = totalMistakes > 0 ? Math.round((masteredMistakes.length / totalMistakes) * 100) : 0;

  return c.json({
    summary: {
      totalCollected: items.length + favoriteWords.length,
      dueToday: activeMistakes.length,
      masteredCount: masteredMistakes.length,
      masteryRate,
      mistakeCount: activeMistakes.length,
      favoriteSentenceCount: favSentences.length,
      favoriteWordCount: favoriteWords.length,
    },
    items,
    favoriteWords,
  });
});

app.post('/api/mistakes/:sentenceId/master', async (c) => {
  const sentenceId = c.req.param('sentenceId');
  const body = await c.req.json<{ mastered?: boolean }>().catch(() => ({ mastered: true }));
  await c.env.DB.prepare(`UPDATE sentence_progress SET is_mastered = ? WHERE sentence_id = ?`)
    .bind(body.mastered === false ? 0 : 1, sentenceId)
    .run();
  return c.json({ ok: true });
});

app.delete('/api/mistakes/:sentenceId', async (c) => {
  const sentenceId = c.req.param('sentenceId');
  await c.env.DB.prepare(`UPDATE sentence_progress SET is_mistake = 0, is_favorite = 0, is_mastered = 0 WHERE sentence_id = ?`)
    .bind(sentenceId)
    .run();
  return c.json({ ok: true });
});

app.delete('/api/mistakes', async (c) => {
  await c.env.DB.prepare(`UPDATE sentence_progress SET is_mistake = 0, is_mastered = 0 WHERE is_mistake = 1`).run();
  return c.json({ ok: true });
});

// Vocab Books & My Vocab
app.get('/api/vocab', async (c) => {
  const db = c.env.DB;
  const bookId = c.req.query('bookId');

  const countsRes = await db
    .prepare(
      `SELECT book_id, COUNT(*) AS cnt,
         COALESCE(SUM(CASE WHEN mastery_level >= 2 THEN 1 ELSE 0 END), 0) AS mastered
       FROM vocab_items GROUP BY book_id`
    )
    .all<{ book_id: string; cnt: number; mastered: number }>();

  const favCount = await db
    .prepare(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(CASE WHEN mastery_level >= 2 THEN 1 ELSE 0 END), 0) AS mastered
       FROM vocab_items WHERE book_id = 'my-vocab' OR is_favorite = 1`
    )
    .first<{ cnt: number; mastered: number }>();

  const countMap = new Map((countsRes.results || []).map((r) => [r.book_id, r]));
  const books = [
    {
      id: 'my-vocab',
      title: '我的生词本',
      category: '个人收藏',
      description: '你在练句点查和查单词时一键收藏的专属生词',
      totalWords: favCount?.cnt || 0,
      masteredWords: favCount?.mastered || 0,
    },
    {
      id: 'daily-highfreq',
      title: '日常高频口语词书',
      category: '实用口语',
      description: '居家洗漱、餐饮通勤等日常交流核心词汇',
      totalWords: countMap.get('daily-highfreq')?.cnt || 0,
      masteredWords: countMap.get('daily-highfreq')?.mastered || 0,
    },
    {
      id: 'business-core',
      title: '职场会议高频核心词',
      category: '职场商务',
      description: '外企沟通、项目对齐与汇报常用高频商务词',
      totalWords: countMap.get('business-core')?.cnt || 0,
      masteredWords: countMap.get('business-core')?.mastered || 0,
    },
    {
      id: 'cet-46',
      title: '大学四六级核心词书',
      category: '四六级',
      description: '高频阅读与听力核心考纲词汇精选',
      totalWords: countMap.get('cet-46')?.cnt || 0,
      masteredWords: countMap.get('cet-46')?.mastered || 0,
    },
    {
      id: 'ielts-toefl',
      title: '托福雅思高分核心词',
      category: '托福雅思',
      description: '学术写作与口语 7+ 必备替换词与高频词汇',
      totalWords: countMap.get('ielts-toefl')?.cnt || 0,
      masteredWords: countMap.get('ielts-toefl')?.mastered || 0,
    },
  ];

  let items: Array<Record<string, unknown>> = [];
  if (bookId) {
    const query =
      bookId === 'my-vocab'
        ? `SELECT * FROM vocab_items WHERE book_id = 'my-vocab' OR is_favorite = 1 ORDER BY created_at DESC`
        : `SELECT * FROM vocab_items WHERE book_id = ? ORDER BY mastery_level ASC, id ASC`;
    const res = bookId === 'my-vocab' ? await db.prepare(query).all<Record<string, unknown>>() : await db.prepare(query).bind(bookId).all<Record<string, unknown>>();
    items = (res.results || []).map((w) => ({
      id: String(w.id),
      word: String(w.word),
      bookId: String(w.book_id),
      ipaUs: String(w.ipa_us || ''),
      ipaUk: String(w.ipa_uk || ''),
      pos: String(w.pos || ''),
      meaningCn: String(w.meaning_cn || ''),
      exampleEn: String(w.example_en || ''),
      exampleCn: String(w.example_cn || ''),
      isFavorite: Boolean(w.is_favorite),
      masteryLevel: Number(w.mastery_level || 0),
      mistakeCount: Number(w.mistake_count || 0),
    }));
  }

  return c.json({ books, items });
});

app.post('/api/vocab', async (c) => {
  const db = c.env.DB;
  const body = await c.req.json<{
    word: string;
    ipaUs?: string;
    ipaUk?: string;
    pos?: string;
    meaningCn?: string;
    exampleEn?: string;
    exampleCn?: string;
    sourceSentenceId?: string;
  }>();

  const cleanWord = body.word?.trim().toLowerCase();
  if (!cleanWord) return c.json({ error: '单词不能为空' }, 400);

  const existing = await db
    .prepare(`SELECT id FROM vocab_items WHERE LOWER(word) = ? LIMIT 1`)
    .bind(cleanWord)
    .first<{ id: string }>();

  if (existing) {
    await db
      .prepare(`UPDATE vocab_items SET is_favorite = 1, meaning_cn = COALESCE(NULLIF(?, ''), meaning_cn) WHERE id = ?`)
      .bind(body.meaningCn || '', existing.id)
      .run();
    return c.json({ ok: true, id: existing.id, alreadyExisted: true });
  }

  const id = `v-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await db
    .prepare(
      `INSERT INTO vocab_items
      (id, word, book_id, ipa_us, ipa_uk, pos, meaning_cn, example_en, example_cn, source_sentence_id, is_favorite)
      VALUES (?, ?, 'my-vocab', ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .bind(
      id,
      cleanWord,
      body.ipaUs || '',
      body.ipaUk || body.ipaUs || '',
      body.pos || '',
      body.meaningCn || '自定义收藏词汇',
      body.exampleEn || '',
      body.exampleCn || '',
      body.sourceSentenceId || null
    )
    .run();

  return c.json({ ok: true, id });
});

app.patch('/api/vocab/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json<{ masteryLevel?: number; isFavorite?: boolean; incrementMistake?: boolean }>();
  const now = new Date().toISOString();
  const today = getTodayDateString();

  const before = await c.env.DB.prepare(`SELECT last_reviewed_at FROM vocab_items WHERE id = ?`)
    .bind(id)
    .first<{ last_reviewed_at: string | null }>();
  const isFirstLearn = !before?.last_reviewed_at;
  const didStudyEvent = typeof body.masteryLevel === 'number' || Boolean(body.incrementMistake);

  if (typeof body.masteryLevel === 'number') {
    await c.env.DB.prepare(`UPDATE vocab_items SET mastery_level = ?, last_reviewed_at = ? WHERE id = ?`)
      .bind(Math.max(0, Math.min(3, body.masteryLevel)), now, id)
      .run();
  }
  if (typeof body.isFavorite === 'boolean') {
    await c.env.DB.prepare(`UPDATE vocab_items SET is_favorite = ? WHERE id = ?`)
      .bind(body.isFavorite ? 1 : 0, id)
      .run();
  }
  if (body.incrementMistake) {
    await c.env.DB.prepare(`UPDATE vocab_items SET mistake_count = mistake_count + 1, last_reviewed_at = ? WHERE id = ?`)
      .bind(now, id)
      .run();
  }

  // Record vocab study activity into study_logs so HomePage 词汇学习 & 学习日历 stay 100% synced!
  if (didStudyEvent) {
    const addNew = isFirstLearn ? 1 : 0;
    const addRev = isFirstLearn ? 0 : 1;
    await c.env.DB.prepare(
      `INSERT INTO study_logs (study_date, duration_seconds, sentences_practiced, mistakes_made, courses_practiced_json, words_new, words_reviewed)
       VALUES (?, 10, 0, 0, '[]', ?, ?)
       ON CONFLICT(study_date) DO UPDATE SET
         duration_seconds = duration_seconds + 10,
         words_new = words_new + excluded.words_new,
         words_reviewed = words_reviewed + excluded.words_reviewed`
    )
      .bind(today, addNew, addRev)
      .run();
  }

  return c.json({ ok: true });
});

app.delete('/api/vocab/:id', async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(`SELECT book_id FROM vocab_items WHERE id = ?`).bind(id).first<{ book_id: string }>();
  if (row?.book_id === 'my-vocab') {
    await c.env.DB.prepare(`DELETE FROM vocab_items WHERE id = ?`).bind(id).run();
  } else {
    await c.env.DB.prepare(`UPDATE vocab_items SET is_favorite = 0 WHERE id = ?`).bind(id).run();
  }
  return c.json({ ok: true });
});

// ==================== Vocab Study Plans, Progress & Sessions (1:1 Vocab Module) ====================

app.get('/api/vocab/dashboard', async (c) => {
  const db = c.env.DB;
  const today = getTodayDateString();
  const nowIso = new Date().toISOString();

  const plansRes = await db
    .prepare(`SELECT * FROM vocab_plans WHERE is_active = 1 ORDER BY COALESCE(last_studied_at, created_at) DESC`)
    .all<{
      id: string;
      book_id: string;
      book_title: string;
      category: string;
      cover_theme: string;
      total_words: number;
      daily_goal: number;
      created_at: string;
      last_studied_at: string | null;
    }>();

  const planRows = plansRes.results || [];
  const plans = [];

  for (const p of planRows) {
    const progStats = await db
      .prepare(
        `SELECT
           COUNT(*) AS learned_count,
           COALESCE(SUM(CASE WHEN is_mastered = 1 OR mastery_level >= 2 THEN 1 ELSE 0 END), 0) AS mastered_count,
           COALESCE(SUM(CASE WHEN first_learned_date = ? THEN 1 ELSE 0 END), 0) AS today_new_count,
           COALESCE(SUM(CASE WHEN last_reviewed_date = ? AND first_learned_date < ? THEN 1 ELSE 0 END), 0) AS today_rev_count,
           COALESCE(SUM(CASE WHEN (first_learned_date < ? AND (next_review_at IS NULL OR next_review_at <= ?)) OR (wrong_count > 0 AND is_mastered = 0) THEN 1 ELSE 0 END), 0) AS due_review_count,
           COUNT(DISTINCT last_reviewed_date) AS active_days
         FROM vocab_word_progress
         WHERE plan_id = ? AND COALESCE(is_ignored, 0) = 0`
      )
      .bind(today, today, today, today, nowIso, p.id)
      .first<{
        learned_count: number;
        mastered_count: number;
        today_new_count: number;
        today_rev_count: number;
        due_review_count: number;
        active_days: number;
      }>();

    const learnedCount = progStats?.learned_count || 0;
    const masteredCount = progStats?.mastered_count || 0;
    const todayLearnedCount = progStats?.today_new_count || 0;
    const todayReviewedCount = progStats?.today_rev_count || 0;
    const dueReviewCount = progStats?.due_review_count || 0;
    const remainingWords = Math.max(0, p.total_words - learnedCount);
    const daysRemaining = p.daily_goal > 0 ? Math.ceil(remainingWords / p.daily_goal) : 0;
    const finishDate = new Date();
    finishDate.setDate(finishDate.getDate() + Math.max(0, daysRemaining));
    const estimatedFinishDate = `${finishDate.getMonth() + 1}月${finishDate.getDate()}日`;

    plans.push({
      id: p.id,
      bookId: p.book_id,
      bookTitle: p.book_title,
      category: p.category,
      coverTheme: p.cover_theme || 'blue',
      totalWords: p.total_words,
      dailyGoal: p.daily_goal,
      learnedCount,
      masteredCount,
      todayLearnedCount,
      todayReviewedCount,
      dueReviewCount,
      progressPercent: p.total_words > 0 ? Number(((learnedCount / p.total_words) * 100).toFixed(1)) : 0,
      daysRemaining,
      estimatedFinishDate,
      studyDays: progStats?.active_days || 0,
      createdAt: p.created_at,
      lastStudiedAt: p.last_studied_at,
    });
  }

  const logsRes = await db
    .prepare(
      `SELECT study_date, duration_seconds, COALESCE(words_new, 0) AS words_new, COALESCE(words_reviewed, 0) AS words_reviewed
       FROM study_logs
       WHERE COALESCE(words_new, 0) > 0 OR COALESCE(words_reviewed, 0) > 0
       ORDER BY study_date DESC LIMIT 366`
    )
    .all<{ study_date: string; duration_seconds: number; words_new: number; words_reviewed: number }>();

  const vocabLogs = logsRes.results || [];
  const vocabDates = new Set(vocabLogs.map((l) => l.study_date));
  let streakDays = 0;
  const vCursor = new Date();
  for (let i = 0; i < 365; i++) {
    const key = `${vCursor.getFullYear()}-${String(vCursor.getMonth() + 1).padStart(2, '0')}-${String(vCursor.getDate()).padStart(2, '0')}`;
    if (vocabDates.has(key)) {
      streakDays++;
      vCursor.setDate(vCursor.getDate() - 1);
    } else if (i === 0) {
      vCursor.setDate(vCursor.getDate() - 1);
    } else {
      break;
    }
  }

  const uniqueLearnedRow = await db
    .prepare(`SELECT COUNT(DISTINCT LOWER(word)) AS cnt FROM vocab_word_progress WHERE COALESCE(is_ignored, 0) = 0`)
    .first<{ cnt: number }>();
  const savedLearnedRow = await db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN book_id = 'my-vocab' OR is_favorite = 1 THEN 1 ELSE 0 END), 0) AS saved_cnt,
         COALESCE(SUM(CASE WHEN mastery_level >= 1 THEN 1 ELSE 0 END), 0) AS item_learned
       FROM vocab_items`
    )
    .first<{ saved_cnt: number; item_learned: number }>();
  const sessionSummary = await db
    .prepare(
      `SELECT
         COUNT(*) AS total_sessions,
         COALESCE(SUM(words_studied), 0) AS total_words,
         COALESCE(AVG(accuracy), 0) AS avg_accuracy,
         COUNT(DISTINCT study_date) AS study_days
       FROM vocab_sessions`
    )
    .first<{ total_sessions: number; total_words: number; avg_accuracy: number; study_days: number }>();

  const todayDone = plans.reduce((acc, p) => acc + p.todayLearnedCount + p.todayReviewedCount, 0);
  const todayGoal = plans.reduce((acc, p) => acc + p.dailyGoal, 0);

  return c.json({
    plans,
    stats: {
      streakDays,
      totalCheckinDays: vocabDates.size,
      vocabEstimate: (uniqueLearnedRow?.cnt || 0) + (savedLearnedRow?.item_learned || 0),
      todayDone,
      todayGoal,
      totalSessions: sessionSummary?.total_sessions || 0,
      totalWordsStudied: sessionSummary?.total_words || 0,
      avgAccuracy: Math.round(sessionSummary?.avg_accuracy || 0),
      sessionStudyDays: sessionSummary?.study_days || 0,
    },
    calendarLogs: vocabLogs.map((l) => ({
      date: l.study_date,
      wordsNew: l.words_new || 0,
      wordsReviewed: l.words_reviewed || 0,
      totalWords: (l.words_new || 0) + (l.words_reviewed || 0),
      durationSeconds: l.duration_seconds || 0,
    })),
    savedWordsCount: savedLearnedRow?.saved_cnt || 0,
  });
});

app.post('/api/vocab/plans', async (c) => {
  const db = c.env.DB;
  const body = await c.req.json<{
    bookId: string;
    bookTitle: string;
    category: string;
    coverTheme?: string;
    totalWords: number;
    dailyGoal: number;
  }>();

  if (!body.bookId || !body.bookTitle) {
    return c.json({ error: '词书信息不完整' }, 400);
  }

  const dailyGoal = Math.max(5, Math.min(300, Math.round(Number(body.dailyGoal) || 15)));
  const totalWords = Math.max(1, Math.round(Number(body.totalWords) || 1));
  const now = new Date().toISOString();

  const existing = await db
    .prepare(`SELECT id FROM vocab_plans WHERE book_id = ? LIMIT 1`)
    .bind(body.bookId)
    .first<{ id: string }>();

  if (existing) {
    await db
      .prepare(
        `UPDATE vocab_plans
         SET daily_goal = ?, total_words = ?, book_title = ?, category = ?, cover_theme = ?, is_active = 1, last_studied_at = COALESCE(last_studied_at, ?)
         WHERE id = ?`
      )
      .bind(dailyGoal, totalWords, body.bookTitle, body.category || '四六级', body.coverTheme || 'blue', now, existing.id)
      .run();
    return c.json({ ok: true, id: existing.id, updated: true });
  }

  const id = `vp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await db
    .prepare(
      `INSERT INTO vocab_plans (id, book_id, book_title, category, cover_theme, total_words, daily_goal, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
    )
    .bind(id, body.bookId, body.bookTitle, body.category || '四六级', body.coverTheme || 'blue', totalWords, dailyGoal, now)
    .run();

  return c.json({ ok: true, id });
});

app.patch('/api/vocab/plans/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json<{ dailyGoal?: number; totalWords?: number }>();
  if (typeof body.dailyGoal === 'number') {
    const dailyGoal = Math.max(5, Math.min(300, Math.round(body.dailyGoal)));
    await c.env.DB.prepare(`UPDATE vocab_plans SET daily_goal = ? WHERE id = ?`).bind(dailyGoal, id).run();
  }
  if (typeof body.totalWords === 'number' && body.totalWords > 0) {
    await c.env.DB.prepare(`UPDATE vocab_plans SET total_words = ? WHERE id = ?`)
      .bind(Math.round(body.totalWords), id)
      .run();
  }
  return c.json({ ok: true });
});

app.delete('/api/vocab/plans/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.batch([
    c.env.DB.prepare(`DELETE FROM vocab_word_progress WHERE plan_id = ?`).bind(id),
    c.env.DB.prepare(`DELETE FROM vocab_plans WHERE id = ?`).bind(id),
  ]);
  return c.json({ ok: true });
});

app.get('/api/vocab/plans/:id/progress', async (c) => {
  const db = c.env.DB;
  const planId = c.req.param('id');
  const today = getTodayDateString();
  const nowIso = new Date().toISOString();

  const plan = await db
    .prepare(`SELECT * FROM vocab_plans WHERE id = ?`)
    .bind(planId)
    .first<{
      id: string;
      book_id: string;
      book_title: string;
      category: string;
      cover_theme: string;
      total_words: number;
      daily_goal: number;
    }>();

  if (!plan) return c.json({ error: '学习计划不存在' }, 404);

  const rowsRes = await db
    .prepare(`SELECT * FROM vocab_word_progress WHERE plan_id = ?`)
    .bind(planId)
    .all<{
      word: string;
      mastery_level: number;
      correct_count: number;
      wrong_count: number;
      is_mastered: number;
      is_ignored?: number;
      first_learned_date: string;
      last_reviewed_date: string;
      last_reviewed_at: string;
      next_review_at: string | null;
    }>();

  const rows = rowsRes.results || [];
  const ignoredRows = rows.filter((r) => Boolean(r.is_ignored));
  const activeRows = rows.filter((r) => !r.is_ignored);

  const todayNewWords = activeRows.filter((r) => r.first_learned_date === today).map((r) => r.word);
  const dueReviewWords = activeRows
    .filter(
      (r) =>
        (r.first_learned_date < today && (!r.next_review_at || r.next_review_at <= nowIso)) ||
        (r.wrong_count > 0 && r.is_mastered === 0)
    )
    .map((r) => r.word);
  const ignoredWords = ignoredRows.map((r) => r.word);

  return c.json({
    plan: {
      id: plan.id,
      bookId: plan.book_id,
      bookTitle: plan.book_title,
      category: plan.category,
      coverTheme: plan.cover_theme,
      totalWords: plan.total_words,
      dailyGoal: plan.daily_goal,
    },
    progress: activeRows.map((r) => ({
      word: r.word,
      masteryLevel: r.mastery_level,
      correctCount: r.correct_count,
      wrongCount: r.wrong_count,
      isMastered: Boolean(r.is_mastered),
      firstLearnedDate: r.first_learned_date,
      lastReviewedDate: r.last_reviewed_date,
      nextReviewAt: r.next_review_at,
    })),
    todayNewWords,
    dueReviewWords,
    ignoredWords,
  });
});

app.post('/api/vocab/plans/:id/ignore', async (c) => {
  const db = c.env.DB;
  const planId = c.req.param('id');
  const body = await c.req.json<{ word: string; ignored: boolean }>();
  const cleanWord = body.word?.trim();
  if (!cleanWord) return c.json({ error: '单词不能为空' }, 400);

  const today = getTodayDateString();
  const nowIso = new Date().toISOString();

  const existing = await db
    .prepare(`SELECT correct_count, wrong_count FROM vocab_word_progress WHERE plan_id = ? AND word = ?`)
    .bind(planId, cleanWord)
    .first<{ correct_count: number; wrong_count: number }>();

  if (body.ignored) {
    if (existing) {
      await db
        .prepare(`UPDATE vocab_word_progress SET is_ignored = 1 WHERE plan_id = ? AND word = ?`)
        .bind(planId, cleanWord)
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO vocab_word_progress
           (plan_id, word, mastery_level, correct_count, wrong_count, is_mastered, is_ignored, first_learned_date, last_reviewed_date, last_reviewed_at, next_review_at)
           VALUES (?, ?, 0, 0, 0, 0, 1, ?, ?, ?, NULL)`
        )
        .bind(planId, cleanWord, today, today, nowIso)
        .run();
    }
  } else {
    if (existing && existing.correct_count === 0 && existing.wrong_count === 0) {
      await db
        .prepare(`DELETE FROM vocab_word_progress WHERE plan_id = ? AND word = ?`)
        .bind(planId, cleanWord)
        .run();
    } else if (existing) {
      await db
        .prepare(`UPDATE vocab_word_progress SET is_ignored = 0 WHERE plan_id = ? AND word = ?`)
        .bind(planId, cleanWord)
        .run();
    }
  }

  return c.json({ ok: true, word: cleanWord, ignored: Boolean(body.ignored) });
});

app.post('/api/vocab/plans/:id/word-result', async (c) => {
  const db = c.env.DB;
  const planId = c.req.param('id');
  const body = await c.req.json<{
    word: string;
    correct: boolean;
    isReview?: boolean;
    durationSeconds?: number;
  }>();

  const cleanWord = body.word?.trim();
  if (!cleanWord) return c.json({ error: '单词不能为空' }, 400);

  const today = getTodayDateString();
  const now = new Date();
  const nowIso = now.toISOString();

  const existing = await db
    .prepare(`SELECT * FROM vocab_word_progress WHERE plan_id = ? AND word = ?`)
    .bind(planId, cleanWord)
    .first<{
      mastery_level: number;
      correct_count: number;
      wrong_count: number;
      first_learned_date: string;
    }>();

  const isBrandNew = !existing;
  const prevLevel = existing?.mastery_level || 0;
  const nextLevel = body.correct ? Math.min(5, prevLevel + 1) : Math.max(0, prevLevel - 1);
  const isMastered = nextLevel >= 2 ? 1 : 0;

  // Spaced repetition intervals (days): L0->0, L1->1, L2->3, L3->7, L4->15, L5->30
  const intervals = [0, 1, 3, 7, 15, 30];
  const nextDate = new Date(now.getTime() + intervals[nextLevel] * 86400 * 1000);
  const nextReviewAt = nextDate.toISOString();

  if (existing) {
    await db
      .prepare(
        `UPDATE vocab_word_progress
         SET mastery_level = ?,
             correct_count = correct_count + ?,
             wrong_count = wrong_count + ?,
             is_mastered = ?,
             last_reviewed_date = ?,
             last_reviewed_at = ?,
             next_review_at = ?
         WHERE plan_id = ? AND word = ?`
      )
      .bind(
        nextLevel,
        body.correct ? 1 : 0,
        body.correct ? 0 : 1,
        isMastered,
        today,
        nowIso,
        nextReviewAt,
        planId,
        cleanWord
      )
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO vocab_word_progress
         (plan_id, word, mastery_level, correct_count, wrong_count, is_mastered, first_learned_date, last_reviewed_date, last_reviewed_at, next_review_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        planId,
        cleanWord,
        nextLevel,
        body.correct ? 1 : 0,
        body.correct ? 0 : 1,
        isMastered,
        today,
        today,
        nowIso,
        nextReviewAt
      )
      .run();
  }

  await db.prepare(`UPDATE vocab_plans SET last_studied_at = ? WHERE id = ?`).bind(nowIso, planId).run();

  // Sync to study_logs so HomePage 词汇学习 & 学习日历 stay live
  const addSec = Math.max(0, Math.min(180, Math.round(body.durationSeconds || 8)));
  const addNew = isBrandNew && body.correct ? 1 : 0;
  const addRev = !isBrandNew && body.correct ? 1 : 0;
  if (addNew > 0 || addRev > 0 || addSec > 0) {
    await db
      .prepare(
        `INSERT INTO study_logs (study_date, duration_seconds, sentences_practiced, mistakes_made, courses_practiced_json, words_new, words_reviewed)
         VALUES (?, ?, 0, 0, '[]', ?, ?)
         ON CONFLICT(study_date) DO UPDATE SET
           duration_seconds = duration_seconds + excluded.duration_seconds,
           words_new = words_new + excluded.words_new,
           words_reviewed = words_reviewed + excluded.words_reviewed`
      )
      .bind(today, addSec, addNew, addRev)
      .run();
  }

  return c.json({ ok: true, isBrandNew, masteryLevel: nextLevel, isMastered: Boolean(isMastered) });
});

app.get('/api/vocab/sessions', async (c) => {
  const db = c.env.DB;
  const rowsRes = await db
    .prepare(`SELECT * FROM vocab_sessions ORDER BY created_at DESC LIMIT 100`)
    .all<{
      id: string;
      plan_id: string;
      book_id: string;
      book_title: string;
      mode: string;
      phase: string;
      words_studied: number;
      correct_count: number;
      wrong_count: number;
      accuracy: number;
      max_combo: number;
      duration_seconds: number;
      study_date: string;
      created_at: string;
    }>();

  const summary = await db
    .prepare(
      `SELECT
         COUNT(*) AS total_sessions,
         COUNT(DISTINCT study_date) AS study_days,
         COALESCE(SUM(words_studied), 0) AS total_words,
         COALESCE(AVG(accuracy), 0) AS avg_accuracy
       FROM vocab_sessions`
    )
    .first<{ total_sessions: number; study_days: number; total_words: number; avg_accuracy: number }>();

  return c.json({
    summary: {
      totalSessions: summary?.total_sessions || 0,
      studyDays: summary?.study_days || 0,
      totalWords: summary?.total_words || 0,
      avgAccuracy: Math.round(summary?.avg_accuracy || 0),
    },
    sessions: (rowsRes.results || []).map((s) => ({
      id: s.id,
      planId: s.plan_id,
      bookId: s.book_id,
      bookTitle: s.book_title,
      mode: s.mode,
      phase: s.phase,
      wordsStudied: s.words_studied,
      correctCount: s.correct_count,
      wrongCount: s.wrong_count,
      accuracy: s.accuracy,
      maxCombo: s.max_combo,
      durationSeconds: s.duration_seconds,
      studyDate: s.study_date,
      createdAt: s.created_at,
    })),
  });
});

app.post('/api/vocab/sessions', async (c) => {
  const db = c.env.DB;
  const body = await c.req.json<{
    planId: string;
    bookId: string;
    bookTitle: string;
    mode: string;
    phase: string;
    wordsStudied: number;
    correctCount: number;
    wrongCount: number;
    accuracy: number;
    maxCombo?: number;
    durationSeconds: number;
  }>();

  if (!body.planId || !body.wordsStudied) {
    return c.json({ ok: true, skipped: true });
  }

  const id = `vs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const today = getTodayDateString();
  const nowIso = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO vocab_sessions
       (id, plan_id, book_id, book_title, mode, phase, words_studied, correct_count, wrong_count, accuracy, max_combo, duration_seconds, study_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      body.planId,
      body.bookId || '',
      body.bookTitle || '',
      body.mode || 'follow',
      body.phase || 'new',
      Math.max(0, Math.round(body.wordsStudied)),
      Math.max(0, Math.round(body.correctCount || 0)),
      Math.max(0, Math.round(body.wrongCount || 0)),
      Math.max(0, Math.min(100, Math.round(body.accuracy || 0))),
      Math.max(0, Math.round(body.maxCombo || 0)),
      Math.max(1, Math.round(body.durationSeconds || 1)),
      today,
      nowIso
    )
    .run();

  return c.json({ ok: true, id });
});

// Dictionary
app.get('/api/dict/explore', async (c) => {
  const rows = await c.env.DB.prepare(`SELECT * FROM vocab_items ORDER BY id ASC LIMIT 12`).all<Record<string, unknown>>();
  return c.json({
    words: (rows.results || []).map((w) => ({
      id: String(w.id),
      word: String(w.word),
      ipaUs: String(w.ipa_us || ''),
      ipaUk: String(w.ipa_uk || ''),
      pos: String(w.pos || ''),
      meaningCn: String(w.meaning_cn || ''),
      exampleEn: String(w.example_en || ''),
      exampleCn: String(w.example_cn || ''),
      bookId: String(w.book_id),
    })),
  });
});

app.get('/api/dict/lookup', async (c) => {
  const word = c.req.query('word') || '';
  try {
    const result = await lookupWord(word, c.env.DB);
    return c.json(result);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : '查词失败' }, 400);
  }
});

// Multi-tier TTS proxy
app.get('/api/tts', async (c) => {
  const text = c.req.query('text') || '';
  const accent = c.req.query('accent') === 'uk' ? 'uk' : 'us';
  const engine = c.req.query('engine') || undefined;
  const voice = c.req.query('voice') || undefined;
  const settings = await getSettings(c.env.DB);
  return synthesizeSpeech(text, accent, settings, c.req.url, c.env, { engine, voice });
});

// AI Presets, Live Model Fetch, Connection Test, Sentence Parsing
app.get('/api/ai/presets', (c) => {
  return c.json({
    presets: AI_PROVIDER_PRESETS,
    cloudflareAiBound: Boolean(c.env.AI),
  });
});

app.post('/api/ai/models', async (c) => {
  const body = await c.req.json<AIRequestConfig>();
  const settings = await getSettings(c.env.DB);
  const config: AIRequestConfig = {
    provider: body.provider || settings.aiProvider,
    baseUrl: body.baseUrl !== undefined ? body.baseUrl : settings.aiBaseUrl,
    apiKey: body.apiKey !== undefined ? body.apiKey : settings.aiApiKey,
    model: body.model !== undefined ? body.model : settings.aiModel,
  };
  const result = await fetchProviderModels(config);
  return c.json(result);
});

app.post('/api/ai/test', async (c) => {
  const body = await c.req.json<AIRequestConfig>();
  const settings = await getSettings(c.env.DB);
  const config: AIRequestConfig = {
    provider: body.provider || settings.aiProvider,
    baseUrl: body.baseUrl !== undefined ? body.baseUrl : settings.aiBaseUrl,
    apiKey: body.apiKey !== undefined ? body.apiKey : settings.aiApiKey,
    model: body.model !== undefined ? body.model : settings.aiModel,
  };
  const result = await testAIConnection(config, c.env);
  return c.json(result);
});

app.post('/api/ai/parse-sentences', async (c) => {
  const body = await c.req.json<{
    rawText: string;
    config?: AIRequestConfig;
  }>();

  const settings = await getSettings(c.env.DB);
  const config: AIRequestConfig = {
    provider: body.config?.provider || settings.aiProvider,
    baseUrl: body.config?.baseUrl !== undefined ? body.config.baseUrl : settings.aiBaseUrl,
    apiKey: body.config?.apiKey !== undefined ? body.config.apiKey : settings.aiApiKey,
    model: body.config?.model !== undefined ? body.config.model : settings.aiModel,
  };

  try {
    const result = await parseSentencesWithAI(body.rawText || '', config, c.env);
    return c.json(result);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'AI 解析失败' }, 400);
  }
});

// Create a new lesson/chapter under an existing course
app.post('/api/courses/:courseId/lessons', async (c) => {
  const db = c.env.DB;
  const courseId = c.req.param('courseId');
  const body = await c.req
    .json<{ title?: string; description?: string }>()
    .catch(() => ({ title: '', description: '' }));

  const title = (body.title || '').trim();
  const description = (body.description || '').trim();
  if (!title) return c.json({ error: '请输入目录标题' }, 400);

  const course = await db
    .prepare(`SELECT id, title, level FROM courses WHERE id = ?`)
    .bind(courseId)
    .first<{ id: string; title: string; level: string }>();
  if (!course) return c.json({ error: '课程不存在' }, 404);

  const maxRow = await db
    .prepare(`SELECT COALESCE(MAX(order_index), 0) AS max_order FROM lessons WHERE course_id = ?`)
    .bind(courseId)
    .first<{ max_order: number }>();
  const orderIndex = Number(maxRow?.max_order || 0) + 1;
  const lessonId = `l-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  await db
    .prepare(
      `INSERT INTO lessons (id, course_id, order_index, title, description, is_custom) VALUES (?, ?, ?, ?, ?, 1)`
    )
    .bind(lessonId, courseId, orderIndex, title, description)
    .run();

  return c.json({
    ok: true,
    lesson: {
      id: lessonId,
      courseId,
      orderIndex,
      title,
      description,
      totalSentences: 0,
      completedSentences: 0,
      isCompleted: false,
      isCustom: true,
    },
  });
});

// Atomic AI Chapter Generation: generates sentences FIRST, only creates lesson row if AI succeeds!
app.post('/api/courses/:courseId/lessons/generate-ai', async (c) => {
  const db = c.env.DB;
  const courseId = c.req.param('courseId');
  const body = await c.req
    .json<{ title?: string; description?: string; count?: number; style?: string }>()
    .catch(() => ({ title: '', description: '', count: 8, style: 'short' }));

  const title = (body.title || '').trim();
  const description = (body.description || '').trim();
  if (!title) return c.json({ error: '请输入目录标题' }, 400);

  const course = await db
    .prepare(`SELECT id, title, level FROM courses WHERE id = ?`)
    .bind(courseId)
    .first<{ id: string; title: string; level: string }>();
  if (!course) return c.json({ error: '课程不存在' }, 404);

  const settings = await getSettings(db);
  const config: AIRequestConfig = {
    provider: settings.aiProvider,
    baseUrl: settings.aiBaseUrl,
    apiKey: settings.aiApiKey,
    model: settings.aiModel,
  };

  try {
    const gen = await generateLessonSentencesWithAI(
      {
        courseTitle: course.title,
        lessonTitle: title,
        lessonDescription: description,
        level: course.level,
        count: body.count || 8,
        style: body.style || 'short',
        customHint: description,
        existingSentences: [],
      },
      config,
      c.env
    );

    if (gen.sentences.length === 0) {
      return c.json({ error: 'AI 未返回有效句子，未添加目录，请重试或调整描述' }, 400);
    }

    const maxRow = await db
      .prepare(`SELECT COALESCE(MAX(order_index), 0) AS max_order FROM lessons WHERE course_id = ?`)
      .bind(courseId)
      .first<{ max_order: number }>();
    const orderIndex = Number(maxRow?.max_order || 0) + 1;
    const ts = Date.now();
    const lessonId = `l-custom-${ts}-${Math.random().toString(36).slice(2, 6)}`;
    const finalDesc = description || `${course.level}难度场景练习`;

    const stmts: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO lessons (id, course_id, order_index, title, description, is_custom) VALUES (?, ?, ?, ?, ?, 1)`
        )
        .bind(lessonId, courseId, orderIndex, title, finalDesc),
      ...gen.sentences.map((s, idx) =>
        db
          .prepare(
            `INSERT INTO sentences
            (id, lesson_id, course_id, order_index, original_text, translation_cn, fragments_json, word_analysis_json, phonetics_json, grammar_notes_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            `s-ai-${ts}-${idx + 1}`,
            lessonId,
            courseId,
            idx + 1,
            s.originalText,
            s.translationCN,
            JSON.stringify(s.fragments || []),
            JSON.stringify(s.wordAnalysis || []),
            JSON.stringify(s.phonetics || []),
            JSON.stringify(s.grammarNotes || { tense: '一般现在时', structure: '常用句型', points: [] })
          )
      ),
    ];
    await db.batch(stmts);

    return c.json({
      ok: true,
      lesson: {
        id: lessonId,
        courseId,
        orderIndex,
        title,
        description: finalDesc,
        totalSentences: gen.sentences.length,
        completedSentences: 0,
        isCompleted: false,
        isCustom: true,
      },
      addedCount: gen.sentences.length,
      usedProvider: gen.usedProvider,
    });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'AI 生成目录失败' }, 400);
  }
});

// Delete a custom/AI-generated lesson/chapter and cleanly re-index remaining lessons in the course
app.delete('/api/lessons/:lessonId', async (c) => {
  const db = c.env.DB;
  const lessonId = c.req.param('lessonId');

  const lesson = await db
    .prepare(
      `SELECT l.id, l.course_id, l.title, l.is_custom, COALESCE(c.is_custom, 0) AS course_is_custom
       FROM lessons l
       LEFT JOIN courses c ON c.id = l.course_id
       WHERE l.id = ?`
    )
    .bind(lessonId)
    .first<{
      id: string;
      course_id: string;
      title: string;
      is_custom: number;
      course_is_custom: number;
    }>();
  if (!lesson) return c.json({ error: '目录不存在' }, 404);

  const isDeletable =
    Boolean(lesson.is_custom) ||
    Boolean(lesson.course_is_custom) ||
    !getAllSeedLessonIds().has(String(lesson.id));
  if (!isDeletable) {
    return c.json(
      { error: '内置固定章节无法删除，仅支持删除「AI 生成句子章节」新增的章节' },
      403
    );
  }

  await db.batch([
    db
      .prepare(`DELETE FROM sentence_progress WHERE sentence_id IN (SELECT id FROM sentences WHERE lesson_id = ?)`)
      .bind(lessonId),
    db.prepare(`DELETE FROM sentences WHERE lesson_id = ?`).bind(lessonId),
    db.prepare(`DELETE FROM lessons WHERE id = ?`).bind(lessonId),
  ]);

  // Re-index remaining lessons so order_index stays continuous (1..N)
  const remaining = await db
    .prepare(`SELECT id FROM lessons WHERE course_id = ? ORDER BY order_index ASC, created_at ASC`)
    .bind(lesson.course_id)
    .all<{ id: string }>();
  const rows = remaining.results || [];
  if (rows.length > 0) {
    await db.batch(
      rows.map((r, idx) =>
        db.prepare(`UPDATE lessons SET order_index = ? WHERE id = ?`).bind(idx + 1, r.id)
      )
    );
  }

  return c.json({ ok: true, deletedLessonId: lessonId, remainingLessons: rows.length });
});

// AI One-Click Expand Lesson (generates deduplicated sentences and appends directly into D1!)
app.post('/api/lessons/:lessonId/expand-ai', async (c) => {
  const db = c.env.DB;
  const lessonId = c.req.param('lessonId');
  const body = await c.req
    .json<{ count?: number; style?: string; customHint?: string }>()
    .catch(() => ({ count: 10, style: 'short', customHint: '' }));

  const lesson = await db
    .prepare(
      `SELECT l.id, l.title, l.description AS lesson_description, l.course_id, c.title AS course_title, c.level AS course_level
       FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?`
    )
    .bind(lessonId)
    .first<{
      id: string;
      title: string;
      lesson_description: string;
      course_id: string;
      course_title: string;
      course_level: string;
    }>();

  if (!lesson) return c.json({ error: '课节不存在' }, 404);

  const existingRes = await db
    .prepare(`SELECT original_text, order_index FROM sentences WHERE lesson_id = ? ORDER BY order_index ASC`)
    .bind(lessonId)
    .all<{ original_text: string; order_index: number }>();

  const existingRows = existingRes.results || [];
  const existingTexts = existingRows.map((r) => r.original_text);
  let nextOrder = existingRows.reduce((max, r) => Math.max(max, r.order_index), 0) + 1;

  const settings = await getSettings(db);
  const config: AIRequestConfig = {
    provider: settings.aiProvider,
    baseUrl: settings.aiBaseUrl,
    apiKey: settings.aiApiKey,
    model: settings.aiModel,
  };

  try {
    const gen = await generateLessonSentencesWithAI(
      {
        courseTitle: lesson.course_title,
        lessonTitle: lesson.title,
        lessonDescription: lesson.lesson_description || '',
        level: lesson.course_level,
        count: body.count || 8,
        style: body.style || 'short',
        customHint: body.customHint || '',
        existingSentences: existingTexts,
      },
      config,
      c.env
    );

    if (gen.sentences.length > 0) {
      const ts = Date.now();
      const stmts = gen.sentences.map((s, idx) =>
        db
          .prepare(
            `INSERT INTO sentences
            (id, lesson_id, course_id, order_index, original_text, translation_cn, fragments_json, word_analysis_json, phonetics_json, grammar_notes_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            `s-ai-${ts}-${idx + 1}`,
            lessonId,
            lesson.course_id,
            nextOrder++,
            s.originalText,
            s.translationCN,
            JSON.stringify(s.fragments || []),
            JSON.stringify(s.wordAnalysis || []),
            JSON.stringify(s.phonetics || []),
            JSON.stringify(s.grammarNotes || { tense: '一般现在时', structure: '常用句型', points: [] })
          )
      );
      await db.batch(stmts);
    }

    return c.json({
      ok: true,
      addedCount: gen.sentences.length,
      totalInLesson: existingRows.length + gen.sentences.length,
      usedProvider: gen.usedProvider,
    });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'AI 扩充失败' }, 400);
  }
});

// ==================== GRAMMAR CONFUSION PROGRESS & DAILY TREND ====================

app.get('/api/grammar/progress', async (c) => {
  const db = c.env.DB;
  const deckId = c.req.query('deckId') || 'confusing-words';

  const rowsRes = await db
    .prepare(
      `SELECT deck_id, chapter_id, group_id, completed_sentences_json, is_completed, completed_count, mistake_count, last_practiced_at
       FROM grammar_group_progress
       WHERE deck_id = ?`
    )
    .bind(deckId)
    .all<{
      deck_id: string;
      chapter_id: string;
      group_id: string;
      completed_sentences_json: string;
      is_completed: number;
      completed_count: number;
      mistake_count: number;
      last_practiced_at: string | null;
    }>();

  const progress: Record<
    string,
    {
      chapterId: string;
      groupId: string;
      completedSentenceIds: string[];
      isCompleted: boolean;
      completedCount: number;
      mistakeCount: number;
      lastPracticedAt: string | null;
    }
  > = {};

  let completedGroups = 0;
  let completedSentences = 0;
  let totalCompletions = 0;
  let totalMistakes = 0;

  for (const row of rowsRes.results || []) {
    const ids = safeJsonParse<string[]>(row.completed_sentences_json, []);
    const isCompleted = row.is_completed === 1;
    if (isCompleted) completedGroups++;
    completedSentences += ids.length;
    totalCompletions += row.completed_count || 0;
    totalMistakes += row.mistake_count || 0;
    progress[row.group_id] = {
      chapterId: row.chapter_id,
      groupId: row.group_id,
      completedSentenceIds: ids,
      isCompleted,
      completedCount: row.completed_count || 0,
      mistakeCount: row.mistake_count || 0,
      lastPracticedAt: row.last_practiced_at,
    };
  }

  return c.json({
    deckId,
    progress,
    summary: {
      completedGroups,
      completedSentences,
      totalCompletions,
      totalMistakes,
    },
  });
});

app.post('/api/grammar/progress', async (c) => {
  const db = c.env.DB;
  const body = await c.req.json<{
    deckId?: string;
    chapterId?: string;
    groupId?: string;
    completedSentenceIds?: string[];
    isGroupCompleted?: boolean;
    incrementGroupCompletion?: boolean;
    mistakeDelta?: number;
    durationSeconds?: number;
  }>();

  const deckId = (body.deckId || 'confusing-words').trim();
  const chapterId = (body.chapterId || 'ch1').trim();
  const groupId = (body.groupId || '').trim();
  if (!groupId) {
    return c.json({ error: '缺少 groupId' }, 400);
  }

  const now = new Date().toISOString();
  const today = getTodayDateString();
  const completedIds = Array.isArray(body.completedSentenceIds)
    ? Array.from(new Set(body.completedSentenceIds.filter((s) => typeof s === 'string')))
    : [];
  const isCompletedFlag = body.isGroupCompleted ? 1 : 0;
  const groupInc = body.incrementGroupCompletion ? 1 : 0;
  const mistakeInc = Math.max(0, Math.min(20, Math.floor(Number(body.mistakeDelta) || 0)));
  const durationInc = Math.max(0, Math.min(600, Math.floor(Number(body.durationSeconds) || 0)));

  const existing = await db
    .prepare(
      `SELECT completed_sentences_json, is_completed, completed_count, mistake_count
       FROM grammar_group_progress
       WHERE deck_id = ? AND group_id = ?`
    )
    .bind(deckId, groupId)
    .first<{
      completed_sentences_json: string;
      is_completed: number;
      completed_count: number;
      mistake_count: number;
    }>();

  const mergedIds = Array.from(
    new Set([...safeJsonParse<string[]>(existing?.completed_sentences_json, []), ...completedIds])
  );
  const nextIsCompleted = Math.max(existing?.is_completed || 0, isCompletedFlag);
  const nextCompletedCount = (existing?.completed_count || 0) + groupInc;
  const nextMistakeCount = (existing?.mistake_count || 0) + mistakeInc;

  await db
    .prepare(
      `INSERT INTO grammar_group_progress
       (deck_id, chapter_id, group_id, completed_sentences_json, is_completed, completed_count, mistake_count, last_practiced_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(deck_id, group_id) DO UPDATE SET
         chapter_id = excluded.chapter_id,
         completed_sentences_json = excluded.completed_sentences_json,
         is_completed = excluded.is_completed,
         completed_count = excluded.completed_count,
         mistake_count = excluded.mistake_count,
         last_practiced_at = excluded.last_practiced_at`
    )
    .bind(
      deckId,
      chapterId,
      groupId,
      JSON.stringify(mergedIds),
      nextIsCompleted,
      nextCompletedCount,
      nextMistakeCount,
      now
    )
    .run();

  if (groupInc > 0 || durationInc > 0) {
    await db
      .prepare(
        `INSERT INTO study_logs
         (study_date, duration_seconds, sentences_practiced, mistakes_made, courses_practiced_json, words_new, words_reviewed, grammar_groups)
         VALUES (?, ?, 0, ?, '[]', 0, 0, ?)
         ON CONFLICT(study_date) DO UPDATE SET
           duration_seconds = duration_seconds + excluded.duration_seconds,
           mistakes_made = mistakes_made + excluded.mistakes_made,
           grammar_groups = grammar_groups + excluded.grammar_groups`
      )
      .bind(today, durationInc, mistakeInc, groupInc)
      .run();
  }

  return c.json({
    ok: true,
    groupId,
    completedSentenceIds: mergedIds,
    isCompleted: nextIsCompleted === 1,
    completedCount: nextCompletedCount,
    mistakeCount: nextMistakeCount,
  });
});

// Custom AI / Markdown Imported Grammar Decks + Unified Deck State (Join/Delete/Added Chapters/Expanded Items)
app.get('/api/grammar/decks', async (c) => {
  const db = c.env.DB;
  const [res, stateRes] = await Promise.all([
    db
      .prepare(
        `SELECT id, title, subtitle, description, deck_type, mode_tag, category, cover_theme, chapters_json, created_at
         FROM custom_grammar_decks
         ORDER BY created_at DESC`
      )
      .all<{
        id: string;
        title: string;
        subtitle: string;
        description: string;
        deck_type: string;
        mode_tag: string;
        category: string;
        cover_theme: string;
        chapters_json: string;
        created_at: string;
      }>(),
    db
      .prepare(
        `SELECT deck_id, is_joined, is_deleted, joined_at, extra_chapters_json, chapter_additions_json, deleted_chapter_ids_json
         FROM grammar_deck_state`
      )
      .all<{
        deck_id: string;
        is_joined: number;
        is_deleted: number;
        joined_at: string | null;
        extra_chapters_json: string;
        chapter_additions_json: string;
        deleted_chapter_ids_json: string;
      }>(),
  ]);

  const deckStates: Record<
    string,
    {
      isJoined: boolean;
      isDeleted: boolean;
      joinedAt: string | null;
      extraChapters: Array<Record<string, unknown>>;
      chapterAdditions: Record<
        string,
        { groups?: Array<Record<string, unknown>>; readingSections?: Array<Record<string, unknown>> }
      >;
      deletedChapterIds: string[];
    }
  > = {};

  for (const st of stateRes.results || []) {
    deckStates[st.deck_id] = {
      isJoined: st.is_joined === 1,
      isDeleted: st.is_deleted === 1,
      joinedAt: st.joined_at,
      extraChapters: safeJsonParse<Array<Record<string, unknown>>>(st.extra_chapters_json, []),
      chapterAdditions: safeJsonParse<
        Record<
          string,
          { groups?: Array<Record<string, unknown>>; readingSections?: Array<Record<string, unknown>> }
        >
      >(st.chapter_additions_json, {}),
      deletedChapterIds: safeJsonParse<string[]>(st.deleted_chapter_ids_json, []),
    };
  }

  const decks = (res.results || []).map((row) => ({
    id: row.id,
    title: row.title,
    subtitle: row.subtitle || '',
    description: row.description || '',
    deckType: row.deck_type === 'reading' ? 'reading' : 'confusion',
    modeTag: row.mode_tag || (row.deck_type === 'reading' ? '阅读' : '学习/阅读'),
    category: row.category || (row.deck_type === 'reading' ? '语法阅读' : '易混辨析'),
    coverTheme: row.cover_theme || 'custom-ai',
    isCustom: true,
    isJoined: Boolean(deckStates[row.id]?.isJoined),
    joinedAt: deckStates[row.id]?.joinedAt || null,
    chapters: safeJsonParse<Array<Record<string, unknown>>>(row.chapters_json, []),
    createdAt: row.created_at,
  }));

  return c.json({ decks, deckStates });
});

app.post('/api/grammar/decks/:id/join', async (c) => {
  const db = c.env.DB;
  const deckId = c.req.param('id');
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO grammar_deck_state (deck_id, is_joined, is_deleted, joined_at, updated_at)
       VALUES (?, 1, 0, ?, ?)
       ON CONFLICT(deck_id) DO UPDATE SET
         is_joined = 1,
         is_deleted = 0,
         joined_at = COALESCE(grammar_deck_state.joined_at, excluded.joined_at),
         updated_at = excluded.updated_at`
    )
    .bind(deckId, now, now)
    .run();
  return c.json({ ok: true, deckId, isJoined: true });
});

app.delete('/api/grammar/decks/:id/join', async (c) => {
  const db = c.env.DB;
  const deckId = c.req.param('id');
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO grammar_deck_state (deck_id, is_joined, updated_at)
       VALUES (?, 0, ?)
       ON CONFLICT(deck_id) DO UPDATE SET
         is_joined = 0,
         updated_at = excluded.updated_at`
    )
    .bind(deckId, now)
    .run();
  return c.json({ ok: true, deckId, isJoined: false });
});

// Add a new chapter (AI generated OR Markdown imported) to ANY deck (built-in or custom)
app.post('/api/grammar/decks/:id/chapters/append', async (c) => {
  const db = c.env.DB;
  const deckId = c.req.param('id');
  const body = await c.req.json<{
    chapter?: Record<string, unknown>;
    chapters?: Array<Record<string, unknown>>;
  }>();

  const incoming = Array.isArray(body.chapters)
    ? body.chapters
    : body.chapter
      ? [body.chapter]
      : [];
  if (incoming.length === 0) {
    return c.json({ error: '缺少有效章节内容' }, 400);
  }

  const customRow = await db
    .prepare(`SELECT chapters_json FROM custom_grammar_decks WHERE id = ?`)
    .bind(deckId)
    .first<{ chapters_json: string }>();

  if (customRow) {
    const existing = safeJsonParse<Array<Record<string, unknown>>>(customRow.chapters_json, []);
    const merged = [...existing, ...incoming].map((ch, idx) => ({ ...ch, orderIndex: idx + 1 }));
    await db
      .prepare(`UPDATE custom_grammar_decks SET chapters_json = ? WHERE id = ?`)
      .bind(JSON.stringify(merged), deckId)
      .run();
    return c.json({ ok: true, addedChapters: incoming.length });
  }

  const now = new Date().toISOString();
  const stateRow = await db
    .prepare(`SELECT extra_chapters_json FROM grammar_deck_state WHERE deck_id = ?`)
    .bind(deckId)
    .first<{ extra_chapters_json: string }>();
  const existingExtra = safeJsonParse<Array<Record<string, unknown>>>(
    stateRow?.extra_chapters_json,
    []
  );
  const nextExtra = [...existingExtra, ...incoming];

  await db
    .prepare(
      `INSERT INTO grammar_deck_state (deck_id, extra_chapters_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(deck_id) DO UPDATE SET
         extra_chapters_json = excluded.extra_chapters_json,
         updated_at = excluded.updated_at`
    )
    .bind(deckId, JSON.stringify(nextExtra), now)
    .run();

  return c.json({ ok: true, addedChapters: incoming.length });
});

// Expand an existing chapter with new groups or reading sections (built-in or custom)
app.post('/api/grammar/decks/:id/chapters/:chapterId/items', async (c) => {
  const db = c.env.DB;
  const deckId = c.req.param('id');
  const chapterId = c.req.param('chapterId');
  const body = await c.req.json<{
    groups?: Array<Record<string, unknown>>;
    readingSections?: Array<Record<string, unknown>>;
  }>();

  const newGroups = Array.isArray(body.groups) ? body.groups : [];
  const newSecs = Array.isArray(body.readingSections) ? body.readingSections : [];
  if (newGroups.length === 0 && newSecs.length === 0) {
    return c.json({ error: '缺少可追加的内容' }, 400);
  }

  const customRow = await db
    .prepare(`SELECT chapters_json FROM custom_grammar_decks WHERE id = ?`)
    .bind(deckId)
    .first<{ chapters_json: string }>();

  if (customRow) {
    const chapters = safeJsonParse<Array<Record<string, unknown>>>(customRow.chapters_json, []);
    const updated = chapters.map((ch) => {
      if (String(ch.id) !== chapterId) return ch;
      const curGroups = Array.isArray(ch.groups) ? (ch.groups as Array<Record<string, unknown>>) : [];
      const curSecs = Array.isArray(ch.readingSections)
        ? (ch.readingSections as Array<Record<string, unknown>>)
        : [];
      return {
        ...ch,
        groups: [...curGroups, ...newGroups].map((g, idx) => ({ ...g, chapterId, orderIndex: idx + 1 })),
        readingSections: [...curSecs, ...newSecs].map((s, idx) => ({ ...s, orderIndex: idx + 1 })),
      };
    });
    await db
      .prepare(`UPDATE custom_grammar_decks SET chapters_json = ? WHERE id = ?`)
      .bind(JSON.stringify(updated), deckId)
      .run();
    return c.json({ ok: true, addedCount: newGroups.length + newSecs.length });
  }

  const now = new Date().toISOString();
  const stateRow = await db
    .prepare(`SELECT extra_chapters_json, chapter_additions_json FROM grammar_deck_state WHERE deck_id = ?`)
    .bind(deckId)
    .first<{ extra_chapters_json: string; chapter_additions_json: string }>();

  const extraChapters = safeJsonParse<Array<Record<string, unknown>>>(
    stateRow?.extra_chapters_json,
    []
  );
  const inExtraIdx = extraChapters.findIndex((ch) => String(ch.id) === chapterId);
  if (inExtraIdx >= 0) {
    const target = extraChapters[inExtraIdx];
    const curGroups = Array.isArray(target.groups)
      ? (target.groups as Array<Record<string, unknown>>)
      : [];
    const curSecs = Array.isArray(target.readingSections)
      ? (target.readingSections as Array<Record<string, unknown>>)
      : [];
    extraChapters[inExtraIdx] = {
      ...target,
      groups: [...curGroups, ...newGroups].map((g, idx) => ({ ...g, chapterId, orderIndex: idx + 1 })),
      readingSections: [...curSecs, ...newSecs].map((s, idx) => ({ ...s, orderIndex: idx + 1 })),
    };
    await db
      .prepare(
        `INSERT INTO grammar_deck_state (deck_id, extra_chapters_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(deck_id) DO UPDATE SET
           extra_chapters_json = excluded.extra_chapters_json,
           updated_at = excluded.updated_at`
      )
      .bind(deckId, JSON.stringify(extraChapters), now)
      .run();
    return c.json({ ok: true, addedCount: newGroups.length + newSecs.length });
  }

  const additions = safeJsonParse<
    Record<
      string,
      { groups?: Array<Record<string, unknown>>; readingSections?: Array<Record<string, unknown>> }
    >
  >(stateRow?.chapter_additions_json, {});
  const curEntry = additions[chapterId] || {};
  additions[chapterId] = {
    groups: [...(curEntry.groups || []), ...newGroups],
    readingSections: [...(curEntry.readingSections || []), ...newSecs],
  };

  await db
    .prepare(
      `INSERT INTO grammar_deck_state (deck_id, chapter_additions_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(deck_id) DO UPDATE SET
         chapter_additions_json = excluded.chapter_additions_json,
         updated_at = excluded.updated_at`
    )
    .bind(deckId, JSON.stringify(additions), now)
    .run();

  return c.json({ ok: true, addedCount: newGroups.length + newSecs.length });
});

// Delete a single chapter from ANY grammar deck (custom OR built-in) and clean up its progress
app.delete('/api/grammar/decks/:id/chapters/:chapterId', async (c) => {
  const db = c.env.DB;
  const deckId = c.req.param('id');
  const chapterId = c.req.param('chapterId');

  const customRow = await db
    .prepare(`SELECT chapters_json FROM custom_grammar_decks WHERE id = ?`)
    .bind(deckId)
    .first<{ chapters_json: string }>();

  if (customRow) {
    const existing = safeJsonParse<Array<Record<string, unknown>>>(customRow.chapters_json, []);
    const remaining = existing
      .filter((ch) => String(ch.id) !== chapterId)
      .map((ch, idx) => ({ ...ch, orderIndex: idx + 1 }));
    if (remaining.length === existing.length) {
      return c.json({ error: '未找到要删除的章节' }, 404);
    }
    await db.batch([
      db
        .prepare(`UPDATE custom_grammar_decks SET chapters_json = ? WHERE id = ?`)
        .bind(JSON.stringify(remaining), deckId),
      db
        .prepare(`DELETE FROM grammar_group_progress WHERE deck_id = ? AND chapter_id = ?`)
        .bind(deckId, chapterId),
    ]);
    return c.json({ ok: true, deletedChapterId: chapterId, remainingChapters: remaining.length });
  }

  const now = new Date().toISOString();
  const stateRow = await db
    .prepare(
      `SELECT extra_chapters_json, chapter_additions_json, deleted_chapter_ids_json
       FROM grammar_deck_state WHERE deck_id = ?`
    )
    .bind(deckId)
    .first<{
      extra_chapters_json: string;
      chapter_additions_json: string;
      deleted_chapter_ids_json: string;
    }>();

  const extraChapters = safeJsonParse<Array<Record<string, unknown>>>(
    stateRow?.extra_chapters_json,
    []
  );
  const additions = safeJsonParse<
    Record<
      string,
      { groups?: Array<Record<string, unknown>>; readingSections?: Array<Record<string, unknown>> }
    >
  >(stateRow?.chapter_additions_json, {});
  const deletedChapterIds = safeJsonParse<string[]>(stateRow?.deleted_chapter_ids_json, []);

  const wasInExtra = extraChapters.some((ch) => String(ch.id) === chapterId);
  if (!wasInExtra) {
    return c.json(
      { error: '内置固定章节无法删除，仅支持删除「AI 新增章节」生成的章节' },
      403
    );
  }
  const nextExtra = extraChapters.filter((ch) => String(ch.id) !== chapterId);
  const nextDeletedIds = deletedChapterIds;

  if (chapterId in additions) {
    delete additions[chapterId];
  }

  await db.batch([
    db
      .prepare(
        `INSERT INTO grammar_deck_state
         (deck_id, extra_chapters_json, chapter_additions_json, deleted_chapter_ids_json, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(deck_id) DO UPDATE SET
           extra_chapters_json = excluded.extra_chapters_json,
           chapter_additions_json = excluded.chapter_additions_json,
           deleted_chapter_ids_json = excluded.deleted_chapter_ids_json,
           updated_at = excluded.updated_at`
      )
      .bind(
        deckId,
        JSON.stringify(nextExtra),
        JSON.stringify(additions),
        JSON.stringify(nextDeletedIds),
        now
      ),
    db
      .prepare(`DELETE FROM grammar_group_progress WHERE deck_id = ? AND chapter_id = ?`)
      .bind(deckId, chapterId),
  ]);

  return c.json({ ok: true, deletedChapterId: chapterId });
});

// Pure AI generation endpoint (returns generated groups/chapters without saving a new deck — used for adding chapters, expanding chapters, and multi-batch generation!)
app.post('/api/grammar/generate-batch-ai', async (c) => {
  const db = c.env.DB;
  const body = await c.req.json<{
    topicOrContent?: string;
    templateMode?: 'smart' | 'confusion' | 'reading';
    customPrompt?: string;
    targetCount?: number | 'auto';
    chapterOrderIndex?: number;
    existingContrastSets?: string[];
    existingTitles?: string[];
  }>();

  const settings = await getSettings(db);
  const config: AIRequestConfig = {
    provider: settings.aiProvider,
    baseUrl: settings.aiBaseUrl,
    apiKey: settings.aiApiKey,
    model: settings.aiModel,
  };

  try {
    const gen = await generateGrammarDeckWithAI(
      {
        topicOrContent: body.topicOrContent || '',
        templateMode: body.templateMode || 'smart',
        customPrompt: body.customPrompt,
        targetCount: body.targetCount,
        chapterOrderIndex: body.chapterOrderIndex,
        existingContrastSets: body.existingContrastSets,
        existingTitles: body.existingTitles,
      },
      config,
      c.env
    );
    return c.json({ ok: true, deck: gen.deck, usedProvider: gen.usedProvider });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'AI 生成语法内容失败' }, 400);
  }
});

app.post('/api/grammar/decks', async (c) => {
  const db = c.env.DB;
  const body = await c.req.json<{
    id?: string;
    title: string;
    subtitle?: string;
    description?: string;
    deckType?: 'confusion' | 'reading';
    modeTag?: string;
    category?: string;
    coverTheme?: string;
    chapters: Array<Record<string, unknown>>;
  }>();

  const title = String(body.title || '').trim();
  if (!title || !Array.isArray(body.chapters) || body.chapters.length === 0) {
    return c.json({ error: '请提供有效的专题标题与至少一个章节' }, 400);
  }

  const id = (body.id || `custom-grammar-${Date.now()}`).trim();
  const deckType = body.deckType === 'reading' ? 'reading' : 'confusion';
  const modeTag = body.modeTag || (deckType === 'reading' ? '阅读' : '学习/阅读');
  const category = body.category || (deckType === 'reading' ? '语法阅读' : '易混辨析');
  const coverTheme = body.coverTheme || (deckType === 'reading' ? 'daily-select' : 'custom-ai');

  await db
    .prepare(
      `INSERT INTO custom_grammar_decks
       (id, title, subtitle, description, deck_type, mode_tag, category, cover_theme, chapters_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      title,
      body.subtitle || '',
      body.description || body.subtitle || '',
      deckType,
      modeTag,
      category,
      coverTheme,
      JSON.stringify(body.chapters)
    )
    .run();

  return c.json({
    ok: true,
    deck: {
      id,
      title,
      subtitle: body.subtitle || '',
      description: body.description || body.subtitle || '',
      deckType,
      modeTag,
      category,
      coverTheme,
      isCustom: true,
      chapters: body.chapters,
    },
  });
});

app.post('/api/grammar/generate-ai', async (c) => {
  const db = c.env.DB;
  const body = await c.req.json<{
    topicOrContent?: string;
    templateMode?: 'smart' | 'confusion' | 'reading';
    customPrompt?: string;
    targetCount?: number | 'auto';
  }>();

  const settings = await getSettings(db);
  const config: AIRequestConfig = {
    provider: settings.aiProvider,
    baseUrl: settings.aiBaseUrl,
    apiKey: settings.aiApiKey,
    model: settings.aiModel,
  };

  try {
    const gen = await generateGrammarDeckWithAI(
      {
        topicOrContent: body.topicOrContent || '',
        templateMode: body.templateMode || 'smart',
        customPrompt: body.customPrompt,
        targetCount: body.targetCount,
      },
      config,
      c.env
    );

    const id = `ai-grammar-${Date.now()}`;
    await db
      .prepare(
        `INSERT INTO custom_grammar_decks
         (id, title, subtitle, description, deck_type, mode_tag, category, cover_theme, chapters_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        gen.deck.title,
        gen.deck.subtitle,
        gen.deck.description,
        gen.deck.deckType,
        gen.deck.modeTag,
        gen.deck.category,
        gen.deck.coverTheme,
        JSON.stringify(gen.deck.chapters)
      )
      .run();

    return c.json({
      ok: true,
      deck: { id, ...gen.deck, isCustom: true },
      usedProvider: gen.usedProvider,
    });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'AI 生成语法专题失败' }, 400);
  }
});

app.delete('/api/grammar/decks/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const now = new Date().toISOString();
  const customRow = await db
    .prepare(`SELECT id FROM custom_grammar_decks WHERE id = ?`)
    .bind(id)
    .first<{ id: string }>();

  if (customRow) {
    await db.batch([
      db.prepare(`DELETE FROM grammar_group_progress WHERE deck_id = ?`).bind(id),
      db.prepare(`DELETE FROM grammar_deck_state WHERE deck_id = ?`).bind(id),
      db.prepare(`DELETE FROM custom_grammar_decks WHERE id = ?`).bind(id),
    ]);
  } else {
    // Built-in grammar deck deletion: mark soft-deleted in D1 & clear its progress
    await db.batch([
      db.prepare(`DELETE FROM grammar_group_progress WHERE deck_id = ?`).bind(id),
      db
        .prepare(
          `INSERT INTO grammar_deck_state (deck_id, is_joined, is_deleted, updated_at)
           VALUES (?, 0, 1, ?)
           ON CONFLICT(deck_id) DO UPDATE SET
             is_joined = 0,
             is_deleted = 1,
             updated_at = excluded.updated_at`
        )
        .bind(id, now),
    ]);
  }
  return c.json({ ok: true, deletedId: id });
});

export default app;
