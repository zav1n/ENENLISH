-- Sync schema additions & performance indexes for remote D1 deployments
CREATE TABLE IF NOT EXISTS grammar_group_progress (
  deck_id TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  completed_sentences_json TEXT NOT NULL DEFAULT '[]',
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_count INTEGER NOT NULL DEFAULT 0,
  mistake_count INTEGER NOT NULL DEFAULT 0,
  mastery_level INTEGER NOT NULL DEFAULT 0,
  last_practiced_at TEXT,
  next_review_at TEXT,
  PRIMARY KEY (deck_id, group_id)
);

CREATE TABLE IF NOT EXISTS custom_grammar_decks (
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
);

CREATE TABLE IF NOT EXISTS grammar_deck_state (
  deck_id TEXT PRIMARY KEY,
  is_joined INTEGER NOT NULL DEFAULT 0,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT,
  extra_chapters_json TEXT NOT NULL DEFAULT '[]',
  chapter_additions_json TEXT NOT NULL DEFAULT '{}',
  deleted_chapter_ids_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ggp_deck_chapter ON grammar_group_progress(deck_id, chapter_id);
CREATE INDEX IF NOT EXISTS idx_progress_lesson_completed ON sentence_progress(lesson_id, completed);
CREATE INDEX IF NOT EXISTS idx_courses_joined_practiced ON courses(is_joined, last_practiced_at);
CREATE INDEX IF NOT EXISTS idx_vocab_word_lower ON vocab_items(LOWER(word));
CREATE INDEX IF NOT EXISTS idx_vocab_favorite ON vocab_items(is_favorite, book_id);
CREATE INDEX IF NOT EXISTS idx_vs_created ON vocab_sessions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_vs_plan ON vocab_sessions(plan_id);
