-- Migration 0005: AI-generated extra chapters for article & speaking-chat courses

ALTER TABLE article_course_state ADD COLUMN extra_articles_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE speaking_chat_course_state ADD COLUMN extra_chapters_json TEXT NOT NULL DEFAULT '[]';
