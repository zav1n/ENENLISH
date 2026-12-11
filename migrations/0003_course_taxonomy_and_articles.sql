-- Migration 0003: Dual-tag Course Taxonomy (Content Types vs Room Modes) + English Article Listening/Reading Progress

ALTER TABLE courses ADD COLUMN content_types_json TEXT NOT NULL DEFAULT '["sentence"]';
ALTER TABLE courses ADD COLUMN room_modes_json TEXT NOT NULL DEFAULT '["dictation","blind","shadow","puzzle","speaking"]';

ALTER TABLE custom_grammar_decks ADD COLUMN level TEXT NOT NULL DEFAULT '中级';
ALTER TABLE custom_grammar_decks ADD COLUMN content_types_json TEXT NOT NULL DEFAULT '["word"]';
ALTER TABLE custom_grammar_decks ADD COLUMN room_modes_json TEXT NOT NULL DEFAULT '["fill","read"]';

ALTER TABLE study_logs ADD COLUMN listening_seconds INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS article_course_state (
  course_id TEXT PRIMARY KEY,
  is_joined INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT,
  last_practiced_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS article_unit_progress (
  course_id TEXT NOT NULL,
  article_id TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  listen_count INTEGER NOT NULL DEFAULT 0,
  quiz_score INTEGER,
  quiz_total INTEGER NOT NULL DEFAULT 5,
  answers_json TEXT NOT NULL DEFAULT '[]',
  last_sentence_idx INTEGER NOT NULL DEFAULT 0,
  study_seconds INTEGER NOT NULL DEFAULT 0,
  last_practiced_at TEXT,
  PRIMARY KEY (course_id, article_id)
);
CREATE INDEX IF NOT EXISTS idx_aup_course ON article_unit_progress(course_id);

CREATE TABLE IF NOT EXISTS custom_article_courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  description TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT '我的自建',
  level TEXT NOT NULL DEFAULT '中级',
  cover_theme TEXT NOT NULL DEFAULT 'article-teal',
  content_types_json TEXT NOT NULL DEFAULT '["article"]',
  room_modes_json TEXT NOT NULL DEFAULT '["listen","read"]',
  articles_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
