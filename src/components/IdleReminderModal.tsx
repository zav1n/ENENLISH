import React from 'react';
import { Clock, LogOut, Play } from 'lucide-react';

interface IdleReminderModalProps {
  open: boolean;
  idleMinutes: number;
  isLight?: boolean;
  onContinue: () => void;
  onExit: () => void;
}

export const IdleReminderModal: React.FC<IdleReminderModalProps> = ({
  open,
  idleMinutes,
  isLight = false,
  onContinue,
  onExit,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div
        className={`w-full max-w-sm rounded-3xl border p-6 text-center shadow-2xl ${
          isLight
            ? 'border-slate-200 bg-white text-slate-900'
            : 'border-white/12 bg-[#111d36] text-white'
        }`}
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-400/25">
          <Clock className="h-7 w-7 animate-pulse" />
        </div>

        <h3 className="mt-4 text-lg font-extrabold">
          已超过 {idleMinutes} 分钟未操作
        </h3>
        <p className={`mt-2 text-xs leading-relaxed ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
          系统已为你自动暂停当前学习耗时统计，避免挂机虚增时长。是否继续留在当前页面学习？
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onContinue}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-500 transition cursor-pointer"
          >
            <Play className="h-4 w-4 fill-white" />
            <span>继续学习（恢复计时）</span>
          </button>

          <button
            type="button"
            onClick={onExit}
            className={`flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-semibold transition cursor-pointer ${
              isLight
                ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                : 'bg-white/6 text-slate-400 hover:bg-white/12 hover:text-white'
            }`}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>暂不继续，返回大厅</span>
          </button>
        </div>
      </div>
    </div>
  );
};
