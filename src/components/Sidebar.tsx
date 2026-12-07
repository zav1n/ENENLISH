import React from 'react';
import {
  BookMarked,
  BookOpen,
  Compass,
  FileText,
  GraduationCap,
  Home,
  Settings,
  X,
} from 'lucide-react';
import type { NavTab } from '../types';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenSettings: () => void;
  onOpenAICreator?: () => void;
  mistakeCount?: number;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
  { id: 'home', label: '主页', icon: <Home className="h-[18px] w-[18px]" /> },
  { id: 'my-courses', label: '我的课程', icon: <BookOpen className="h-[18px] w-[18px]" /> },
  { id: 'market', label: '课程市场', icon: <Compass className="h-[18px] w-[18px]" /> },
  { id: 'mistakes', label: '错题本', icon: <BookMarked className="h-[18px] w-[18px]" /> },
  { id: 'vocab', label: '背单词', icon: <FileText className="h-[18px] w-[18px]" /> },
  { id: 'grammar', label: '语法', icon: <GraduationCap className="h-[18px] w-[18px]" /> },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onOpenSettings,
  mistakeCount = 0,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const navContent = (
    <div className="flex h-full w-[224px] shrink-0 flex-col border-r border-slate-200/80 bg-white px-3.5 py-5">
      {mobileOpen && onCloseMobile && (
        <div className="mb-3 flex items-center justify-between px-2 md:hidden">
          <span className="text-sm font-bold text-slate-800">导航菜单</span>
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Nav (Clean 6 learning modules) */}
      <nav className="flex-1 space-y-1">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile?.();
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium transition cursor-pointer ${
                active
                  ? 'bg-[#dbeafe] text-[#1d4ed8] font-semibold shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-3">
                <span className={active ? 'text-[#2563eb]' : 'text-slate-500'}>{item.icon}</span>
                <span>{item.label}</span>
              </span>
              {item.id === 'mistakes' && mistakeCount > 0 && (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-600">
                  {mistakeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Settings */}
      <div className="mt-4 border-t border-slate-100 pt-4">
        <button
          onClick={() => {
            onCloseMobile?.();
            onOpenSettings();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
        >
          <Settings className="h-4 w-4 text-slate-500" />
          <span>设置</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:flex h-full">{navContent}</aside>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex md:hidden bg-slate-900/45 backdrop-blur-xs"
          onClick={onCloseMobile}
        >
          <div onClick={(e) => e.stopPropagation()}>{navContent}</div>
        </div>
      )}
    </>
  );
};
