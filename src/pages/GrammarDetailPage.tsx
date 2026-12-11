import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  ExternalLink,
  FileCode2,
  FolderPlus,
  Layers,
  Loader2,
  Play,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { CourseCover } from '../components/CourseCover';
import { ContentTypeBadges, RoomModeBadges } from '../components/CourseTagBadges';
import { getCourseLevelMeta } from '../lib/courseLevel';
import {
  formatGrammarChapterTitle,
  getDeckExistingDedupeLists,
  getDeckTotals,
  getGrammarDeckById,
  stripGrammarChapterPrefix,
  toChineseChapterNumber,
  type GrammarChapter,
  type GrammarDeckMeta,
} from '../data/grammarConfusionData';
import { api } from '../lib/api';
import { getGrammarLastPos } from '../lib/lastStudyPosition';
import {
  buildExternalSkillPrompt,
  CONFUSION_MD_TEMPLATE,
  parseGrammarMarkdown,
  READING_MD_TEMPLATE,
} from '../lib/grammarMarkdown';
import type { GrammarProgressResponse } from '../types';

interface GrammarDetailPageProps {
  deckId: string;
  allDecks: GrammarDeckMeta[];
  onBack: () => void;
  onStartChapter: (chapterId: string, mode: 'learn' | 'read', startGroupIndex?: number) => void;
  onToggleJoinDeck: (deckId: string, currentlyJoined: boolean) => Promise<void>;
  onDeleteDeck: (deckId: string) => Promise<void>;
  onRefreshDecks: () => Promise<void>;
}

export const GrammarDetailPage: React.FC<GrammarDetailPageProps> = ({
  deckId,
  allDecks,
  onBack,
  onStartChapter,
  onToggleJoinDeck,
  onDeleteDeck,
  onRefreshDecks,
}) => {
  const deck = getGrammarDeckById(deckId, allDecks);
  const [progressData, setProgressData] = useState<GrammarProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedChapterIds, setExpandedChapterIds] = useState<Record<string, boolean>>({});
  const [togglingJoin, setTogglingJoin] = useState(false);

  // Delete deck modal
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Delete single chapter double-confirmation modal
  const [deleteChapterTarget, setDeleteChapterTarget] = useState<{
    chapter: GrammarChapter;
    completedGroups: number;
    totalGroups: number;
    totalSentences: number;
  } | null>(null);
  const [deletingChapter, setDeletingChapter] = useState(false);
  const [deleteChapterError, setDeleteChapterError] = useState('');

  // Lazy manifest state for WordLink 333-chapter companion dictionary
  const [wordlinkManifest, setWordlinkManifest] = useState<{
    totalWords: number;
    totalGroups: number;
    pairedGroups: number;
    standaloneGroups: number;
    chapters: Array<{
      id: string;
      orderIndex: number;
      title: string;
      subtitle: string;
      groupCount: number;
      pairedCount: number;
      standaloneCount: number;
      wordCount: number;
      firstWord: string;
      lastWord: string;
      file: string;
    }>;
  } | null>(null);
  const [wordlinkLoading, setWordlinkLoading] = useState(false);
  const [wordlinkPage, setWordlinkPage] = useState(1);
  const [wordlinkJumpInput, setWordlinkJumpInput] = useState('');
  const [wordSearchQuery, setWordSearchQuery] = useState('');
  const [wordIndexMap, setWordIndexMap] = useState<Record<string, number> | null>(null);
  const [wordIndexLoading, setWordIndexLoading] = useState(false);

  // Unified AI / MD Modal for BOTH "+ AI 新增章节" and "✨ AI 扩充本节"
  const [materialModal, setMaterialModal] = useState<
    | { kind: 'add-chapter' }
    | { kind: 'expand-chapter'; chapter: GrammarChapter }
    | null
  >(null);
  const [importTab, setImportTab] = useState<'ai' | 'markdown'>('ai');
  const [chapterTitleInput, setChapterTitleInput] = useState('');
  const [topicInput, setTopicInput] = useState('');
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [targetCount, setTargetCount] = useState<number | 'auto'>('auto');
  const [mdInput, setMdInput] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [submittingMaterial, setSubmittingMaterial] = useState(false);
  const [materialProgress, setMaterialProgress] = useState('');
  const [materialError, setMaterialError] = useState('');

  const loadProgress = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getGrammarProgress(deckId);
      setProgressData(res);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [deckId]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  // Load WordLink manifest lazily when opening the 25,308-word WordLink deck
  useEffect(() => {
    if (!deck || deck.readingLayout !== 'wordlink' || !deck.manifestUrl) {
      setWordlinkManifest(null);
      return;
    }
    let active = true;
    setWordlinkLoading(true);
    setWordlinkPage(1);
    setWordSearchQuery('');
    void fetch(deck.manifestUrl)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setWordlinkManifest(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setWordlinkLoading(false);
      });
    return () => {
      active = false;
    };
  }, [deck?.id, deck?.readingLayout, deck?.manifestUrl]);

  // Lazily fetch 25,308-word index on first WordLink search keystroke (never cancelled mid-typing!)
  const hasWordSearchQuery = wordSearchQuery.trim().length > 0;
  useEffect(() => {
    if (!deck || deck.readingLayout !== 'wordlink') return;
    if (!hasWordSearchQuery || wordIndexMap) return;
    let cancelled = false;
    setWordIndexLoading(true);
    void fetch('/data/wordlink/word-index.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setWordIndexMap(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setWordIndexLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [deck?.readingLayout, hasWordSearchQuery, wordIndexMap]);

  const wordSearchMatches = useMemo(() => {
    const q = wordSearchQuery.trim().toLowerCase();
    if (!q || !wordIndexMap) return [];
    const exact: Array<[string, number]> = [];
    const prefix: Array<[string, number]> = [];
    const contains: Array<[string, number]> = [];
    for (const [w, chOrder] of Object.entries(wordIndexMap)) {
      if (w === q) exact.push([w, chOrder]);
      else if (w.startsWith(q)) {
        if (prefix.length < 18) prefix.push([w, chOrder]);
      } else if (q.length >= 2 && w.includes(q)) {
        if (contains.length < 10) contains.push([w, chOrder]);
      }
      if (exact.length + prefix.length >= 20) break;
    }
    return [...exact, ...prefix, ...contains].slice(0, 18);
  }, [wordSearchQuery, wordIndexMap]);

  useEffect(() => {
    if (!deleteOpen && !deleteChapterTarget && !materialModal) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deleteChapterTarget && !deletingChapter) {
          e.preventDefault();
          setDeleteChapterTarget(null);
          setDeleteChapterError('');
        } else if (deleteOpen && !deleting) {
          e.preventDefault();
          setDeleteOpen(false);
        } else if (materialModal && !submittingMaterial) {
          e.preventDefault();
          setMaterialModal(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteOpen, deleting, deleteChapterTarget, deletingChapter, materialModal, submittingMaterial]);

  if (!deck) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500 border border-slate-100">
        未找到该语法专题
      </div>
    );
  }

  const isReadingDeck = deck.deckType === 'reading';
  const isArticleDeck = deck.readingLayout === 'article';
  const isWordlinkDeck = deck.readingLayout === 'wordlink';
  const totals = getDeckTotals(deck);
  const progressMap = progressData?.progress || {};
  const existingDedupe = getDeckExistingDedupeLists(deck);

  // Merge external WordLink chapters (if any) with deck chapters
  const effectiveChapters: GrammarChapter[] = isWordlinkDeck
    ? [
        ...(wordlinkManifest?.chapters || []).map((mc) => ({
          id: mc.id,
          orderIndex: mc.orderIndex,
          title: mc.title,
          subtitle: mc.subtitle,
          description: mc.subtitle,
          groups: [],
          readingSections: [],
          externalChapterFile: mc.file,
          wordCount: mc.wordCount,
          groupCountOverride: mc.groupCount,
          isBuiltin: true,
        })),
        ...deck.chapters,
      ]
    : deck.chapters;

  const chapterStats = effectiveChapters.map((ch) => {
    if (isArticleDeck) {
      const done = Boolean(progressMap[ch.id]?.isCompleted);
      return {
        chapter: ch,
        completedGroups: done ? 1 : 0,
        totalGroups: 1,
        completedSentences: done ? 1 : 0,
        totalSentences: 0,
        isCompleted: done,
        pct: done ? 100 : 0,
        firstIncompleteIdx: 0,
      };
    }

    if (isWordlinkDeck) {
      const chTotalGroups = ch.groupCountOverride || (ch.readingSections?.length || 50);
      const chapterMarkedDone = Boolean(progressMap[ch.id]?.isCompleted);
      let completedInCh = 0;
      let firstInc = 0;
      let foundInc = false;

      if (ch.externalChapterFile) {
        for (let i = 1; i <= chTotalGroups; i++) {
          const gid = `${ch.id}-g${String(i).padStart(2, '0')}`;
          if (progressMap[gid]?.isCompleted) {
            completedInCh++;
          } else if (!foundInc) {
            firstInc = i - 1;
            foundInc = true;
          }
        }
      } else {
        const secs = ch.readingSections || [];
        for (const s of secs) {
          if (progressMap[s.id]?.isCompleted) completedInCh++;
        }
      }

      const isDone = chapterMarkedDone || (chTotalGroups > 0 && completedInCh >= chTotalGroups);
      const pct = isDone
        ? 100
        : chTotalGroups > 0
          ? Math.round((completedInCh / chTotalGroups) * 100)
          : 0;

      return {
        chapter: ch,
        completedGroups: isDone ? chTotalGroups : completedInCh,
        totalGroups: chTotalGroups,
        completedSentences: completedInCh,
        totalSentences: ch.wordCount || 0,
        isCompleted: isDone,
        pct,
        firstIncompleteIdx: foundInc ? firstInc : 0,
      };
    }

    if (isReadingDeck) {
      const secs = ch.readingSections || [];
      let completedSecs = 0;
      let totalExamples = 0;
      for (const s of secs) {
        totalExamples += s.examples.length;
        if (progressMap[s.id]?.isCompleted) completedSecs++;
      }
      const isCompleted = secs.length > 0 && completedSecs >= secs.length;
      const pct = secs.length > 0 ? Math.round((completedSecs / secs.length) * 100) : 0;
      return {
        chapter: ch,
        completedGroups: completedSecs,
        totalGroups: secs.length,
        completedSentences: completedSecs,
        totalSentences: totalExamples,
        isCompleted,
        pct,
        firstIncompleteIdx: 0,
      };
    }

    let completedGroups = 0;
    let completedSentences = 0;
    let totalSentences = 0;
    let firstIncompleteIdx = 0;
    let foundIncomplete = false;

    ch.groups.forEach((g, idx) => {
      totalSentences += g.sentences.length;
      const p = progressMap[g.id];
      if (p?.isCompleted) {
        completedGroups++;
      } else if (!foundIncomplete) {
        firstIncompleteIdx = idx;
        foundIncomplete = true;
      }
      if (p?.completedSentenceIds) {
        completedSentences += Math.min(g.sentences.length, p.completedSentenceIds.length);
      }
    });

    const isCompleted = ch.groups.length > 0 && completedGroups >= ch.groups.length;
    const pct = ch.groups.length > 0 ? Math.round((completedGroups / ch.groups.length) * 100) : 0;

    return {
      chapter: ch,
      completedGroups,
      totalGroups: ch.groups.length,
      completedSentences,
      totalSentences,
      isCompleted,
      pct,
      firstIncompleteIdx: foundIncomplete ? firstIncompleteIdx : 0,
    };
  });

  const totalCompletedGroups = chapterStats.reduce((sum, s) => sum + s.completedGroups, 0);
  const totalCompletedSentences = chapterStats.reduce((sum, s) => sum + s.completedSentences, 0);
  const completedChapters = chapterStats.filter((s) => s.isCompleted).length;
  const overallPercent =
    isArticleDeck || isWordlinkDeck
      ? totals.totalChapters > 0
        ? Math.min(100, Math.round((completedChapters / totals.totalChapters) * 100))
        : 0
      : totals.totalGroups > 0
        ? Math.min(100, Math.round((totalCompletedGroups / totals.totalGroups) * 100))
        : 0;

  const nextChapterStat = chapterStats.find((s) => !s.isCompleted) || chapterStats[0];

  // Remember exact last-studied chapter + group for「继续学习：第 X 章 第 Y 组」
  const savedLastPos = getGrammarLastPos(deck.id);
  const savedChapterStat = savedLastPos
    ? chapterStats.find((s) => s.chapter.id === savedLastPos.chapterId)
    : undefined;
  const hasAnyLearningProgress = Boolean(savedChapterStat) || totalCompletedGroups > 0;
  const resumeChapterStat = savedChapterStat || nextChapterStat;
  const resumeGroupIdx = savedChapterStat
    ? Math.max(
        0,
        Math.min(Math.max(0, savedChapterStat.totalGroups - 1), savedLastPos!.groupIndex)
      )
    : resumeChapterStat?.firstIncompleteIdx || 0;
  const isBuiltinProtected = !deck.isCustom;

  const toggleExpandChapter = (chapterId: string) => {
    setExpandedChapterIds((prev) => ({ ...prev, [chapterId]: !prev[chapterId] }));
  };

  const openAddChapterModal = () => {
    const nextOrder = effectiveChapters.length + 1;
    setMaterialModal({ kind: 'add-chapter' });
    setImportTab('ai');
    setChapterTitleInput(`第${toChineseChapterNumber(nextOrder)}章：`);
    // Default pre-fill with current deck description as requested!
    setTopicInput(deck.description || deck.subtitle || deck.title);
    setCustomSkillInput('');
    setTargetCount('auto');
    setMdInput('');
    setMaterialError('');
    setMaterialProgress('');
  };

  const openExpandChapterModal = (chapter: GrammarChapter) => {
    setMaterialModal({ kind: 'expand-chapter', chapter });
    setImportTab('ai');
    setChapterTitleInput(chapter.title);
    setTopicInput(chapter.description || chapter.subtitle || chapter.title);
    setCustomSkillInput('');
    setTargetCount('auto');
    setMdInput('');
    setMaterialError('');
    setMaterialProgress('');
  };

  const handleToggleJoin = async () => {
    if (togglingJoin) return;
    setTogglingJoin(true);
    try {
      await onToggleJoinDeck(deck.id, Boolean(deck.isJoined));
    } finally {
      setTogglingJoin(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await onDeleteDeck(deck.id);
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmDeleteChapter = async () => {
    if (!deleteChapterTarget || deletingChapter) return;
    setDeletingChapter(true);
    setDeleteChapterError('');
    try {
      await api.deleteGrammarChapter(deck.id, deleteChapterTarget.chapter.id);
      await Promise.all([onRefreshDecks(), loadProgress()]);
      setDeleteChapterTarget(null);
    } catch (err) {
      setDeleteChapterError(err instanceof Error ? err.message : '删除章节失败，请稍后重试');
    } finally {
      setDeletingChapter(false);
    }
  };

  const handleCopyExternalSkill = async () => {
    const flavor = isReadingDeck ? 'reading' : 'confusion';
    const basePrompt = buildExternalSkillPrompt(flavor, topicInput || deck.title);
    const dedupNote =
      existingDedupe.contrastSets.length > 0
        ? `\n注意：以下词组已存在于本课本中，绝对不可重复：${existingDedupe.contrastSets.slice(0, 80).join('、')}`
        : '';
    try {
      await navigator.clipboard.writeText(basePrompt + dedupNote);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      setMaterialError('无法复制到剪贴板，请手动复制示例模版');
    }
  };

  const handleSubmitMaterial = async () => {
    if (!materialModal || submittingMaterial) return;
    setMaterialError('');
    setMaterialProgress('');

    // Deduplication helper by normalized sorted contrast word set
    const seenNormSet = new Set<string>(
      existingDedupe.contrastSets.map((label) =>
        [...new Set(label.split('/').map((w) => w.trim().toLowerCase()))].sort().join('|')
      )
    );
    const seenTitleSet = new Set<string>(existingDedupe.titles.map((t) => t.toLowerCase().trim()));

    const filterUniqueGroups = (groups: GrammarChapter['groups'], chId: string) => {
      const accepted: GrammarChapter['groups'] = [];
      for (const g of groups) {
        const norm = [...new Set(g.contrastWords.map((w) => w.trim().toLowerCase()))]
          .sort()
          .join('|');
        if (!norm || seenNormSet.has(norm)) continue;
        seenNormSet.add(norm);
        accepted.push({ ...g, chapterId: chId });
      }
      return accepted;
    };

    const filterUniqueSections = (secs: NonNullable<GrammarChapter['readingSections']>) => {
      const accepted: NonNullable<GrammarChapter['readingSections']> = [];
      for (const s of secs) {
        const norm = s.title.toLowerCase().trim();
        if (norm && seenTitleSet.has(norm)) continue;
        if (norm) seenTitleSet.add(norm);
        accepted.push(s);
      }
      return accepted;
    };

    setSubmittingMaterial(true);
    try {
      if (importTab === 'markdown') {
        if (!mdInput.trim()) {
          setMaterialError('请先粘贴 Markdown 内容，或点击「填入示例模版」');
          return;
        }
        const parsed = parseGrammarMarkdown(mdInput);
        if (materialModal.kind === 'add-chapter') {
          const ts = Date.now();
          const userCustomTitle = stripGrammarChapterPrefix(chapterTitleInput)
            ? chapterTitleInput.trim()
            : '';
          const prepared = parsed.chapters
            .map((ch, idx) => {
              const newChId = `ch-md-${ts}-${idx + 1}`;
              const nextOrder = effectiveChapters.length + idx + 1;
              const uniqueGroups = filterUniqueGroups(ch.groups || [], newChId);
              const uniqueSecs = filterUniqueSections(ch.readingSections || []);
              return {
                ...ch,
                id: newChId,
                orderIndex: nextOrder,
                title:
                  idx === 0 && userCustomTitle
                    ? userCustomTitle
                    : formatGrammarChapterTitle(
                        ch.title,
                        nextOrder,
                        isReadingDeck ? '核心语法精读' : '词义辨析进阶'
                      ),
                groups: uniqueGroups,
                readingSections: isReadingDeck ? uniqueSecs : ch.readingSections,
              };
            })
            .filter((ch) =>
              isReadingDeck
                ? (ch.readingSections?.length || 0) > 0
                : (ch.groups?.length || 0) > 0
            );

          if (prepared.length === 0) {
            setMaterialError('导入的内容与本课已有词组完全重复，或格式与当前专题类型不匹配，未添加。');
            return;
          }
          await api.appendGrammarChapters(deck.id, prepared);
        } else {
          const chId = materialModal.chapter.id;
          const allGroups = parsed.chapters.flatMap((c) => c.groups || []);
          const allSecs = parsed.chapters.flatMap((c) => c.readingSections || []);
          const uniqueGroups = filterUniqueGroups(allGroups, chId);
          const uniqueSecs = filterUniqueSections(allSecs);
          if (
            (isReadingDeck && uniqueSecs.length === 0) ||
            (!isReadingDeck && uniqueGroups.length === 0)
          ) {
            setMaterialError('导入的词组/小节均与已有内容重复，未重复添加。');
            return;
          }
          await api.appendGrammarChapterItems(deck.id, chId, {
            groups: isReadingDeck ? undefined : uniqueGroups,
            readingSections: isReadingDeck ? uniqueSecs : undefined,
          });
        }
        await onRefreshDecks();
        setMaterialModal(null);
        return;
      }

      // AI Generation Mode (supports 'auto' faithful extraction OR multi-batch up to 50 with strict dedup!)
      if (!topicInput.trim()) {
        setMaterialError('请先填写主题描述、词组清单或粘贴参考资料 / JSON');
        return;
      }

      const isAutoCount = targetCount === 'auto';
      const safeGoal = isAutoCount
        ? 0
        : Math.max(1, Math.floor(Number(targetCount) || 10));
      const runningContrastSets = [...existingDedupe.contrastSets];
      const runningTitles = [...existingDedupe.titles];
      const collectedGroups: GrammarChapter['groups'] = [];
      const collectedSections: NonNullable<GrammarChapter['readingSections']> = [];

      const nextChapterOrder =
        materialModal.kind === 'add-chapter'
          ? effectiveChapters.length + 1
          : materialModal.chapter.orderIndex;

      const newChId =
        materialModal.kind === 'add-chapter'
          ? `ch-ai-${Date.now()}`
          : materialModal.chapter.id;

      let generatedTitle = '';
      let generatedSubtitle = '';

      if (isAutoCount) {
        setMaterialProgress('AI 正在根据资料自动确定数量并去重生成...');
        const res = await api.generateGrammarBatchAI({
          topicOrContent: topicInput.trim(),
          templateMode: isReadingDeck ? 'reading' : 'confusion',
          customPrompt: customSkillInput.trim() || undefined,
          targetCount: 'auto',
          chapterOrderIndex: nextChapterOrder,
          existingContrastSets: runningContrastSets,
          existingTitles: runningTitles,
        });
        const firstCh = res.deck.chapters[0];
        if (firstCh?.title) generatedTitle = firstCh.title;
        if (firstCh?.subtitle) generatedSubtitle = firstCh.subtitle;

        if (isReadingDeck) {
          const incoming = res.deck.chapters.flatMap((c) => c.readingSections || []);
          for (const s of filterUniqueSections(incoming)) {
            collectedSections.push(s);
            runningTitles.push(s.title);
          }
        } else {
          const incoming = res.deck.chapters.flatMap((c) => c.groups || []);
          for (const g of filterUniqueGroups(incoming, newChId)) {
            collectedGroups.push(g);
            runningContrastSets.push(g.contrastWords.join(' / '));
          }
        }
      } else {
        let batchNo = 1;
        const maxBatches = Math.ceil(safeGoal / 6) + 3;

        while (
          (isReadingDeck ? collectedSections.length : collectedGroups.length) < safeGoal &&
          batchNo <= maxBatches
        ) {
          const haveCount = isReadingDeck ? collectedSections.length : collectedGroups.length;
          const remain = safeGoal - haveCount;
          const batchSize = Math.min(8, remain);
          setMaterialProgress(
            safeGoal > 8
              ? `已去重生成 ${haveCount}/${safeGoal}，正在请求第 ${batchNo} 批...`
              : 'AI 正在生成并自动去重...'
          );

          const res = await api.generateGrammarBatchAI({
            topicOrContent: topicInput.trim(),
            templateMode: isReadingDeck ? 'reading' : 'confusion',
            customPrompt: customSkillInput.trim() || undefined,
            targetCount: batchSize,
            chapterOrderIndex: nextChapterOrder,
            existingContrastSets: runningContrastSets,
            existingTitles: runningTitles,
          });

          const firstCh = res.deck.chapters[0];
          if (!generatedTitle && firstCh?.title) generatedTitle = firstCh.title;
          if (!generatedSubtitle && firstCh?.subtitle) generatedSubtitle = firstCh.subtitle;

          if (isReadingDeck) {
            const incoming = res.deck.chapters.flatMap((c) => c.readingSections || []);
            const uniq = filterUniqueSections(incoming);
            if (uniq.length === 0) break;
            for (const s of uniq) {
              collectedSections.push(s);
              runningTitles.push(s.title);
            }
          } else {
            const incoming = res.deck.chapters.flatMap((c) => c.groups || []);
            const uniq = filterUniqueGroups(incoming, newChId);
            if (uniq.length === 0) break;
            for (const g of uniq) {
              collectedGroups.push(g);
              runningContrastSets.push(g.contrastWords.join(' / '));
            }
          }
          batchNo++;
        }
      }

      if (
        (isReadingDeck && collectedSections.length === 0) ||
        (!isReadingDeck && collectedGroups.length === 0)
      ) {
        setMaterialError('AI 未能生成出新的非重复内容，请调整主题描述后重试（未添加空章节）。');
        return;
      }

      if (materialModal.kind === 'add-chapter') {
        const userCustomTitle = stripGrammarChapterPrefix(chapterTitleInput)
          ? chapterTitleInput.trim()
          : '';
        const cleanTitle =
          userCustomTitle ||
          formatGrammarChapterTitle(
            generatedTitle,
            nextChapterOrder,
            isReadingDeck ? 'AI 语法精读' : 'AI 进阶易混词'
          );
        const newChapter: GrammarChapter = {
          id: newChId,
          orderIndex: nextChapterOrder,
          title: cleanTitle,
          subtitle:
            generatedSubtitle ||
            (isReadingDeck
              ? `AI 新增 ${collectedSections.length} 节结构化精读`
              : `AI 新增 ${collectedGroups.length} 组不重复高频易混词`),
          description: topicInput.trim().slice(0, 120),
          groups: isReadingDeck
            ? []
            : collectedGroups.map((g, idx) => ({ ...g, chapterId: newChId, orderIndex: idx + 1 })),
          readingSections: isReadingDeck
            ? collectedSections.map((s, idx) => ({ ...s, orderIndex: idx + 1 }))
            : undefined,
        };
        await api.appendGrammarChapters(deck.id, [newChapter]);
      } else {
        await api.appendGrammarChapterItems(deck.id, materialModal.chapter.id, {
          groups: isReadingDeck ? undefined : collectedGroups,
          readingSections: isReadingDeck ? collectedSections : undefined,
        });
      }

      await onRefreshDecks();
      setMaterialModal(null);
    } catch (err) {
      setMaterialError(
        `${err instanceof Error ? err.message : '生成失败，请检查 AI 设置'}（未添加失败数据）`
      );
    } finally {
      setSubmittingMaterial(false);
      setMaterialProgress('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="sticky-detail-bar sticky -top-4 sm:-top-6 md:-top-7 z-20 -mx-4 sm:-mx-6 md:-mx-7 -mt-4 sm:-mt-6 md:-mt-7 px-4 sm:px-6 md:px-7 py-2.5 flex items-center gap-2.5 backdrop-blur-md border-b">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回语法列表"
          className="inline-flex h-8 w-8 md:h-auto md:w-auto items-center justify-center md:justify-start gap-1.5 rounded-lg text-sm font-medium text-slate-600 hover:text-blue-600 transition cursor-pointer shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden md:inline">返回语法列表</span>
        </button>
        <span className="text-xs sm:text-sm font-bold text-slate-700 truncate md:hidden">
          {deck.title}
        </span>
      </div>

      {/* Hero Deck Card (1:1 aligned with CourseDetailPage) */}
      <div className="flex flex-col md:flex-row gap-6 rounded-2xl bg-white p-6 shadow-xs border border-slate-100">
        <CourseCover
          theme={deck.coverTheme}
          title={deck.title}
          subtitle={deck.subtitle}
          className="aspect-[16/10] w-full md:w-80 shrink-0 rounded-2xl shadow-sm"
        />

        <div className="flex flex-1 flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-slate-900">{deck.title}</h1>
              <span
                className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${
                  getCourseLevelMeta(deck.level).badgeClass
                }`}
              >
                {getCourseLevelMeta(deck.level).label}
              </span>
              <ContentTypeBadges types={deck.contentTypes} />
              <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {deck.isCustom ? '我的自建' : deck.category}
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-500 leading-relaxed">{deck.description}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-400">学习模式：</span>
              <RoomModeBadges modes={deck.roomModes} compact />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-400">
              {isArticleDeck ? (
                <span>共 {totals.totalChapters} 章节 · 原版图文全攻略（含 7 张对照表 · 8 张高清配图）</span>
              ) : isWordlinkDeck ? (
                <span>
                  共 {totals.totalChapters} 章节 ·{' '}
                  {(wordlinkManifest?.totalGroups || 16641).toLocaleString()} 词组（
                  {(wordlinkManifest?.pairedGroups || 7781).toLocaleString()} 组形近搭子 +{' '}
                  {(wordlinkManifest?.standaloneGroups || 8860).toLocaleString()} 独立词）·{' '}
                  {(totals.totalWords || 25308).toLocaleString()} 词
                </span>
              ) : (
                <span>
                  共 {totals.totalChapters} 章节 · {totals.totalGroups}{' '}
                  {isReadingDeck ? '节精读' : '组易混词'} · {totals.totalSentences} 句例句
                </span>
              )}
              {deck.sourceUrl && (
                <a
                  href={deck.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                >
                  <span>查看原始出处</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="mt-4 max-w-lg">
              <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                <span>
                  {isArticleDeck || isWordlinkDeck ? '阅读进度' : '学习进度'} {overallPercent}%（
                  {completedChapters}/{totals.totalChapters} 章）
                </span>
                {!isArticleDeck && !isWordlinkDeck && (
                  <span className="font-semibold text-blue-600">
                    {totalCompletedGroups}/{totals.totalGroups} {isReadingDeck ? '节' : '组'}
                  </span>
                )}
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${overallPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Action Buttons Row: 继续学习(第X章第Y组) + AI 新增章节/添加新知识 + 阅读模式速览 + 加入/移出 + 删除 */}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {resumeChapterStat && (
              <>
                {isReadingDeck && !isWordlinkDeck ? (
                  <button
                    type="button"
                    onClick={() => onStartChapter(resumeChapterStat.chapter.id, 'read', 0)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#1d4ed8] transition cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="h-4 w-4" />
                    {completedChapters > 0
                      ? `继续阅读：第 ${resumeChapterStat.chapter.orderIndex} 章`
                      : `开始阅读：第 ${resumeChapterStat.chapter.orderIndex} 章`}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onStartChapter(resumeChapterStat.chapter.id, 'learn', resumeGroupIdx)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#1d4ed8] transition cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {hasAnyLearningProgress
                      ? `继续学习：第 ${resumeChapterStat.chapter.orderIndex} 章 第 ${resumeGroupIdx + 1} 组`
                      : `开始学习：第 ${resumeChapterStat.chapter.orderIndex} 章 第 1 组`}
                  </button>
                )}
              </>
            )}

            {/* + AI 添加新知识 / AI 新增章节 — placed directly BEFORE 阅读模式速览! */}
            <button
              type="button"
              onClick={openAddChapterModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2.5 text-sm font-bold text-white shadow-xs hover:opacity-95 transition cursor-pointer whitespace-nowrap"
            >
              <FolderPlus className="h-4 w-4" />
              {isArticleDeck ? 'AI 添加新知识' : 'AI 新增章节'}
            </button>

            {resumeChapterStat && (!isReadingDeck || isWordlinkDeck) && (
              <button
                type="button"
                onClick={() => onStartChapter(resumeChapterStat.chapter.id, 'read', 0)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-200 hover:bg-blue-50/50 hover:text-blue-700 transition cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4" />
                阅读模式速览
              </button>
            )}

            {/* Quick-jump to first weak/mistake group if any mistakes recorded */}
            {!isReadingDeck &&
              (() => {
                let firstWeak: { chapterId: string; groupIdx: number } | null = null;
                let weakCount = 0;
                for (const ch of effectiveChapters) {
                  ch.groups.forEach((g, idx) => {
                    if ((progressMap[g.id]?.mistakeCount || 0) > 0) {
                      weakCount += 1;
                      if (!firstWeak) firstWeak = { chapterId: ch.id, groupIdx: idx };
                    }
                  });
                }
                if (!firstWeak || weakCount === 0) return null;
                const target = firstWeak as { chapterId: string; groupIdx: number };
                return (
                  <button
                    type="button"
                    onClick={() => onStartChapter(target.chapterId, 'learn', target.groupIdx)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer whitespace-nowrap"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    仅练薄弱组 ({weakCount})
                  </button>
                );
              })()}

            <button
              type="button"
              disabled={togglingJoin}
              onClick={() => void handleToggleJoin()}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                deck.isJoined
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border border-blue-200 bg-blue-50/60 text-blue-700 hover:bg-blue-100'
              }`}
            >
              {deck.isJoined ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {deck.isJoined ? '已加入课程' : '加入课程'}
            </button>

            {isBuiltinProtected ? (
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
            ) : (
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3.5 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-4 w-4" />
                删除课程
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4-Tile Learning Stats Card */}
      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
        <h2 className="text-sm font-bold text-slate-800 mb-4">
          {isArticleDeck || isWordlinkDeck ? '阅读统计' : '学习统计'}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
              <Layers className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-base sm:text-lg font-extrabold text-slate-900 whitespace-nowrap">
                {loading
                  ? '-'
                  : isArticleDeck || isWordlinkDeck
                    ? `${completedChapters} / ${totals.totalChapters} 章`
                    : `${totalCompletedGroups} / ${totals.totalGroups} ${isReadingDeck ? '节' : '组'}`}
              </div>
              <div className="text-xs text-slate-500">
                {isArticleDeck || isWordlinkDeck
                  ? '已读章节'
                  : isReadingDeck
                    ? '已读小节'
                    : '已掌握词组'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-base sm:text-lg font-extrabold text-slate-900 whitespace-nowrap">
                {loading
                  ? '-'
                  : isArticleDeck
                    ? '8 图 · 7 表'
                    : isWordlinkDeck
                      ? `${(totals.totalWords || 25308).toLocaleString()} 词`
                      : isReadingDeck
                        ? `${totals.totalSentences} 句`
                        : `${totalCompletedSentences} 句`}
              </div>
              <div className="text-xs text-slate-500">
                {isArticleDeck
                  ? '原文图解与对照表'
                  : isWordlinkDeck
                    ? '全量原版词条'
                    : isReadingDeck
                      ? '精读例句'
                      : '攻克例句'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
              <Repeat className="h-5 w-5" />
            </span>
            <div>
              <div className="text-lg font-extrabold text-slate-900">
                {loading ? '-' : `${progressData?.summary.totalCompletions || 0} 次`}
              </div>
              <div className="text-xs text-slate-500">完成次数</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[#f8fafe] p-4 border border-slate-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
              <Target className="h-5 w-5" />
            </span>
            <div>
              <div className="text-lg font-extrabold text-slate-900">{overallPercent}%</div>
              <div className="text-xs text-slate-500">
                {isArticleDeck || isWordlinkDeck ? '总体阅读率' : '总体掌握率'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chapter Directory */}
      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold text-slate-800">章节目录</h2>
            <span className="text-xs text-slate-400">共 {totals.totalChapters} 章节</span>
          </div>
          <span className="text-xs text-slate-400">
            {isArticleDeck
              ? '原封不动完整保留原文排版、表格与配图'
              : isWordlinkDeck
                ? '每章 50 组 · 7,781 组形近搭子在前，独立词条在后'
                : isReadingDeck
                  ? '支持点击任意单词查词与整句语音朗读'
                  : '支持互动填空学习、全展开阅读与 ✨ AI 扩充'}
          </span>
        </div>

        {/* WordLink 25,308-word Quick Search & Jump Bar */}
        {isWordlinkDeck && (
          <div className="mb-4 rounded-xl border border-slate-200/80 bg-[#f8fafe] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={wordSearchQuery}
                  onChange={(e) => setWordSearchQuery(e.target.value)}
                  placeholder="快速检索 25,308 个单词直达对应章节（如 affect、desert、angel、stationary）..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-8 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 outline-none"
                />
                {wordSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setWordSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const num = Number(wordlinkJumpInput);
                  if (Number.isFinite(num) && num >= 1 && num <= effectiveChapters.length) {
                    const targetCh = effectiveChapters[num - 1];
                    if (targetCh) onStartChapter(targetCh.id, 'read', 0);
                  }
                }}
                className="flex items-center gap-1.5 text-xs text-slate-500"
              >
                <span>直达章节</span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, effectiveChapters.length)}
                  value={wordlinkJumpInput}
                  onChange={(e) => setWordlinkJumpInput(e.target.value)}
                  placeholder={`1-${effectiveChapters.length || 333}`}
                  className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center text-xs font-bold text-slate-700 outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                >
                  进入
                </button>
              </form>
            </div>

            {wordSearchQuery.trim() && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {wordIndexLoading ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    正在加载全量词库索引...
                  </span>
                ) : wordSearchMatches.length > 0 ? (
                  wordSearchMatches.map(([word, chOrder]) => (
                    <button
                      key={`${word}-${chOrder}`}
                      type="button"
                      onClick={() => {
                        try {
                          sessionStorage.setItem('wordlink_focus_word', word);
                        } catch {
                          // ignore
                        }
                        onStartChapter(`wl-ch-${String(chOrder).padStart(3, '0')}`, 'read', 0);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-blue-50 hover:text-blue-700 transition cursor-pointer"
                    >
                      <span>{word}</span>
                      <span className="rounded bg-blue-50 px-1.5 py-0.2 text-[10px] font-bold text-blue-600">
                        第 {chOrder} 章
                      </span>
                    </button>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">未在 25,308 个原版单词中找到「{wordSearchQuery}」</span>
                )}
              </div>
            )}
          </div>
        )}

        {wordlinkLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            正在加载 333 章节目录...
          </div>
        ) : (
        <div className="space-y-3">
          {(isWordlinkDeck
            ? chapterStats.slice((wordlinkPage - 1) * 20, wordlinkPage * 20)
            : chapterStats
          ).map((stat) => {
            const { chapter } = stat;
            const isExpanded = Boolean(expandedChapterIds[chapter.id]);
            return (
              <div
                key={chapter.id}
                className={`rounded-xl border transition ${
                  stat.isCompleted
                    ? 'border-emerald-300 bg-emerald-50/75 hover:border-emerald-400'
                    : 'border-slate-100 bg-[#f8fafe] hover:border-blue-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-extrabold ${
                        stat.isCompleted
                          ? 'bg-emerald-500 text-white'
                          : 'bg-blue-600 text-white'
                      }`}
                    >
                      {String(chapter.orderIndex).padStart(2, '0')}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900 truncate">{chapter.title}</h3>
                        {chapter.sourceLicense && (
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-100">
                            {chapter.sourceLicense}
                          </span>
                        )}
                        {stat.isCompleted && !isArticleDeck && !isWordlinkDeck && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            已完成
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">{chapter.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
                    {isArticleDeck ? (
                      !stat.isCompleted ? (
                        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-500">
                          待阅读
                        </span>
                      ) : null
                    ) : isWordlinkDeck ? (
                      <div className="text-right">
                        <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                          {stat.completedGroups > 0
                            ? `${stat.completedGroups} / ${stat.totalGroups} 组 · ${chapter.wordCount || 0} 词`
                            : `${stat.totalGroups} 组 · ${chapter.wordCount || 0} 词`}
                        </span>
                        {stat.completedGroups > 0 && (
                          <div className="mt-1.5 h-1 w-28 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all"
                              style={{ width: `${stat.pct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-right">
                        <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                          {stat.completedGroups} / {stat.totalGroups} {isReadingDeck ? '节' : '组'}
                        </span>
                        <div className="mt-1.5 h-1 w-24 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-blue-600 transition-all"
                            style={{ width: `${stat.pct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {!isReadingDeck && (
                      <button
                        type="button"
                        onClick={() => toggleExpandChapter(chapter.id)}
                        title={isExpanded ? '收起词组清单' : '展开本章节词组目录'}
                        aria-label={isExpanded ? '收起词组清单' : '展开词组清单'}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    )}

                    {/* ✨ AI 扩充本节 (hidden for verbatim article / WordLink static archives) */}
                    {!isArticleDeck && !isWordlinkDeck && (
                      <button
                        type="button"
                        onClick={() => openExpandChapterModal(chapter)}
                        title="AI 扩充本节（自动避开已有词组防重复，支持 MD 导入）"
                        aria-label="AI 扩充本节"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                      >
                        <Sparkles className="h-4 w-4" />
                      </button>
                    )}

                    {/* 🗑️ 删除章节（内置固定章节置灰禁删，仅 AI 新增章节或自建课程章节支持删除） */}
                    {chapter.isBuiltin || chapter.externalChapterFile ? (
                      <div
                        className="group/chdel relative inline-flex"
                        title="内置固定章节无法删除，仅支持删除「AI 新增章节」生成的章节"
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
                          内置固定章节无法删除，仅支持删除「AI 新增章节」生成的章节
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteChapterError('');
                          setDeleteChapterTarget({
                            chapter,
                            completedGroups: stat.completedGroups,
                            totalGroups: stat.totalGroups,
                            totalSentences: stat.totalSentences,
                          });
                        }}
                        title="删除该章节"
                        aria-label="删除章节"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onStartChapter(chapter.id, 'read', 0)}
                      title={
                        isArticleDeck
                          ? '打开原版图文阅读'
                          : isWordlinkDeck
                            ? '阅读模式：浏览本章 50 组完整 JSON 详解'
                            : '阅读模式：全展开浏览口诀与语境解析'
                      }
                      aria-label="阅读模式"
                      className={`flex h-9 w-9 items-center justify-center rounded-xl transition cursor-pointer ${
                        isReadingDeck && !isWordlinkDeck
                          ? 'bg-[#2563eb] text-white hover:bg-[#1d4ed8]'
                          : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700'
                      }`}
                    >
                      <BookOpen className="h-4 w-4" />
                    </button>

                    {(!isReadingDeck || isWordlinkDeck) && (
                      <button
                        type="button"
                        onClick={() => onStartChapter(chapter.id, 'learn', stat.firstIncompleteIdx)}
                        title={
                          isWordlinkDeck
                            ? '学习模式：形近搭子填空辨析与闪卡回忆'
                            : stat.completedGroups > 0
                              ? '继续学习'
                              : '开始学习'
                        }
                        aria-label={stat.completedGroups > 0 ? '继续学习' : '开始学习'}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563eb] text-white hover:bg-[#1d4ed8] transition cursor-pointer"
                      >
                        <Play className="h-4 w-4 fill-current" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Expandable Group Quick-Jump Pills + Source Attribution */}
                {!isReadingDeck && isExpanded && (
                  <div className="rounded-b-xl border-t border-slate-200/70 bg-white/80 px-4 py-3.5 space-y-2.5">
                    {chapter.description && (
                      <p className="text-xs leading-relaxed text-slate-500">
                        {chapter.description}
                        {chapter.sourceUrl && (
                          <a
                            href={chapter.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-2 inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline"
                          >
                            <span>GitHub 数据集源</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </p>
                    )}
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        点击任意词组即可直达该组练习（共 {chapter.groups.length} 组 · {stat.totalSentences} 句）
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {chapter.groups.map((g, gIdx) => {
                        const done = Boolean(progressMap[g.id]?.isCompleted);
                        const mistakes = progressMap[g.id]?.mistakeCount || 0;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => onStartChapter(chapter.id, 'learn', gIdx)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                              mistakes > 0 && !done
                                ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : done
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
                            }`}
                          >
                            <span className="font-mono text-[10px] opacity-60">
                              {String(g.orderIndex).padStart(2, '0')}
                            </span>
                            <span>{g.contrastWords.join(' / ')}</span>
                            <span className="text-[10px] opacity-55">({g.sentences.length}句)</span>
                            {mistakes > 0 && (
                              <span className="rounded bg-rose-100 px-1 py-0.2 text-[10px] font-bold text-rose-700">
                                错{mistakes}
                              </span>
                            )}
                            {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        )}

        {/* Pagination Bar for WordLink 333 Chapters */}
        {isWordlinkDeck && chapterStats.length > 20 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs">
            <span className="text-slate-400">
              当前显示第 {(wordlinkPage - 1) * 20 + 1} -{' '}
              {Math.min(wordlinkPage * 20, chapterStats.length)} 章 / 共 {chapterStats.length} 章
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={wordlinkPage <= 1}
                onClick={() => setWordlinkPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                上一页
              </button>
              <span className="px-2 font-bold text-slate-700 tabular-nums">
                {wordlinkPage} / {Math.ceil(chapterStats.length / 20)}
              </span>
              <button
                type="button"
                disabled={wordlinkPage >= Math.ceil(chapterStats.length / 20)}
                onClick={() =>
                  setWordlinkPage((p) => Math.min(Math.ceil(chapterStats.length / 20), p + 1))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                下一页
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ==================== AI 新增章节 / AI 扩充本节 / MD 追加导入弹窗 ==================== */}
      {materialModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs select-text">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
                  {materialModal.kind === 'add-chapter' ? (
                    <FolderPlus className="h-4 w-4" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {materialModal.kind === 'add-chapter'
                      ? `AI 新增章节 · ${deck.title}`
                      : `AI 扩充本节 · ${materialModal.chapter.title}`}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    已自动开启全课去重保护（当前已有{' '}
                    {isReadingDeck
                      ? `${existingDedupe.titles.length} 节精读`
                      : `${existingDedupe.contrastSets.length} 组易混词`}
                    ，绝不重复生成）
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={submittingMaterial}
                onClick={() => setMaterialModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {/* Switch: AI 主题生成 vs MD 模版追加导入 */}
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setImportTab('ai');
                    setMaterialError('');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 transition cursor-pointer ${
                    importTab === 'ai'
                      ? 'bg-white text-blue-600 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  AI 主题生成（自动去重）
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportTab('markdown');
                    setMaterialError('');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 transition cursor-pointer ${
                    importTab === 'markdown'
                      ? 'bg-white text-indigo-600 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  MD 模版追加导入（免 AI 秒导）
                </button>
              </div>

              {materialModal.kind === 'add-chapter' && (
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    新章节标题（留空后缀将自动按顺序命名，如「第{toChineseChapterNumber(effectiveChapters.length + 1)}章：...」）
                  </label>
                  <input
                    type="text"
                    value={chapterTitleInput}
                    onChange={(e) => setChapterTitleInput(e.target.value)}
                    placeholder={`例如：第${toChineseChapterNumber(effectiveChapters.length + 1)}章：雅思/职场高频易混词进阶`}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 focus:border-blue-500 focus:bg-white outline-none"
                  />
                </div>
              )}

              {importTab === 'ai' ? (
                <>
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-700">
                        主题方向 / 资料或 JSON（默认填入当前课程说明，也可直接粘贴 JSON 或笔记）
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <span>生成数量：</span>
                        <button
                          type="button"
                          onClick={() => setTargetCount('auto')}
                          title="根据导入的 JSON 或资料内容自动决定生成数量，不遗漏也不硬凑"
                          className={`rounded-md px-2 py-0.5 font-bold transition cursor-pointer ${
                            targetCount === 'auto'
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          自动
                        </button>
                        {[5, 10, 20, 50].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setTargetCount(n)}
                            className={`rounded-md px-2 py-0.5 font-bold transition cursor-pointer ${
                              targetCount === n
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                        <input
                          type="number"
                          min={1}
                          value={targetCount === 'auto' ? '' : targetCount}
                          placeholder="自动"
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            if (!raw) {
                              setTargetCount('auto');
                              return;
                            }
                            const parsed = Number(raw);
                            if (Number.isFinite(parsed) && parsed > 0) {
                              setTargetCount(Math.max(1, Math.floor(parsed)));
                            }
                          }}
                          aria-label="自定义数量"
                          className="w-14 rounded-md border border-slate-200 px-1.5 py-0.5 text-center font-bold text-slate-700 placeholder:font-normal placeholder:text-slate-400 outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                    <textarea
                      rows={5}
                      value={topicInput}
                      onChange={(e) => setTopicInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm text-slate-800 leading-relaxed focus:border-blue-500 focus:bg-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      附加 Skill / 难度要求（可选）
                    </label>
                    <input
                      type="text"
                      value={customSkillInput}
                      onChange={(e) => setCustomSkillInput(e.target.value)}
                      placeholder="例如：侧重商务邮件与雅思写作高频易混词（如 affect/effect、ensure/assure），每组 2-3 句"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:bg-white outline-none"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-indigo-900">
                      自动匹配当前专题格式（{isReadingDeck ? '语法精读 .md' : '单词混淆 .md'}）
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setMdInput(isReadingDeck ? READING_MD_TEMPLATE : CONFUSION_MD_TEMPLATE)
                        }
                        className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                      >
                        填入示例模版
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyExternalSkill()}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        {copiedPrompt ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        {copiedPrompt ? '已复制去重提示词' : '复制外部 AI 提示词'}
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={9}
                    value={mdInput}
                    onChange={(e) => setMdInput(e.target.value)}
                    placeholder="粘贴符合模版格式的 Markdown，导入时将自动剔除与本课重复的词组..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-800 leading-relaxed focus:border-indigo-500 focus:bg-white outline-none"
                  />
                </>
              )}

              {materialError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  <span>{materialError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
              <span className="text-[11px] text-slate-400">
                {materialProgress || '生成失败不会写入空数据也不会关闭弹窗'}
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={submittingMaterial}
                  onClick={() => setMaterialModal(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={submittingMaterial}
                  onClick={() => void handleSubmitMaterial()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {submittingMaterial ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>{importTab === 'markdown' ? '导入中...' : '生成中...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {importTab === 'markdown'
                          ? '立即追加导入'
                          : materialModal.kind === 'add-chapter'
                            ? 'AI 一键新增章节'
                            : 'AI 扩充本节'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== Double-Confirmation Delete Single Chapter Modal ==================== */}
      {deleteChapterTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs select-text">
          <div className="w-full max-w-md animate-fade-up rounded-2xl bg-white p-6 shadow-2xl border border-rose-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                  <Trash2 className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">确认删除该章节？</h3>
                  <p className="text-xs text-slate-500">二次提醒：删除后将无法恢复</p>
                </div>
              </div>
              <button
                type="button"
                disabled={deletingChapter}
                onClick={() => {
                  setDeleteChapterTarget(null);
                  setDeleteChapterError('');
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-rose-100 bg-rose-50/60 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 shrink-0">章节序号</span>
                <span className="font-mono font-bold text-slate-800">
                  第 {String(deleteChapterTarget.chapter.orderIndex).padStart(2, '0')} 章
                </span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-500 shrink-0">章节标题</span>
                <span className="font-bold text-slate-900 text-right">
                  {deleteChapterTarget.chapter.title}
                </span>
              </div>
              {deleteChapterTarget.chapter.subtitle && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-slate-500 shrink-0">章节简介</span>
                  <span className="text-slate-600 text-right line-clamp-2">
                    {deleteChapterTarget.chapter.subtitle}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-rose-200/70">
                <span className="text-slate-500 shrink-0">包含内容与进度</span>
                <span className="font-bold text-rose-700">
                  共 {deleteChapterTarget.totalGroups} {isReadingDeck ? '节' : '组'} ·{' '}
                  {deleteChapterTarget.totalSentences} 句（已完成{' '}
                  {deleteChapterTarget.completedGroups} {isReadingDeck ? '节' : '组'}）
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              确认删除后，该章节下的全部词组/精读小节与对应学习记录都会被移除，剩余章节序号会自动顺延整理。
            </p>

            {deleteChapterError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                {deleteChapterError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={deletingChapter}
                onClick={() => {
                  setDeleteChapterTarget(null);
                  setDeleteChapterError('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                disabled={deletingChapter}
                onClick={() => void handleConfirmDeleteChapter()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 transition cursor-pointer"
              >
                {deletingChapter ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                确认删除章节
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== Double-Confirmation Delete Modal (Built-in OR Custom Deck) ==================== */}
      {deleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs select-text">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">确认删除此语法课程？</h3>
                  <p className="text-xs text-slate-500">
                    删除后将从「语法」和「我的课程」中移除，关联进度也会同步清理
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/80 text-xs text-slate-600 space-y-1">
              <div className="font-bold text-slate-900 text-sm">{deck.title}</div>
              <div>
                类型：{deck.modeTag} · 共 {totals.totalChapters} 章节 · {totals.totalGroups}{' '}
                {isReadingDeck ? '节' : '组'} · 当前已掌握 {totalCompletedGroups}{' '}
                {isReadingDeck ? '节' : '组'}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
