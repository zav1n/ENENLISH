import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  FolderPlus,
  Headphones,
  Loader2,
  MessageSquare,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CourseCover } from '../components/CourseCover';
import { ContentTypeBadges, RoomModeBadges } from '../components/CourseTagBadges';
import { loadArticleCourseUnits } from '../data/englishArticleCourses';
import { api } from '../lib/api';
import { getCourseLevelMeta } from '../lib/courseLevel';
import type {
  ArticleCourseProgressResponse,
  EnglishArticleCourseMeta,
  EnglishArticleUnit,
} from '../types';

interface ArticleDetailPageProps {
  course: EnglishArticleCourseMeta;
  extraArticles?: EnglishArticleUnit[];
  progress?: ArticleCourseProgressResponse;
  onBack: () => void;
  onStartArticle: (articleIndex: number, initialMode: 'listen' | 'read') => void;
  onToggleJoin: (courseId: string, currentlyJoined: boolean) => Promise<void>;
  onRefresh: () => Promise<void>;
  onDeleteCustom?: (courseId: string) => Promise<void>;
}

export const ArticleDetailPage: React.FC<ArticleDetailPageProps> = ({
  course,
  extraArticles = [],
  progress,
  onBack,
  onStartArticle,
  onToggleJoin,
  onRefresh,
  onDeleteCustom,
}) => {
  const [units, setUnits] = useState<EnglishArticleUnit[]>(course.articles || []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [togglingJoin, setTogglingJoin] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // AI Generate Article Chapter Modal
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiStyle, setAiStyle] = useState<'passage' | 'dialogue'>('passage');
  const [aiHint, setAiHint] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [deleteArticleTarget, setDeleteArticleTarget] = useState<EnglishArticleUnit | null>(null);
  const [deletingArticle, setDeletingArticle] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadArticleCourseUnits(course, extraArticles)
      .then((loaded) => {
        if (active) setUnits(loaded);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : '加载文章列表失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [course, extraArticles]);

  const supportsListen = course.roomModes.includes('listen');
  const supportsRead = course.roomModes.includes('read');
  const levelMeta = getCourseLevelMeta(course.level);

  const stats = useMemo(() => {
    const total = units.length || course.articleCount || 0;
    const completed = progress?.summary.completedArticles || 0;
    const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
    const avgQuiz = progress?.summary.avgQuizPercent || 0;
    const totalMinutes = Math.round((progress?.summary.totalStudySeconds || 0) / 60);
    const nextIdx = Math.max(
      0,
      units.findIndex((u) => !progress?.progress?.[u.id]?.completed)
    );
    return { total, completed, pct, avgQuiz, totalMinutes, nextIdx };
  }, [units, course.articleCount, progress]);

  const handleJoinClick = async () => {
    if (togglingJoin) return;
    setTogglingJoin(true);
    try {
      await onToggleJoin(course.id, Boolean(course.isJoined));
    } finally {
      setTogglingJoin(false);
    }
  };

  const handleGenerateArticle = async () => {
    if (generating) return;
    const cleanTopic = aiTopic.trim();
    if (!cleanTopic) {
      setGenError('请填写想要生成的文章或对话主题');
      return;
    }
    setGenerating(true);
    setGenError('');
    try {
      await api.generateArticleUnitAI(course.id, {
        courseTitle: course.title,
        level: course.level,
        topic: cleanTopic,
        articleStyle: aiStyle,
        customHint: aiHint.trim() || undefined,
        orderIndex: units.length + 1,
      });
      setAiTopic('');
      setAiHint('');
      setAiModalOpen(false);
      await onRefresh();
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'AI 生成文章失败，请检查 AI 模型配置');
    } finally {
      setGenerating(false);
    }
  };

  const handleConfirmDeleteUnit = async () => {
    if (!deleteArticleTarget || deletingArticle) return;
    setDeletingArticle(true);
    try {
      await api.deleteArticleUnit(course.id, deleteArticleTarget.id);
      setDeleteArticleTarget(null);
      await onRefresh();
    } finally {
      setDeletingArticle(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Pinned Sticky Top Back Bar matching CourseDetailPage */}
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

      {/* Hero Card */}
      <div className="rounded-2xl bg-white p-6 shadow-xs border border-slate-100">
        <div className="flex flex-col lg:flex-row gap-6">
          <CourseCover
            theme={course.coverTheme}
            title={course.title}
            subtitle={course.subtitle}
            className="h-44 lg:h-auto lg:w-72 rounded-2xl shrink-0"
          />

          <div className="flex-1 min-w-0 flex flex-col justify-between">
            <div>
              {/* Separate Difficulty + 课程标识 + Topic */}
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${levelMeta.badgeClass}`}>
                  {levelMeta.label}
                </span>
                <ContentTypeBadges types={course.contentTypes} />
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {course.category}
                </span>
              </div>

              <h1 className="mt-3 text-2xl font-extrabold text-slate-900 leading-tight">
                {course.title}
              </h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{course.description}</p>

              {/* Dedicated 学习模式 Row */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-400">学习模式：</span>
                <RoomModeBadges modes={course.roomModes} />
              </div>

              {/* Overall Progress Bar */}
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                  <span>
                    完成进度 {stats.completed}/{stats.total} 篇
                    {stats.avgQuiz > 0 ? ` · 测验平均正确率 ${stats.avgQuiz}%` : ''}
                  </span>
                  <span className="font-bold text-blue-600 tabular-nums">{stats.pct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all duration-300"
                    style={{ width: `${stats.pct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Primary Actions */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {supportsListen && (
                <button
                  type="button"
                  disabled={units.length === 0}
                  onClick={() => onStartArticle(stats.nextIdx, 'listen')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#1d4ed8] disabled:opacity-50 transition cursor-pointer"
                >
                  <Headphones className="h-4 w-4" />
                  {stats.completed > 0 ? `继续听力：第 ${stats.nextIdx + 1} 篇` : '开始听力模式'}
                </button>
              )}
              {supportsRead && (
                <button
                  type="button"
                  disabled={units.length === 0}
                  onClick={() => onStartArticle(stats.nextIdx, 'read')}
                  className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 py-2.5 text-sm font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50 transition cursor-pointer"
                >
                  <BookOpen className="h-4 w-4" />
                  进入阅读模式
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setGenError('');
                  setAiModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:opacity-95 transition cursor-pointer"
              >
                <FolderPlus className="h-4 w-4" />
                AI 生成文章章节
              </button>

              <button
                type="button"
                disabled={togglingJoin}
                onClick={() => void handleJoinClick()}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
                  course.isJoined
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-600'
                }`}
              >
                {course.isJoined ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {course.isJoined ? '已加入我的课程' : '加入课程'}
              </button>

              {course.isCustom && onDeleteCustom ? (
                <button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-100 transition cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-4 w-4" />
                  删除自建课程
                </button>
              ) : (
                <div
                  className="group/del relative inline-flex"
                  title="此课程为内置课程无法删除, 删除仅对AI生成的课程/文章"
                >
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-semibold text-slate-400 cursor-not-allowed whitespace-nowrap"
                  >
                    <Trash2 className="h-4 w-4" />
                    删除课程
                  </button>
                  <div className="pointer-events-none absolute bottom-full right-0 mb-2 w-max max-w-[270px] rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/del:opacity-100 z-30">
                    此课程为内置课程无法删除, 删除仅对AI生成的课程/文章
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4 Summary Stats */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-slate-100">
          <div className="rounded-xl bg-slate-50/90 px-4 py-3 text-center">
            <div className="text-xs text-slate-500">文章总数</div>
            <div className="mt-1 text-xl font-extrabold text-slate-900">{stats.total} 篇</div>
          </div>
          <div className="rounded-xl bg-slate-50/90 px-4 py-3 text-center">
            <div className="text-xs text-slate-500">已完成篇目</div>
            <div className="mt-1 text-xl font-extrabold text-emerald-600">{stats.completed} 篇</div>
          </div>
          <div className="rounded-xl bg-slate-50/90 px-4 py-3 text-center">
            <div className="text-xs text-slate-500">理解测验均分</div>
            <div className="mt-1 text-xl font-extrabold text-blue-600">
              {stats.avgQuiz > 0 ? `${stats.avgQuiz}%` : '--'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50/90 px-4 py-3 text-center">
            <div className="text-xs text-slate-500">累计学习时长</div>
            <div className="mt-1 text-xl font-extrabold text-amber-600">{stats.totalMinutes} 分钟</div>
          </div>
        </div>
      </div>

      {/* Article Chapters List */}
      <div className="rounded-2xl bg-white p-6 shadow-xs border border-slate-100 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">文章目录（每篇含 5 道英文理解题）</h2>
          <span className="text-xs text-slate-400">支持文章与对话体裁 · 听力与阅读自由切换</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-slate-400 gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            正在加载文章目录...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {error}
          </div>
        ) : (
          <div className="space-y-3">
            {units.map((unit, idx) => {
              const p = progress?.progress?.[unit.id];
              const sentenceCount = unit.paragraphs.reduce((a, para) => a + para.sentences.length, 0);
              return (
                <div
                  key={unit.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border p-4 transition ${
                    p?.completed
                      ? 'border-emerald-300 bg-emerald-50/75 hover:border-emerald-400'
                      : 'border-slate-100 bg-[#fafcff] hover:border-blue-200 hover:bg-blue-50/20'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-blue-600 px-1.5 text-xs font-bold text-white tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          unit.articleStyle === 'dialogue'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200/80'
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-200/80'
                        }`}
                      >
                        {unit.articleStyle === 'dialogue' ? (
                          <MessageSquare className="h-3 w-3" />
                        ) : (
                          <FileText className="h-3 w-3" />
                        )}
                        {unit.articleStyle === 'dialogue' ? '双人对话' : '英文文章'}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                        {unit.topicTag}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        约 {unit.wordCount} 词 · {sentenceCount} 句 · {unit.questions.length} 题
                      </span>
                      {p?.completed && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          已完成
                          {p.quizScore !== null ? ` · ${p.quizScore}/${p.quizTotal}` : ''}
                        </span>
                      )}
                      {p && p.listenCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          已听 {p.listenCount} 遍
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2 text-base font-extrabold text-slate-900">
                      {unit.title}
                      <span className="ml-2 text-xs font-medium text-slate-500">
                        {unit.titleCn}
                      </span>
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">{unit.summaryCn}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {unit.isCustom ? (
                      <button
                        type="button"
                        onClick={() => setDeleteArticleTarget(unit)}
                        title="删除此 AI 生成篇目"
                        aria-label="删除篇目"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : (
                      <div
                        className="group/artdel relative inline-flex"
                        title="内置固定章节无法删除，仅支持删除「AI 生成文章章节」新增的章节"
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
                        <div className="pointer-events-none absolute bottom-full right-0 mb-2 w-max max-w-[260px] rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/artdel:opacity-100 z-30">
                          内置固定章节无法删除，仅支持删除「AI 生成文章章节」新增的章节
                        </div>
                      </div>
                    )}
                    {supportsListen && (
                      <button
                        type="button"
                        onClick={() => onStartArticle(idx, 'listen')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1d4ed8] transition cursor-pointer shadow-2xs"
                      >
                        <Headphones className="h-3.5 w-3.5" />
                        听力
                      </button>
                    )}
                    {supportsRead && (
                      <button
                        type="button"
                        onClick={() => onStartArticle(idx, 'read')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-blue-400 hover:text-blue-600 transition cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        阅读
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="删除自建文章课程"
        description={`确定永久删除「${course.title}」及其全部听力/阅读记录吗？`}
        confirmText="确认删除"
        danger
        busy={deleting}
        onCancel={() => !deleting && setDeleteOpen(false)}
        onConfirm={async () => {
          if (!onDeleteCustom) return;
          setDeleting(true);
          try {
            await onDeleteCustom(course.id);
            setDeleteOpen(false);
          } finally {
            setDeleting(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteArticleTarget)}
        title={`删除篇目「${deleteArticleTarget?.titleCn || deleteArticleTarget?.title || ''}」？`}
        description="删除后该 AI 生成的文章章节将被移除，无法恢复。"
        confirmText="确认删除"
        danger
        busy={deletingArticle}
        onCancel={() => !deletingArticle && setDeleteArticleTarget(null)}
        onConfirm={() => void handleConfirmDeleteUnit()}
      />

      {/* AI Generate Article Modal */}
      {aiModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => !generating && setAiModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">AI 生成精听精读篇目</h3>
                  <p className="text-[11px] text-slate-400">
                    自动生成中英对照全文 + 5 道英文理解测验题（匹配「{course.level}」难度）
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={generating}
                onClick={() => setAiModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">体裁类型</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAiStyle('passage')}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                      aiStyle === 'passage'
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    英文文章 / 独白
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiStyle('dialogue')}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                      aiStyle === 'dialogue'
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    双人对话 / 播客
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">文章主题 *</label>
                <input
                  type="text"
                  value={aiTopic}
                  disabled={generating}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="例如：为什么早起散步能提升专注力、咖啡文化发展史..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">补充要求（可选）</label>
                <textarea
                  rows={2}
                  value={aiHint}
                  disabled={generating}
                  onChange={(e) => setAiHint(e.target.value)}
                  placeholder="例如：多用日常高频词组，语气轻松像播客..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 resize-none"
                />
              </div>

              {genError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-600">
                  {genError}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={generating}
                onClick={() => setAiModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerateArticle()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-95 disabled:opacity-55 transition cursor-pointer"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    AI 正在生成...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    立即生成并添加
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
