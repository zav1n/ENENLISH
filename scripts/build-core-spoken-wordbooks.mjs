/**
 * Builds the 3 curated spoken/core English wordbooks into public/wordbooks/:
 *  1. ngsl-spoken-721.json  — NGSL-Spoken-721 个核心口语词 (721 words, rank-sorted)
 *  2. ngsl-core-2809.json   — NGSL 核心总表（2,809 词） (2,809 words, SFI rank-sorted)
 *  3. oxford-3000.json      — 牛津 3000 核心词 (from maimemo The Oxford 3000 - American.csv)
 *
 * Enriches every entry with US/UK IPA, POS, clean Chinese definitions, bilingual examples,
 * phrases, synonyms, related words, and memory tips from existing textbook wordbooks + COCA 20000
 * + curated fallbacks so coverage reaches 100% IPA and 100% Chinese meaning.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'wordbooks');
const CACHE_DIR = path.join(os.tmpdir(), 'ngsl_fetch');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(CACHE_DIR, { recursive: true });

const SOURCES = {
  ngslSpokenStats: {
    url: 'https://www.newgeneralservicelist.com/s/NGSL-Spoken_12_stats.csv',
    file: 'ngsl_spoken_stats.csv',
  },
  ngslSpokenDefs: {
    url: 'https://www.newgeneralservicelist.com/s/NGSL-Spoken_12_with_en_definitions.csv',
    file: 'ngsl_spoken_defs.csv',
  },
  ngslMainStats: {
    url: 'https://www.newgeneralservicelist.com/s/NGSL_12_stats.csv',
    file: 'ngsl_main_stats.csv',
  },
  oxford3000: {
    url: 'https://raw.githubusercontent.com/busiyiworld/maimemo-export/main/exported/translation/The%20Oxford%203000%20-%20American.csv',
    file: 'oxford3000.csv',
  },
  coca20000: {
    url: 'https://raw.githubusercontent.com/RealKai42/qwerty-learner/master/public/dicts/coca20000.json',
    file: 'coca20000.json',
  },
};

// Curated textbook-grade fallback entries for the 32 everyday words/phrases missing IPA in base dicts
const CURATED_FALLBACKS = {
  cd: { us: 'ˌsiː ˈdiː', uk: 'ˌsiː ˈdiː', pos: 'n.', cn: '光盘；激光唱片', ex: [['I still keep my favorite music on a CD.', '我至今还把最喜欢的音乐保存在光盘里。']] },
  dvd: { us: 'ˌdiː viː ˈdiː', uk: 'ˌdiː viː ˈdiː', pos: 'n.', cn: '数字影碟；DVD 光盘', ex: [['We watched the movie on DVD last night.', '我们昨晚用 DVD 看了那部电影。']] },
  saturday: { us: 'ˈsætərdeɪ', uk: 'ˈsætədeɪ', pos: 'n.', cn: '星期六', ex: [['Let us meet for brunch this Saturday.', '我们这周六一起吃早午餐吧。']] },
  september: { us: 'sepˈtembər', uk: 'sepˈtembə', pos: 'n.', cn: '九月', ex: [['The new semester begins in early September.', '新学期在九月初开始。']] },
  sunday: { us: 'ˈsʌndeɪ', uk: 'ˈsʌndeɪ', pos: 'n.', cn: '星期日', ex: [['Sunday afternoon is my favorite time to read.', '周日下午是我最喜欢的阅读时光。']] },
  thursday: { us: 'ˈθɜːrzdeɪ', uk: 'ˈθɜːzdeɪ', pos: 'n.', cn: '星期四', ex: [['Our weekly team sync is every Thursday morning.', '我们每周的团队同步会在周四上午。']] },
  tuesday: { us: 'ˈtuːzdeɪ', uk: 'ˈtjuːzdeɪ', pos: 'n.', cn: '星期二', ex: [['I have a dentist appointment on Tuesday.', '我周二预约了牙医。']] },
  wednesday: { us: 'ˈwenzdeɪ', uk: 'ˈwenzdeɪ', pos: 'n.', cn: '星期三', ex: [['Can we move the call to Wednesday afternoon?', '我们能把电话改到周三下午吗？']] },
  'according to': { us: 'əˈkɔːrdɪŋ tuː', uk: 'əˈkɔːdɪŋ tuː', pos: 'prep.', cn: '根据；按照；据……所说', ex: [['According to the forecast, it will rain tomorrow.', '根据天气预报，明天会下雨。']] },
  'all right': { us: 'ˌɔːl ˈraɪt', uk: 'ˌɔːl ˈraɪt', pos: 'adj.', cn: '好的；没问题；还行；安然无恙', ex: [['Are you feeling all right after the long trip?', '长途旅行后你感觉还好吗？']] },
  alright: { us: 'ˌɔːl ˈraɪt', uk: 'ˌɔːl ˈraɪt', pos: 'adv.', cn: '好吧；行；还不错（all right 的非正式拼写）', ex: [['Alright, let us get started right away.', '好吧，咱们马上开始。']] },
  an: { us: 'æn', uk: 'æn', pos: 'art.', cn: '一（用于元音音素开头的词前）', ex: [['She ate an apple before heading to work.', '她去上班前吃了一个苹果。']] },
  app: { us: 'æp', uk: 'æp', pos: 'n.', cn: '应用程序；手机软件', ex: [['I use this app every day to practice English.', '我每天都用这款软件练习英语。']] },
  arms: { us: 'ɑːrmz', uk: 'ɑːmz', pos: 'n.', cn: '武器；军备；双臂', ex: [['The treaty aims to reduce nuclear arms.', '该条约旨在削减核武器。']] },
  based: { us: 'beɪst', uk: 'beɪst', pos: 'adj.', cn: '基于……的；总部设在……的', ex: [['The company is based in San Francisco.', '这家公司总部位于旧金山。']] },
  blog: { us: 'blɑːɡ', uk: 'blɒɡ', pos: 'n.', cn: '博客；网络日志；v. 写博客', ex: [['He writes a popular tech blog every week.', '他每周都写一篇很受欢迎的科技博客。']] },
  cannot: { us: 'ˈkænɑːt', uk: 'ˈkænɒt', pos: 'aux.', cn: '不能；无法（can not 的正式连写）', ex: [['I cannot wait to hear your good news.', '我迫不及待想听到你的好消息。']] },
  dressed: { us: 'drest', uk: 'drest', pos: 'adj.', cn: '穿着衣服的；打扮好的', ex: [['Give me five minutes to get dressed.', '给我五分钟换好衣服。']] },
  email: { us: 'ˈiːmeɪl', uk: 'ˈiːmeɪl', pos: 'n.', cn: '电子邮件；v. 发邮件', ex: [['Please send me the details by email.', '请把详细内容用邮件发给我。']] },
  firstly: { us: 'ˈfɜːrstli', uk: 'ˈfɜːstli', pos: 'adv.', cn: '第一；首先', ex: [['Firstly, we need to confirm the project timeline.', '首先，我们需要确认项目时间表。']] },
  'have to': { us: 'ˈhæf tuː', uk: 'ˈhæv tuː', pos: 'aux.', cn: '必须；不得不', ex: [['I have to finish this report before five.', '我必须在五点前完成这份报告。']] },
  'ice cream': { us: 'ˈaɪs kriːm', uk: 'ˈaɪs kriːm', pos: 'n.', cn: '冰淇淋', ex: [['Would you like some vanilla ice cream for dessert?', '甜点要不要来点香草冰淇淋？']] },
  included: { us: 'ɪnˈkluːdɪd', uk: 'ɪnˈkluːdɪd', pos: 'adj.', cn: '包含在内的；算在内的', ex: [['Breakfast is included in the hotel room rate.', '酒店房费里包含早餐。']] },
  kilometer: { us: 'kɪˈlɑːmɪtər', uk: 'ˈkɪləmiːtə', pos: 'n.', cn: '千米；公里', ex: [['The train station is two kilometers from here.', '火车站离这里有两公里。']] },
  located: { us: 'loʊˈkeɪtɪd', uk: 'ləʊˈkeɪtɪd', pos: 'adj.', cn: '位于；坐落于', ex: [['The cafe is located right across from the park.', '这家咖啡馆就在公园正对面。']] },
  'next to': { us: 'ˈnekst tuː', uk: 'ˈnekst tuː', pos: 'prep.', cn: '紧挨着；在……旁边', ex: [['She sat next to me during the meeting.', '开会时她坐在我旁边。']] },
  'no one': { us: 'ˈnoʊ wʌn', uk: 'ˈnəʊ wʌn', pos: 'pron.', cn: '没有人；谁也不', ex: [['No one knew the answer to that riddle.', '没有人知道那个谜语的答案。']] },
  "o'clock": { us: 'əˈklɑːk', uk: 'əˈklɒk', pos: 'adv.', cn: '……点钟', ex: [['The flight departs promptly at nine o’clock.', '航班九点整准时起飞。']] },
  smartphone: { us: 'ˈsmɑːrtfoʊn', uk: 'ˈsmɑːtfəʊn', pos: 'n.', cn: '智能手机', ex: [['Almost everyone carries a smartphone nowadays.', '如今几乎每个人都随身带着智能手机。']] },
  sneaker: { us: 'ˈsniːkər', uk: 'ˈsniːkə', pos: 'n.', cn: '运动鞋；球鞋', ex: [['These running sneakers are super comfortable.', '这双跑步运动鞋穿起来超级舒服。']] },
  ton: { us: 'tʌn', uk: 'tʌn', pos: 'n.', cn: '吨；大量（口语 a ton of）', ex: [['We still have a ton of work to do today.', '我们今天还有一大堆活要干。']] },
  'used to': { us: 'ˈjuːst tuː', uk: 'ˈjuːst tuː', pos: 'aux.', cn: '过去常常；曾经', ex: [['I used to live in a quiet coastal town.', '我以前住在一个安静的海滨小镇。']] },
  worse: { us: 'wɜːrs', uk: 'wɜːs', pos: 'adj.', cn: '更糟的；更坏的（bad 的比较级）', ex: [['The traffic got even worse after it started raining.', '下起雨后交通变得更糟了。']] },
};

async function fetchCached(url, filename) {
  const target = path.join(CACHE_DIR, filename);
  if (fs.existsSync(target) && fs.statSync(target).size > 100) {
    return target;
  }
  const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
  fs.writeFileSync(target, Buffer.from(await resp.arrayBuffer()));
  return target;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      // ignore CR
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

function cleanIpa(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().replace(/^\/+|\/+$/g, '').trim();
}

function parseTransLines(rawTextOrArr) {
  const lines = Array.isArray(rawTextOrArr)
    ? rawTextOrArr
    : String(rawTextOrArr || '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
  const parsed = [];
  for (const line of lines) {
    // Skip noisy proper-noun/foreign-language Youdao auto-export lines when better meanings exist
    if (/^n\.\s*\([A-Z][a-z]+\)人名/.test(line)) continue;
    const m = line.match(/^([a-z]{1,6}\.)\s*(.+)$/i);
    if (m) {
      parsed.push({ p: m[1].toLowerCase(), cn: m[2].trim() });
    } else {
      parsed.push({ cn: line });
    }
  }
  return parsed;
}

function stripProperNounTail(str) {
  return String(str || '')
    .replace(/[;；]\s*n\.\s*\([^)]+\)人名.*$/i, '')
    .replace(/\s*\([^)]+\)人名.*$/i, '')
    .trim();
}

function scoreRichness(e) {
  return (
    (e.ex?.length || 0) * 3 +
    (e.ph?.length || 0) * 2 +
    (e.mem ? 4 : 0) +
    (e.syn?.length || 0) +
    (e.rel?.length || 0) +
    (e.us ? 2 : 0)
  );
}

function buildEnrichedEntry({
  word,
  rank,
  band,
  pubDict,
  cocaMap,
  oxCnFallback,
  ngslEnDef,
}) {
  const lower = word.toLowerCase();
  const base = pubDict.get(lower);
  const coca = cocaMap.get(lower);
  const curated = CURATED_FALLBACKS[lower];

  const cocaTr = coca ? parseTransLines(coca.trans) : [];
  const oxTr = oxCnFallback ? parseTransLines(oxCnFallback) : [];

  // Prefer textbook dict -> curated fallback -> COCA -> Oxford CSV
  const us = cleanIpa(base?.us || curated?.us || coca?.usphone || '');
  const uk = cleanIpa(base?.uk || curated?.uk || coca?.ukphone || '');
  const pos = base?.pos || curated?.pos || cocaTr[0]?.p || oxTr[0]?.p || '';

  let tr = [];
  if (base?.tr?.length) {
    tr = base.tr
      .map((t) => ({ ...t, cn: stripProperNounTail(t.cn) }))
      .filter((t) => t.cn);
  } else if (curated) {
    tr = [{ ...(curated.pos ? { p: curated.pos } : {}), cn: curated.cn }];
  } else if (cocaTr.length) {
    tr = cocaTr.slice(0, 3);
  } else if (oxTr.length) {
    tr = oxTr.slice(0, 3);
  }

  // Attach official NGSL English definition if first sense lacks an English gloss
  if (ngslEnDef && tr.length > 0 && !tr[0].en) {
    tr[0] = { ...tr[0], en: ngslEnDef.slice(0, 160) };
  }

  const cn = stripProperNounTail(
    base?.cn ||
      curated?.cn ||
      tr
        .slice(0, 3)
        .map((t) => (t.p && tr.length > 1 ? `${t.p} ${t.cn}` : t.cn))
        .join('；')
        .replace(/,\s*/g, '；')
        .slice(0, 96)
  );

  if (!cn) {
    throw new Error(`Missing Chinese definition for word: ${word}`);
  }

  const entry = {
    w: word,
    ...(us ? { us } : {}),
    ...(uk && uk !== us ? { uk } : {}),
    pos,
    cn,
    ...(typeof rank === 'number' ? { rank } : {}),
    ...(band ? { band } : {}),
  };

  if (tr.length > 0) entry.tr = tr.slice(0, 4);
  if (base?.ex?.length) entry.ex = base.ex;
  else if (curated?.ex?.length) entry.ex = curated.ex;
  if (base?.ph?.length) entry.ph = base.ph;
  if (base?.syn?.length) entry.syn = base.syn;
  if (base?.rel?.length) entry.rel = base.rel;
  if (base?.mem) entry.mem = base.mem;

  return entry;
}

async function main() {
  console.log('1) Fetching / verifying official source files...');
  const paths = {};
  for (const [k, s] of Object.entries(SOURCES)) {
    paths[k] = await fetchCached(s.url, s.file);
  }

  // Load existing textbook wordbooks into rich dictionary index
  const SKIP_SELF = new Set(['catalog.json', 'ngsl-spoken-721.json', 'ngsl-core-2809.json', 'oxford-3000.json']);
  const pubDict = new Map();
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (!f.endsWith('.json') || SKIP_SELF.has(f)) continue;
    const arr = JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), 'utf8'));
    for (const e of arr) {
      const k = String(e.w || '').trim().toLowerCase();
      if (!k) continue;
      const prev = pubDict.get(k);
      if (!prev || scoreRichness(e) > scoreRichness(prev)) {
        pubDict.set(k, e);
      }
    }
  }
  const cocaMap = new Map();
  for (const c of JSON.parse(fs.readFileSync(paths.coca20000, 'utf8'))) {
    const k = String(c.name || '').trim().toLowerCase();
    if (k && !cocaMap.has(k)) cocaMap.set(k, c);
  }
  console.log(`   ✓ Loaded enrichment dicts: textbook=${pubDict.size}, coca20000=${cocaMap.size}`);

  // Parse NGSL-Spoken English definitions
  const spokenDefMap = new Map();
  for (const row of parseCsv(fs.readFileSync(paths.ngslSpokenDefs, 'utf8')).slice(1)) {
    const w = (row[0] || '').trim().toLowerCase();
    const def = (row[1] || '').trim();
    if (w && def) spokenDefMap.set(w, def);
  }

  // Parse Oxford 3000 CSV first so it can also act as secondary CN fallback
  const oxRawRows = parseCsv(fs.readFileSync(paths.oxford3000, 'utf8'));
  const oxMap = new Map();
  const oxOrder = [];
  for (const [rawW, rawCn] of oxRawRows) {
    const w = String(rawW || '').trim();
    if (!w) continue;
    const k = w.toLowerCase();
    const cn = String(rawCn || '').trim();
    if (!oxMap.has(k)) {
      oxMap.set(k, { w, cnList: cn ? [cn] : [] });
      oxOrder.push(k);
    } else if (cn) {
      const prev = oxMap.get(k);
      if (!prev.cnList.includes(cn)) prev.cnList.push(cn);
      // Prefer lowercase canonical lemma when both 'IT'/'it' or 'May'/'may' exist
      if (w === k && prev.w !== k) prev.w = w;
    }
  }

  // 1. NGSL-Spoken-721 个核心口语词 (sorted strictly by Rank 1..721)
  const spokenRows = parseCsv(fs.readFileSync(paths.ngslSpokenStats, 'utf8'))
    .slice(1)
    .map((r) => ({ word: (r[0] || '').trim(), rank: Number(r[1]) }))
    .filter((r) => r.word)
    .sort((a, b) => a.rank - b.rank);

  const ngslSpoken = spokenRows.map((r, idx) => {
    const rank = idx + 1;
    const band =
      rank <= 250
        ? 'Top 1-250 · 高频脱口而出'
        : rank <= 500
          ? 'Top 251-500 · 日常核心口语'
          : 'Top 501-721 · 流利进阶口语';
    const oxFallback = oxMap.get(r.word.toLowerCase())?.cnList.join('\n') || '';
    return buildEnrichedEntry({
      word: r.word,
      rank,
      band,
      pubDict,
      cocaMap,
      oxCnFallback: oxFallback,
      ngslEnDef: spokenDefMap.get(r.word.toLowerCase()) || '',
    });
  });

  // 2. NGSL 核心总表（2,809 词） (sorted strictly by SFI Rank 1..2809)
  const mainRows = parseCsv(fs.readFileSync(paths.ngslMainStats, 'utf8'))
    .slice(1)
    .map((r) => ({ word: (r[0] || '').trim(), rank: Number(r[1]) }))
    .filter((r) => r.word)
    .sort((a, b) => a.rank - b.rank);

  const ngslCore = mainRows.map((r, idx) => {
    const rank = idx + 1;
    const band =
      rank <= 1000
        ? 'Top 1-1000 · 核心基石'
        : rank <= 2000
          ? 'Top 1001-2000 · 高频进阶'
          : 'Top 2001-2809 · 全面覆盖';
    const oxFallback = oxMap.get(r.word.toLowerCase())?.cnList.join('\n') || '';
    return buildEnrichedEntry({
      word: r.word,
      rank,
      band,
      pubDict,
      cocaMap,
      oxCnFallback: oxFallback,
      ngslEnDef: spokenDefMap.get(r.word.toLowerCase()) || '',
    });
  });

  // 3. 牛津 3000 核心词
  const oxford3000 = oxOrder.map((k, idx) => {
    const item = oxMap.get(k);
    const letter = (item.w[0] || 'A').toUpperCase();
    return buildEnrichedEntry({
      word: item.w,
      rank: idx + 1,
      band: `Oxford 3000 · ${letter}`,
      pubDict,
      cocaMap,
      oxCnFallback: item.cnList.join('\n'),
      ngslEnDef: spokenDefMap.get(k) || '',
    });
  });

  const NEW_BOOKS = [
    {
      id: 'ngsl-spoken-721',
      title: 'NGSL-Spoken-721 个核心口语词',
      shortLabel: 'NGSL-S',
      subLabel: '721 口语词',
      category: '核心口语词表',
      description: '权威语言学 NGSL-Spoken (1.2) 精选 721 个最高频口语核心词，按真实口语词频排序，掌握即可覆盖日常英文对话 90% 词汇。',
      coverTheme: 'emerald',
      words: ngslSpoken,
    },
    {
      id: 'ngsl-core-2809',
      title: 'NGSL 核心总表（2,809 词）',
      shortLabel: 'NGSL 1.2',
      subLabel: '2809 核心词',
      category: '核心口语词表',
      description: 'New General Service List 1.2 官方完整核心总表（2,809 词），按 SFI 科学词频排序，覆盖一般英语文本与对话约 92% 词汇。',
      coverTheme: 'cyan',
      words: ngslCore,
    },
    {
      id: 'oxford-3000',
      title: '牛津 3000 核心词',
      shortLabel: 'OXFORD',
      subLabel: '牛津 3000',
      category: '核心口语词表',
      description: '牛津大学出版社美式英语 Oxford 3000 权威核心词表（去重精编 2,978 词），A1–B2 听说读写最优先掌握的核心词汇。',
      coverTheme: 'orange',
      words: oxford3000,
    },
  ];

  // Write JSON files & print quality metrics
  for (const b of NEW_BOOKS) {
    const filename = `${b.id}.json`;
    fs.writeFileSync(path.join(OUT_DIR, filename), JSON.stringify(b.words));
    const ipaCount = b.words.filter((w) => w.us || w.uk).length;
    const exCount = b.words.filter((w) => w.ex && w.ex.length > 0).length;
    console.log(
      `   ✓ ${b.title}: ${b.words.length} words | IPA ${ipaCount}/${b.words.length} | Examples ${exCount}/${b.words.length} (${filename})`
    );
  }

  // Merge cleanly into public/wordbooks/catalog.json (prepend new category books, avoid duplicates)
  const catalogPath = path.join(OUT_DIR, 'catalog.json');
  const existingCatalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const newIds = new Set(NEW_BOOKS.map((b) => b.id));
  const preserved = existingCatalog.filter((c) => !newIds.has(c.id));
  const newCatalogEntries = NEW_BOOKS.map((b) => ({
    id: b.id,
    title: b.title,
    shortLabel: b.shortLabel,
    subLabel: b.subLabel,
    category: b.category,
    description: b.description,
    wordCount: b.words.length,
    file: `/wordbooks/${b.id}.json`,
    coverTheme: b.coverTheme,
  }));

  const finalCatalog = [...newCatalogEntries, ...preserved];
  fs.writeFileSync(catalogPath, JSON.stringify(finalCatalog, null, 2));
  console.log(`\n✅ Updated catalog.json with ${finalCatalog.length} total wordbooks.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
