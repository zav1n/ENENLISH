import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SPOKEN_PHRASES_PART_1 } from './spoken-phrases-part1.mjs';
import { SPOKEN_PHRASES_PART_2 } from './spoken-phrases-part2.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'wordbooks');
const CACHE_DIR = path.join(os.tmpdir(), 'juyou-wordbook-cache');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(CACHE_DIR, { recursive: true });

const KAJWEB_BASE = 'https://raw.githubusercontent.com/kajweb/dict/master/book/';
const QWERTY_BASE = 'https://raw.githubusercontent.com/RealKai42/qwerty-learner/master/public/dicts/';

const CET_BOOKS = [
  {
    id: 'cet4-core',
    title: '四级真题核心词',
    shortLabel: 'CET-4',
    subLabel: '真题核心',
    category: '四六级',
    description: '大学英语四级历年真题高频核心词汇（乱序），附真题释义、例句与记忆技巧。',
    zip: '1523620217431_CET4luan_1.zip',
    coverTheme: 'emerald',
  },
  {
    id: 'cet6-core',
    title: '六级真题核心词',
    shortLabel: 'CET-6',
    subLabel: '真题核心',
    category: '四六级',
    description: '大学英语六级历年真题核心词表（乱序），直击高频考点与常用搭配。',
    zip: '1521164660466_CET6luan_1.zip',
    coverTheme: 'teal',
  },
  {
    id: 'cet4-full',
    title: '四级英语词汇',
    shortLabel: 'CET-4',
    subLabel: '完整大纲',
    category: '四六级',
    description: '教科书级大学英语四级完整考纲词汇（3739 词乱序版），系统夯实四级词汇量。',
    zip: '1524052539052_CET4luan_2.zip',
    coverTheme: 'blue',
  },
  {
    id: 'cet6-full',
    title: '六级英语词汇',
    shortLabel: 'CET-6',
    subLabel: '完整大纲',
    category: '四六级',
    description: '教科书级大学英语六级进阶完整词汇（2078 词），攻克六级阅读与听力生词。',
    zip: '1524052554766_CET6_2.zip',
    coverTheme: 'indigo',
  },
  {
    id: 'cet4-xdf',
    title: '新东方四级词汇',
    shortLabel: 'CET-4',
    subLabel: '经典精编',
    category: '四六级',
    description: '经典四级核心词表精选（2607 词），配词根词缀联想记忆与例句。',
    zip: '1521164643060_CET4_3.zip',
    coverTheme: 'sky',
  },
  {
    id: 'cet6-xdf',
    title: '新东方六级词汇',
    shortLabel: 'CET-6',
    subLabel: '经典精编',
    category: '四六级',
    description: '经典六级核心词表精选（2345 词），高频词组与同源词全覆盖。',
    zip: '1521164633851_CET6_3.zip',
    coverTheme: 'violet',
  },
  {
    id: 'tem4-core',
    title: '专四真题高频词',
    shortLabel: 'TEM-4',
    subLabel: '真题高频',
    category: '四六级',
    description: '英语专业四级历年真题高频词汇（595 词），精准进阶提升。',
    zip: '1521164630387_Level4luan_1.zip',
    coverTheme: 'amber',
  },
  {
    id: 'tem4-full',
    title: '专四核心词汇',
    shortLabel: 'TEM-4',
    subLabel: '核心全集',
    category: '四六级',
    description: '英语专业四级标准核心词汇全集（4025 词），冲击中高阶阅读与表达。',
    zip: '1521164625401_Level4luan_2.zip',
    coverTheme: 'rose',
  },
];

// Used strictly to enrich Daily 3000 words with examples/phrases/IPA (NOT published as books)
const ENRICHMENT_ZIPS = [
  '1521164652700_ChuZhong_3.zip',
  '1521164647926_ChuZhong_2.zip',
  '1521164657462_PEPGaoZhong_4.zip',
  '1521164654696_KaoYan_2.zip',
];

async function fetchCached(url, filename) {
  const target = path.join(CACHE_DIR, filename);
  if (fs.existsSync(target) && fs.statSync(target).size > 100) {
    return target;
  }
  const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${url}: ${resp.status}`);
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  fs.writeFileSync(target, buf);
  return target;
}

function cleanIpa(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().replace(/^\/+|\/+$/g, '').trim();
}

function cleanPos(pos) {
  if (!pos || typeof pos !== 'string') return '';
  const p = pos.trim().replace(/\.+$/, '');
  return p ? `${p}.` : '';
}

function normalizeKajwebEntry(obj) {
  const head = (obj.headWord || obj.content?.word?.wordHead || '').trim();
  if (!head) return null;
  const c = obj.content?.word?.content || {};

  const transList = Array.isArray(c.trans) ? c.trans : [];
  const tr = transList
    .map((t) => ({
      ...(cleanPos(t.pos) ? { p: cleanPos(t.pos) } : {}),
      cn: String(t.tranCn || '').trim(),
      ...(t.tranOther ? { en: String(t.tranOther).trim().slice(0, 160) } : {}),
    }))
    .filter((t) => t.cn);

  const primaryPos = tr[0]?.p || '';
  const primaryCn = tr
    .slice(0, 3)
    .map((t) => (t.p && tr.length > 1 ? `${t.p} ${t.cn}` : t.cn))
    .join('；');

  const exRaw = Array.isArray(c.sentence?.sentences) ? c.sentence.sentences : [];
  const ex = exRaw
    .slice(0, 2)
    .map((s) => [String(s.sContent || '').trim(), String(s.sCn || '').trim()])
    .filter(([en, cn]) => en && cn);

  const phRaw = Array.isArray(c.phrase?.phrases) ? c.phrase.phrases : [];
  const ph = phRaw
    .slice(0, 4)
    .map((p) => [String(p.pContent || '').trim(), String(p.pCn || '').trim()])
    .filter(([en, cn]) => en && cn);

  const synSet = new Set();
  if (Array.isArray(c.syno?.synos)) {
    for (const group of c.syno.synos) {
      if (Array.isArray(group.hwds)) {
        for (const h of group.hwds) {
          const w = String(h.w || '').trim();
          if (w && w.toLowerCase() !== head.toLowerCase()) {
            synSet.add(w);
            if (synSet.size >= 6) break;
          }
        }
      }
      if (synSet.size >= 6) break;
    }
  }
  const syn = [...synSet];

  const rel = [];
  if (Array.isArray(c.relWord?.rels)) {
    for (const r of c.relWord.rels) {
      const rPos = cleanPos(r.pos);
      if (Array.isArray(r.words)) {
        for (const rw of r.words) {
          const hwd = String(rw.hwd || '').trim();
          const tran = String(rw.tran || '').trim();
          if (hwd && tran) {
            rel.push([rPos, hwd, tran]);
            if (rel.length >= 4) break;
          }
        }
      }
      if (rel.length >= 4) break;
    }
  }

  const mem = typeof c.remMethod?.val === 'string' ? c.remMethod.val.trim() : '';
  const us = cleanIpa(c.usphone || c.phone || '');
  const uk = cleanIpa(c.ukphone || c.phone || '');

  const entry = {
    w: head,
    ...(us ? { us } : {}),
    ...(uk && uk !== us ? { uk } : {}),
    pos: primaryPos,
    cn: primaryCn || tr[0]?.cn || '',
  };
  if (tr.length > 0) entry.tr = tr.slice(0, 4);
  if (ex.length > 0) entry.ex = ex;
  if (ph.length > 0) entry.ph = ph;
  if (syn.length > 0) entry.syn = syn;
  if (rel.length > 0) entry.rel = rel;
  if (mem) entry.mem = mem;

  return entry;
}

function parseKajwebZip(zipPath) {
  const raw = execSync(`unzip -p "${zipPath}"`, {
    encoding: 'utf8',
    maxBuffer: 80 * 1024 * 1024,
  });
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().startsWith('{'));
  const entries = [];
  for (const line of lines) {
    try {
      const obj = JSON.parse(line);
      const norm = normalizeKajwebEntry(obj);
      if (norm && norm.cn) entries.push(norm);
    } catch {
      // skip malformed line
    }
  }
  return entries;
}

function parseTransPosCn(rawTransArr) {
  const items = Array.isArray(rawTransArr) ? rawTransArr : [];
  const parsed = [];
  for (const item of items) {
    const str = String(item || '').trim();
    if (!str) continue;
    const m = str.match(/^([a-z]{1,6}\.)\s*(.+)$/i);
    if (m) {
      parsed.push({ p: m[1].toLowerCase(), cn: m[2].trim() });
    } else {
      parsed.push({ cn: str });
    }
  }
  return parsed;
}

function mergeBestDetails(target, donor) {
  if (!donor) return target;
  if (!target.us && donor.us) target.us = donor.us;
  if (!target.uk && donor.uk) target.uk = donor.uk;
  if (!target.pos && donor.pos) target.pos = donor.pos;
  if ((!target.tr || target.tr.length === 0) && donor.tr?.length) target.tr = donor.tr;
  if ((!target.ex || target.ex.length === 0) && donor.ex?.length) target.ex = donor.ex;
  if ((!target.ph || target.ph.length === 0) && donor.ph?.length) target.ph = donor.ph;
  if ((!target.syn || target.syn.length === 0) && donor.syn?.length) target.syn = donor.syn;
  if ((!target.rel || target.rel.length === 0) && donor.rel?.length) target.rel = donor.rel;
  if (!target.mem && donor.mem) target.mem = donor.mem;
  return target;
}

function scoreRichness(entry) {
  return (
    (entry.ex?.length || 0) * 3 +
    (entry.ph?.length || 0) * 2 +
    (entry.mem ? 4 : 0) +
    (entry.syn?.length || 0) +
    (entry.rel?.length || 0) +
    (entry.us ? 2 : 0)
  );
}

async function main() {
  const catalog = [];
  const enrichmentMap = new Map();

  console.log('1) Downloading & processing textbook CET-4 / CET-6 / TEM-4 wordbooks...');
  for (const book of CET_BOOKS) {
    const zipPath = await fetchCached(KAJWEB_BASE + book.zip, book.zip);
    const entries = parseKajwebZip(zipPath);
    for (const e of entries) {
      const k = e.w.toLowerCase();
      const prev = enrichmentMap.get(k);
      if (!prev || scoreRichness(e) > scoreRichness(prev)) {
        enrichmentMap.set(k, e);
      }
    }
    const filename = `${book.id}.json`;
    fs.writeFileSync(path.join(OUT_DIR, filename), JSON.stringify(entries));
    catalog.push({
      id: book.id,
      title: book.title,
      shortLabel: book.shortLabel,
      subLabel: book.subLabel,
      category: book.category,
      description: book.description,
      wordCount: entries.length,
      file: `/wordbooks/${filename}`,
      coverTheme: book.coverTheme,
    });
    console.log(`   ✓ ${book.title}: ${entries.length} words (${filename})`);
  }

  console.log('2) Loading auxiliary open-source dicts into enrichment index (not published)...');
  for (const zip of ENRICHMENT_ZIPS) {
    try {
      const zipPath = await fetchCached(KAJWEB_BASE + zip, zip);
      const entries = parseKajwebZip(zipPath);
      for (const e of entries) {
        const k = e.w.toLowerCase();
        const prev = enrichmentMap.get(k);
        if (!prev) {
          enrichmentMap.set(k, e);
        } else {
          mergeBestDetails(prev, e);
        }
      }
    } catch (err) {
      console.warn(`   ! Optional enrichment ${zip} skipped:`, err.message);
    }
  }
  console.log(`   ✓ Enrichment dictionary index size: ${enrichmentMap.size} unique words`);

  console.log('3) Building 日常核心高频 3000 (COCA frequency-ranked + tiered)...');
  const cocaPath = await fetchCached(QWERTY_BASE + 'coca20000.json', 'coca20000.json');
  const cocaRaw = JSON.parse(fs.readFileSync(cocaPath, 'utf8'));
  const seenDaily = new Set();
  const daily3000 = [];

  for (const item of cocaRaw) {
    const w = String(item.name || '').trim();
    if (!w) continue;
    // Allow clean alphabetic English words (keep "a" and "I" as valid high-freq words, reject weird punctuation-only tokens)
    if (!/^[a-zA-Z][a-zA-Z'-]*$/.test(w)) continue;
    const lower = w.toLowerCase();
    if (seenDaily.has(lower)) continue;

    const tr = parseTransPosCn(item.trans);
    const enriched = enrichmentMap.get(lower);

    const pos = enriched?.pos || tr[0]?.p || '';
    const cnRaw =
      enriched?.cn ||
      tr
        .slice(0, 2)
        .map((t) => t.cn)
        .join('；')
        .replace(/,\s*/g, '；')
        .slice(0, 80);

    if (!cnRaw) continue;
    seenDaily.add(lower);

    const rank = daily3000.length + 1;
    const band =
      rank <= 1000 ? 'Top 1-1000 · 基础核心' : rank <= 2000 ? 'Top 1001-2000 · 流利进阶' : 'Top 2001-3000 · 地道精通';

    const entry = {
      w,
      ...(cleanIpa(item.usphone) || enriched?.us ? { us: enriched?.us || cleanIpa(item.usphone) } : {}),
      ...(cleanIpa(item.ukphone) || enriched?.uk ? { uk: enriched?.uk || cleanIpa(item.ukphone) } : {}),
      pos,
      cn: cnRaw,
      rank,
      band,
    };

    if (enriched) {
      if (enriched.tr?.length) entry.tr = enriched.tr;
      else if (tr.length) entry.tr = tr.slice(0, 3);
      if (enriched.ex?.length) entry.ex = enriched.ex;
      if (enriched.ph?.length) entry.ph = enriched.ph;
      if (enriched.syn?.length) entry.syn = enriched.syn;
      if (enriched.rel?.length) entry.rel = enriched.rel;
      if (enriched.mem) entry.mem = enriched.mem;
    } else if (tr.length) {
      entry.tr = tr.slice(0, 3);
    }

    daily3000.push(entry);
    if (daily3000.length >= 3000) break;
  }

  if (daily3000.length !== 3000) {
    throw new Error(`Expected 3000 daily words, got ${daily3000.length}`);
  }

  const enrichedCount = daily3000.filter((w) => w.ex && w.ex.length > 0).length;
  console.log(`   ✓ Daily 3000 ready: ${daily3000.length} words (${enrichedCount} with rich bilingual examples)`);

  const dailyBooks = [
    {
      id: 'daily-3000-all',
      title: '日常核心高频 3000（完整词频版）',
      shortLabel: 'TOP 3000',
      subLabel: 'COCA 词频',
      category: '日常高频 3000',
      description: '基于 COCA 当代美语语料库严格按使用频率排序的前 3000 核心词，覆盖日常听说读写 90%+。',
      words: daily3000,
      coverTheme: 'blue',
    },
    {
      id: 'daily-3000-t1',
      title: '日常高频第 1 阶 · Top 1-1000',
      shortLabel: 'TOP 1000',
      subLabel: '基础核心',
      category: '日常高频 3000',
      description: '词频排名 #1–#1000 最核心高频词，搭建日常交流与听力理解的绝对基石。',
      words: daily3000.slice(0, 1000),
      coverTheme: 'emerald',
    },
    {
      id: 'daily-3000-t2',
      title: '日常高频第 2 阶 · Top 1001-2000',
      shortLabel: '1001-2000',
      subLabel: '流利进阶',
      category: '日常高频 3000',
      description: '词频排名 #1001–#2000 中高频词，覆盖美剧、播客、职场沟通与日常表达。',
      words: daily3000.slice(1000, 2000),
      coverTheme: 'indigo',
    },
    {
      id: 'daily-3000-t3',
      title: '日常高频第 3 阶 · Top 2001-3000',
      shortLabel: '2001-3000',
      subLabel: '地道精通',
      category: '日常高频 3000',
      description: '词频排名 #2001–#3000 进阶高频词，解锁深度讨论、新闻播客与地道表达力。',
      words: daily3000.slice(2000, 3000),
      coverTheme: 'violet',
    },
  ];

  for (const b of dailyBooks) {
    const filename = `${b.id}.json`;
    fs.writeFileSync(path.join(OUT_DIR, filename), JSON.stringify(b.words));
    catalog.push({
      id: b.id,
      title: b.title,
      shortLabel: b.shortLabel,
      subLabel: b.subLabel,
      category: b.category,
      description: b.description,
      wordCount: b.words.length,
      file: `/wordbooks/${filename}`,
      coverTheme: b.coverTheme,
    });
    console.log(`   ✓ ${b.title}: ${b.words.length} words (${filename})`);
  }

  console.log('4) Validating & building 地道口语与聊天短语 500 组...');
  const allRawPhrases = [...SPOKEN_PHRASES_PART_1, ...SPOKEN_PHRASES_PART_2];
  const phraseSeen = new Set();
  const dupes = [];
  const phrases500 = [];

  for (const row of allRawPhrases) {
    const [w, tag, cn, en, exEn, exCn, tip] = row;
    const key = w.trim().toLowerCase();
    if (phraseSeen.has(key)) {
      dupes.push(w);
      continue;
    }
    phraseSeen.add(key);
    phrases500.push({
      w: w.trim(),
      pos: `短语 · ${tag}`,
      cn: cn.trim(),
      tr: [{ p: tag, cn: cn.trim(), en: en.trim() }],
      ex: [[exEn.trim(), exCn.trim()]],
      mem: tip.trim(),
      band: tag,
    });
  }

  if (dupes.length > 0) {
    console.error('DUPLICATE PHRASES FOUND:', dupes);
    process.exit(1);
  }
  console.log(`   ✓ Spoken phrases unique count: ${phrases500.length}`);
  if (phrases500.length !== 500) {
    console.error(`Expected exactly 500 phrases, got ${phrases500.length}`);
    process.exit(1);
  }

  fs.writeFileSync(path.join(OUT_DIR, 'spoken-phrases-500.json'), JSON.stringify(phrases500));
  catalog.push({
    id: 'spoken-phrases-500',
    title: '地道口语与聊天短语 500 组',
    shortLabel: 'PHRASES',
    subLabel: '口语 500 组',
    category: '地道口语短语',
    description: '精选 500 组母语者日常对话、职场协作、发消息与社交必备地道短语（如 get back to you / not quite sure / make sense）。',
    wordCount: phrases500.length,
    file: '/wordbooks/spoken-phrases-500.json',
    coverTheme: 'orange',
  });

  fs.writeFileSync(path.join(OUT_DIR, 'catalog.json'), JSON.stringify(catalog, null, 2));

  // Report total size
  let totalBytes = 0;
  for (const f of fs.readdirSync(OUT_DIR)) {
    totalBytes += fs.statSync(path.join(OUT_DIR, f)).size;
  }
  console.log(`\n✅ All ${catalog.length} wordbooks built cleanly! Total uncompressed size: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
