import React, { useEffect, useState } from 'react';
import { Bookmark, Check, ExternalLink, Loader2, Volume2, X } from 'lucide-react';
import { api } from '../lib/api';
import { playSpeechText } from '../lib/speech';

export interface WordPopoverData {
  word: string;
  ipa: string;
  ipaUk?: string;
  pos: string;
  meaning: string;
  loading?: boolean;
  inVocabBook?: boolean;
  sentenceId?: string;
  sentenceEn?: string;
  sentenceCn?: string;
}

export const WordDetailPopover: React.FC<{
  data: WordPopoverData | null;
  accent: 'us' | 'uk';
  speed: number;
  isLight?: boolean;
  onClose: () => void;
  onJumpDictionary?: (word: string) => void;
}> = ({ data, accent, speed, isLight = false, onClose, onJumpDictionary }) => {
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSaved(Boolean(data?.inVocabBook));
  }, [data?.word, data?.inVocabBook]);

  useEffect(() => {
    if (!data) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [data, onClose]);

  if (!data) return null;

  const cleanWord = data.word.replace(/^[^A-Za-z'-]+|[^A-Za-z'-]+$/g, '');

  const handleSave = async () => {
    if (!cleanWord || saving) return;
    setSaving(true);
    try {
      await api.saveVocabWord({
        word: cleanWord,
        ipaUs: data.ipa,
        ipaUk: data.ipaUk || data.ipa,
        pos: data.pos,
        meaningCn: data.meaning,
        exampleEn: data.sentenceEn,
        exampleCn: data.sentenceCn,
        sourceSentenceId: data.sentenceId,
      });
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs select-text">
      <div
        className={`w-full max-w-sm animate-fade-up rounded-2xl border p-5 shadow-2xl ${
          isLight
            ? 'border-slate-200 bg-white text-slate-900 shadow-slate-900/15'
            : 'border-slate-700/80 bg-[#0d1117] text-slate-100 shadow-black/60'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className={`text-2xl font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {cleanWord || data.word}
              </h3>
              {data.pos && (
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-medium border ${
                    isLight
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                  }`}
                >
                  {data.pos}
                </span>
              )}
            </div>
            {data.ipa && (
              <div className={`mt-1 flex flex-wrap items-center gap-2 font-mono text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                <span>🇺🇸 {data.ipa}</span>
                {data.ipaUk && data.ipaUk !== data.ipa && <span>🇬🇧 {data.ipaUk}</span>}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭查词弹窗"
            className={`rounded-lg p-1.5 transition cursor-pointer ${
              isLight
                ? 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className={`mt-4 rounded-xl border p-3.5 ${
            isLight
              ? 'border-slate-100 bg-slate-50'
              : 'border-slate-800 bg-slate-900/70'
          }`}
        >
          <div className={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>词典释义</div>
          {data.loading ? (
            <div className={`mt-1.5 flex items-center gap-2 text-sm ${isLight ? 'text-blue-600' : 'text-cyan-300'}`}>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              正在查询音标、词性与翻译...
            </div>
          ) : (
            <div className={`mt-1 text-base font-medium ${isLight ? 'text-slate-800' : 'text-slate-100'}`}>
              {data.meaning || '暂无释义'}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void playSpeechText(cleanWord || data.word, { accent, speed })}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition cursor-pointer ${
              isLight
                ? 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
                : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/25'
            }`}
          >
            <Volume2 className="h-4 w-4" />
            播放发音
          </button>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || saved}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition cursor-pointer ${
              saved
                ? isLight
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-blue-600 text-white hover:bg-blue-500'
            }`}
          >
            {saved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            {saved ? '已入生词本' : '收藏单词'}
          </button>
        </div>

        {onJumpDictionary && cleanWord && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onJumpDictionary(cleanWord);
            }}
            className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-medium transition cursor-pointer ${
              isLight
                ? 'border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                : 'border-slate-800 text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
            }`}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            前往词典查看完整例句与同义词
          </button>
        )}
      </div>
    </div>
  );
};
