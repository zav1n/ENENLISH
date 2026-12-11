-- Migration 0004: Speaking Chat Room (口语对话) courses, saved sessions & mistakes

CREATE TABLE IF NOT EXISTS speaking_chat_course_state (
  course_id TEXT PRIMARY KEY,
  is_joined INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT,
  last_practiced_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS speaking_chat_sessions (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL,
  course_title TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT '初级',
  partner_name TEXT NOT NULL DEFAULT 'Alex',
  phrases_json TEXT NOT NULL DEFAULT '[]',
  matched_phrases_json TEXT NOT NULL DEFAULT '[]',
  messages_json TEXT NOT NULL,
  summary_json TEXT NOT NULL,
  user_turns_count INTEGER NOT NULL DEFAULT 0,
  clear_turns_count INTEGER NOT NULL DEFAULT 0,
  correction_count INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  used_ai_label TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_scs_created ON speaking_chat_sessions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_scs_course ON speaking_chat_sessions(course_id, chapter_id);

CREATE TABLE IF NOT EXISTS speaking_chat_mistakes (
  id TEXT PRIMARY KEY,
  session_id TEXT DEFAULT '',
  course_id TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  user_text TEXT NOT NULL,
  natural_text TEXT NOT NULL,
  natural_cn TEXT DEFAULT '',
  corrections_json TEXT NOT NULL DEFAULT '[]',
  is_mastered INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_scm_created ON speaking_chat_mistakes(created_at DESC);
