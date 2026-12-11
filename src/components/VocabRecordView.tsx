import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Flame,
  History,
  Keyboard,
  Loader2,
  Mic,
  Target,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatTimer } from '../lib/format';
import type { VocabSessionsResponse } from '../types';

interface VocabRecordViewProps {
  onBack: () => void;
}

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return iso;
  }
}

export const VocabRecordView: React.FC<VocabRecordViewProps> = ({ onBack }) => {
  const [data, setData] = useState<VocabSessionsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .getVocabSessions()
      .then((res) => {
        if (alive) setData(res);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const summary = data?.summary || { totalSessions: 0, studyDays: 0, totalWords: 0, avgAccuracy: 0 };
  const sessions = data?.sessions || [];

  return (
    <div className="space-y-6 pb-8">
      {/* Pinned Sticky Top Header Bar */}
      <div className="sticky-detail-bar sticky -top-4 sm:-top-6 md:-top-7 z-20 -mx-4 sm:-mx-6 md:-mx-7 -mt-4 sm:-mt-6 md:-mt-7 px-4 sm:px-6 md:px-7 py-2.5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-md border-b">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="返回单词大厅"
            className="inline-flex h-8 w-8 md:h-auto md:w-auto items-center justify-center md:justify-start gap-1.5 rounded-xl border border-slate-200 bg-white md:px-3.5 md:py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden md:inline">返回单词大厅</span>
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-extrabold text-slate-900 truncate">单词学习记录</h1>
            <p className="hidden sm:block text-xs text-slate-500">追踪每一次背词会话的正确率、连击与投入时长</p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600 border border-blue-100 shrink-0">
          <History className="h-3.5 w-3.5" />
          累计记录 {summary.totalSessions} 次会话
        </span>
      </div>

      {/* 3 Summary Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">学习天数</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <CalendarDays className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-slate-900">{summary.studyDays}</span>
            <span className="text-xs font-semibold text-slate-400">天</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">累计学习单词</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BookOpen className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-slate-900">{summary.totalWords}</span>
            <span className="text-xs font-semibold text-slate-400">词</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">平均准确率</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Target className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-slate-900">{summary.avgAccuracy}</span>
            <span className="text-xs font-semibold text-slate-400">%</span>
          </div>
        </div>
      </div>

      {/* Detailed History List */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h2 className="text-sm font-extrabold text-slate-900">历史详细记录</h2>
          <span className="text-xs text-slate-400">按时间倒序排列</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-slate-400 gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
            正在加载练习记录...
          </div>
        ) : sessions.length === 0 ? (
          <div className="py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <History className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-slate-700">暂无单词练习记录</p>
            <p className="mt-1 text-xs text-slate-400">
              返回单词大厅点击「继续背词」，完成练习后会自动同步到这里
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {sessions.map((s) => {
              const isDict = s.mode === 'dictation';
              return (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        isDict ? 'bg-violet-50 text-violet-600' : 'bg-blue-50 text-blue-600'
                      }`}
                    >
                      {isDict ? <Mic className="h-4 w-4" /> : <Keyboard className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-slate-900">{s.bookTitle}</span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            isDict ? 'bg-violet-50 text-violet-600' : 'bg-blue-50 text-blue-600'
                          }`}
                        >
                          {isDict ? '听写模式' : '指法跟打'}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                          {s.phase === 'review' ? '复习巩固' : '新词学习'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-400">
                        <span>{formatDateTime(s.createdAt)}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatTimer(s.durationSeconds)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs">
                    <div className="text-center">
                      <div className="font-extrabold text-slate-900">{s.wordsStudied}</div>
                      <div className="text-[10px] text-slate-400">学习词数</div>
                    </div>
                    <div className="text-center">
                      <div className="inline-flex items-center gap-0.5 font-extrabold text-amber-500">
                        <Flame className="h-3.5 w-3.5" />
                        {s.maxCombo}
                      </div>
                      <div className="text-[10px] text-slate-400">最高连击</div>
                    </div>
                    <div className="text-center min-w-[52px]">
                      <div
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-extrabold ${
                          s.accuracy >= 90
                            ? 'bg-emerald-50 text-emerald-600'
                            : s.accuracy >= 70
                              ? 'bg-amber-50 text-amber-600'
                              : 'bg-rose-50 text-rose-600'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {s.accuracy}%
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
