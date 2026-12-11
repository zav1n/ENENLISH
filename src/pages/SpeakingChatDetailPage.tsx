import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  FolderPlus,
  Loader2,
  MessageCircle,
  MessageSquare,
  Plus,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CourseCover } from '../components/CourseCover';
import { ContentTypeBadges, RoomModeBadges } from '../components/CourseTagBadges';
import { loadSpeakingChatChapters } from '../data/speakingChatCourses';
import { api } from '../lib/api';
import { getCourseLevelMeta } from '../lib/courseLevel';
import type {
  SpeakingChatChapter,
  SpeakingChatCourseMeta,
  SpeakingChatCourseStateItem,
} from '../types';

interface SpeakingChatDetailPageProps {
  course: SpeakingChatCourseMeta;
  courseState?: SpeakingChatCourseStateItem;
  onBack: () => void;
  onStartChapter: (chapterIndex: number) => void;
  onToggleJoin: (courseId: string, currentlyJoined: boolean) => Promise<void>;
  onRefresh: () => Promise<void>;
}

export const SpeakingChatDetailPage: React.FC<SpeakingChatDetailPageProps> = ({
  course,
  courseState,
  onBack,
  onStartChapter,
  onToggleJoin,
  onRefresh,
}) => {
  const [chapters, setChapters] = useState<SpeakingChatChapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [togglingJoin, setTogglingJoin] = useState(false);

  // AI Generate Chapter Modal State
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiHint, setAiHint] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SpeakingChatChapter | null>(null);
  const [deletingChapter, setDeletingChapter] = useState(false);

  const extraChapters = useMemo(() => courseState?.extraChapters || [], [courseState?.extraChapters]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadSpeakingChatChapters(course, extraChapters)
      .then((loaded) => {
        if (active) setChapters(loaded);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : '加载口语对话章节失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [course, extraChapters]);

  const levelMeta = getCourseLevelMeta(course.level);
  const completedSet = useMemo(
    () => new Set(courseState?.completedChapterIds || []),
    [courseState?.completedChapterIds]
  );

  const stats = useMemo(() => {
    const total = chapters.length || course.chapterCount || 0;
    const completed = completedSet.size;
    const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
    const sessionCount = courseState?.sessionCount || 0;
    const totalPhrases = chapters.reduce((acc, ch) => acc + (ch.phrases?.length || 0), 0);
    const nextIdx = Math.max(
      0,
      chapters.findIndex((ch) => !completedSet.has(ch.id))
    );
    return { total, completed, pct, sessionCount, totalPhrases, nextIdx };
  }, [chapters, course.chapterCount, completedSet, courseState?.sessionCount]);

  const handleJoinClick = async () => {
    if (togglingJoin) return;
    setTogglingJoin(true);
    try {
      await onToggleJoin(course.id, Boolean(course.isJoined));
    } finally {
      setTogglingJoin(false);
    }
  };

  const handleGenerateChapter = async () => {
    if (generating) return;
    const cleanTopic = aiTopic.trim();
    if (!cleanTopic) {
      setGenError('请填写想要练习的对话话题');
      return;
    }
    setGenerating(true);
    setGenError('');
    try {
      await api.generateSpeakingChatChapterAI(course.id, {
        courseTitle: course.title,
        level: course.level,
        topic: cleanTopic,
        customHint: aiHint.trim() || undefined,
        orderIndex: chapters.length + 1,
      });
      setAiTopic('');
      setAiHint('');
      setAiModalOpen(false);
      await onRefresh();
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'AI 生成章节失败，请检查 AI 模型配置');
    } finally {
      setGenerating(false);
    }
  };

  const handleConfirmDeleteChapter = async () => {
    if (!deleteTarget || deletingChapter) return;
    setDeletingChapter(true);
    try {
      await api.deleteSpeakingChatChapter(course.id, deleteTarget.id);
      setDeleteTarget(null);
      await onRefresh();
    } finally {
      setDeletingChapter(false);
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

      {/* Standard Hero Course Card matching CourseDetailPage */}
      <div className="flex flex-col md:flex-row gap-6 rounded-2xl bg-white p-6 shadow-xs border border-slate-100">
        <CourseCover
          theme={course.coverTheme}
          title={course.title}
          subtitle={course.subtitle}
          className="aspect-[16/10] w-full md:w-80 shrink-0 rounded-2xl shadow-sm"
        />

        <div className="flex flex-1 flex-col justify-between min-w-0">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-slate-900">{course.title}</h1>
              <span className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${levelMeta.badgeClass}`}>
                {levelMeta.label}
              </span>
              <ContentTypeBadges types={course.contentTypes} />
              <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {course.category}
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-500 leading-relaxed">{course.description}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-400">学习模式：</span>
              <RoomModeBadges modes={course.roomModes} compact />
            </div>

            <div className="mt-4 max-w-lg">
              <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                <span>
                  学习进度 {stats.pct}%（{stats.completed}/{stats.total} 话题）
                </span>
                <span className="font-semibold text-blue-600">
                  已存档 {stats.sessionCount} 场对话
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{ width: `${stats.pct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={chapters.length === 0}
              onClick={() => onStartChapter(stats.nextIdx)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#1d4ed8] disabled:opacity-50 transition cursor-pointer whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" />
              {stats.completed > 0 ? `继续对话：第 ${stats.nextIdx + 1} 章` : '开始第 1 章对话'}
            </button>

            <button
              type="button"
              onClick={() => {
                setGenError('');
                setAiModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:opacity-95 transition cursor-pointer whitespace-nowrap"
            >
              <FolderPlus className="h-4 w-4" />
              AI 生成话题章节
            </button>

            <button
              type="button"
              onClick={() => void handleJoinClick()}
              disabled={togglingJoin}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                course.isJoined
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-600'
              }`}
            >
              {togglingJoin ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : course.isJoined ? (
                <Check className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {course.isJoined ? '已加入我的课程' : '加入我的课程'}
            </button>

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
          </div>
        </div>
      </div>

      {/* Standard 4-Tile Learning Stats Card matching CourseDetailPage */}
      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
        <h2 className="text-sm font-bold text-slate-800 mb-4">学习统计</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
              <MessageSquare className="h-5 w-5" />
            </span>
            <div>
              <div className="text-lg font-extrabold text-slate-900">{stats.total} 章</div>
              <div className="text-xs text-slate-500">话题总数</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <div className="text-lg font-extrabold text-slate-900">{stats.completed} 章</div>
              <div className="text-xs text-slate-500">已练话题</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
              <MessageCircle className="h-5 w-5" />
            </span>
            <div>
              <div className="text-lg font-extrabold text-slate-900">{stats.sessionCount} 场</div>
              <div className="text-xs text-slate-500">已存档对话</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <div className="text-lg font-extrabold text-slate-900">{stats.totalPhrases} 个</div>
              <div className="text-xs text-slate-500">挑战词组</div>
            </div>
          </div>
        </div>
      </div>

      {/* Standard Single-Column Chapter Directory matching CourseDetailPage */}
      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold text-slate-800">章节目录</h2>
            <span className="text-xs text-slate-400">共 {chapters.length || course.chapterCount} 个话题</span>
          </div>
          <span className="text-xs text-slate-400 hidden sm:inline">
            结束并保存后的完整对话可在「错题本 → 口语对话」随时回看
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-14 text-slate-400 gap-2 text-sm">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            正在加载话题目录...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-6 text-center text-sm text-rose-600">
            {error}
          </div>
        ) : (
          <div className="space-y-3">
            {chapters.map((ch, idx) => {
              const done = completedSet.has(ch.id);
              return (
                <div
                  key={ch.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border p-4 transition ${
                    done
                      ? 'border-emerald-300 bg-emerald-50/75 hover:border-emerald-400'
                      : 'border-slate-100 bg-[#f8fafe] hover:border-blue-200 hover:bg-blue-50/30'
                  }`}
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 font-mono text-sm font-extrabold text-white">
                      {String(idx + 1).padStart(2, '0')}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900">{ch.titleCn}</h3>
                        <span className="text-xs font-medium text-slate-400">{ch.title}</span>
                        <span className="rounded-md bg-blue-50 border border-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                          {ch.topicTag}
                        </span>
                        {ch.isCustom && (
                          <span className="rounded-md bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            AI 生成
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs text-slate-500 line-clamp-2">{ch.scenarioDesc}</p>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="inline-flex items-center gap-1 text-slate-400 mr-1">
                          <UserRound className="h-3 w-3" />
                          伙伴：{ch.partnerName}
                        </span>
                        <span className="text-slate-300">|</span>
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <Sparkles className="h-3 w-3 text-amber-500" />
                          词组挑战：
                        </span>
                        {ch.phrases.map((p) => (
                          <span
                            key={p.phrase}
                            className="rounded-md bg-white border border-slate-200/80 px-2 py-0.5 font-medium text-slate-600"
                          >
                            {p.phrase}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {ch.isCustom ? (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ch)}
                        title="删除该章节"
                        aria-label="删除章节"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : (
                      <div
                        className="group/chdel relative inline-flex"
                        title="内置固定章节无法删除，仅支持删除「AI 生成话题章节」新增的章节"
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
                        <div className="pointer-events-none absolute bottom-full right-0 mb-2 w-max max-w-[260px] rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/chdel:opacity-100 z-30">
                          内置固定章节无法删除，仅支持删除「AI 生成话题章节」新增的章节
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => onStartChapter(idx)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-bold text-white hover:bg-[#1d4ed8] transition cursor-pointer shadow-2xs whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      进入对话
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* AI Generate New Topic Chapter Modal */}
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
                  <h3 className="text-base font-extrabold text-slate-900">AI 生成口语话题章节</h3>
                  <p className="text-[11px] text-slate-400">
                    自动生成开场对话、3 个挑战词组与多轮兜底提示（匹配「{course.level}」难度）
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
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  话题名称 *
                </label>
                <input
                  type="text"
                  value={aiTopic}
                  disabled={generating}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="例如：机场值机与托运、和朋友聊养宠物、讨论看演唱会..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  补充要求（可选）
                </label>
                <textarea
                  rows={3}
                  value={aiHint}
                  disabled={generating}
                  onChange={(e) => setAiHint(e.target.value)}
                  placeholder="例如：偏美式轻松口语，对方语气幽默一点，包含旅行订票相关词组..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-blue-500 resize-none"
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
                onClick={() => void handleGenerateChapter()}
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
      {/* Confirm Delete Custom Chapter Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`删除章节「${deleteTarget?.titleCn || ''}」？`}
        description="删除后该 AI 生成的对话话题章节将被移除，无法恢复（已保存到错题本的历史对话记录仍会保留）。"
        confirmText="确认删除"
        danger
        busy={deletingChapter}
        onCancel={() => !deletingChapter && setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDeleteChapter()}
      />
    </div>
  );
};
