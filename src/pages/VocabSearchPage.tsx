import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Loader2,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { api } from '../lib/api';
import { playSpeechText } from '../lib/speech';
import type { DictEntryResult, VocabItem } from '../types';

interface VocabSearchPageProps {
  initialQuery?: string;
  speed: number;
  onClearInitialQuery?: () => void;
}

export const VocabSearchPage: React.FC<VocabSearchPageProps> = ({
  initialQuery,
  speed,
  onClearInitialQuery,
}) => {
  const [query, setQuery] = useState(initialQuery || '');
  const [exploreWords, setExploreWords] = useState<VocabItem[]>([]);
  const [result, setResult] = useState<DictEntryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void api.getExploreWords().then((res) => setExploreWords(res.words));
  }, []);

  const doLookup = async (word: string) => {
    const clean = word.trim();
    if (!clean) return;
    setQuery(clean);
    setLoading(true);
    setError('');
    try {
      const res = await api.lookupWord(clean);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : '查词失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      void doLookup(initialQuery);
      onClearInitialQuery?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleSaveToVocab = async () => {
    if (!result || saving || result.inVocabBook) return;
    setSaving(true);
    try {
      await api.saveVocabWord({
        word: result.word,
        ipaUs: result.ipaUs,
        ipaUk: result.ipaUk,
        pos: result.definitions[0]?.pos || '',
        meaningCn: result.meaningCn,
        exampleEn: result.examples[0]?.en || '',
        exampleCn: result.examples[0]?.cn || '',
      });
      setResult({ ...result, inVocabBook: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Centered Search Hero (1:1 JuYou VocabSearch) */}
      <div className="rounded-2xl bg-white p-7 shadow-xs border border-slate-100 text-center">
        <h1 className="text-2xl font-extrabold text-slate-900">查单词</h1>
        <p className="mt-1 text-xs text-slate-500">
          支持美/英音双音标点读、词性释义、地道例句、常用短语与同义词，一键收录至个人生词本
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void doLookup(query);
          }}
          className="mx-auto mt-5 flex max-w-xl items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="输入英文单词，如 thorough / align / towel ..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 py-3 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : '搜索'}
          </button>
        </form>
        {error && <p className="mt-3 text-xs font-medium text-rose-500">{error}</p>}
      </div>

      {/* Search Detail View vs Explore 3-Column Grid */}
      {result ? (
        <div className="rounded-2xl bg-white p-6 shadow-xs border border-slate-100 space-y-6 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <button
              onClick={() => setResult(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回探索单词
            </button>

            <button
              onClick={() => void handleSaveToVocab()}
              disabled={saving || result.inVocabBook}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                result.inVocabBook
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {result.inVocabBook ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
              {result.inVocabBook ? '已收录至生词本' : '加入我的生词本'}
            </button>
          </div>

          {/* Word Header & US/UK Clickable Audio */}
          <div>
            <h2 className="text-4xl font-extrabold tracking-tight text-slate-900">{result.word}</h2>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                onClick={() => void playSpeechText(result.word, { accent: 'us', speed })}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition cursor-pointer"
              >
                <span>🇺🇸 美音</span>
                <span className="font-mono">{result.ipaUs}</span>
                <Volume2 className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => void playSpeechText(result.word, { accent: 'uk', speed })}
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
              >
                <span>🇬🇧 英音</span>
                <span className="font-mono">{result.ipaUk}</span>
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-4 rounded-xl bg-[#f8fafe] p-4 border border-slate-100 text-base font-bold text-slate-800">
              {result.meaningCn}
            </div>
          </div>

          {/* Definitions */}
          {result.definitions.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-3">详细释义</h3>
              <div className="space-y-2.5">
                {result.definitions.map((def, i) => (
                  <div key={i} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                    <div className="flex items-start gap-2.5">
                      {def.pos && (
                        <span className="shrink-0 rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                          {def.pos}
                        </span>
                      )}
                      <div className="text-sm text-slate-700">{def.en}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Examples */}
          {result.examples.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-3">地道例句</h3>
              <div className="space-y-2.5">
                {result.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-[#f8fafe] p-3.5"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-800">{ex.en}</div>
                      {ex.cn && <div className="mt-1 text-xs text-slate-500">{ex.cn}</div>}
                    </div>
                    <button
                      onClick={() => void playSpeechText(ex.en, { accent: 'us', speed })}
                      className="shrink-0 rounded-lg border border-slate-200 bg-white p-2 text-blue-600 hover:bg-blue-50 cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Phrases & Synonyms */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.phrases.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-slate-800 mb-2.5">常用短语</h3>
                <div className="space-y-2">
                  {result.phrases.map((p, i) => (
                    <div key={i} className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                      <span className="font-bold text-slate-800">{p.en}</span>
                      <span className="ml-2 text-slate-500">{p.cn}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result.synonyms.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-slate-800 mb-2.5">同义词（点击跳转查询）</h3>
                <div className="flex flex-wrap gap-2">
                  {result.synonyms.map((syn) => (
                    <button
                      key={syn}
                      onClick={() => void doLookup(syn)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 transition cursor-pointer"
                    >
                      {syn}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Default 3-Column Explore Words Grid */
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Sparkles className="h-4 w-4 text-blue-600" />
            探索高频单词
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {exploreWords.map((w) => (
              <div
                key={w.id}
                onClick={() => void doLookup(w.word)}
                className="group rounded-2xl bg-white p-5 shadow-xs border border-slate-100 hover:border-blue-300 hover:shadow-md transition cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xl font-extrabold text-slate-900 group-hover:text-blue-600 transition">
                      {w.word}
                    </h3>
                    <div className="mt-0.5 font-mono text-xs text-slate-400">{w.ipaUs}</div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void playSpeechText(w.word, { accent: 'us', speed });
                    }}
                    className="rounded-xl bg-blue-50 p-2 text-blue-600 hover:bg-blue-100 transition cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  {w.pos && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">
                      {w.pos}
                    </span>
                  )}
                  <span className="truncate text-sm font-medium text-slate-700">{w.meaningCn}</span>
                </div>
                {w.exampleEn && (
                  <p className="mt-2.5 text-xs text-slate-400 line-clamp-1">{w.exampleEn}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
