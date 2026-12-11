#!/usr/bin/env node
/**
 * One-Time Safe Local -> Remote Cloudflare D1 Learning Progress Migration
 *
 * - Reads your local Miniflare SQLite DB (.wrangler/state/v3/d1/...)
 * - Exports all learning logs, course progress, vocab plans, grammar & article progress,
 *   speaking chat sessions/mistakes, custom courses/lessons, and UI/voice settings
 * - STRICTLY STRIPS 100% of API keys & tokens from `app_settings` before exporting
 * - Verifies with hard regex secret audit that ZERO secrets exist in generated SQL
 *
 * Usage:
 *   node scripts/migrate-local-progress-to-remote.mjs            # Safe --dry-run (default)
 *   node scripts/migrate-local-progress-to-remote.mjs --apply    # Execute against remote enenlish-db
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const DEFAULT_OUT_SQL = '/tmp/enenlish-progress-migration.sql';
const SECRET_LEAK_REGEX =
  /gsk_[A-Za-z0-9]{10,}|AIza[A-Za-z0-9_-]{20,}|AQ\.[A-Za-z0-9._-]{20,}|sk-[A-Za-z0-9_-]{16,}|enc:v1:[A-Za-z0-9+/=]{12,}/i;

function parseArgs(argv) {
  return {
    apply: argv.includes('--apply'),
    dbPath: (() => {
      const idx = argv.indexOf('--db');
      return idx >= 0 && argv[idx + 1] ? argv[idx + 1] : '';
    })(),
    dbName: (() => {
      const idx = argv.indexOf('--db-name');
      return idx >= 0 && argv[idx + 1] ? argv[idx + 1] : 'enenlish-db';
    })(),
  };
}

function findLocalSqliteDb(cwd, explicitPath) {
  if (explicitPath) {
    const resolved = path.resolve(cwd, explicitPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`指定的 SQLite 文件不存在: ${resolved}`);
    }
    return resolved;
  }
  const d1Dir = path.join(cwd, '.wrangler', 'state', 'v3', 'd1', 'miniflare-D1DatabaseObject');
  if (!fs.existsSync(d1Dir)) {
    throw new Error(`未找到本地 D1 目录: ${d1Dir}（请先本地启动过一次 npm run dev）`);
  }
  const candidates = fs
    .readdirSync(d1Dir)
    .filter((f) => f.endsWith('.sqlite'))
    .map((f) => {
      const full = path.join(d1Dir, f);
      return { full, size: fs.statSync(full).size };
    })
    .filter((item) => item.size > 0)
    .sort((a, b) => b.size - a.size);
  if (candidates.length === 0) {
    throw new Error(`在 ${d1Dir} 下未找到非空 SQLite 数据库`);
  }
  return candidates[0].full;
}

function queryJson(dbPath, sql) {
  try {
    const out = execFileSync('sqlite3', ['-json', dbPath, sql], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    if (!out) return [];
    const parsed = JSON.parse(out);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('no such table')) return [];
    throw err;
  }
}

function sqlVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '0';
  if (typeof v === 'boolean') return v ? '1' : '0';
  return `'${String(v).replace(/'/g, "''")}'`;
}

function buildInsertOrReplace(table, rows) {
  if (!rows.length) return [];
  const cols = Object.keys(rows[0]);
  const colList = cols.map((c) => `"${c}"`).join(', ');
  return rows.map(
    (row) =>
      `INSERT OR REPLACE INTO "${table}" (${colList}) VALUES (${cols
        .map((c) => sqlVal(row[c]))
        .join(', ')});`
  );
}

function sanitizeUserSettings(rawJson) {
  const parsed = JSON.parse(rawJson);
  let strippedCount = 0;

  const stripField = (obj, field) => {
    if (obj && typeof obj[field] === 'string' && obj[field].trim()) {
      obj[field] = '';
      strippedCount += 1;
    }
  };

  stripField(parsed, 'aiApiKey');
  stripField(parsed, 'openaiTtsKey');
  stripField(parsed, 'azureSpeechKey');
  stripField(parsed, 'enenRemoteTtsToken');

  if (parsed.aiProviderConfigs && typeof parsed.aiProviderConfigs === 'object') {
    for (const cred of Object.values(parsed.aiProviderConfigs)) {
      if (cred && typeof cred === 'object') {
        stripField(cred, 'apiKey');
      }
    }
  }
  delete parsed.secretMeta;

  return { sanitizedJson: JSON.stringify(parsed), strippedCount };
}

function createSqliteSnapshot(srcDbPath) {
  const snapDir = fs.mkdtempSync(path.join(os.tmpdir(), 'enenlish-db-snap-'));
  fs.chmodSync(snapDir, 0o700);
  const snapPath = path.join(snapDir, 'local.sqlite');
  fs.copyFileSync(srcDbPath, snapPath);
  for (const suffix of ['-wal', '-shm']) {
    if (fs.existsSync(srcDbPath + suffix)) {
      fs.copyFileSync(srcDbPath + suffix, snapPath + suffix);
    }
  }
  return {
    snapPath,
    cleanup: () => fs.rmSync(snapDir, { recursive: true, force: true }),
  };
}

function main() {
  const cwd = process.cwd();
  const opts = parseArgs(process.argv.slice(2));
  const rawDbPath = findLocalSqliteDb(cwd, opts.dbPath);
  const snap = createSqliteSnapshot(rawDbPath);

  try {
    runMigration(cwd, opts, rawDbPath, snap.snapPath);
  } finally {
    snap.cleanup();
  }
}

function runMigration(cwd, opts, rawDbPath, dbPath) {
  console.log('');
  console.log('==============================================================');
  console.log(`  ENENLISH 本地学习进度安全迁移 (${opts.apply ? '正式导入 REMOTE' : 'DRY-RUN 演练预览'})`);
  console.log('==============================================================');
  console.log(`  本地数据库 : ${path.relative(cwd, rawDbPath)}`);

  const statements = [];
  const summary = [];

  // 1. Custom courses, custom lessons & their sentences
  const customCourses = queryJson(dbPath, `SELECT * FROM courses WHERE is_custom = 1;`);
  const customLessons = queryJson(dbPath, `SELECT * FROM lessons WHERE is_custom = 1;`);
  const customSentences = queryJson(
    dbPath,
    `SELECT * FROM sentences WHERE lesson_id IN (SELECT id FROM lessons WHERE is_custom = 1);`
  );
  if (customCourses.length) {
    statements.push(...buildInsertOrReplace('courses', customCourses));
    summary.push(['自建课程 (courses)', customCourses.length]);
  }
  if (customLessons.length) {
    statements.push(...buildInsertOrReplace('lessons', customLessons));
    summary.push(['自定义/AI 章节 (lessons)', customLessons.length]);
  }
  if (customSentences.length) {
    statements.push(...buildInsertOrReplace('sentences', customSentences));
    summary.push(['自定义句子 (sentences)', customSentences.length]);
  }

  // 2. Built-in courses joined/practiced state updates (safe UPDATE preserves seed metadata)
  const courseStates = queryJson(
    dbPath,
    `SELECT id, is_joined, study_seconds, joined_at, last_practiced_at
     FROM courses WHERE is_custom = 0 AND (is_joined = 1 OR study_seconds > 0 OR last_practiced_at IS NOT NULL);`
  );
  for (const row of courseStates) {
    statements.push(
      `UPDATE "courses" SET "is_joined" = ${sqlVal(row.is_joined)}, "study_seconds" = ${sqlVal(
        row.study_seconds
      )}, "joined_at" = ${sqlVal(row.joined_at)}, "last_practiced_at" = ${sqlVal(
        row.last_practiced_at
      )} WHERE "id" = ${sqlVal(row.id)};`
    );
  }
  if (courseStates.length) {
    summary.push(['已加入内置课程状态 (courses)', courseStates.length]);
  }

  // 3. All user learning progress tables
  const fullTables = [
    ['sentence_progress', '句子学习与错题进度'],
    ['study_logs', '每日学习趋势与日历日志'],
    ['vocab_plans', '背单词计划'],
    ['vocab_word_progress', '单词掌握与 SM-2 进度'],
    ['vocab_sessions', '背单词会话记录'],
    ['grammar_group_progress', '语法辨析进度'],
    ['custom_grammar_decks', '自建/AI 语法课程'],
    ['grammar_deck_state', '语法课程加入与状态'],
    ['article_course_state', '精听文章加入与 AI 扩充文章'],
    ['article_unit_progress', '精听文章阅读/听力/测验进度'],
    ['custom_article_courses', '自建文章课程'],
    ['speaking_chat_course_state', '口语对话加入与 AI 扩充话题'],
    ['speaking_chat_sessions', '口语对话完整存档'],
    ['speaking_chat_mistakes', '口语对话错题本'],
  ];

  for (const [table, label] of fullTables) {
    const rows = queryJson(dbPath, `SELECT * FROM "${table}";`);
    if (rows.length) {
      statements.push(...buildInsertOrReplace(table, rows));
      summary.push([`${label} (${table})`, rows.length]);
    }
  }

  // 4. User-saved or studied vocab_items (skip untouched seed vocab)
  const userVocab = queryJson(
    dbPath,
    `SELECT * FROM vocab_items WHERE book_id = 'my-vocab' OR is_favorite = 1 OR mastery_level > 0 OR mistake_count > 0;`
  );
  if (userVocab.length) {
    statements.push(...buildInsertOrReplace('vocab_items', userVocab));
    summary.push(['生词本与已学词汇 (vocab_items)', userVocab.length]);
  }

  // 5. Sanitized user_settings (100% API Key & Token Stripped!)
  const settingsRows = queryJson(
    dbPath,
    `SELECT key, value FROM app_settings WHERE key = 'user_settings' LIMIT 1;`
  );
  let totalStrippedKeys = 0;
  if (settingsRows.length > 0 && settingsRows[0].value) {
    const { sanitizedJson, strippedCount } = sanitizeUserSettings(settingsRows[0].value);
    totalStrippedKeys = strippedCount;
    statements.push(
      `INSERT OR REPLACE INTO "app_settings" ("key", "value") VALUES ('user_settings', ${sqlVal(
        sanitizedJson
      )});`
    );
    summary.push(['偏好与声源设置（已彻底剥离全部密钥）', 1]);
  }

  const sqlContent = statements.join('\n') + '\n';

  // Hard Secret Audit BEFORE writing file
  if (SECRET_LEAK_REGEX.test(sqlContent)) {
    console.error('❌ [安全熔断] 导出的 SQL 中仍检测到疑似密钥特征，已强制中止！');
    process.exit(2);
  }

  console.log('  导出明细：');
  for (const [label, count] of summary) {
    console.log(`    - ${label}: ${count} 条`);
  }
  console.log(`  密钥脱敏   : 已彻底清除 ${totalStrippedKeys} 个敏感 API Key / Token 字段 ✅`);
  console.log(`  安全复检   : 正则复扫 0 条密钥残留 ✅`);
  console.log(`  SQL 语句数 : ${statements.length} 条`);

  fs.writeFileSync(DEFAULT_OUT_SQL, sqlContent, { mode: 0o600 });

  if (!opts.apply) {
    console.log('');
    console.log(`  ✅ Dry-run 完成！预览 SQL 已写入: ${DEFAULT_OUT_SQL}`);
    console.log('     确认无误后执行正式导入：');
    console.log('     npm run db:migrate:progress -- --apply');
    console.log('==============================================================\n');
    return;
  }

  const wranglerPath = path.join(cwd, 'wrangler.jsonc');
  if (fs.existsSync(wranglerPath) && fs.readFileSync(wranglerPath, 'utf8').includes('00000000-0000-0000-0000-000000000000')) {
    fs.rmSync(DEFAULT_OUT_SQL, { force: true });
    console.error('❌ wrangler.jsonc 中的 D1 database_id 仍是占位符，请先创建并填写远程 D1 ID！');
    process.exit(1);
  }

  console.log('');
  console.log(`  🚀 正在导入到远程 Cloudflare D1 (${opts.dbName})...`);
  try {
    execFileSync(
      'npx',
      ['wrangler', 'd1', 'execute', opts.dbName, '--remote', '--yes', '--file', DEFAULT_OUT_SQL],
      { stdio: 'inherit', cwd }
    );
    console.log('  🎉 线上 D1 学习进度迁移成功！（请登录线上界面重新填入你的 AI Key，保存后将自动 AES-256 加密落库）');
  } finally {
    fs.rmSync(DEFAULT_OUT_SQL, { force: true });
    console.log('  🧹 已自动清理临时 SQL 文件。');
    console.log('==============================================================\n');
  }
}

main();
