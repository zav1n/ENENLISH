import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Flame,
  Play,
  Target,
  TrendingUp,
} from 'lucide-react';
import { CourseCover } from '../components/CourseCover';
import { formatDateKey, formatMonthKey, getDaysInMonth, getTodayDateKey } from '../lib/date';
import type { DashboardData, NavTab } from '../types';

interface HomePageProps {
  dashboard: DashboardData | null;
  loading: boolean;
  onStartLesson: (lessonId: string) => void;
  onOpenCourse: (courseId: string) => void;
  onNavigate: (tab: NavTab) => void;
  onStartMistakeReview: () => void;
}

const WEEKDAYS_SHORT = ['日', '一', '二', '三', '四', '五', '六'];
const WEEKDAYS_FULL = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

/** Build smooth cubic Bezier SVG path through data points */
function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const HomePage: React.FC<HomePageProps> = ({
  dashboard,
  loading,
  onStartLesson,
  onOpenCourse,
  onNavigate,
  onStartMistakeReview,
}) => {
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const todayStr = getTodayDateKey(nowDate);

  // Refresh local date if tab stays open across midnight
  useEffect(() => {
    const syncDate = () => {
      if (document.visibilityState !== 'visible') return;
      const fresh = new Date();
      if (getTodayDateKey(fresh) !== getTodayDateKey(nowDate)) {
        setNowDate(fresh);
      }
    };
    document.addEventListener('visibilitychange', syncDate);
    return () => document.removeEventListener('visibilitychange', syncDate);
  }, [nowDate]);

  // Independent month selectors for 练习趋势 & 学习日历
  const [trendMonth, setTrendMonth] = useState<{ year: number; month: number }>({
    year: nowDate.getFullYear(),
    month: nowDate.getMonth(),
  });
  const [calMonth, setCalMonth] = useState<{ year: number; month: number }>({
    year: nowDate.getFullYear(),
    month: nowDate.getMonth(),
  });
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
  const [visibleSeries, setVisibleSeries] = useState<{
    sentence: boolean;
    word: boolean;
    grammar: boolean;
    reading: boolean;
    listening: boolean;
    speaking: boolean;
  }>({
    sentence: true,
    word: true,
    grammar: true,
    reading: true,
    listening: true,
    speaking: true,
  });

  const toggleSeries = (key: 'sentence' | 'word' | 'grammar' | 'reading' | 'listening' | 'speaking') => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const logMap = useMemo(() => {
    const m = new Map<
      string,
      {
        sentences: number;
        durationSeconds: number;
        minutes: number;
        wordsNew: number;
        wordsReviewed: number;
        grammarGroups?: number;
        readingSeconds?: number;
        readingMinutes?: number;
        listeningSeconds?: number;
        listeningMinutes?: number;
        speakingTurns?: number;
        speakingSeconds?: number;
        speakingMinutes?: number;
        speakingSessions?: number;
      }
    >();
    for (const item of dashboard?.studyLogs || []) {
      m.set(item.date, item);
    }
    return m;
  }, [dashboard]);

  // Monthly Trend Data (1..daysInMonth for selected trendMonth)
  const monthlyTrendData = useMemo(() => {
    const days = getDaysInMonth(trendMonth.year, trendMonth.month);
    const list: Array<{
      day: number;
      dateKey: string;
      monthNum: number;
      weekdayLabel: string;
      sentences: number;
      words: number;
      wordsNew: number;
      wordsReviewed: number;
      grammarGroups: number;
      readingMinutes: number;
      listeningMinutes: number;
      speakingTurns: number;
      speakingMinutes: number;
      speakingSessions: number;
      minutes: number;
    }> = [];
    for (let d = 1; d <= days; d++) {
      const key = formatDateKey(trendMonth.year, trendMonth.month, d);
      const dt = new Date(trendMonth.year, trendMonth.month, d);
      const log = logMap.get(key);
      const wordsNew = log?.wordsNew || 0;
      const wordsReviewed = log?.wordsReviewed || 0;
      const readingMin =
        typeof log?.readingMinutes === 'number'
          ? log.readingMinutes
          : log?.readingSeconds
            ? Number((log.readingSeconds / 60).toFixed(1))
            : 0;
      const listeningMin =
        typeof log?.listeningMinutes === 'number'
          ? log.listeningMinutes
          : log?.listeningSeconds
            ? Number((log.listeningSeconds / 60).toFixed(1))
            : 0;
      const speakingMin =
        typeof log?.speakingMinutes === 'number'
          ? log.speakingMinutes
          : log?.speakingSeconds
            ? Number((log.speakingSeconds / 60).toFixed(1))
            : 0;
      list.push({
        day: d,
        dateKey: key,
        monthNum: trendMonth.month + 1,
        weekdayLabel: WEEKDAYS_FULL[dt.getDay()],
        sentences: log?.sentences || 0,
        words: wordsNew + wordsReviewed,
        wordsNew,
        wordsReviewed,
        grammarGroups: log?.grammarGroups || 0,
        readingMinutes: readingMin,
        listeningMinutes: listeningMin,
        speakingTurns: log?.speakingTurns || 0,
        speakingMinutes: speakingMin,
        speakingSessions: log?.speakingSessions || 0,
        minutes: log ? Number((log.durationSeconds / 60).toFixed(1)) : 0,
      });
    }
    return list;
  }, [trendMonth, logMap]);

  // Study Calendar Grid & Monthly Stats (Sun-Sat)
  const calendarModel = useMemo(() => {
    const { year, month } = calMonth;
    const daysCount = getDaysInMonth(year, month);
    const firstDow = new Date(year, month, 1).getDay(); // 0=Sun..6=Sat

    const cells: Array<{
      empty?: boolean;
      day?: number;
      dateKey?: string;
      studied?: boolean;
      isToday?: boolean;
      isPast?: boolean;
      sentences?: number;
      minutes?: number;
    }> = [];

    for (let i = 0; i < firstDow; i++) {
      cells.push({ empty: true });
    }

    let studiedDays = 0;
    let totalSecondsInMonth = 0;

    for (let d = 1; d <= daysCount; d++) {
      const key = formatDateKey(year, month, d);
      const log = logMap.get(key);
      const studied = Boolean(
        log &&
          (log.sentences > 0 ||
            log.durationSeconds > 0 ||
            log.wordsNew > 0 ||
            log.wordsReviewed > 0 ||
            (log.grammarGroups || 0) > 0 ||
            (log.readingSeconds || 0) > 0 ||
            (log.listeningSeconds || 0) > 0 ||
            (log.speakingTurns || 0) > 0 ||
            (log.speakingSeconds || 0) > 0)
      );
      if (studied) {
        studiedDays++;
        totalSecondsInMonth += log?.durationSeconds || 0;
      }
      cells.push({
        day: d,
        dateKey: key,
        studied,
        isToday: key === todayStr,
        isPast: key < todayStr,
        sentences: log?.sentences || 0,
        minutes: log ? Number((log.durationSeconds / 60).toFixed(1)) : 0,
      });
    }

    const avgMinutes =
      studiedDays > 0 ? Number((totalSecondsInMonth / 60 / studiedDays).toFixed(2)) : 0;

    return { cells, studiedDays, avgMinutes };
  }, [calMonth, logMap, todayStr]);

  // Recent 12 months list for quick month dropdown on 练习趋势
  const selectableMonths = useMemo(() => {
    const out: Array<{ year: number; month: number; key: string; label: string }> = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
      out.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        key: formatMonthKey(d.getFullYear(), d.getMonth()),
        label: `${d.getFullYear()}年${String(d.getMonth() + 1).padStart(2, '0')}月`,
      });
    }
    return out;
  }, [nowDate]);

  const shiftMonth = (
    setter: React.Dispatch<React.SetStateAction<{ year: number; month: number }>>,
    delta: number
  ) => {
    setter((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  if (loading && !dashboard) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-400">
        正在加载学习概览...
      </div>
    );
  }

  const today = dashboard?.today || {
    durationSeconds: 0,
    durationMinutes: 0,
    sentencesPracticed: 0,
    coursesPracticedCount: 0,
  };
  const totals = dashboard?.totals || { durationHours: 0, sentencesPracticed: 0, mistakesMade: 0, streakDays: 0 };
  const mistakes = dashboard?.mistakes || { active: 0, favoriteSentences: 0, mastered: 0 };
  const vocab = dashboard?.vocab || {
    totalWords: 0,
    savedWords: 0,
    learnedWords: 0,
    masteredWords: 0,
    todayNewWords: 0,
    todayReviewedWords: 0,
    streakDays: 0,
    masteryRate: 0,
  };

  // SVG Chart geometry for Monthly Practice Trend (6-Line: Sentences + Words + Grammar + Reading + Listening + Speaking)
  const chartW = 680;
  const chartH = 216;
  const padL = 34;
  const padR = 16;
  const padT = 20;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const rawMaxTrendVal = Math.max(
    4,
    ...monthlyTrendData.map((d) =>
      Math.max(
        visibleSeries.sentence ? d.sentences : 0,
        visibleSeries.word ? d.words : 0,
        visibleSeries.grammar ? d.grammarGroups : 0,
        visibleSeries.reading ? d.readingMinutes : 0,
        visibleSeries.listening ? d.listeningMinutes : 0,
        visibleSeries.speaking ? d.speakingTurns : 0
      )
    )
  );
  // Snap Y-axis ceiling to a clean even integer so horizontal gridlines read cleanly
  const maxTrendVal = Math.ceil(rawMaxTrendVal / 2) * 2;
  const yGridTicks = [0, Math.round(maxTrendVal / 2), maxTrendVal];

  const chartPoints = monthlyTrendData.map((d, idx) => {
    const x =
      monthlyTrendData.length > 1
        ? padL + (idx / (monthlyTrendData.length - 1)) * plotW
        : padL + plotW / 2;
    const ySentence = padT + plotH - (d.sentences / maxTrendVal) * plotH;
    const yWord = padT + plotH - (d.words / maxTrendVal) * plotH;
    const yGrammar = padT + plotH - (d.grammarGroups / maxTrendVal) * plotH;
    const yReading = padT + plotH - (d.readingMinutes / maxTrendVal) * plotH;
    const yListening = padT + plotH - (d.listeningMinutes / maxTrendVal) * plotH;
    const ySpeaking = padT + plotH - (d.speakingTurns / maxTrendVal) * plotH;
    return { x, y: ySentence, ySentence, yWord, yGrammar, yReading, yListening, ySpeaking, ...d };
  });

  const sentenceLinePath = buildSmoothPath(chartPoints.map((p) => ({ x: p.x, y: p.ySentence })));
  const sentenceAreaPath =
    chartPoints.length > 0
      ? `${sentenceLinePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${chartPoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const wordLinePath = buildSmoothPath(chartPoints.map((p) => ({ x: p.x, y: p.yWord })));
  const wordAreaPath =
    chartPoints.length > 0
      ? `${wordLinePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${chartPoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const grammarLinePath = buildSmoothPath(chartPoints.map((p) => ({ x: p.x, y: p.yGrammar })));
  const grammarAreaPath =
    chartPoints.length > 0
      ? `${grammarLinePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${chartPoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const readingLinePath = buildSmoothPath(chartPoints.map((p) => ({ x: p.x, y: p.yReading })));
  const readingAreaPath =
    chartPoints.length > 0
      ? `${readingLinePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${chartPoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const listeningLinePath = buildSmoothPath(chartPoints.map((p) => ({ x: p.x, y: p.yListening })));
  const listeningAreaPath =
    chartPoints.length > 0
      ? `${listeningLinePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${chartPoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const speakingLinePath = buildSmoothPath(chartPoints.map((p) => ({ x: p.x, y: p.ySpeaking })));
  const speakingAreaPath =
    chartPoints.length > 0
      ? `${speakingLinePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${chartPoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const hoveredPt = hoveredDayIdx !== null ? chartPoints[hoveredDayIdx] || null : null;
  const totalMonthSentences = monthlyTrendData.reduce((a, d) => a + d.sentences, 0);
  const totalMonthWords = monthlyTrendData.reduce((a, d) => a + d.words, 0);
  const totalMonthGrammar = monthlyTrendData.reduce((a, d) => a + d.grammarGroups, 0);
  const totalMonthReadingMin = Number(
    monthlyTrendData.reduce((a, d) => a + d.readingMinutes, 0).toFixed(1)
  );
  const totalMonthListeningMin = Number(
    monthlyTrendData.reduce((a, d) => a + d.listeningMinutes, 0).toFixed(1)
  );
  const totalMonthSpeakingTurns = monthlyTrendData.reduce((a, d) => a + d.speakingTurns, 0);

  const formatChineseDurationMin = (minutes: number): string => {
    if (!Number.isFinite(minutes) || minutes <= 0) return '0分钟';
    if (minutes >= 60) {
      const totalRounded = Math.round(minutes);
      const h = Math.floor(totalRounded / 60);
      const m = totalRounded % 60;
      return m > 0 ? `${h}小时${m}分钟` : `${h}小时`;
    }
    const clean = Number(minutes.toFixed(1));
    return `${clean}分钟`;
  };

  return (
    <div className="space-y-5">
      {/* 4 Core KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">今日练习时长</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            {today.durationMinutes >= 60 ? (
              <span className="text-2xl font-extrabold text-slate-900">
                {formatChineseDurationMin(today.durationMinutes)}
              </span>
            ) : (
              <>
                <span className="text-3xl font-extrabold text-slate-900">
                  {today.durationMinutes}
                </span>
                <span className="text-xs font-medium text-slate-500">分钟</span>
              </>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">今日练习 (句)</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Target className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-3xl font-extrabold text-blue-600">{today.sentencesPracticed}</span>
            <span className="text-xs font-medium text-slate-500">句</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">累计练习 (句)</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-3xl font-extrabold text-emerald-600">{totals.sentencesPracticed}</span>
            <span className="text-xs font-medium text-slate-500">句</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">连续天数</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
              <Flame className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-3xl font-extrabold text-rose-500">{totals.streakDays}</span>
            <span className="text-xs font-medium text-slate-500">天</span>
          </div>
        </div>
      </div>

      {/* Main 12-Col Bento Layout: Left (Recent Course + Monthly Trend), Right (Vocab Card + Study Calendar) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (7/12) */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. 最近课程 */}
          <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <BookOpen className="h-4 w-4 text-blue-600" />
                最近学习课程
              </div>
              <button
                onClick={() => onNavigate('my-courses')}
                className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
              >
                全部我的课程 →
              </button>
            </div>

            {dashboard?.continueInfo ? (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
                <CourseCover
                  theme={dashboard.continueInfo.coverTheme}
                  title={dashboard.continueInfo.courseTitle}
                  compact
                  className="h-24 w-40 shrink-0 rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-slate-900 truncate">
                    {dashboard.continueInfo.courseTitle}
                  </h3>
                  {dashboard.continueInfo.activeLesson && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md bg-blue-100 px-2 py-0.5 font-semibold text-blue-700">
                        Lesson {dashboard.continueInfo.activeLesson.orderIndex}
                      </span>
                      <span className="text-slate-600 font-medium">
                        {dashboard.continueInfo.activeLesson.title}
                      </span>
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700 font-medium">
                        本节已练 {dashboard.continueInfo.activeLesson.completedSentences}/
                        {dashboard.continueInfo.activeLesson.totalSentences} 句
                      </span>
                    </div>
                  )}
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                      <span>
                        课程总进度（已完成 {dashboard.continueInfo.completedLessons}/
                        {dashboard.continueInfo.totalLessons} 课节）
                      </span>
                      <span className="font-bold text-slate-700">
                        {dashboard.continueInfo.progressPercent}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all"
                        style={{ width: `${dashboard.continueInfo.progressPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
                <div className="flex sm:flex-col gap-2 shrink-0">
                  {dashboard.continueInfo.activeLesson && (
                    <button
                      onClick={() => onStartLesson(dashboard.continueInfo!.activeLesson!.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 transition cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      继续
                    </button>
                  )}
                  <button
                    onClick={() => onOpenCourse(dashboard.continueInfo!.courseId)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                  >
                    章节目录
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                还没有加入课程，前往课程市场挑选一门开始吧！
              </div>
            )}
          </div>

          {/* 2. 按月「练习趋势」四折线图（暖橙色句子 + 湖蓝色单词 + 薰衣草紫语法 + 翠绿阅读，点击图例可显隐） */}
          <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-orange-500 shrink-0" />
                <h2 className="text-[15px] font-bold text-slate-900 mr-0.5">练习趋势</h2>
                <button
                  type="button"
                  onClick={() => toggleSeries('sentence')}
                  aria-pressed={visibleSeries.sentence}
                  title={visibleSeries.sentence ? '点击隐藏句子折线' : '点击显示句子折线'}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    visibleSeries.sentence
                      ? 'bg-orange-50 text-orange-600 hover:bg-orange-100'
                      : 'bg-slate-100 text-slate-400 line-through hover:bg-slate-200/70'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      visibleSeries.sentence ? 'bg-[#f97316]' : 'bg-slate-300'
                    }`}
                  />
                  句子 {totalMonthSentences}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSeries('word')}
                  aria-pressed={visibleSeries.word}
                  title={visibleSeries.word ? '点击隐藏单词折线' : '点击显示单词折线'}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    visibleSeries.word
                      ? 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                      : 'bg-slate-100 text-slate-400 line-through hover:bg-slate-200/70'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      visibleSeries.word ? 'bg-[#3b82f6]' : 'bg-slate-300'
                    }`}
                  />
                  单词 {totalMonthWords}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSeries('grammar')}
                  aria-pressed={visibleSeries.grammar}
                  title={visibleSeries.grammar ? '点击隐藏语法折线' : '点击显示语法折线'}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    visibleSeries.grammar
                      ? 'bg-violet-50 text-violet-600 hover:bg-violet-100'
                      : 'bg-slate-100 text-slate-400 line-through hover:bg-slate-200/70'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      visibleSeries.grammar ? 'bg-[#8b5cf6]' : 'bg-slate-300'
                    }`}
                  />
                  语法 {totalMonthGrammar}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSeries('reading')}
                  aria-pressed={visibleSeries.reading}
                  title={visibleSeries.reading ? '点击隐藏阅读时间折线' : '点击显示阅读时间折线'}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    visibleSeries.reading
                      ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                      : 'bg-slate-100 text-slate-400 line-through hover:bg-slate-200/70'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      visibleSeries.reading ? 'bg-[#10b981]' : 'bg-slate-300'
                    }`}
                  />
                  阅读 {formatChineseDurationMin(totalMonthReadingMin)}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSeries('listening')}
                  aria-pressed={visibleSeries.listening}
                  title={visibleSeries.listening ? '点击隐藏听力时间折线' : '点击显示听力时间折线'}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    visibleSeries.listening
                      ? 'bg-cyan-50 text-cyan-700 hover:bg-cyan-100'
                      : 'bg-slate-100 text-slate-400 line-through hover:bg-slate-200/70'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      visibleSeries.listening ? 'bg-[#06b6d4]' : 'bg-slate-300'
                    }`}
                  />
                  听力 {formatChineseDurationMin(totalMonthListeningMin)}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSeries('speaking')}
                  aria-pressed={visibleSeries.speaking}
                  title={visibleSeries.speaking ? '点击隐藏口语对话折线' : '点击显示口语对话折线'}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    visibleSeries.speaking
                      ? 'bg-pink-50 text-pink-600 hover:bg-pink-100'
                      : 'bg-slate-100 text-slate-400 line-through hover:bg-slate-200/70'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      visibleSeries.speaking ? 'bg-[#ec4899]' : 'bg-slate-300'
                    }`}
                  />
                  口语 {totalMonthSpeakingTurns}
                </button>
              </div>

              {/* Month Picker Controls */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    shiftMonth(setTrendMonth, -1);
                    setHoveredDayIdx(null);
                  }}
                  title="上个月"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                >
                  <ChevronsLeft className="h-3.5 w-3.5" />
                </button>
                <select
                  aria-label="选择练习趋势月份"
                  value={formatMonthKey(trendMonth.year, trendMonth.month)}
                  onChange={(e) => {
                    const [y, m] = e.target.value.split('-').map(Number);
                    setTrendMonth({ year: y, month: m - 1 });
                    setHoveredDayIdx(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 outline-none focus:border-orange-400 cursor-pointer"
                >
                  {selectableMonths.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                  {!selectableMonths.some(
                    (o) => o.key === formatMonthKey(trendMonth.year, trendMonth.month)
                  ) && (
                    <option value={formatMonthKey(trendMonth.year, trendMonth.month)}>
                      {trendMonth.year}年{String(trendMonth.month + 1).padStart(2, '0')}月
                    </option>
                  )}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    shiftMonth(setTrendMonth, 1);
                    setHoveredDayIdx(null);
                  }}
                  title="下个月"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                >
                  <ChevronsRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Interactive Dual-Line SVG Area Chart */}
            <div
              className="relative w-full select-none"
              onMouseLeave={() => setHoveredDayIdx(null)}
            >
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-52 w-full overflow-visible"
                role="img"
                aria-label="按月练习趋势多维折线图"
              >
                <defs>
                  <linearGradient id="trendOrangeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f97316" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#f97316" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="trendBlueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.20" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="trendVioletFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="trendEmeraldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="trendCyanFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="trendPinkFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ec4899" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#ec4899" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Subtle Y-axis reference gridlines + scale labels */}
                {yGridTicks.map((tickVal) => {
                  const yPos = padT + plotH - (tickVal / maxTrendVal) * plotH;
                  return (
                    <g key={`ygrid-${tickVal}`}>
                      <line
                        x1={padL}
                        y1={yPos}
                        x2={padL + plotW}
                        y2={yPos}
                        stroke="#e2e8f0"
                        strokeDasharray={tickVal === 0 ? undefined : '3 3'}
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 6}
                        y={yPos + 3.5}
                        textAnchor="end"
                        fontSize="10"
                        fill="#94a3b8"
                      >
                        {tickVal}
                      </text>
                    </g>
                  );
                })}

                {/* Area Fills */}
                {visibleSeries.speaking && speakingAreaPath && (
                  <path d={speakingAreaPath} fill="url(#trendPinkFill)" />
                )}
                {visibleSeries.listening && listeningAreaPath && (
                  <path d={listeningAreaPath} fill="url(#trendCyanFill)" />
                )}
                {visibleSeries.reading && readingAreaPath && (
                  <path d={readingAreaPath} fill="url(#trendEmeraldFill)" />
                )}
                {visibleSeries.grammar && grammarAreaPath && (
                  <path d={grammarAreaPath} fill="url(#trendVioletFill)" />
                )}
                {visibleSeries.word && wordAreaPath && (
                  <path d={wordAreaPath} fill="url(#trendBlueFill)" />
                )}
                {visibleSeries.sentence && sentenceAreaPath && (
                  <path d={sentenceAreaPath} fill="url(#trendOrangeFill)" />
                )}

                {/* Line 1: Smooth Orange Sentence Line */}
                {visibleSeries.sentence && sentenceLinePath && (
                  <path
                    d={sentenceLinePath}
                    fill="none"
                    stroke="#f97316"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Line 2: Smooth Blue Word Line */}
                {visibleSeries.word && wordLinePath && (
                  <path
                    d={wordLinePath}
                    fill="none"
                    stroke="#3b82f6"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Line 3: Smooth Violet Grammar Line */}
                {visibleSeries.grammar && grammarLinePath && (
                  <path
                    d={grammarLinePath}
                    fill="none"
                    stroke="#8b5cf6"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Line 4: Smooth Emerald Reading Time Line */}
                {visibleSeries.reading && readingLinePath && (
                  <path
                    d={readingLinePath}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Line 5: Smooth Cyan Listening Time Line */}
                {visibleSeries.listening && listeningLinePath && (
                  <path
                    d={listeningLinePath}
                    fill="none"
                    stroke="#06b6d4"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Line 6: Smooth Pink Speaking Chat Turns Line */}
                {visibleSeries.speaking && speakingLinePath && (
                  <path
                    d={speakingLinePath}
                    fill="none"
                    stroke="#ec4899"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Vertical hover hairline + active point glows */}
                {hoveredPt && (
                  <>
                    <line
                      x1={hoveredPt.x}
                      y1={padT - 4}
                      x2={hoveredPt.x}
                      y2={padT + plotH}
                      stroke="#64748b"
                      strokeOpacity="0.4"
                      strokeDasharray="3 3"
                      strokeWidth="1.2"
                    />
                    {visibleSeries.sentence && (
                      <>
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.ySentence}
                          r="7"
                          fill="#f97316"
                          fillOpacity="0.22"
                        />
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.ySentence}
                          r="4"
                          fill="#ffffff"
                          stroke="#f97316"
                          strokeWidth="2.5"
                        />
                      </>
                    )}
                    {visibleSeries.word && (
                      <>
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.yWord}
                          r="7"
                          fill="#3b82f6"
                          fillOpacity="0.22"
                        />
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.yWord}
                          r="4"
                          fill="#ffffff"
                          stroke="#3b82f6"
                          strokeWidth="2.5"
                        />
                      </>
                    )}
                    {visibleSeries.grammar && (
                      <>
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.yGrammar}
                          r="7"
                          fill="#8b5cf6"
                          fillOpacity="0.22"
                        />
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.yGrammar}
                          r="4"
                          fill="#ffffff"
                          stroke="#8b5cf6"
                          strokeWidth="2.5"
                        />
                      </>
                    )}
                    {visibleSeries.reading && (
                      <>
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.yReading}
                          r="7"
                          fill="#10b981"
                          fillOpacity="0.22"
                        />
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.yReading}
                          r="4"
                          fill="#ffffff"
                          stroke="#10b981"
                          strokeWidth="2.5"
                        />
                      </>
                    )}
                    {visibleSeries.listening && (
                      <>
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.yListening}
                          r="7"
                          fill="#06b6d4"
                          fillOpacity="0.22"
                        />
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.yListening}
                          r="4"
                          fill="#ffffff"
                          stroke="#06b6d4"
                          strokeWidth="2.5"
                        />
                      </>
                    )}
                    {visibleSeries.speaking && (
                      <>
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.ySpeaking}
                          r="7"
                          fill="#ec4899"
                          fillOpacity="0.22"
                        />
                        <circle
                          cx={hoveredPt.x}
                          cy={hoveredPt.ySpeaking}
                          r="4"
                          fill="#ffffff"
                          stroke="#ec4899"
                          strokeWidth="2.5"
                        />
                      </>
                    )}
                  </>
                )}

                {/* Non-zero points subtle dots on visible lines */}
                {chartPoints.map((pt, idx) => (
                  <React.Fragment key={pt.dateKey}>
                    {visibleSeries.sentence && pt.sentences > 0 && hoveredDayIdx !== idx && (
                      <circle cx={pt.x} cy={pt.ySentence} r="2.6" fill="#f97316" />
                    )}
                    {visibleSeries.word && pt.words > 0 && hoveredDayIdx !== idx && (
                      <circle cx={pt.x} cy={pt.yWord} r="2.6" fill="#3b82f6" />
                    )}
                    {visibleSeries.grammar && pt.grammarGroups > 0 && hoveredDayIdx !== idx && (
                      <circle cx={pt.x} cy={pt.yGrammar} r="2.6" fill="#8b5cf6" />
                    )}
                    {visibleSeries.reading && pt.readingMinutes > 0 && hoveredDayIdx !== idx && (
                      <circle cx={pt.x} cy={pt.yReading} r="2.6" fill="#10b981" />
                    )}
                    {visibleSeries.listening && pt.listeningMinutes > 0 && hoveredDayIdx !== idx && (
                      <circle cx={pt.x} cy={pt.yListening} r="2.6" fill="#06b6d4" />
                    )}
                    {visibleSeries.speaking && pt.speakingTurns > 0 && hoveredDayIdx !== idx && (
                      <circle cx={pt.x} cy={pt.ySpeaking} r="2.6" fill="#ec4899" />
                    )}
                  </React.Fragment>
                ))}

                {/* X-axis sparse day labels (never collide 30日 with 31日 on 31-day months!) */}
                {chartPoints.map((pt, idx) => {
                  const isLast = idx === chartPoints.length - 1;
                  const showTick =
                    pt.day === 1 || isLast || (pt.day % 5 === 0 && pt.day <= chartPoints.length - 3);
                  if (!showTick) return null;
                  return (
                    <text
                      key={`tick-${pt.day}`}
                      x={pt.x}
                      y={chartH - 8}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#94a3b8"
                    >
                      {pt.day}日
                    </text>
                  );
                })}

                {/* Exact non-overlapping hover columns */}
                {chartPoints.map((pt, idx) => {
                  const stepW = plotW / Math.max(1, chartPoints.length - 1);
                  const isFirst = idx === 0;
                  const isLast = idx === chartPoints.length - 1;
                  const rectX = isFirst ? padL : pt.x - stepW / 2;
                  const rectW = isFirst || isLast ? stepW / 2 : stepW;
                  return (
                    <rect
                      key={`hit-${pt.dateKey}`}
                      x={rectX}
                      y={0}
                      width={Math.max(1, rectW)}
                      height={chartH}
                      fill="transparent"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoveredDayIdx(idx)}
                    />
                  );
                })}
              </svg>

              {/* Dark Translucent Floating Hover Tooltip (日期 + 句子线 + 单词线 + 语法线) */}
              {hoveredPt && (
                <div
                  className="pointer-events-none absolute top-2 z-20 rounded-xl bg-slate-900/90 px-3.5 py-2.5 text-xs text-white shadow-xl backdrop-blur-xs transition-all duration-75"
                  style={{
                    left: `${Math.min(68, Math.max(4, (hoveredPt.x / chartW) * 100 - 12))}%`,
                  }}
                >
                  <div className="font-semibold text-slate-100">
                    {hoveredPt.monthNum}月{hoveredPt.day}日 {hoveredPt.weekdayLabel}
                  </div>
                  {visibleSeries.sentence && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#f97316]" />
                      <span className="text-slate-200">
                        练习句子：<strong className="text-white font-bold">{hoveredPt.sentences}</strong> 句
                      </span>
                    </div>
                  )}
                  {visibleSeries.word && (
                    <div className="mt-1 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#3b82f6]" />
                      <span className="text-slate-200">
                        练习单词：<strong className="text-white font-bold">{hoveredPt.words}</strong> 词
                        {hoveredPt.words > 0 && (
                          <span className="ml-1 text-[10px] text-slate-400">
                            (新学 {hoveredPt.wordsNew} · 复习 {hoveredPt.wordsReviewed})
                          </span>
                        )}
                      </span>
                    </div>
                  )}
                  {visibleSeries.grammar && (
                    <div className="mt-1 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#8b5cf6]" />
                      <span className="text-slate-200">
                        语法辨析：<strong className="text-white font-bold">{hoveredPt.grammarGroups}</strong> 组
                      </span>
                    </div>
                  )}
                  {visibleSeries.reading && (
                    <div className="mt-1 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]" />
                      <span className="text-slate-200">
                        阅读时间：<strong className="text-white font-bold">{formatChineseDurationMin(hoveredPt.readingMinutes)}</strong>
                      </span>
                    </div>
                  )}
                  {visibleSeries.listening && (
                    <div className="mt-1 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#06b6d4]" />
                      <span className="text-slate-200">
                        听力时间：<strong className="text-white font-bold">{formatChineseDurationMin(hoveredPt.listeningMinutes)}</strong>
                      </span>
                    </div>
                  )}
                  {visibleSeries.speaking && (
                    <div className="mt-1 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#ec4899]" />
                      <span className="text-slate-200">
                        口语对话：<strong className="text-white font-bold">{hoveredPt.speakingTurns}</strong> 句
                        {hoveredPt.speakingMinutes > 0 && (
                          <span className="ml-1 text-[10px] text-slate-400">
                            ({hoveredPt.speakingSessions} 场 · {formatChineseDurationMin(hoveredPt.speakingMinutes)})
                          </span>
                        )}
                      </span>
                    </div>
                  )}
                  {hoveredPt.minutes > 0 && (
                    <div className="mt-1 pl-4 text-[11px] text-slate-400">
                      学习时长：{formatChineseDurationMin(hoveredPt.minutes)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 3. 错题快捷入口 */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-4 shadow-xs border border-slate-100">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                <BookMarked className="h-5 w-5" />
              </span>
              <div>
                <div className="text-sm font-bold text-slate-800">
                  待复习错题 {mistakes.active} 句 · 收藏句子 {mistakes.favoriteSentences} 句
                </div>
                <div className="text-xs text-slate-500">
                  练句房中连续出错的句子会自动收录，随时一键专项强化
                </div>
              </div>
            </div>
            <button
              onClick={() => (mistakes.active > 0 ? onStartMistakeReview() : onNavigate('mistakes'))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-600 transition cursor-pointer"
            >
              智能错题复习
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN (5/12): 词汇学习卡片 + 学习日历卡片 */}
        <div className="lg:col-span-5 space-y-5">
          {/* 1. 词汇学习卡片 (1:1 JuYou layout, synced live with 背单词!) */}
          <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-[18px] w-[18px] text-[#4B87FF]" />
                <h2 className="text-[15px] font-bold text-slate-900">词汇学习</h2>
              </div>
              <span className="text-[11px] text-slate-400">生词本 {vocab.savedWords} 词</span>
            </div>

            {/* Hero Dual 34px Counters */}
            <div className="mt-4 grid grid-cols-2 gap-4 px-1">
              <div>
                <div className="text-xs text-slate-500">累计学习 (词)</div>
                <div className="mt-1 text-[34px] font-extrabold leading-none tracking-tight text-slate-900">
                  {vocab.learnedWords}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">已掌握 (词)</div>
                <div className="mt-1 text-[34px] font-extrabold leading-none tracking-tight text-[#2C5AF4]">
                  {vocab.masteredWords}
                </div>
              </div>
            </div>

            {/* 2x2 Soft-Gray Stat Grid */}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#f5f7fc] px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">今日新学</div>
                <div className="mt-1 text-base font-extrabold text-slate-900">
                  {vocab.todayNewWords} <span className="text-xs font-normal text-slate-400">词</span>
                </div>
              </div>
              <div className="rounded-xl bg-[#f5f7fc] px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">今日复习</div>
                <div className="mt-1 text-base font-extrabold text-slate-900">
                  {vocab.todayReviewedWords} <span className="text-xs font-normal text-slate-400">词</span>
                </div>
              </div>
              <div className="rounded-xl bg-[#f5f7fc] px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">连续打卡</div>
                <div className="mt-1 text-base font-extrabold text-slate-900">
                  🔥 {vocab.streakDays} <span className="text-xs font-normal text-slate-400">天</span>
                </div>
              </div>
              <div className="rounded-xl bg-[#f5f7fc] px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">掌握率</div>
                <div className="mt-1 text-base font-extrabold text-emerald-600">
                  {vocab.masteryRate}%
                </div>
              </div>
            </div>

            {/* Full-width Royal Blue CTA -> 背单词 */}
            <button
              onClick={() => onNavigate('vocab')}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563eb] py-2.5 text-sm font-bold text-white shadow-sm shadow-blue-600/20 hover:bg-[#1d4ed8] transition cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              继续学习
            </button>
          </div>

          {/* 2. 学习日历卡片 (1:1 JuYou layout: Sun-Sat + lit royal-blue pills + bottom 3 stats) */}
          <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
            {/* Header + Legend */}
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-slate-900">学习日历</h2>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-[4px] bg-[#2563eb]" />
                  已学习
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-[4px] bg-slate-200" />
                  未学习
                </span>
              </div>
            </div>

            {/* Soft-Blue Month Nav Bar */}
            <div className="mt-3.5 flex items-center justify-between rounded-xl bg-[#eef4ff] px-3 py-2 text-slate-700">
              <button
                type="button"
                onClick={() => shiftMonth(setCalMonth, -1)}
                title="上个月"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-blue-600 hover:bg-white/80 transition cursor-pointer"
              >
                <ChevronsLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-extrabold text-slate-800">
                {calMonth.year}年{String(calMonth.month + 1).padStart(2, '0')}月
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(setCalMonth, 1)}
                title="下个月"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-blue-600 hover:bg-white/80 transition cursor-pointer"
              >
                <ChevronsRight className="h-4 w-4" />
              </button>
            </div>

            {/* Weekday Header: 日 一 二 三 四 五 六 */}
            <div className="mt-3 grid grid-cols-7 text-center text-xs font-medium text-slate-400">
              {WEEKDAYS_SHORT.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            {/* Monthly Days Grid */}
            <div className="mt-1 grid grid-cols-7 gap-1.5 text-center">
              {calendarModel.cells.map((cell, idx) => {
                if (cell.empty) {
                  return <div key={`empty-${idx}`} className="h-9" />;
                }
                const lit = Boolean(cell.studied);
                return (
                  <div
                    key={cell.dateKey}
                    title={
                      lit
                        ? `${cell.dateKey}：练习 ${cell.sentences} 句 · ${cell.minutes} 分钟`
                        : `${cell.dateKey}：未学习`
                    }
                    className={`mx-auto flex h-9 w-9 items-center justify-center rounded-[10px] transition ${
                      lit
                        ? 'bg-[#2563eb] text-white shadow-sm shadow-blue-600/25'
                        : cell.isToday
                          ? 'border border-blue-400 bg-blue-50/70 text-blue-700'
                          : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`text-xs ${lit || cell.isToday ? 'font-bold' : 'font-medium'}`}>
                      {cell.day}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bottom 4 Stats: 本月学习 / 连续天数 / 今天学习时长 / 月平均时长 */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-xl bg-[#f5f7fc] px-2 py-3 text-center">
                <div className="text-[11px] text-slate-500 whitespace-nowrap">本月学习</div>
                <div className="mt-1 text-base font-extrabold text-slate-900">
                  {calendarModel.studiedDays}{' '}
                  <span className="text-[11px] font-medium text-slate-400">天</span>
                </div>
              </div>
              <div className="rounded-xl bg-[#f5f7fc] px-2 py-3 text-center">
                <div className="text-[11px] text-slate-500 whitespace-nowrap">连续天数</div>
                <div className="mt-1 text-base font-extrabold text-blue-600">
                  {totals.streakDays}{' '}
                  <span className="text-[11px] font-medium text-slate-400">天</span>
                </div>
              </div>
              <div
                className="rounded-xl bg-[#f5f7fc] px-2 py-3 text-center"
                title={`今日累计学习 ${today.durationSeconds} 秒`}
              >
                <div className="text-[11px] text-slate-500 whitespace-nowrap">今天学习时长</div>
                <div className="mt-1 text-base font-extrabold text-emerald-600">
                  {today.durationMinutes >= 60 ? (
                    <>
                      {Number((today.durationMinutes / 60).toFixed(1))}{' '}
                      <span className="text-[11px] font-medium text-slate-400">小时</span>
                    </>
                  ) : (
                    <>
                      {today.durationMinutes}{' '}
                      <span className="text-[11px] font-medium text-slate-400">分</span>
                    </>
                  )}
                </div>
              </div>
              <div className="rounded-xl bg-[#f5f7fc] px-2 py-3 text-center">
                <div className="text-[11px] text-slate-500 whitespace-nowrap">月平均时长</div>
                <div className="mt-1 text-base font-extrabold text-slate-900">
                  {calendarModel.avgMinutes >= 60 ? (
                    <>
                      {Number((calendarModel.avgMinutes / 60).toFixed(1))}{' '}
                      <span className="text-[11px] font-medium text-slate-400">小时</span>
                    </>
                  ) : (
                    <>
                      {calendarModel.avgMinutes}{' '}
                      <span className="text-[11px] font-medium text-slate-400">分</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
