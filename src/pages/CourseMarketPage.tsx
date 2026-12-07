import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, Sparkles } from 'lucide-react';
import { CourseCover } from '../components/CourseCover';
import { getCourseLevelMeta } from '../lib/courseLevel';
import type { CourseSummary } from '../types';

interface CourseMarketPageProps {
  courses: CourseSummary[];
  onJoinCourse: (courseId: string) => Promise<void>;
  onOpenCourse: (courseId: string) => void;
  onOpenAICreator: () => void;
}

const MARKET_CATEGORIES = ['全部', '实用口语', '职场商务', '应试备考', '我的自建'];

export const CourseMarketPage: React.FC<CourseMarketPageProps> = ({
  courses,
  onJoinCourse,
  onOpenCourse,
  onOpenAICreator,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('全部');
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (q && !c.title.toLowerCase().includes(q) && !c.subtitle.toLowerCase().includes(q)) {
        return false;
      }
      if (category !== '全部' && c.category !== category) return false;
      return true;
    });
  }, [courses, search, category]);

  const handleJoin = async (e: React.MouseEvent, courseId: string) => {
    e.stopPropagation();
    setJoiningId(courseId);
    try {
      await onJoinCourse(courseId);
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Search Banner */}
      <div className="rounded-2xl bg-white p-6 shadow-xs border border-slate-100 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-extrabold text-slate-900">课程市场</h1>
            <p className="mt-0.5 text-xs text-slate-500">
              精选高实用性口语、职场与考试课程，或随时粘贴语料让 AI 帮你 10 秒生成专属课程
            </p>
          </div>
          <button
            onClick={onOpenAICreator}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            AI 一键拆句建课
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="探索适合您的全新课程..."
            className="w-full rounded-xl bg-slate-100/90 pl-11 pr-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 border border-transparent outline-none transition"
          />
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {MARKET_CATEGORIES.map((cat) => {
              const cnt =
                cat === '全部'
                  ? courses.length
                  : courses.filter((c) => c.category === cat).length;
              return (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                    category === cat
                      ? 'bg-[#2563eb] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  }`}
                >
                  <span>{cat}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                      category === cat ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                    }`}
                  >
                    {cnt}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center text-xs">
            <span className="text-slate-400">共 {filtered.length} 门课程</span>
          </div>
        </div>
      </div>

      {/* 2-Column Rich Course Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((course) => {
          const levelMeta = getCourseLevelMeta(course.level);
          return (
            <div
              key={course.id}
              onClick={() => onOpenCourse(course.id)}
              className="group flex flex-col sm:flex-row overflow-hidden rounded-2xl bg-white border border-slate-100 shadow-xs hover:shadow-md hover:border-blue-200 transition cursor-pointer"
            >
              <CourseCover
                theme={course.coverTheme}
                title={course.title}
                compact
                className="aspect-[16/10] sm:aspect-auto sm:w-52 shrink-0"
              />
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${levelMeta.badgeClass}`}
                    >
                      {levelMeta.label}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                      {course.category}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-extrabold text-slate-900 group-hover:text-blue-600 transition line-clamp-1">
                    {course.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {course.description || course.subtitle}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-xs text-slate-400">
                    {course.totalLessons} 课节 · {course.totalSentences} 句
                  </span>
                  {course.isJoined ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCourse(course.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      已加入
                    </button>
                  ) : (
                    <button
                      disabled={joiningId === course.id}
                      onClick={(e) => void handleJoin(e, course.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#2563eb] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1d4ed8] transition cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {joiningId === course.id ? '加入中...' : '加入课程'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
