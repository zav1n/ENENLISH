#!/usr/bin/env node
/**
 * Cloudflare R2 9.5 GB Hard-Fuse Quota Gate for ENENLISH
 *
 * Reserves 0.5 GB safety buffer under Cloudflare R2's 10 GB/month free storage tier.
 * Exits with code 2 (HARD BLOCK) if current + pending bytes exceed 9.5 GB.
 *
 * Usage:
 *   node scripts/check-r2-quota.mjs
 *   node scripts/check-r2-quota.mjs --pending-dir ./some-audio-folder
 *   node scripts/check-r2-quota.mjs --pending-bytes 104857600
 *   CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... node scripts/check-r2-quota.mjs
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const FREE_TIER_BYTES = 10 * 1024 * 1024 * 1024; // 10.00 GB
const SAFETY_BUFFER_BYTES = Math.floor(0.5 * 1024 * 1024 * 1024); // 0.50 GB
const MAX_SAFE_BYTES = FREE_TIER_BYTES - SAFETY_BUFFER_BYTES; // 9.50 GB

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx >= 2 ? 2 : 0)} ${units[idx]}`;
}

function parseArgs(argv) {
  const opts = {
    bucket: '',
    pendingDir: '',
    pendingBytes: 0,
    strictRemote: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--bucket' && argv[i + 1]) {
      opts.bucket = argv[++i];
    } else if (a === '--pending-dir' && argv[i + 1]) {
      opts.pendingDir = argv[++i];
    } else if (a === '--pending-bytes' && argv[i + 1]) {
      opts.pendingBytes = Number(argv[++i]) || 0;
    } else if (a === '--strict-remote') {
      opts.strictRemote = true;
    }
  }
  return opts;
}

function readBucketNameFromWrangler(cwd) {
  const p = path.join(cwd, 'wrangler.jsonc');
  if (!fs.existsSync(p)) return 'enenlish-tts';
  const raw = fs.readFileSync(p, 'utf8');
  const m = raw.match(/"bucket_name"\s*:\s*"([^"]+)"/);
  return m ? m[1] : 'enenlish-tts';
}

function sumDirectoryBytes(dirPath) {
  if (!dirPath || !fs.existsSync(dirPath)) return { bytes: 0, files: 0 };
  let bytes = 0;
  let files = 0;
  const stack = [dirPath];
  while (stack.length > 0) {
    const cur = stack.pop();
    const stat = fs.statSync(cur);
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(cur)) {
        stack.push(path.join(cur, entry));
      }
    } else if (stat.isFile()) {
      bytes += stat.size;
      files += 1;
    }
  }
  return { bytes, files };
}

function readLocalTrackedR2Usage(cwd) {
  const d1Dir = path.join(cwd, '.wrangler', 'state', 'v3', 'd1', 'miniflare-D1DatabaseObject');
  if (!fs.existsSync(d1Dir)) return null;
  const files = fs
    .readdirSync(d1Dir)
    .filter((f) => f.endsWith('.sqlite'))
    .map((f) => ({ p: path.join(d1Dir, f), sz: fs.statSync(path.join(d1Dir, f)).size }))
    .sort((a, b) => b.sz - a.sz);
  if (files.length === 0) return null;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'enenlish-r2-snap-'));
  try {
    const snapDb = path.join(tmpDir, 'db.sqlite');
    fs.copyFileSync(files[0].p, snapDb);
    for (const suffix of ['-wal', '-shm']) {
      if (fs.existsSync(files[0].p + suffix)) {
        fs.copyFileSync(files[0].p + suffix, snapDb + suffix);
      }
    }
    const out = execFileSync(
      'sqlite3',
      ['-json', snapDb, `SELECT value FROM app_settings WHERE key = 'r2_tts_usage' LIMIT 1;`],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (!out) return null;
    const rows = JSON.parse(out);
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const parsed = JSON.parse(rows[0].value);
    return {
      bytes: Number(parsed.totalBytes) || 0,
      objects: Number(parsed.objectCount) || 0,
    };
  } catch {
    return null;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function fetchRemoteR2Usage(accountId, apiToken, bucket) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    accountId
  )}/r2/buckets/${encodeURIComponent(bucket)}/usage`;
  const resp = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (!resp.ok) {
    const body = await resp.text().catch(() => '');
    throw new Error(`Cloudflare R2 Usage API HTTP ${resp.status}: ${body.slice(0, 160)}`);
  }
  const json = await resp.json();
  if (!json.success || !json.result) {
    throw new Error(`Cloudflare API 返回失败: ${JSON.stringify(json.errors || []).slice(0, 160)}`);
  }
  const payloadSize = Number(json.result.payloadSize) || 0;
  const metadataSize = Number(json.result.metadataSize) || 0;
  const objectCount = Number(json.result.objectCount) || 0;
  return {
    bytes: payloadSize + metadataSize,
    objects: objectCount,
  };
}

async function main() {
  const cwd = process.cwd();
  const opts = parseArgs(process.argv.slice(2));
  const bucket = opts.bucket || readBucketNameFromWrangler(cwd);

  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();

  let currentBytes = 0;
  let currentObjects = 0;
  let sourceLabel = '本地模拟状态（未提供 CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN）';

  if (accountId && apiToken) {
    try {
      const remote = await fetchRemoteR2Usage(accountId, apiToken, bucket);
      currentBytes = remote.bytes;
      currentObjects = remote.objects;
      sourceLabel = `Cloudflare R2 线上实时 API (${bucket})`;
    } catch (err) {
      console.error(`❌ 无法查询线上 R2 实时用量：${err instanceof Error ? err.message : String(err)}`);
      if (opts.strictRemote) {
        process.exit(1);
      }
      sourceLabel = '线上 API 查询失败，已退回本地估算';
    }
  } else {
    if (opts.strictRemote) {
      console.error(
        '❌ --strict-remote 模式需要设置环境变量 CLOUDFLARE_ACCOUNT_ID 和 CLOUDFLARE_API_TOKEN。'
      );
      process.exit(1);
    }
    const localR2BlobsDir = path.join(cwd, '.wrangler', 'state', 'v3', 'r2', 'miniflare-R2BucketObject', 'blobs');
    const dirUsage = sumDirectoryBytes(localR2BlobsDir);
    const dbUsage = readLocalTrackedR2Usage(cwd);
    currentBytes = Math.max(dirUsage.bytes, dbUsage?.bytes || 0);
    currentObjects = Math.max(dirUsage.files, dbUsage?.objects || 0);
  }

  let pendingBytes = Math.max(0, opts.pendingBytes);
  let pendingFiles = 0;
  if (opts.pendingDir) {
    const dirSum = sumDirectoryBytes(path.resolve(cwd, opts.pendingDir));
    pendingBytes += dirSum.bytes;
    pendingFiles = dirSum.files;
  }

  const projectedBytes = currentBytes + pendingBytes;
  const pct = (projectedBytes / MAX_SAFE_BYTES) * 100;
  const barFilled = Math.min(24, Math.round((pct / 100) * 24));
  const bar = '█'.repeat(barFilled) + '░'.repeat(Math.max(0, 24 - barFilled));

  console.log('');
  console.log('==============================================================');
  console.log(`  Cloudflare R2 容量安全体检 · 存储桶: ${bucket}`);
  console.log('==============================================================');
  console.log(`  检测来源     : ${sourceLabel}`);
  console.log(`  当前已用     : ${formatBytes(currentBytes)} (${currentObjects} 个对象)`);
  if (pendingBytes > 0) {
    console.log(
      `  本次待上传   : ${formatBytes(pendingBytes)}${pendingFiles ? ` (${pendingFiles} 个文件)` : ''}`
    );
  }
  console.log(`  预计总占用   : ${formatBytes(projectedBytes)} / ${formatBytes(MAX_SAFE_BYTES)} (硬上限，预留 0.50 GB)`);
  console.log(`  安全水位     : [${bar}] ${pct.toFixed(2)}%`);

  if (projectedBytes > MAX_SAFE_BYTES) {
    console.log('--------------------------------------------------------------');
    console.error(
      `  🚨 [R2 9.5 GB 安全熔断] 预计总占用 (${formatBytes(projectedBytes)}) 已超过 9.50 GB 安全红线！`
    );
    console.error('  已强制中止本次上传 / 部署，避免触发 Cloudflare R2 超额计费。');
    console.error('  请先清理旧音频缓存或缩减上传批次后再试。');
    console.log('==============================================================\n');
    process.exit(2);
  }

  const remain = MAX_SAFE_BYTES - projectedBytes;
  console.log(`  剩余安全额度 : ${formatBytes(remain)} ✅ 通过安全检查`);
  console.log('==============================================================\n');
}

main().catch((err) => {
  console.error('❌ R2 容量检查脚本异常：', err);
  process.exit(1);
});
