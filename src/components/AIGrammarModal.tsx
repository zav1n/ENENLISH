import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileCode2,
  GraduationCap,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { GrammarDeckMeta } from '../data/grammarConfusionData';
import { api } from '../lib/api';
import {
  buildExternalSkillPrompt,
  CONFUSION_MD_TEMPLATE,
  parseGrammarMarkdown,
  READING_MD_TEMPLATE,
  type GrammarTemplateMode,
} from '../lib/grammarMarkdown';

interface AIGrammarModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (deck: GrammarDeckMeta) => void;
}

const MODE_CARDS: Array<{
  id: GrammarTemplateMode;
  title: string;
  badge: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'smart',
    title: '智能识别',
    badge: '默认 · 推荐',
    desc: '输入任意语法主题或粘贴笔记，AI 自动判定生成互动填空或精读手册',
    icon: <Wand2 className="h-4 w-4" />,
  },
  {
    id: 'confusion',
    title: '单词混淆模版',
    badge: '单词 · 填空/阅读',
    desc: '按「对比词 + 口诀 + 多句挖空 + 语境解析」生成互动辨析专题',
    icon: <GraduationCap className="h-4 w-4" />,
  },
  {
    id: 'reading',
    title: '精读文章模版',
    badge: '文章 · 阅读',
    desc: '适合时态、从句、虚拟语气等系统资料，生成带公式与朗读例句的阅读卡片',
    icon: <BookOpen className="h-4 w-4" />,
  },
  {
    id: 'markdown',
    title: 'MD 模版直导',
    badge: '免 AI 秒导',
    desc: '提供标准 .md 模版与外部 AI Skill Prompt，粘贴即可本地零延迟入库',
    icon: <FileCode2 className="h-4 w-4" />,
  },
];

export const AIGrammarModal: React.FC<AIGrammarModalProps> = ({ open, onClose, onCreated }) => {
  const [mode, setMode] = useState<GrammarTemplateMode>('smart');
  const [content, setContent] = useState('');
  const [targetCount, setTargetCount] = useState<number | 'auto'>('auto');
  const [showCustomSkill, setShowCustomSkill] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [mdFlavor, setMdFlavor] = useState<'confusion' | 'reading'>('confusion');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleCopySkillPrompt = async () => {
    const promptText = buildExternalSkillPrompt(mdFlavor, content);
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      setErrorMsg('无法自动复制到剪贴板，请手动复制示例模版');
    }
  };

  const handleInsertSampleMd = () => {
    setErrorMsg('');
    setContent(mdFlavor === 'confusion' ? CONFUSION_MD_TEMPLATE : READING_MD_TEMPLATE);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setErrorMsg('');
    if (!content.trim()) {
      setErrorMsg(
        mode === 'markdown'
          ? '请先粘贴 Markdown 内容，或点击上方「填入示例模版」预览效果'
          : '请先输入你想生成的语法主题、易混词列表或粘贴外部语法资料'
      );
      return;
    }

    setSubmitting(true);
    setProgressText('');
    try {
      if (mode === 'markdown') {
        const parsedDeck = parseGrammarMarkdown(content);
        const res = await api.createCustomGrammarDeck({
          id: parsedDeck.id,
          title: parsedDeck.title,
          subtitle: parsedDeck.subtitle,
          description: parsedDeck.description,
          deckType: parsedDeck.deckType,
          modeTag: parsedDeck.modeTag,
          category: parsedDeck.category,
          coverTheme: parsedDeck.coverTheme,
          chapters: parsedDeck.chapters,
        });
        setContent('');
        setCustomPrompt('');
        onCreated(res.deck);
        onClose();
        return;
      }

      const isAutoCount = targetCount === 'auto';
      const safeGoal = isAutoCount
        ? 0
        : Math.max(1, Math.floor(Number(targetCount) || 10));
      const firstBatchSize: number | 'auto' = isAutoCount ? 'auto' : Math.min(8, safeGoal);
      setProgressText(
        isAutoCount
          ? 'AI 正在分析导入内容并自动确定生成数量...'
          : safeGoal > 8
            ? `正在生成第 1 批（目标共 ${safeGoal} 组/节）...`
            : 'AI 正在生成专题...'
      );

      const firstRes = await api.generateGrammarBatchAI({
        topicOrContent: content.trim(),
        templateMode: mode,
        customPrompt: customPrompt.trim() || undefined,
        targetCount: firstBatchSize,
      });

      const baseDeck = firstRes.deck;
      const isReading = baseDeck.deckType === 'reading';
      const baseChapter = baseDeck.chapters[0];
      const existingContrastSets: string[] = [];
      const existingTitles: string[] = [];
      const collectSeen = (chapters: typeof baseDeck.chapters) => {
        for (const ch of chapters) {
          for (const g of ch.groups || []) {
            existingContrastSets.push(g.contrastWords.join(' / '));
          }
          for (const sec of ch.readingSections || []) {
            existingTitles.push(sec.title);
          }
        }
      };
      collectSeen(baseDeck.chapters);

      let totalGenerated = isReading
        ? baseDeck.chapters.reduce((a, c) => a + (c.readingSections?.length || 0), 0)
        : baseDeck.chapters.reduce((a, c) => a + (c.groups?.length || 0), 0);

      // Multi-batch generation ONLY when user explicitly specifies a numeric target count (no arbitrary 50 cap)
      const maxBatches = isAutoCount ? 1 : Math.ceil(safeGoal / 6) + 3;
      let batchIdx = 2;
      while (!isAutoCount && totalGenerated < safeGoal && batchIdx <= maxBatches && baseChapter) {
        const remain = safeGoal - totalGenerated;
        const batchSize = Math.min(8, remain);
        setProgressText(`已生成 ${totalGenerated}/${safeGoal}，正在继续生成第 ${batchIdx} 批...`);
        const nextRes = await api.generateGrammarBatchAI({
          topicOrContent: content.trim(),
          templateMode: isReading ? 'reading' : 'confusion',
          customPrompt: customPrompt.trim() || undefined,
          targetCount: batchSize,
          existingContrastSets,
          existingTitles,
        });
        const addedGroups = nextRes.deck.chapters.flatMap((c) => c.groups || []);
        const addedSecs = nextRes.deck.chapters.flatMap((c) => c.readingSections || []);
        if (isReading) {
          if (addedSecs.length === 0) break;
          baseChapter.readingSections = [...(baseChapter.readingSections || []), ...addedSecs].map(
            (s, i) => ({ ...s, orderIndex: i + 1 })
          );
          totalGenerated += addedSecs.length;
        } else {
          if (addedGroups.length === 0) break;
          baseChapter.groups = [...(baseChapter.groups || []), ...addedGroups].map((g, i) => ({
            ...g,
            chapterId: baseChapter.id,
            orderIndex: i + 1,
          }));
          totalGenerated += addedGroups.length;
        }
        collectSeen(nextRes.deck.chapters);
        batchIdx++;
      }

      const saved = await api.createCustomGrammarDeck({
        title: baseDeck.title,
        subtitle: baseDeck.subtitle,
        description: baseDeck.description,
        deckType: baseDeck.deckType,
        modeTag: baseDeck.modeTag,
        category: baseDeck.category,
        coverTheme: baseDeck.coverTheme,
        chapters: baseDeck.chapters,
      });

      setContent('');
      setCustomPrompt('');
      setProgressText('');
      onCreated(saved.deck);
      onClose();
    } catch (err) {
      setProgressText('');
      setErrorMsg(err instanceof Error ? err.message : '生成失败，请检查 AI 模型配置后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs select-text">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xs">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">AI 一键生成 / 导入语法专题</h2>
              <p className="text-[11px] text-slate-500">
                支持默认智能识别、易混词互动填空、语法阅读笔记与标准 Markdown 模版直导
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* 1. Template / Skill Mode Selector */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">选择生成模版 / Skill 策略</label>
              <span className="text-[11px] text-slate-400">默认「智能识别」自动匹配最佳学习形式</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MODE_CARDS.map((card) => {
                const active = mode === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      setMode(card.id);
                      setErrorMsg('');
                    }}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                      active
                        ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-500/20'
                        : 'border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50/70'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {card.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-extrabold ${
                            active ? 'text-blue-700' : 'text-slate-800'
                          }`}
                        >
                          {card.title}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            active
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {card.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">{card.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Markdown Helper Toolbar (when mode === 'markdown') */}
          {mode === 'markdown' && (
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                  <span>Markdown 模版类型：</span>
                  <div className="inline-flex rounded-lg bg-white p-0.5 border border-indigo-200">
                    <button
                      type="button"
                      onClick={() => setMdFlavor('confusion')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                        mdFlavor === 'confusion'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:text-indigo-700'
                      }`}
                    >
                      单词混淆 (.md)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMdFlavor('reading')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                        mdFlavor === 'reading'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:text-indigo-700'
                      }`}
                    >
                      语法精读 (.md)
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleInsertSampleMd}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50 transition cursor-pointer"
                  >
                    填入示例模版
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopySkillPrompt()}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 transition cursor-pointer"
                  >
                    {copiedPrompt ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedPrompt ? '已复制 Skill Prompt' : '复制外部 AI 提示词'}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-indigo-700/80 leading-relaxed">
                可直接把「外部 AI 提示词」发给任意大模型生成标准 Markdown，再粘贴到下方秒级本地导入；也可直接编辑示例模版入库。
              </p>
            </div>
          )}

          {/* 3. Main Topic / Notes / Markdown Input */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700">
                {mode === 'markdown'
                  ? '粘贴标准 Markdown 内容'
                  : '输入语法主题、易混词清单，或直接粘贴 JSON / 语法资料 / 笔记'}
              </label>
              {mode !== 'markdown' && (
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
                    aria-label="自定义生成组数"
                    className="w-14 rounded-md border border-slate-200 px-1.5 py-0.5 text-center font-bold text-slate-700 placeholder:font-normal placeholder:text-slate-400 outline-none focus:border-blue-500"
                  />
                </div>
              )}
            </div>

            <textarea
              rows={mode === 'markdown' ? 10 : 6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                mode === 'markdown'
                  ? '粘贴符合模版格式的 Markdown，或点击上方「填入示例模版」...'
                  : mode === 'confusion'
                    ? '例如：\n1. 雅思写作高频易混词：affect/effect, economic/economical, historic/historical, ensure/insure/assure, everyday/every day\n2. 或者直接输入一个主题，如「商务邮件高频易混介词与动词」'
                    : mode === 'reading'
                      ? '例如：\n1. 输入主题：「英语虚拟语气完全指南」或「定语从句 that vs which 避坑手册」\n2. 或直接粘贴一整段外部语法教程/笔记，AI 自动整理成带例句朗读与易错提示的阅读专题'
                      : '例如：\n• 输入易混词清单（如 affect/effect, further/farther, historic/historical）→ 智能生成「学习/阅读」互动填空专题\n• 输入语法体系或粘贴学习笔记（如「英语三大从句速通」「完成时态对比」）→ 智能生成结构化「阅读」精读卡片'
              }
              className={`w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 outline-none transition ${
                mode === 'markdown' ? 'font-mono text-xs leading-relaxed' : 'leading-relaxed'
              }`}
            />
          </div>

          {/* 4. Optional Custom Skill / Prompt Override (for AI modes) */}
          {mode !== 'markdown' && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowCustomSkill((v) => !v)}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100/70 transition cursor-pointer"
              >
                <span>高级选项：附加自定义 Prompt / Skill 约束（可选）</span>
                {showCustomSkill ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                )}
              </button>
              {showCustomSkill && (
                <div className="border-t border-slate-200/70 p-3.5">
                  <textarea
                    rows={3}
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="例如：例句难度对标四六级/雅思，每组给 3 句，结合外企职场沟通场景，口诀尽量控制在 25 字以内..."
                    className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-500 outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
          <span className="text-[11px] text-slate-400">
            {progressText ||
              (mode === 'markdown'
                ? '本地毫秒解析，直接持久化到个人数据库'
                : '使用左下角「设置」中配置的模型生成（大数量自动分批去重）')}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{mode === 'markdown' ? '正在导入...' : 'AI 正在生成专题...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{mode === 'markdown' ? '立即解析导入' : '一键生成语法专题'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
