import React from 'react';
import { AlertCircle, Clock } from 'lucide-react';

interface IdlePauseSettingControlProps {
  enabled: boolean;
  minutes: number;
  isLight: boolean;
  disabledInReadMode?: boolean;
  onToggle: (nextEnabled: boolean) => void;
  onChangeMinutes: (min: number) => void;
}

const MINUTE_PRESETS = [1, 3, 5, 10, 15];

export const IdlePauseSettingControl: React.FC<IdlePauseSettingControlProps> = ({
  enabled,
  minutes,
  isLight,
  disabledInReadMode = false,
  onToggle,
  onChangeMinutes,
}) => {
  return (
    <div
      title={disabledInReadMode ? '阅读/查看模式下此功能不生效' : undefined}
      className={`rounded-xl border px-3.5 py-2.5 space-y-2 transition ${
        disabledInReadMode
          ? isLight
            ? 'border-slate-100 bg-slate-100/80 text-slate-400'
            : 'border-white/5 bg-white/[0.02] text-slate-500'
          : isLight
            ? 'border-slate-100 bg-slate-50/80'
            : 'border-white/8 bg-white/[0.04]'
      }`}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Clock
              className={`h-3.5 w-3.5 shrink-0 ${
                disabledInReadMode ? 'text-slate-400' : 'text-amber-400'
              }`}
            />
            <span className="text-sm font-bold">无操作弹窗暂停</span>
            {disabledInReadMode && (
              <span
                className="group/idletip relative inline-flex items-center"
                title="阅读/查看模式下此功能不生效"
              >
                <AlertCircle className="h-3.5 w-3.5 text-amber-400 cursor-help" />
                <span className="pointer-events-none absolute bottom-full left-0 z-40 mb-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover/idletip:opacity-100 border border-white/10">
                  阅读/查看模式下此功能不生效
                </span>
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-400">
            超过设定时间无操作时弹出提示并暂停耗时统计
          </div>
        </div>
        <button
          type="button"
          role="switch"
          disabled={disabledInReadMode}
          aria-disabled={disabledInReadMode}
          aria-checked={enabled}
          aria-label="无操作弹窗暂停"
          onClick={() => {
            if (disabledInReadMode) return;
            onToggle(!enabled);
          }}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
            disabledInReadMode
              ? 'opacity-45 cursor-not-allowed bg-slate-400/50'
              : enabled
                ? 'bg-blue-600 cursor-pointer'
                : isLight
                  ? 'bg-slate-300 cursor-pointer'
                  : 'bg-slate-700 cursor-pointer'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
              enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {enabled && (
        <div
          className={`flex items-center justify-between gap-2 pt-1 ${
            disabledInReadMode ? 'opacity-45 pointer-events-none' : ''
          }`}
        >
          <span className="text-[11px] text-slate-400">挂机超时：</span>
          <div className="flex items-center gap-1">
            {MINUTE_PRESETS.map((min) => (
              <button
                key={min}
                type="button"
                disabled={disabledInReadMode}
                onClick={() => {
                  if (disabledInReadMode) return;
                  onChangeMinutes(min);
                }}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                  minutes === min
                    ? 'bg-blue-600 text-white'
                    : isLight
                      ? 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      : 'bg-white/8 text-slate-300 hover:bg-white/15'
                } ${disabledInReadMode ? 'cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {min}分
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
