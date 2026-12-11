import React, { useEffect, useState } from 'react';
import { Check, ChevronRight, Clock, Loader2, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { WordbookCover } from './WordbookCover';

export interface VocabPlanModalTarget {
  mode: 'create' | 'edit';
  planId?: string;
  bookId: string;
  bookTitle: string;
  shortLabel: string;
  subLabel?: string;
  category: string;
  description?: string;
  coverTheme: string;
  totalWords: number;
  learnedWords?: number;
  initialDailyGoal?: number;
}

interface VocabPlanModalProps {
  target: VocabPlanModalTarget | null;
  onClose: () => void;
  onConfirm: (dailyGoal: number) => Promise<void>;
  onDelete?: (planId: string) => Promise<void>;
}

const DAILY_GOAL_PRESETS = [15, 30, 50, 100];

export const VocabPlanModal: React.FC<VocabPlanModalProps> = ({
  target,
  onClose,
  onConfirm,
  onDelete,
}) => {
  const [dailyGoal, setDailyGoal] = useState<number>(15);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (target) {
      setDailyGoal(target.initialDailyGoal || 15);
      setSubmitting(false);
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  }, [target]);

  useEffect(() => {
    if (!target) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (submitting || deleting || confirmDeleteOpen) return;
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose, submitting, deleting, confirmDeleteOpen]);

  if (!target) return null;

  const remainingWords = Math.max(1, target.totalWords - (target.learnedWords || 0));
  const estDays = Math.max(1, Math.ceil(remainingWords / dailyGoal));
  const finish = new Date();
  finish.setDate(finish.getDate() + estDays);
  const finishStr = `${finish.getFullYear()}年${finish.getMonth() + 1}月${finish.getDate()}日`;

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onConfirm(dailyGoal);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!target.planId || !onDelete || deleting) return;
    setDeleting(true);
    try {
      await onDelete(target.planId);
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px] select-text">
      <div className="relative w-full max-w-[440px] rounded-3xl bg-white p-6 sm:p-7 shadow-2xl border border-slate-100">
        <button
          onClick={onClose}
          aria-label="关闭弹窗"
          className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <h2 className="text-xl font-extrabold text-slate-900">
          {target.mode === 'edit' ? '修改计划' : '制定新计划'}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          设置你的每日挑战目标，系统将自动分配学习任务
        </p>

        {/* Selected Wordbook Preview + Full Description */}
        <div className="mt-5 rounded-2xl border border-blue-100 bg-[#f6f9ff] p-3.5 space-y-2.5">
          <div className="flex items-center gap-3.5">
            <WordbookCover
              shortLabel={target.shortLabel}
              subLabel={target.subLabel}
              theme={target.coverTheme}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-extrabold text-slate-900 leading-snug">{target.bookTitle}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {target.totalWords.toLocaleString()} 词 · {target.category}
              </p>
            </div>
          </div>
          {target.description && (
            <p className="border-t border-blue-100 pt-2.5 text-xs leading-relaxed text-slate-600">
              {target.description}
            </p>
          )}
        </div>

        {/* Daily Target Selector (15 / 30 / 50 / 100) */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">每日目标词数</span>
            <span className="text-[11px] text-slate-400">可随时在计划卡片中调整</span>
          </div>

          <div className="mt-2.5 grid grid-cols-4 gap-2.5">
            {DAILY_GOAL_PRESETS.map((num) => {
              const active = dailyGoal === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => setDailyGoal(num)}
                  className={`relative flex flex-col items-center justify-center rounded-2xl border py-3.5 transition cursor-pointer ${
                    active
                      ? 'border-blue-500 bg-blue-500 text-white shadow-md shadow-blue-500/25'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/40'
                  }`}
                >
                  {active && (
                    <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-blue-600">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                  <span className="text-lg font-extrabold leading-none">{num}</span>
                  <span className={`mt-1 text-[10px] font-medium ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                    词/天
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Estimated Study Cycle */}
        <div className="mt-5 flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-slate-500">
            <Clock className="h-4 w-4 text-blue-500" />
            <span>预计学习周期</span>
          </div>
          <div className="text-right">
            <span className="font-bold text-slate-800">
              每天 {dailyGoal} 词，约 <span className="text-blue-600">{estDays}</span> 天学完
            </span>
            <div className="mt-0.5 text-[10px] text-slate-400">预计 {finishStr} 完成</div>
          </div>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleSubmit()}
          className="mt-6 flex w-full items-center justify-center gap-1.5 rounded-full bg-blue-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 disabled:opacity-60 transition cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <span>{target.mode === 'edit' ? '修改这份计划' : '开启这份计划'}</span>
              <ChevronRight className="h-4 w-4" />
            </>
          )}
        </button>

        {target.mode === 'edit' && target.planId && onDelete && (
          <button
            type="button"
            disabled={deleting}
            onClick={() => setConfirmDeleteOpen(true)}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold text-slate-400 hover:bg-rose-50 hover:text-rose-500 transition cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {deleting ? '正在移除...' : '移除该词书计划'}
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={`移除「${target.bookTitle}」学习计划？`}
        description="移除后该词书将不再出现在今日学习计划中，历史背词打卡记录会完整保留。"
        confirmText="确认移除"
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
};
