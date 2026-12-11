export interface DictEntryResult {
  word: string;
  ipaUs: string;
  ipaUk: string;
  meaningCn: string;
  definitions: Array<{
    pos: string;
    en: string;
    cn?: string;
    example?: string;
  }>;
  examples: Array<{ en: string; cn: string }>;
  synonyms: string[];
  phrases: Array<{ en: string; cn: string }>;
  inVocabBook: boolean;
}

export async function lookupWord(wordRaw: string, db: D1Database): Promise<DictEntryResult> {
  const word = wordRaw.trim().toLowerCase().replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, '');
  if (!word) {
    throw new Error('请输入有效的英文单词');
  }

  // Check local D1 vocab first
  const localRow = await db
    .prepare(`SELECT * FROM vocab_items WHERE LOWER(word) = ? ORDER BY is_favorite DESC LIMIT 1`)
    .bind(word)
    .first<{
      word: string;
      ipa_us: string;
      ipa_uk: string;
      pos: string;
      meaning_cn: string;
      example_en: string;
      example_cn: string;
      is_favorite: number;
      book_id: string;
    }>();

  const favRow = await db
    .prepare(`SELECT id FROM vocab_items WHERE LOWER(word) = ? AND (book_id = 'my-vocab' OR is_favorite = 1) LIMIT 1`)
    .bind(word)
    .first<{ id: string }>();

  let ipaUs = localRow?.ipa_us || '';
  let ipaUk = localRow?.ipa_uk || '';
  let meaningCn = localRow?.meaning_cn || '';
  const definitions: DictEntryResult['definitions'] = [];
  const examples: DictEntryResult['examples'] = [];
  const synonymsSet = new Set<string>();
  const phrases: DictEntryResult['phrases'] = [];

  if (localRow?.example_en) {
    examples.push({ en: localRow.example_en, cn: localRow.example_cn || '' });
  }

  // Check Cloudflare Edge Cache for external dictionary payload (always merge fresh local inVocabBook!)
  const edgeCache =
    typeof caches !== 'undefined' && 'default' in caches
      ? (caches as unknown as { default: Cache }).default
      : null;
  const cacheReq = new Request(`https://dict-cache.local/__dict?w=${encodeURIComponent(word)}`);
  if (edgeCache) {
    try {
      const cachedResp = await edgeCache.match(cacheReq);
      if (cachedResp) {
        const cachedData = (await cachedResp.json()) as DictEntryResult;
        return { ...cachedData, inVocabBook: Boolean(favRow) };
      }
    } catch {
      // ignore local dev cache API limitations
    }
  }

  // Parallel fetch: Free Dictionary API + Youdao Suggest (with 6s timeout so Worker never hangs)
  const [freeDictRes, youdaoRes] = await Promise.allSettled([
    fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
      signal: AbortSignal.timeout(6000),
    }),
    fetch(
      `https://dict.youdao.com/suggest?num=6&ver=3.0&doctype=json&cache=false&le=en&q=${encodeURIComponent(word)}`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(6000) }
    ),
  ]);

  if (youdaoRes.status === 'fulfilled' && youdaoRes.value.ok) {
    try {
      const yJson = (await youdaoRes.value.json()) as {
        data?: { entries?: Array<{ entry: string; explain: string }> };
      };
      const entries = yJson.data?.entries || [];
      const exact = entries.find((e) => e.entry.toLowerCase() === word);
      if (exact && !meaningCn) {
        meaningCn = exact.explain;
      } else if (exact && exact.explain.length > meaningCn.length) {
        meaningCn = exact.explain;
      }
      for (const item of entries) {
        if (item.entry.toLowerCase() !== word && item.entry.includes(' ')) {
          phrases.push({ en: item.entry, cn: item.explain });
        }
      }
    } catch {
      // ignore
    }
  }

  if (freeDictRes.status === 'fulfilled' && freeDictRes.value.ok) {
    try {
      const dJson = (await freeDictRes.value.json()) as Array<{
        phonetic?: string;
        phonetics?: Array<{ text?: string; audio?: string }>;
        meanings?: Array<{
          partOfSpeech?: string;
          synonyms?: string[];
          definitions?: Array<{ definition?: string; example?: string; synonyms?: string[] }>;
        }>;
      }>;
      const first = dJson[0];
      if (first) {
        const phonetics = first.phonetics || [];
        for (const p of phonetics) {
          if (!p.text) continue;
          if (p.audio?.includes('-us') && !ipaUs) ipaUs = p.text;
          else if (p.audio?.includes('-uk') && !ipaUk) ipaUk = p.text;
        }
        if (!ipaUs) ipaUs = phonetics.find((p) => p.text)?.text || first.phonetic || '';
        if (!ipaUk) ipaUk = ipaUs;

        for (const m of first.meanings || []) {
          const pos = m.partOfSpeech || '';
          for (const s of m.synonyms || []) synonymsSet.add(s);
          for (const d of (m.definitions || []).slice(0, 3)) {
            if (d.definition) {
              definitions.push({
                pos,
                en: d.definition,
                example: d.example,
              });
            }
            if (d.example && examples.length < 4 && !examples.some((e) => e.en === d.example)) {
              examples.push({ en: d.example, cn: '' });
            }
            for (const s of d.synonyms || []) synonymsSet.add(s);
          }
        }
      }
    } catch {
      // ignore
    }
  }

  if (definitions.length === 0 && localRow) {
    definitions.push({
      pos: localRow.pos || 'word',
      en: localRow.meaning_cn,
      cn: localRow.meaning_cn,
      example: localRow.example_en || undefined,
    });
  }

  if (!meaningCn && definitions.length > 0) {
    meaningCn = definitions[0].en;
  }

  const result: DictEntryResult = {
    word,
    ipaUs: ipaUs || `/${word}/`,
    ipaUk: ipaUk || ipaUs || `/${word}/`,
    meaningCn: meaningCn || '暂无中文释义（点击播放可听标准发音）',
    definitions: definitions.slice(0, 8),
    examples: examples.slice(0, 4),
    synonyms: Array.from(synonymsSet).slice(0, 10),
    phrases: phrases.slice(0, 6),
    inVocabBook: Boolean(favRow),
  };

  if (edgeCache && definitions.length > 0) {
    try {
      await edgeCache.put(
        cacheReq,
        new Response(JSON.stringify(result), {
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=86400' },
        })
      );
    } catch {
      // ignore local dev cache API limitations
    }
  }

  return result;
}
