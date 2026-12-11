import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ROOM_MODE_META } from '../lib/courseTaxonomy';
import type { RoomModeId } from '../types';
import { getRoomModeIcon } from './CourseTagBadges';

interface RoomModeSwitcherProps {
  modes: RoomModeId[];
  activeMode: RoomModeId;
  onChange: (mode: RoomModeId) => void;
  isLight: boolean;
}

/**
 * Adaptive Room Mode Switcher (strictly follows ENENLISH UI spec):
 * - 1 or 2 modes: segmented pill bar identical to 「单词混淆解析」
 * - 3+ modes: dropdown selector menu identical to 「日常口语精选」
 */
export const RoomModeSwitcher: React.FC<RoomModeSwitcherProps> = ({
  modes,
  activeMode,
  onChange,
  isLight,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  useEffect(() => {
    if (!dropdownOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dropdownOpen]);

  const effectiveModes = modes.length > 0 ? modes : [activeMode];
  const currentMeta = ROOM_MODE_META[activeMode] || ROOM_MODE_META[effectiveModes[0]];

  // 1 or 2 modes -> Segmented pill switcher (exact style from GrammarConfusionRoom)
  if (effectiveModes.length <= 2) {
    return (
      <div
        className={`inline-flex items-center rounded-xl p-0.5 border text-xs font-bold ${
          isLight ? 'border-slate-200 bg-slate-100' : 'border-white/10 bg-white/5'
        }`}
      >
        {effectiveModes.map((modeId) => {
          const meta = ROOM_MODE_META[modeId];
          const isActive = modeId === activeMode;
          const clickable = effectiveModes.length > 1;
          return (
            <button
              key={modeId}
              type="button"
              disabled={!clickable && isActive}
              onClick={() => {
                if (clickable && modeId !== activeMode) {
                  onChange(modeId);
                }
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                clickable ? 'cursor-pointer' : 'cursor-default'
              } ${
                isActive
                  ? 'bg-blue-600 text-white shadow-xs'
                  : isLight
                    ? 'text-slate-500 hover:text-slate-800'
                    : 'text-slate-400 hover:text-white'
              }`}
            >
              {getRoomModeIcon(modeId, 'h-3.5 w-3.5')}
              <span>{meta.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // 3+ modes -> Dropdown menu selector (exact style from PracticeRoom)
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setDropdownOpen((v) => !v)}
        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
          isLight
            ? 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100'
            : 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20'
        }`}
      >
        {getRoomModeIcon(currentMeta.id, 'h-3.5 w-3.5')}
        <span>{currentMeta.label}</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-80" />
      </button>

      {dropdownOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setDropdownOpen(false)} />
          <div
            className={`absolute right-0 top-10 z-40 w-56 animate-fade-up rounded-xl border p-1.5 shadow-2xl ${
              isLight ? 'border-slate-200 bg-white' : 'border-slate-700 bg-[#0d1118]'
            }`}
          >
            {effectiveModes.map((modeId) => {
              const meta = ROOM_MODE_META[modeId];
              const isActive = modeId === activeMode;
              return (
                <button
                  key={modeId}
                  type="button"
                  onClick={() => {
                    onChange(modeId);
                    setDropdownOpen(false);
                  }}
                  className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition cursor-pointer ${
                    isActive
                      ? isLight
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-cyan-500/15 text-cyan-300'
                      : isLight
                        ? 'text-slate-700 hover:bg-slate-100'
                        : 'text-slate-300 hover:bg-slate-800/90'
                  }`}
                >
                  <span className="mt-0.5">{getRoomModeIcon(modeId, 'h-3.5 w-3.5')}</span>
                  <div>
                    <div className="text-xs font-semibold">{meta.label}</div>
                    <div className="text-[10px] text-slate-500">{meta.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
