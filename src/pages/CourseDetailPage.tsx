import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FolderPlus,
  Loader2,
  Play,
  Repeat,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { CourseCover } from '../components/CourseCover';
import { ContentTypeBadges, RoomModeBadges } from '../components/CourseTagBadges';
import { api } from '../lib/api';
import { getCourseLevelMeta } from '../lib/courseLevel';
import { SENTENCE_ROOM_MODES } from '../lib/courseTaxonomy';
import { getCourseLastPos } from '../lib/lastStudyPosition';
import type { CourseDetailResponse, LessonSummary } from '../types';

interface CourseDetailPageProps {
  detail: CourseDetailResponse | null;
  loading: boolean;
  onBack: () => void;
  onStartLesson: (lessonId: string, startSentenceIndex?: number) => void;
  onRemoveCourse: (courseId: string, isCustom: boolean) => Promise<void>;
  onRefreshDetail: () => Promise<void>;
}

export const CourseDetailPage: React.FC<CourseDetailPageProps> = ({
  detail,
  loading,
  onBack,
  onStartLesson,
  onRemoveCourse,
  onRefreshDetail,
}) => {
  // Expand existing lesson modal state
  const [expandTarget, setExpandTarget] = useState<LessonSummary | null>(null);
  const [targetAddCount, setTargetAddCount] = useState<number>(20);
  const [expandStyle, setExpandStyle] = useState<'short' | 'long' | 'business' | 'exam'>('short');
  const [customHint, setCustomHint] = useState('');
  const [expanding, setExpanding] = useState(false);
  const [expandProgress, setExpandProgress] = useState({ added: 0, target: 0, totalNow: 0, provider: '' });
  const [expandError, setExpandError] = useState('');
  const cancelRef = useRef(false);

  // Add new lesson/chapter modal state
  const [addLessonOpen, setAddLessonOpen] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonDesc, setNewLessonDesc] = useState('');
  const [newLessonCount, setNewLessonCount] = useState<number>(10);
  const [creatingLesson, setCreatingLesson] = useState(false);
  const [createProgress, setCreateProgress] = useState({ added: 0, target: 0, provider: '' });
  const [createError, setCreateError] = useState('');
  const cancelCreateRef = useRef(false);

  // Delete lesson confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<LessonSummary | null>(null);
  const [deletingLesson, setDeletingLesson] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (!expandTarget && !addLessonOpen && !deleteTarget) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deleteTarget && !deletingLesson) {
          e.preventDefault();
          setDeleteTarget(null);
          setDeleteError('');
        } else if (expandTarget && !expanding) {
          e.preventDefault();
          setExpandTarget(null);
        } else if (addLessonOpen && !creatingLesson) {
          e.preventDefault();
          setAddLessonOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandTarget, expanding, addLessonOpen, creatingLesson, deleteTarget, deletingLesson]);

  if (loading || !detail) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-400">
        正在加载课程详情...
      </div>
    );
  }

  const { course, stats, lessons } = detail;
  const levelMeta = getCourseLevelMeta(course.level);
  const nextLesson = lessons.find((l) => !l.isCompleted) || lessons[0];
  const savedPos = getCourseLastPos(course.id);
  const savedLesson = savedPos ? lessons.find((l) => l.id === savedPos.lessonId) : undefined;
  const resumeLesson = savedLesson || nextLesson;
  const hasCourseProgress = Boolean(savedLesson) || course.completedSentences > 0;
  const resumeSentenceIdx = savedLesson
    ? Math.max(0, Math.min(Math.max(0, savedLesson.totalSentences - 1), savedPos!.sentenceIndex))
    : resumeLesson
      ? Math.max(
          0,
          Math.min(
            Math.max(0, resumeLesson.totalSentences - 1),
            resumeLesson.completedSentences
          )
        )
      : 0;

  const defaultStyleForCourse = (): 'short' | 'long' | 'business' | 'exam' => {
    if (course.category === '职场商务') return 'business';
    if (course.category === '应试备考') return 'exam';
    if (course.level === '高级') return 'long';
    return 'short';
  };

  const handleOpenExpand = (lesson: LessonSummary) => {
    setExpandTarget(lesson);
    setTargetAddCount(Math.max(10, Math.min(70, 100 - lesson.totalSentences) || 20));
    setExpandStyle(defaultStyleForCourse());
    setCustomHint('');
    setExpandError('');
    setExpandProgress({ added: 0, target: 0, totalNow: lesson.totalSentences, provider: '' });
  };

  const handleRunExpand = async () => {
    if (!expandTarget || expanding) return;
    const safeGoal = Math.max(1, Math.min(200, Math.floor(targetAddCount) || 10));
    setTargetAddCount(safeGoal);
    cancelRef.current = false;
    setExpanding(true);
    setExpandError('');
    let addedSoFar = 0;
    let totalNow = expandTarget.totalSentences;
    setExpandProgress({ added: 0, target: safeGoal, totalNow, provider: '' });

    try {
      while (addedSoFar < safeGoal && !cancelRef.current) {
        const batchSize = Math.min(8, safeGoal - addedSoFar);
        const res = await api.expandLessonAI(expandTarget.id, {
          count: batchSize,
          style: expandStyle,
          customHint,
        });
        addedSoFar += res.addedCount;
        totalNow = res.totalInLesson;
        setExpandProgress({
          added: addedSoFar,
          target: safeGoal,
          totalNow,
          provider: res.usedProvider,
        });
        await onRefreshDetail();
        if (res.addedCount === 0) break;
      }
    } catch (err) {
      setExpandError(err instanceof Error ? err.message : '扩充失败，请检查 AI 模型配置');
    } finally {
      setExpanding(false);
    }
  };

  const handleOpenAddLesson = () => {
    setAddLessonOpen(true);
    setNewLessonTitle(`Lesson ${lessons.length + 1}: `);
    setNewLessonDesc('');
    setNewLessonCount(10);
    setCreateError('');
    setCreateProgress({ added: 0, target: 0, provider: '' });
  };

  const handleCreateLessonWithAI = async () => {
    if (creatingLesson) return;
    const cleanTitle = newLessonTitle.trim();
    const cleanDesc = newLessonDesc.trim();
    if (!cleanTitle) {
      setCreateError('请先填写目录标题');
      return;
    }
    const safeGoal = Math.max(1, Math.min(100, Math.floor(newLessonCount) || 10));
    setNewLessonCount(safeGoal);
    cancelCreateRef.current = false;
    setCreatingLesson(true);
    setCreateError('');
    setCreateProgress({ added: 0, target: safeGoal, provider: '' });

    let createdLessonId: string | null = null;
    try {
      const style = defaultStyleForCourse();
      const firstBatch = Math.min(8, safeGoal);
      // Step 1: Atomic AI generation — only creates the lesson row in D1 if AI succeeds!
      const firstRes = await api.generateCourseLessonAI(course.id, {
        title: cleanTitle,
        description: cleanDesc || `${levelMeta.label}难度场景练习（${levelMeta.wordRangeLabel}）`,
        count: firstBatch,
        style,
      });
      createdLessonId = firstRes.lesson.id;
      let addedSoFar = firstRes.addedCount;
      setCreateProgress({
        added: addedSoFar,
        target: safeGoal,
        provider: firstRes.usedProvider,
      });

      // Step 2: Subsequent batches if user requested > 8 sentences
      while (addedSoFar < safeGoal && !cancelCreateRef.current) {
        const batchSize = Math.min(8, safeGoal - addedSoFar);
        const res = await api.expandLessonAI(createdLessonId, {
          count: batchSize,
          style,
          customHint: cleanDesc,
        });
        addedSoFar += res.addedCount;
        setCreateProgress({
          added: addedSoFar,
          target: safeGoal,
          provider: res.usedProvider,
        });
        if (res.addedCount === 0) break;
      }

      if (cancelCreateRef.current) {
        // User stopped early — roll back incomplete lesson so no half-baked chapter is added
        if (createdLessonId) {
          await api.deleteCourseLesson(createdLessonId).catch(() => undefined);
        }
        setCreateError('已取消生成，未添加目录。');
        setCreateProgress({ added: 0, target: 0, provider: '' });
        return;
      }

      await onRefreshDetail();
      setAddLessonOpen(false);
    } catch (err) {
      // Roll back if an error happened on a subsequent batch — NEVER leave failed chapter in directory!
      if (createdLessonId) {
        await api.deleteCourseLesson(createdLessonId).catch(() => undefined);
      }
      setCreateProgress({ added: 0, target: 0, provider: '' });
      setCreateError(
        `${err instanceof Error ? err.message : 'AI 生成目录失败，请检查 AI 模型配置'}（生成失败，未添加目录）`
      );
    } finally {
      setCreatingLesson(false);
    }
  };

  const handleConfirmDeleteLesson = async () => {
    if (!deleteTarget || deletingLesson) return;
    setDeletingLesson(true);
    setDeleteError('');
    try {
      await api.deleteCourseLesson(deleteTarget.id);
      setDeleteTarget(null);
      await onRefreshDetail();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : '删除目录失败，请重试');
    } finally {
      setDeletingLesson(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="sticky-detail-bar sticky -top-4 sm:-top-6 md:-top-7 z-20 -mx-4 sm:-mx-6 md:-mx-7 -mt-4 sm:-mt-6 md:-mt-7 px-4 sm:px-6 md:px-7 py-2.5 flex items-center gap-2.5 backdrop-blur-md border-b">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回课程列表"
          className="inline-flex h-8 w-8 md:h-auto md:w-auto items-center justify-center md:justify-start gap-1.5 rounded-lg text-sm font-medium text-slate-600 hover:text-blue-600 transition cursor-pointer shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden md:inline">返回课程列表</span>
        </button>
        <span className="text-xs sm:text-sm font-bold text-slate-700 truncate md:hidden">
          {course.title}
        </span>
      </div>

      {/* Hero Course Card (1:1 日常口语精选 Detail) */}
      <div className="flex flex-col md:flex-row gap-6 rounded-2xl bg-white p-6 shadow-xs border border-slate-100">
        <CourseCover
          theme={course.coverTheme}
          title={course.title}
          subtitle={course.subtitle}
          className="aspect-[16/10] w-full md:w-80 shrink-0 rounded-2xl shadow-sm"
        />

        <div className="flex flex-1 flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-slate-900">{course.title}</h1>
              <span className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${levelMeta.badgeClass}`}>
                {levelMeta.label} · {levelMeta.wordRangeLabel}
              </span>
              <ContentTypeBadges types={course.contentTypes?.length ? course.contentTypes : ['sentence']} />
              <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {course.category}
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-500 leading-relaxed">{course.description}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-400">学习模式：</span>
              <RoomModeBadges
                modes={course.roomModes?.length ? course.roomModes : SENTENCE_ROOM_MODES}
                compact
              />
            </div>

            <div className="mt-3 flex items-center gap-4 text-xs text-slate-400">
              <span>共 {course.totalLessons} 章节 · {course.totalSentences} 句</span>
            </div>

            <div className="mt-4 max-w-lg">
              <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                <span>
                  学习进度 {course.progressPercent}%（{course.completedLessons}/{course.totalLessons} 章）
                </span>
                <span className="font-semibold text-blue-600">
                  {course.completedSentences}/{course.totalSentences} 句
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{ width: `${course.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {resumeLesson && (
              <button
                type="button"
                onClick={() => onStartLesson(resumeLesson.id, resumeSentenceIdx)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#1d4ed8] transition cursor-pointer whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                {hasCourseProgress
                  ? `继续学习：第 ${resumeLesson.orderIndex} 章 第 ${resumeSentenceIdx + 1} 句`
                  : `开始学习：第 ${resumeLesson.orderIndex} 章 第 1 句`}
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenAddLesson}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:opacity-95 transition cursor-pointer whitespace-nowrap"
            >
              <FolderPlus className="h-4 w-4" />
              AI 生成句子章节
            </button>

            <button
              type="button"
              onClick={() => void onRemoveCourse(course.id, course.isCustom)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="h-4 w-4" />
              {course.isCustom ? '删除自建课程' : '移出我的课程'}
            </button>
          </div>
        </div>
      </div>

      {/* 4-Tile Learning Stats Card */}
      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
        <h2 className="text-sm font-bold text-slate-800 mb-4">学习统计</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
              <Repeat className="h-5 w-5" />
            </span>
            <div>
              <div className="text-lg font-extrabold text-slate-900">{stats.practiceTimes} 次</div>
              <div className="text-xs text-slate-500">练习次数</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <div className="text-lg font-extrabold text-slate-900">{stats.completedSentences} 句</div>
              <div className="text-xs text-slate-500">完成句子</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <AlertCircle className="h-5 w-5" />
            </span>
            <div>
              <div className="text-lg font-extrabold text-slate-900">{stats.mistakeCount} 题</div>
              <div className="text-xs text-slate-500">错题数</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <div className="text-lg font-extrabold text-slate-900">{stats.estimatedMinutes} 分钟</div>
              <div className="text-xs text-slate-500">学习时长</div>
            </div>
          </div>
        </div>
      </div>

      {/* Lesson Directory */}
      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold text-slate-800">章节目录</h2>
            <span className="text-xs text-slate-400">共 {lessons.length} 章节</span>
          </div>
        </div>

        <div className="space-y-3">
          {lessons.map((lesson) => {
            const pct =
              lesson.totalSentences > 0
                ? Math.round((lesson.completedSentences / lesson.totalSentences) * 100)
                : 0;
            return (
              <div
                key={lesson.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-100 bg-[#f8fafe] p-4 hover:border-blue-200 hover:bg-blue-50/30 transition"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-extrabold ${
                      lesson.isCompleted
                        ? 'bg-emerald-500 text-white'
                        : 'bg-blue-600 text-white'
                    }`}
                  >
                    {String(lesson.orderIndex).padStart(2, '0')}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900 truncate">{lesson.title}</h3>
                      {lesson.isCompleted && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          已完成
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 truncate">{lesson.description}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
                  <div className="text-right">
                    <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                      {lesson.completedSentences} / {lesson.totalSentences} 句
                    </span>
                    <div className="mt-1.5 h-1 w-24 overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenExpand(lesson)}
                    title="AI 扩充本节句子（支持自定义句数）"
                    aria-label="AI 扩充"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                  </button>
                  {lesson.isCustom || course.isCustom ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError('');
                        setDeleteTarget(lesson);
                      }}
                      title="删除该目录"
                      aria-label="删除目录"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : (
                    <div
                      className="group/ldel relative inline-flex"
                      title="内置固定章节无法删除，仅支持删除「AI 生成句子章节」新增的章节"
                    >
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        aria-label="内置固定章节无法删除"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-300 cursor-not-allowed"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <div className="pointer-events-none absolute bottom-full right-0 mb-2 w-max max-w-[260px] rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/ldel:opacity-100 z-30">
                        内置固定章节无法删除，仅支持删除「AI 生成句子章节」新增的章节
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onStartLesson(lesson.id)}
                    title={lesson.completedSentences > 0 ? '继续学习' : '开始学习'}
                    aria-label={lesson.completedSentences > 0 ? '继续学习' : '开始学习'}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563eb] text-white hover:bg-[#1d4ed8] transition cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-current" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* AI Lesson Expansion Modal (+10 / +20 / +50 / Up to 100 sentences!) */}
      {expandTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs select-text">
          <div className="w-full max-w-lg animate-fade-up rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-600">
                    <Sparkles className="h-3 w-3" />
                    AI 自动去重扩充章节
                  </div>
                  <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${levelMeta.badgeClass}`}>
                    当前难度：{levelMeta.label}（{levelMeta.wordRangeLabel}）
                  </span>
                </div>
                <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">
                  {expandTarget.title}
                </h3>
                <p className="text-xs text-slate-500">
                  当前已有 {expandProgress.totalNow || expandTarget.totalSentences} 句，AI 将严格按「{levelMeta.detailHint}」生成并写入 D1
                </p>
              </div>
              <button
                disabled={expanding}
                aria-label="关闭扩充弹窗"
                onClick={() => setExpandTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-600">选择本次扩充数量（支持自定义）</label>
                <span className="text-[11px] text-slate-400">范围 1–200 句</span>
              </div>
              <div
                className={`mt-2 grid gap-2 ${
                  expandTarget.totalSentences < 100 ? 'grid-cols-4' : 'grid-cols-3'
                }`}
              >
                {[
                  { val: 10, label: '+10 句' },
                  { val: 20, label: '+20 句' },
                  { val: 50, label: '+50 句' },
                  ...(expandTarget.totalSentences < 100
                    ? [
                        {
                          val: Math.max(10, 100 - expandTarget.totalSentences),
                          label: '扩至 100 句',
                        },
                      ]
                    : []),
                ].map((opt, i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={expanding}
                    onClick={() => setTargetAddCount(opt.val)}
                    className={`rounded-xl border py-2 text-xs font-bold transition cursor-pointer ${
                      targetAddCount === opt.val
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                <span className="text-xs font-medium text-slate-500 shrink-0">自定义句数</span>
                <input
                  type="number"
                  min={1}
                  max={200}
                  disabled={expanding}
                  value={targetAddCount}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    setTargetAddCount(Number.isNaN(n) ? 1 : Math.max(1, Math.min(200, n)));
                  }}
                  className="w-28 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                />
                <span className="text-xs text-slate-400">句（将自动分批生成去重）</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">场景风格（字数自动遵循当前难度）</label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(
                  [
                    ['short', '地道日常口语'],
                    ['long', '完整场景衔接表达'],
                    ['business', '职场专业表达'],
                    ['exam', '雅思托福高分句型'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    disabled={expanding}
                    onClick={() => setExpandStyle(id)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left transition cursor-pointer ${
                      expandStyle === id
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">补充主题要求（可选）</label>
              <input
                type="text"
                disabled={expanding}
                value={customHint}
                onChange={(e) => setCustomHint(e.target.value)}
                placeholder="例如：多加入美式口语连读、咖啡馆/点餐细节、常用短语..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {(expanding || expandProgress.added > 0) && (
              <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-blue-800">
                  <span>
                    {expanding
                      ? `正在分批生成中 (${expandProgress.added} / ${expandProgress.target} 句)...`
                      : `扩充完成！新增 ${expandProgress.added} 句（本节现共 ${expandProgress.totalNow} 句）`}
                  </span>
                  <span>
                    {expandProgress.target > 0
                      ? `${Math.min(100, Math.round((expandProgress.added / expandProgress.target) * 100))}%`
                      : ''}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-blue-200/70">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    style={{
                      width: `${
                        expandProgress.target > 0
                          ? Math.min(100, Math.max(6, (expandProgress.added / expandProgress.target) * 100))
                          : 0
                      }%`,
                    }}
                  />
                </div>
                {expandProgress.provider && (
                  <div className="text-[11px] text-blue-600/80">使用引擎：{expandProgress.provider}</div>
                )}
              </div>
            )}

            {expandError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {expandError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              {expanding ? (
                <button
                  type="button"
                  onClick={() => {
                    cancelRef.current = true;
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  停止后续批次
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setExpandTarget(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    关闭
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRunExpand()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 transition cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    开始 AI 扩充 (+{targetAddCount} 句)
                  </button>
                </>
              )}
              {expanding && <Loader2 className="h-4 w-4 animate-spin text-blue-600" />}
            </div>
          </div>
        </div>
      )}

      {/* Add New Chapter / Lesson Modal with AI One-Click Generation */}
      {addLessonOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs select-text">
          <div className="w-full max-w-lg animate-fade-up rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-600">
                    <FolderPlus className="h-3 w-3" />
                    添加课程目录
                  </div>
                  <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${levelMeta.badgeClass}`}>
                    当前难度：{levelMeta.label}（{levelMeta.wordRangeLabel}）
                  </span>
                </div>
                <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">
                  新增课节 · AI 一键生成句子
                </h3>
                <p className="text-xs text-slate-500">
                  AI 将按「{levelMeta.detailHint}」生成带音标与语法双视图的全新课节并自动显示到课程目录
                </p>
              </div>
              <button
                type="button"
                disabled={creatingLesson}
                onClick={() => setAddLessonOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">目录标题</label>
              <input
                type="text"
                disabled={creatingLesson}
                value={newLessonTitle}
                onChange={(e) => setNewLessonTitle(e.target.value)}
                placeholder="例如：Lesson 4: 咖啡馆点单与日常闲聊"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">目录描述 / 生成主题要求</label>
              <textarea
                rows={2}
                disabled={creatingLesson}
                value={newLessonDesc}
                onChange={(e) => setNewLessonDesc(e.target.value)}
                placeholder="例如：围绕点咖啡、加冰去糖、询问 Wi-Fi 与结账等实用高频口语场景..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none resize-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-600">生成句子数量（支持自定义）</label>
                <span className="text-[11px] text-slate-400">范围 1–100 句</span>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {[5, 10, 20, 30].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    disabled={creatingLesson}
                    onClick={() => setNewLessonCount(cnt)}
                    className={`rounded-xl border py-2 text-xs font-bold transition cursor-pointer ${
                      newLessonCount === cnt
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {cnt} 句
                  </button>
                ))}
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                <span className="text-xs font-medium text-slate-500 shrink-0">自定义句数</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  disabled={creatingLesson}
                  value={newLessonCount}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    setNewLessonCount(Number.isNaN(n) ? 1 : Math.max(1, Math.min(100, n)));
                  }}
                  className="w-28 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                />
                <span className="text-xs text-slate-400">句（遵循 {levelMeta.label} {levelMeta.wordRangeLabel}）</span>
              </div>
            </div>

            {(creatingLesson || createProgress.added > 0) && (
              <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-blue-800">
                  <span>
                    {creatingLesson
                      ? `AI 正在生成新目录 (${createProgress.added} / ${createProgress.target} 句)...`
                      : `已生成 ${createProgress.added} 句并加入课程目录！`}
                  </span>
                  <span>
                    {createProgress.target > 0
                      ? `${Math.min(100, Math.round((createProgress.added / createProgress.target) * 100))}%`
                      : ''}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-blue-200/70">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    style={{
                      width: `${
                        createProgress.target > 0
                          ? Math.min(100, Math.max(6, (createProgress.added / createProgress.target) * 100))
                          : 0
                      }%`,
                    }}
                  />
                </div>
                {createProgress.provider && (
                  <div className="text-[11px] text-blue-600/80">使用引擎：{createProgress.provider}</div>
                )}
              </div>
            )}

            {createError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {createError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              {creatingLesson ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      cancelCreateRef.current = true;
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100 cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    停止后续批次
                  </button>
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setAddLessonOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCreateLessonWithAI()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 transition cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    AI 一键生成目录 ({newLessonCount} 句)
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Lesson Double-Confirmation Modal (Displays Full Chapter Info) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs select-text">
          <div className="w-full max-w-md animate-fade-up rounded-2xl bg-white p-6 shadow-2xl border border-rose-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                  <Trash2 className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">确认删除该课程目录？</h3>
                  <p className="text-xs text-slate-500">二次提醒：删除后将无法恢复</p>
                </div>
              </div>
              <button
                type="button"
                disabled={deletingLesson}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError('');
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-rose-100 bg-rose-50/60 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 shrink-0">目录序号</span>
                <span className="font-mono font-bold text-slate-800">
                  Lesson {String(deleteTarget.orderIndex).padStart(2, '0')}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500 shrink-0">目录标题</span>
                <span className="font-bold text-slate-900 text-right">{deleteTarget.title}</span>
              </div>
              {deleteTarget.description && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-slate-500 shrink-0">目录简介</span>
                  <span className="text-slate-600 text-right line-clamp-2">{deleteTarget.description}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-rose-200/70">
                <span className="text-slate-500 shrink-0">包含句子与进度</span>
                <span className="font-bold text-rose-700">
                  共 {deleteTarget.totalSentences} 句（已完成 {deleteTarget.completedSentences} 句）
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              确认删除后，该目录下的全部句子及对应练习记录都会从数据库中永久删除，且剩余目录序号会自动顺延整理。
            </p>

            {deleteError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={deletingLesson}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                disabled={deletingLesson}
                onClick={() => void handleConfirmDeleteLesson()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 transition cursor-pointer"
              >
                {deletingLesson ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                确认删除目录
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
