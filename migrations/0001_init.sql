-- JuYou English D1 Schema (SQLite)

CREATE TABLE IF NOT EXISTS courses (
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
);

CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL,
  order_index INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons(course_id, order_index);

CREATE TABLE IF NOT EXISTS sentences (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  order_index INTEGER NOT NULL,
  original_text TEXT NOT NULL,
  translation_cn TEXT NOT NULL,
  fragments_json TEXT NOT NULL,
  word_analysis_json TEXT NOT NULL,
  phonetics_json TEXT NOT NULL,
  grammar_notes_json TEXT NOT NULL,
  FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sentences_lesson ON sentences(lesson_id, order_index);
CREATE INDEX IF NOT EXISTS idx_sentences_course ON sentences(course_id);

CREATE TABLE IF NOT EXISTS sentence_progress (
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
  next_review_at TEXT,
  FOREIGN KEY (sentence_id) REFERENCES sentences(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_progress_course ON sentence_progress(course_id);
CREATE INDEX IF NOT EXISTS idx_progress_mistake ON sentence_progress(is_mistake, is_favorite);

CREATE TABLE IF NOT EXISTS vocab_items (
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
);

CREATE INDEX IF NOT EXISTS idx_vocab_book ON vocab_items(book_id);
CREATE INDEX IF NOT EXISTS idx_vocab_word ON vocab_items(word);

CREATE TABLE IF NOT EXISTS study_logs (
  study_date TEXT PRIMARY KEY,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  sentences_practiced INTEGER NOT NULL DEFAULT 0,
  mistakes_made INTEGER NOT NULL DEFAULT 0,
  courses_practiced_json TEXT NOT NULL DEFAULT '[]',
  words_new INTEGER NOT NULL DEFAULT 0,
  words_reviewed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS vocab_plans (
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
);

CREATE TABLE IF NOT EXISTS vocab_word_progress (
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
);

CREATE INDEX IF NOT EXISTS idx_vwp_plan_date ON vocab_word_progress(plan_id, first_learned_date);
CREATE INDEX IF NOT EXISTS idx_vwp_plan_review ON vocab_word_progress(plan_id, next_review_at);

CREATE TABLE IF NOT EXISTS vocab_sessions (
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
);

CREATE INDEX IF NOT EXISTS idx_vs_date ON vocab_sessions(study_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
