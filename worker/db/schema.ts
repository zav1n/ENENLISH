import { DEFAULT_SETTINGS, type AppSettingsData, type SeedCourse, type SeedSentence } from '../types';
import { compileCuratedSentence, getBulkSentencesForLesson } from './curriculumBulk';
import { LEVEL_SENTENCE_OVERRIDES } from './levelSentenceOverrides';
import { SEED_COURSES, SEED_VOCAB_ITEMS } from './seedData';
import { EXTRA_COURSES, EXTRA_LESSONS_BY_COURSE, EXTRA_VOCAB_ITEMS } from './seedExtra';

const CURRENT_SEED_VERSION = 'v5-accurate-syntax';

function applyLevelOverride(s: SeedSentence): SeedSentence {
  const ov = LEVEL_SENTENCE_OVERRIDES[s.id];
  if (!ov) return s;
  return compileCuratedSentence(s.id, ov[0], ov[1], ov[2]);
}

let cachedSeedLessonIds: Set<string> | null = null;

export function getAllSeedLessonIds(): Set<string> {
  if (cachedSeedLessonIds) return cachedSeedLessonIds;
  const ids = new Set<string>();
  for (const course of SEED_COURSES) {
    for (const lesson of course.lessons) ids.add(lesson.id);
    const extraLessons = EXTRA_LESSONS_BY_COURSE[course.id];
    if (extraLessons) {
      for (const lesson of extraLessons) ids.add(lesson.id);
    }
  }
  for (const course of EXTRA_COURSES) {
    for (const lesson of course.lessons) ids.add(lesson.id);
  }
  cachedSeedLessonIds = ids;
  return ids;
}

function getAllSeedCourses(): SeedCourse[] {
  const mergedBase = SEED_COURSES.map((course) => {
    const extraLessons = EXTRA_LESSONS_BY_COURSE[course.id];
    const combinedLessons = extraLessons ? [...course.lessons, ...extraLessons] : course.lessons;
    return {
      ...course,
      lessons: combinedLessons.map((lesson) => ({
        ...lesson,
        sentences: [...lesson.sentences, ...getBulkSentencesForLesson(lesson.id)].map(applyLevelOverride),
      })),
    };
  });
  const mergedExtra = EXTRA_COURSES.map((course) => ({
    ...course,
    lessons: course.lessons.map((lesson) => ({
      ...lesson,
      sentences: [...lesson.sentences, ...getBulkSentencesForLesson(lesson.id)].map(applyLevelOverride),
    })),
  }));
  return [...mergedBase, ...mergedExtra];
}

const INIT_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    subtitle TEXT DEFAULT '',
    description TEXT DEFAULT '',
    category TEXT NOT NULL,
    level TEXT NOT NULL,
    cover_theme TEXT NOT NULL DEFAULT 'morning-996',
    is_joined INTEGER NOT NULL DEFAULT 0,
    is_custom INTEGER NOT NULL DEFAULT 0,
    learner_count INTEGER NOT NULL DEFAULT 1024,
    joined_at TEXT,
    last_practiced_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS lessons (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    order_index INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    is_custom INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons(course_id, order_index)`,
  `CREATE TABLE IF NOT EXISTS sentences (
    id TEXT PRIMARY KEY,
    lesson_id TEXT NOT NULL,
    course_id TEXT NOT NULL,
    order_index INTEGER NOT NULL,
    original_text TEXT NOT NULL,
    translation_cn TEXT NOT NULL,
    fragments_json TEXT NOT NULL,
    word_analysis_json TEXT NOT NULL,
    phonetics_json TEXT NOT NULL,
    grammar_notes_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sentences_lesson ON sentences(lesson_id, order_index)`,
  `CREATE INDEX IF NOT EXISTS idx_sentences_course ON sentences(course_id)`,
  `CREATE TABLE IF NOT EXISTS sentence_progress (
    sentence_id TEXT PRIMARY KEY,
    lesson_id TEXT NOT NULL,
    course_id TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    practice_count INTEGER NOT NULL DEFAULT 0,
    mistake_count INTEGER NOT NULL DEFAULT 0,
    is_mistake INTEGER NOT NULL DEFAULT 0,
    is_mastered INTEGER NOT NULL DEFAULT 0,
    is_favorite INTEGER NOT NULL DEFAULT 0,
    best_speaking_score INTEGER NOT NULL DEFAULT 0,
    last_practiced_at TEXT,
    next_review_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_progress_course ON sentence_progress(course_id)`,
  `CREATE INDEX IF NOT EXISTS idx_progress_mistake ON sentence_progress(is_mistake, is_favorite)`,
  `CREATE TABLE IF NOT EXISTS vocab_items (
    id TEXT PRIMARY KEY,
    word TEXT NOT NULL,
    book_id TEXT NOT NULL,
    ipa_us TEXT DEFAULT '',
    ipa_uk TEXT DEFAULT '',
    pos TEXT DEFAULT '',
    meaning_cn TEXT NOT NULL,
    example_en TEXT DEFAULT '',
    example_cn TEXT DEFAULT '',
    source_sentence_id TEXT,
    is_favorite INTEGER NOT NULL DEFAULT 0,
    mastery_level INTEGER NOT NULL DEFAULT 0,
    mistake_count INTEGER NOT NULL DEFAULT 0,
    last_reviewed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_vocab_book ON vocab_items(book_id)`,
  `CREATE INDEX IF NOT EXISTS idx_vocab_word ON vocab_items(word)`,
  `CREATE TABLE IF NOT EXISTS study_logs (
    study_date TEXT PRIMARY KEY,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    sentences_practiced INTEGER NOT NULL DEFAULT 0,
    mistakes_made INTEGER NOT NULL DEFAULT 0,
    courses_practiced_json TEXT NOT NULL DEFAULT '[]',
    words_new INTEGER NOT NULL DEFAULT 0,
    words_reviewed INTEGER NOT NULL DEFAULT 0,
    grammar_groups INTEGER NOT NULL DEFAULT 0,
    reading_seconds INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS vocab_plans (
    id TEXT PRIMARY KEY,
    book_id TEXT NOT NULL UNIQUE,
    book_title TEXT NOT NULL,
    category TEXT NOT NULL,
    cover_theme TEXT NOT NULL DEFAULT 'blue',
    total_words INTEGER NOT NULL DEFAULT 0,
    daily_goal INTEGER NOT NULL DEFAULT 15,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_studied_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS vocab_word_progress (
    plan_id TEXT NOT NULL,
    word TEXT NOT NULL,
    mastery_level INTEGER NOT NULL DEFAULT 1,
    correct_count INTEGER NOT NULL DEFAULT 0,
    wrong_count INTEGER NOT NULL DEFAULT 0,
    is_mastered INTEGER NOT NULL DEFAULT 0,
    is_ignored INTEGER NOT NULL DEFAULT 0,
    first_learned_date TEXT NOT NULL,
    last_reviewed_date TEXT NOT NULL,
    last_reviewed_at TEXT NOT NULL,
    next_review_at TEXT,
    PRIMARY KEY (plan_id, word)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_vwp_plan_date ON vocab_word_progress(plan_id, first_learned_date)`,
  `CREATE INDEX IF NOT EXISTS idx_vwp_plan_review ON vocab_word_progress(plan_id, next_review_at)`,
  `CREATE TABLE IF NOT EXISTS vocab_sessions (
    id TEXT PRIMARY KEY,
    plan_id TEXT NOT NULL,
    book_id TEXT NOT NULL,
    book_title TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'follow',
    phase TEXT NOT NULL DEFAULT 'new',
    words_studied INTEGER NOT NULL DEFAULT 0,
    correct_count INTEGER NOT NULL DEFAULT 0,
    wrong_count INTEGER NOT NULL DEFAULT 0,
    accuracy INTEGER NOT NULL DEFAULT 100,
    max_combo INTEGER NOT NULL DEFAULT 0,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    study_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_vs_date ON vocab_sessions(study_date DESC, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS grammar_group_progress (
    deck_id TEXT NOT NULL,
    chapter_id TEXT NOT NULL,
    group_id TEXT NOT NULL,
    completed_sentences_json TEXT NOT NULL DEFAULT '[]',
    is_completed INTEGER NOT NULL DEFAULT 0,
    completed_count INTEGER NOT NULL DEFAULT 0,
    mistake_count INTEGER NOT NULL DEFAULT 0,
    last_practiced_at TEXT,
    PRIMARY KEY (deck_id, group_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ggp_deck_chapter ON grammar_group_progress(deck_id, chapter_id)`,
  `CREATE TABLE IF NOT EXISTS custom_grammar_decks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    subtitle TEXT DEFAULT '',
    description TEXT DEFAULT '',
    deck_type TEXT NOT NULL DEFAULT 'confusion',
    mode_tag TEXT NOT NULL DEFAULT '学习/阅读',
    category TEXT NOT NULL DEFAULT 'AI 自建',
    cover_theme TEXT NOT NULL DEFAULT 'custom-ai',
    chapters_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS grammar_deck_state (
    deck_id TEXT PRIMARY KEY,
    is_joined INTEGER NOT NULL DEFAULT 0,
    is_deleted INTEGER NOT NULL DEFAULT 0,
    joined_at TEXT,
    extra_chapters_json TEXT NOT NULL DEFAULT '[]',
    chapter_additions_json TEXT NOT NULL DEFAULT '{}',
    deleted_chapter_ids_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
];

let initialized = false;
let initPromise: Promise<void> | null = null;

export async function ensureDatabaseInitialized(db: D1Database): Promise<void> {
  if (initialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await db.batch(INIT_STATEMENTS.map((sql) => db.prepare(sql)));

    // Safe idempotent column upgrades for existing local/remote D1 databases
    for (const alterSql of [
      `ALTER TABLE study_logs ADD COLUMN words_new INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE study_logs ADD COLUMN words_reviewed INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE study_logs ADD COLUMN grammar_groups INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE study_logs ADD COLUMN reading_seconds INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE vocab_word_progress ADD COLUMN is_ignored INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE grammar_deck_state ADD COLUMN deleted_chapter_ids_json TEXT NOT NULL DEFAULT '[]'`,
      `ALTER TABLE lessons ADD COLUMN is_custom INTEGER NOT NULL DEFAULT 0`,
    ]) {
      try {
        await db.prepare(alterSql).run();
      } catch {
        // Column already exists
      }
    }

    const versionRow = await db
      .prepare(`SELECT value FROM app_settings WHERE key = 'seed_version'`)
      .first<{ value: string }>();

    if (!versionRow || versionRow.value !== CURRENT_SEED_VERSION) {
      const now = new Date().toISOString();
      const stmts: D1PreparedStatement[] = [];
      const allCourses = getAllSeedCourses();
      const allVocab = [...SEED_VOCAB_ITEMS, ...EXTRA_VOCAB_ITEMS];

      for (const course of allCourses) {
        stmts.push(
          db
            .prepare(
              `INSERT OR IGNORE INTO courses
              (id, title, subtitle, description, category, level, cover_theme, is_joined, is_custom, learner_count, joined_at, last_practiced_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
            )
            .bind(
              course.id,
              course.title,
              course.subtitle,
              course.description,
              course.category,
              course.level,
              course.coverTheme,
              course.isJoined ? 1 : 0,
              course.learnerCount,
              course.isJoined ? now : null,
              course.id === 'course-daily-996' ? now : null
            )
        );

        course.lessons.forEach((lesson, lIdx) => {
          stmts.push(
            db
              .prepare(
                `INSERT OR IGNORE INTO lessons (id, course_id, order_index, title, description)
                 VALUES (?, ?, ?, ?, ?)`
              )
              .bind(lesson.id, course.id, lIdx + 1, lesson.title, lesson.description)
          );

          lesson.sentences.forEach((sentence, sIdx) => {
            stmts.push(
              db
                .prepare(
                  `INSERT INTO sentences
                  (id, lesson_id, course_id, order_index, original_text, translation_cn, fragments_json, word_analysis_json, phonetics_json, grammar_notes_json)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                  ON CONFLICT(id) DO UPDATE SET
                    original_text = excluded.original_text,
                    translation_cn = excluded.translation_cn,
                    fragments_json = excluded.fragments_json,
                    word_analysis_json = excluded.word_analysis_json,
                    phonetics_json = excluded.phonetics_json,
                    grammar_notes_json = excluded.grammar_notes_json`
                )
                .bind(
                  sentence.id,
                  lesson.id,
                  course.id,
                  sIdx + 1,
                  sentence.originalText,
                  sentence.translationCN,
                  JSON.stringify(sentence.fragments),
                  JSON.stringify(sentence.wordAnalysis),
                  JSON.stringify(sentence.phonetics),
                  JSON.stringify(sentence.grammarNotes)
                )
            );
          });
        });
      }

      for (const vocab of allVocab) {
        stmts.push(
          db
            .prepare(
              `INSERT OR IGNORE INTO vocab_items
              (id, word, book_id, ipa_us, ipa_uk, pos, meaning_cn, example_en, example_cn)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              vocab.id,
              vocab.word,
              vocab.bookId,
              vocab.ipaUs,
              vocab.ipaUk,
              vocab.pos,
              vocab.meaningCn,
              vocab.exampleEn,
              vocab.exampleCn
            )
        );
      }

      stmts.push(
        db
          .prepare(`INSERT OR IGNORE INTO app_settings (key, value) VALUES ('user_settings', ?)`)
          .bind(JSON.stringify(DEFAULT_SETTINGS))
      );

      stmts.push(
        db
          .prepare(
            `INSERT INTO app_settings (key, value) VALUES ('seed_version', ?)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value`
          )
          .bind(CURRENT_SEED_VERSION)
      );

      const CHUNK = 40;
      for (let i = 0; i < stmts.length; i += CHUNK) {
        await db.batch(stmts.slice(i, i + CHUNK));
      }
    }

    initialized = true;
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

export async function getSettings(db: D1Database): Promise<AppSettingsData> {
  const row = await db
    .prepare(`SELECT value FROM app_settings WHERE key = 'user_settings'`)
    .first<{ value: string }>();
  if (!row) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(row.value) as Partial<AppSettingsData>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      shortcuts: {
        ...DEFAULT_SETTINGS.shortcuts,
        ...(parsed.shortcuts ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(db: D1Database, patch: Partial<AppSettingsData>): Promise<AppSettingsData> {
  const current = await getSettings(db);
  const merged: AppSettingsData = {
    ...current,
    ...patch,
    shortcuts: {
      ...current.shortcuts,
      ...(patch.shortcuts ?? {}),
    },
  };
  await db
    .prepare(
      `INSERT INTO app_settings (key, value) VALUES ('user_settings', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    )
    .bind(JSON.stringify(merged))
    .run();
  return merged;
}
