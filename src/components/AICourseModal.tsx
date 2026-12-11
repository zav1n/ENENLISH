import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cpu,
  Download,
  FileJson,
  FileSpreadsheet,
  FolderPlus,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { SYNTACTIC_ROLE_META } from '../lib/sentence';
import type {
  AIProviderCredential,
  AIProviderId,
  AIProviderPreset,
  AppSettingsData,
  GrammarFragment,
  SyntacticRole,
} from '../types';

interface ParsedPreviewSentence {
  originalText: string;
  translationCN: string;
  fragments: GrammarFragment[];
  wordAnalysis: Array<Record<string, unknown>>;
  phonetics: Array<Record<string, unknown>>;
  grammarNotes: { tense: string; structure: string; points: string[] };
}

interface ParsedLessonGroup {
  title: string;
  sentences: ParsedPreviewSentence[];
}

interface AICourseModalProps {
  open: boolean;
  settings: AppSettingsData;
  aiPresets: AIProviderPreset[];
  cloudflareAiBound: boolean;
  onUpdateSettings: (patch: Partial<AppSettingsData>) => Promise<void>;
  onCreated: (courseId: string, lessonId: string) => void;
  onClose: () => void;
}

const MULTI_LESSON_SAMPLE = `# Lesson 1 · 咖啡馆点单
Could I get an iced latte, please? | 请问可以给我一杯冰拿铁吗？
Would you like it for here or to go? | 请问您在这里喝还是打包带走？
Less ice and oat milk, please. | 请帮我少冰、换燕麦奶。

# Lesson 2 · 日常寒暄
Nice to meet you. | 很高兴认识你。
Could you give me a hand? | 你能帮我一个忙吗？
I'm really looking forward to the weekend. | 我真的很期待周末。`;

function parseSrtToText(srt: string): string {
  const blocks = srt
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const outputLines: string[] = [];
  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.replace(/<[^>]+>/g, '').trim())
      .filter((l) => l && !/^\d+$/.test(l) && !/\d{2}:\d{2}:\d{2}/.test(l));
    if (lines.length === 0) continue;

    const enLine = lines.find((l) => /[A-Za-z]{2,}/.test(l));
    const cnLine = lines.find((l) => /[\u4e00-\u9fa5]/.test(l));
    if (enLine && cnLine && enLine !== cnLine) {
      outputLines.push(`${enLine} | ${cnLine}`);
    } else if (enLine) {
      outputLines.push(enLine);
    }
  }
  return outputLines.join('\n');
}

function parseCsvRow(line: string): string[] {
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function parseCsvToGroupedText(csv: string): string {
  const lines = csv
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return '';

  const firstCols = parseCsvRow(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCols.some((c) => c.includes('english') || c.includes('sentence') || c.includes('英文'));
  const startIdx = hasHeader ? 1 : 0;

  const grouped = new Map<string, string[]>();
  for (let i = startIdx; i < lines.length; i++) {
    const cols = parseCsvRow(lines[i]);
    if (cols.length >= 3) {
      const lesson = cols[0] || 'Lesson 1';
      const en = cols[1];
      const cn = cols[2];
      if (!en) continue;
      const arr = grouped.get(lesson) || [];
      arr.push(cn ? `${en} | ${cn}` : en);
      grouped.set(lesson, arr);
    } else if (cols.length >= 1 && cols[0]) {
      const arr = grouped.get('Lesson 1') || [];
      arr.push(cols[1] ? `${cols[0]} | ${cols[1]}` : cols[0]);
      grouped.set('Lesson 1', arr);
    }
  }

  const out: string[] = [];
  for (const [lessonTitle, items] of grouped.entries()) {
    out.push(`# ${lessonTitle}`);
    out.push(...items);
    out.push('');
  }
  return out.join('\n').trim();
}

function splitRawIntoLessonDrafts(
  rawText: string,
  splitMode: 'headers' | 'chunk',
  chunkSize: number
): Array<{ title: string; lines: string[] }> {
  const allLines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (splitMode === 'headers') {
    const groups: Array<{ title: string; lines: string[] }> = [];
    let current: { title: string; lines: string[] } | null = null;

    for (const line of allLines) {
      const headerMatch = line.match(/^#{1,3}\s+(.+)$/);
      if (headerMatch) {
        if (current && current.lines.length > 0) groups.push(current);
        current = { title: headerMatch[1].trim(), lines: [] };
      } else {
        if (!current) current = { title: 'Lesson 1 · 精选句群', lines: [] };
        current.lines.push(line);
      }
    }
    if (current && current.lines.length > 0) groups.push(current);
    return groups;
  }

  const pureLines = allLines.filter((l) => !/^#{1,3}\s+/.test(l));
  const groups: Array<{ title: string; lines: string[] }> = [];
  const size = Math.max(3, chunkSize);
  for (let i = 0; i < pureLines.length; i += size) {
    const idx = Math.floor(i / size) + 1;
    groups.push({
      title: `Lesson ${idx} · 第 ${i + 1}-${Math.min(i + size, pureLines.length)} 句`,
      lines: pureLines.slice(i, i + size),
    });
  }
  return groups;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const AICourseModal: React.FC<AICourseModalProps> = ({
  open,
  settings,
  aiPresets,
  cloudflareAiBound,
  onUpdateSettings,
  onCreated,
  onClose,
}) => {
  const [tab, setTab] = useState<'ai' | 'json'>('ai');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('实用口语');
  const [level, setLevel] = useState('初级');
  const [splitMode, setSplitMode] = useState<'headers' | 'chunk'>('headers');
  const [chunkSize, setChunkSize] = useState(10);
  const [rawText, setRawText] = useState(MULTI_LESSON_SAMPLE);
  const [jsonInput, setJsonInput] = useState('');

  const buildModalProviderConfigs = (
    s: AppSettingsData
  ): Partial<Record<AIProviderId, AIProviderCredential>> => {
    const map: Partial<Record<AIProviderId, AIProviderCredential>> = {};
    if (s.aiProviderConfigs && typeof s.aiProviderConfigs === 'object') {
      for (const [k, v] of Object.entries(s.aiProviderConfigs)) {
        if (v && typeof v === 'object') {
          map[k as AIProviderId] = {
            apiKey: typeof v.apiKey === 'string' ? v.apiKey : '',
            baseUrl: typeof v.baseUrl === 'string' ? v.baseUrl : '',
            model: typeof v.model === 'string' ? v.model : '',
          };
        }
      }
    }
    if (
      s.aiProvider &&
      s.aiProvider !== 'builtin-free' &&
      s.aiProvider !== 'cloudflare-ai' &&
      !map[s.aiProvider] &&
      (s.aiApiKey || s.aiBaseUrl || s.aiModel)
    ) {
      map[s.aiProvider] = {
        apiKey: s.aiApiKey || '',
        baseUrl: s.aiBaseUrl || '',
        model: s.aiModel || '',
      };
    }
    return map;
  };

  const [provider, setProvider] = useState<AIProviderId>(settings.aiProvider);
  const [providerConfigs, setProviderConfigs] = useState<
    Partial<Record<AIProviderId, AIProviderCredential>>
  >(() => buildModalProviderConfigs(settings));

  const [parsing, setParsing] = useState(false);
  const [parseProgress, setParseProgress] = useState('');
  const [testing, setTesting] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [liveModels, setLiveModels] = useState<Array<{ id: string; label: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [parsedLessons, setParsedLessons] = useState<ParsedLessonGroup[]>([]);

  const textFileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setProvider(settings.aiProvider);
      setProviderConfigs(buildModalProviderConfigs(settings));
      setLiveModels([]);
      setError('');
      setStatusMsg('');
      setParseProgress('');
    }
  }, [open, settings]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activePreset = aiPresets.find((p) => p.id === provider) || aiPresets[0];
  const modelOptions = liveModels.length > 0 ? liveModels : activePreset?.models || [];

  const resolveModalDraft = (
    pid: AIProviderId,
    configs: Partial<Record<AIProviderId, AIProviderCredential>>
  ) => {
    const saved = configs[pid];
    const preset = aiPresets.find((p) => p.id === pid);
    return {
      apiKey: pid === 'builtin-free' || pid === 'cloudflare-ai' ? '' : saved?.apiKey ?? '',
      baseUrl: pid === 'custom' ? saved?.baseUrl ?? '' : saved?.baseUrl || preset?.baseUrl || '',
      model: pid === 'custom' ? saved?.model ?? '' : saved?.model || preset?.models[0]?.id || '',
    };
  };

  const currentDraft = resolveModalDraft(provider, providerConfigs);
  const baseUrl = currentDraft.baseUrl;
  const apiKey = currentDraft.apiKey;
  const model = currentDraft.model;

  const updateCurrentProviderDraft = (patch: Partial<AIProviderCredential>) => {
    setProviderConfigs((prev) => {
      const cur = resolveModalDraft(provider, prev);
      return {
        ...prev,
        [provider]: {
          apiKey: patch.apiKey !== undefined ? patch.apiKey : cur.apiKey,
          baseUrl: patch.baseUrl !== undefined ? patch.baseUrl : cur.baseUrl,
          model: patch.model !== undefined ? patch.model : cur.model,
        },
      };
    });
  };
  const setBaseUrl = (v: string) => updateCurrentProviderDraft({ baseUrl: v });
  const setApiKey = (v: string) => updateCurrentProviderDraft({ apiKey: v });
  const setModel = (v: string) => updateCurrentProviderDraft({ model: v });

  const handleProviderChange = (nextId: AIProviderId) => {
    setProvider(nextId);
    setLiveModels([]);
    setError('');
    setStatusMsg('');
  };

  const handleFetchModels = async () => {
    setFetchingModels(true);
    setError('');
    setStatusMsg('');
    try {
      const res = await api.fetchAIModels({ provider, baseUrl, apiKey, model });
      if (res.ok && res.models.length > 0) {
        setLiveModels(res.models);
        if (!res.models.some((m) => m.id === model)) {
          setModel(res.models[0].id);
        }
        setStatusMsg(`已拉取 ${res.models.length} 个可用在线模型！`);
      } else {
        setError(res.error || '未能拉取到可用模型');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '拉取模型失败');
    } finally {
      setFetchingModels(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setError('');
    setStatusMsg('');
    try {
      const res = await api.testAI({ provider, baseUrl, apiKey, model });
      if (res.ok) setStatusMsg(`${res.message} (${res.latencyMs}ms)`);
      else setError(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : '连接测试失败');
    } finally {
      setTesting(false);
    }
  };

  const handleUploadTextFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
    if (ext === 'srt') {
      const extracted = parseSrtToText(content);
      setRawText(extracted);
      setSplitMode('chunk');
      setStatusMsg(`已从字幕文件提取 ${extracted.split('\n').filter(Boolean).length} 句，已自动切换为按句分节模式`);
    } else if (ext === 'csv') {
      const grouped = parseCsvToGroupedText(content);
      setRawText(grouped);
      setSplitMode('headers');
      setStatusMsg(`已导入 CSV 文件并自动按课节整理完成`);
    } else {
      setRawText(content);
      setStatusMsg(`已载入文本文件：${file.name}`);
    }
    e.target.value = '';
  };

  const handleUploadJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    setJsonInput(content);
    try {
      const parsed = JSON.parse(content) as { title?: string; category?: string; level?: string };
      if (parsed.title && !title.trim()) setTitle(parsed.title);
      if (parsed.category) setCategory(parsed.category);
      if (parsed.level) setLevel(parsed.level);
      setStatusMsg(`已加载 JSON 文件：${file.name}`);
    } catch {
      setError('上传的文件不是合法 JSON，请检查格式');
    }
    e.target.value = '';
  };

  const handleDownloadJsonTemplate = () => {
    const tpl = {
      title: '我的多课节口语课程',
      category: '实用口语',
      level: '初级',
      lessons: [
        {
          title: 'Lesson 1 · 问候与寒暄',
          sentences: [
            { originalText: 'Nice to meet you.', translationCN: '很高兴认识你。' },
            { originalText: 'How is everything going?', translationCN: '一切进展如何？' },
          ],
        },
        {
          title: 'Lesson 2 · 点单与购物',
          sentences: [
            { originalText: 'Could I get an iced latte?', translationCN: '我可以点一杯冰拿铁吗？' },
          ],
        },
      ],
    };
    downloadFile('course-template.json', JSON.stringify(tpl, null, 2), 'application/json');
  };

  const handleDownloadCsvTemplate = () => {
    const csv = `lesson,english,chinese\n"Lesson 1 · 问候","Nice to meet you.","很高兴认识你。"\n"Lesson 1 · 问候","How have you been?","你最近怎么样？"\n"Lesson 2 · 咖啡馆","Could I get an iced latte?","我可以要一杯冰拿铁吗？"\n`;
    downloadFile('course-template.csv', csv, 'text/csv;charset=utf-8');
  };

  const handleParse = async () => {
    const drafts = splitRawIntoLessonDrafts(rawText, splitMode, chunkSize);
    if (drafts.length === 0) {
      setError('请至少输入一句英文句子');
      return;
    }

    setParsing(true);
    setError('');
    setStatusMsg('');
    setParsedLessons([]);

    try {
      const nextConfigs: Partial<Record<AIProviderId, AIProviderCredential>> = {
        ...providerConfigs,
        [provider]: { apiKey, baseUrl, model },
      };
      await onUpdateSettings({
        aiProvider: provider,
        aiBaseUrl: baseUrl,
        aiApiKey: apiKey,
        aiModel: model,
        aiProviderConfigs: nextConfigs,
      });

      const finalGroups: ParsedLessonGroup[] = [];
      let usedProviderLabel = '';
      const BATCH_SIZE = provider === 'builtin-free' ? 15 : 5;

      for (let gIdx = 0; gIdx < drafts.length; gIdx++) {
        const grp = drafts[gIdx];
        const parsedInLesson: ParsedPreviewSentence[] = [];
        for (let offset = 0; offset < grp.lines.length; offset += BATCH_SIZE) {
          const slice = grp.lines.slice(offset, offset + BATCH_SIZE);
          setParseProgress(
            `正在解析第 ${gIdx + 1}/${drafts.length} 课节「${grp.title}」(${offset + 1}-${Math.min(
              offset + BATCH_SIZE,
              grp.lines.length
            )}/${grp.lines.length} 句)...`
          );
          const res = await api.parseSentencesAI(slice.join('\n'), {
            provider,
            baseUrl,
            apiKey,
            model,
          });
          usedProviderLabel = res.usedProvider;
          parsedInLesson.push(...(res.sentences as unknown as ParsedPreviewSentence[]));
        }
        finalGroups.push({ title: grp.title, sentences: parsedInLesson });
      }

      const totalCount = finalGroups.reduce((a, g) => a + g.sentences.length, 0);
      setParsedLessons(finalGroups);
      setParseProgress('');
      setStatusMsg(
        `已通过「${usedProviderLabel}」成功拆解 ${finalGroups.length} 个课节、共 ${totalCount} 句！`
      );
      if (!title.trim()) {
        setTitle(`自定义多课节课程 · ${new Date().toLocaleDateString('zh-CN')}`);
      }
    } catch (err) {
      setParseProgress('');
      setError(err instanceof Error ? err.message : '拆解失败');
    } finally {
      setParsing(false);
    }
  };

  const handleSaveCourse = async () => {
    let lessonsToSave: Array<{ title: string; sentences: Array<Record<string, unknown>> }> = [];

    if (tab === 'ai') {
      if (parsedLessons.length === 0) {
        setError('请先点击「一键拆解多课节预览」生成结构化数据');
        return;
      }
      lessonsToSave = parsedLessons.map((l) => ({
        title: l.title,
        sentences: l.sentences as unknown as Array<Record<string, unknown>>,
      }));
    } else {
      try {
        const parsed = JSON.parse(jsonInput) as
          | Array<Record<string, unknown>>
          | {
              title?: string;
              lessons?: Array<{ title?: string; sentences?: Array<Record<string, unknown>> }>;
              sentences?: Array<Record<string, unknown>>;
            };

        let rawGroups: Array<{ title: string; sentences: Array<Record<string, unknown>> }> = [];
        if (Array.isArray(parsed)) {
          rawGroups = [{ title: 'Lesson 1 · 导入句群', sentences: parsed }];
        } else if (Array.isArray(parsed.lessons)) {
          rawGroups = parsed.lessons.map((l, idx) => ({
            title: l.title || `Lesson ${idx + 1}`,
            sentences: Array.isArray(l.sentences) ? l.sentences : [],
          }));
        } else if (Array.isArray(parsed.sentences)) {
          rawGroups = [{ title: 'Lesson 1 · 导入句群', sentences: parsed.sentences }];
        }

        rawGroups = rawGroups.filter((g) => g.sentences.length > 0);
        if (rawGroups.length === 0) {
          throw new Error('JSON 中未找到有效的 lessons 或 sentences 数组');
        }

        setSaving(true);
        for (const g of rawGroups) {
          const needsParse = g.sentences.some(
            (s) => !Array.isArray(s.fragments) || (s.fragments as unknown[]).length === 0
          );
          if (needsParse) {
            const lines = g.sentences
              .map((s) => {
                const en = String(s.originalText || s.en || s.english || '').trim();
                const cn = String(s.translationCN || s.cn || s.chinese || '').trim();
                return cn ? `${en} | ${cn}` : en;
              })
              .filter(Boolean);
            const enriched = await api.parseSentencesAI(lines.join('\n'), {
              provider: 'builtin-free',
            });
            lessonsToSave.push({ title: g.title, sentences: enriched.sentences });
          } else {
            lessonsToSave.push(g);
          }
        }
      } catch (err) {
        setSaving(false);
        setError(err instanceof Error ? err.message : 'JSON 格式有误');
        return;
      }
    }

    if (!title.trim()) {
      setSaving(false);
      setError('请填写课程名称');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const res = await api.createCourse({
        title: title.trim(),
        category,
        level,
        coverTheme: 'custom-ai',
        lessons: lessonsToSave,
      });
      onCreated(res.courseId, res.lessonId);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存课程失败');
    } finally {
      setSaving(false);
    }
  };

  const totalPreviewSentences = parsedLessons.reduce((a, l) => a + l.sentences.length, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4 backdrop-blur-xs select-text">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto animate-fade-up rounded-2xl bg-white shadow-2xl border border-slate-200">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 sm:px-6 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <FolderPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                多课节课程构建与批量导入器
              </h2>
              <p className="text-xs text-slate-500">
                支持 # 多课节分组 / SRT 字幕 / CSV / JSON 整课包，自动调用免费或自定义 AI 拆解双视图
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Tabs */}
          <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
            <button
              onClick={() => setTab('ai')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                tab === 'ai' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              多课节文本 / SRT / CSV · AI 拆解
            </button>
            <button
              onClick={() => setTab('json')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                tab === 'json' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileJson className="h-4 w-4" />
              多课节 JSON 整包导入
            </button>
          </div>

          {/* Course Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600">课程名称</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：老友记 S01 精听多课节 / 个人场景口语"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">课程分类</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option value="实用口语">实用口语</option>
                <option value="职场商务">职场商务</option>
                <option value="应试备考">应试备考</option>
                <option value="我的自建">我的自建</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">难度等级</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option value="初级">初级（2–5 词/句）</option>
                <option value="中级">中级（4–8 词/句）</option>
                <option value="高级">高级（长句 · 最低 8 词）</option>
              </select>
            </div>
          </div>

          {tab === 'ai' ? (
            <>
              {/* AI Engine Selector */}
              <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800">
                    <Cpu className="h-4 w-4 text-blue-600" />
                    选择拆句模型（免费预设 / 自定义接口）
                  </div>
                  <div className="flex items-center gap-2">
                    {provider !== 'builtin-free' && provider !== 'cloudflare-ai' && (
                      <button
                        type="button"
                        onClick={() => void handleFetchModels()}
                        disabled={fetchingModels}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                      >
                        {fetchingModels ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                        拉取可用模型
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleTest()}
                      disabled={testing}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                    >
                      {testing && <Loader2 className="h-3 w-3 animate-spin" />}
                      测试连接
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-medium text-slate-600">AI 服务商</label>
                    <select
                      value={provider}
                      onChange={(e) => handleProviderChange(e.target.value as AIProviderId)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                    >
                      {aiPresets.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.badge}] {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {modelOptions.length > 0 && (
                    <div>
                      <label className="text-xs font-medium text-slate-600">模型选择</label>
                      <select
                        value={modelOptions.some((m) => m.id === model) ? model : '__custom__'}
                        onChange={(e) => e.target.value !== '__custom__' && setModel(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                      >
                        {modelOptions.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                        {!modelOptions.some((m) => m.id === model) && (
                          <option value="__custom__">手动：{model}</option>
                        )}
                      </select>
                    </div>
                  )}

                  {provider === 'custom' && (
                    <>
                      <div>
                        <label className="text-xs font-medium text-slate-600">自定义 Base URL</label>
                        <input
                          type="text"
                          value={baseUrl}
                          onChange={(e) => setBaseUrl(e.target.value)}
                          placeholder="https://api.deepseek.com/v1"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-slate-600">自定义模型名</label>
                        <input
                          type="text"
                          value={model}
                          onChange={(e) => setModel(e.target.value)}
                          placeholder="deepseek-chat / gpt-4o-mini"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </>
                  )}

                  {activePreset?.requiresKey && (
                    <div className={provider === 'custom' ? '' : 'sm:col-span-2'}>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-medium text-slate-600">
                          API Key {apiKey.includes('••••') ? '（已安全保存 · 仅显掩码）' : ''}
                        </label>
                        {activePreset.keyUrl && (
                          <a
                            href={activePreset.keyUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] font-medium text-blue-600 hover:underline"
                          >
                            免费申请 Key →
                          </a>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          type={apiKey.includes('••••') ? 'text' : 'password'}
                          value={apiKey}
                          onFocus={(e) => {
                            if (e.target.value.includes('••••')) e.currentTarget.select();
                          }}
                          onChange={(e) => setApiKey(e.target.value)}
                          placeholder="粘贴 API Key（自动保存，下次免重复填写）"
                          className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 font-mono focus:border-blue-500 focus:outline-none"
                        />
                        {apiKey && (
                          <button
                            type="button"
                            onClick={() => setApiKey('')}
                            className="shrink-0 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-500 hover:border-rose-300 hover:text-rose-600 cursor-pointer"
                          >
                            清除
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {activePreset && (
                  <p className="text-[11px] text-slate-500">
                    {activePreset.hint}
                    {provider === 'cloudflare-ai' && !cloudflareAiBound
                      ? '（部署至 CF 并开启 ai 绑定后自动生效）'
                      : ''}
                  </p>
                )}
              </div>

              {/* Multi-Lesson Controls & File Upload */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-600">分课节方式：</span>
                    <button
                      type="button"
                      onClick={() => setSplitMode('headers')}
                      className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                        splitMode === 'headers'
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      按 # 课节标题分组
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitMode('chunk')}
                      className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                        splitMode === 'chunk'
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      自动每
                    </button>
                    {splitMode === 'chunk' && (
                      <select
                        value={chunkSize}
                        onChange={(e) => setChunkSize(Number(e.target.value))}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700"
                      >
                        <option value={8}>8 句一节</option>
                        <option value={10}>10 句一节</option>
                        <option value={15}>15 句一节</option>
                        <option value={20}>20 句一节</option>
                      </select>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      ref={textFileInputRef}
                      type="file"
                      accept=".txt,.srt,.csv"
                      onChange={(e) => void handleUploadTextFile(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => textFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      导入 TXT / SRT字幕 / CSV
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadCsvTemplate}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-blue-600 cursor-pointer"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      CSV 模板
                    </button>
                  </div>
                </div>

                <textarea
                  rows={6}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-blue-500 focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void handleParse()}
                    disabled={parsing}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
                  >
                    {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {parsing ? '正在批量拆解多课节...' : '一键拆解多课节预览'}
                  </button>
                  {parseProgress && (
                    <span className="text-xs font-medium text-blue-600">{parseProgress}</span>
                  )}
                  {!parseProgress && statusMsg && (
                    <span className="text-xs font-medium text-emerald-600">{statusMsg}</span>
                  )}
                </div>
              </div>

              {/* Multi-Lesson Preview */}
              {parsedLessons.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-slate-700">
                    多课节解析预览（共 {parsedLessons.length} 个课节 · {totalPreviewSentences} 句）
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-3 rounded-xl border border-slate-200 bg-slate-950 p-3.5 text-white">
                    {parsedLessons.map((lesson, lIdx) => (
                      <div key={lIdx} className="space-y-2">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 text-xs font-bold text-cyan-400">
                          <span>{lesson.title}</span>
                          <span className="text-slate-400">{lesson.sentences.length} 句</span>
                        </div>
                        {lesson.sentences.map((s, sIdx) => (
                          <div key={sIdx} className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                              <span>
                                #{sIdx + 1} {s.translationCN}
                              </span>
                              <span className="text-cyan-400">{s.grammarNotes?.structure}</span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-2">
                              {s.fragments.map((f, fi) => {
                                const roleKey = (f.roles[0] || 'object') as SyntacticRole;
                                const meta = SYNTACTIC_ROLE_META[roleKey] || SYNTACTIC_ROLE_META.object;
                                return (
                                  <div key={fi} className="inline-flex flex-col items-center">
                                    <div className="flex gap-1">
                                      {f.roles.map((r, ri) => {
                                        const rm = SYNTACTIC_ROLE_META[r] || SYNTACTIC_ROLE_META.object;
                                        return (
                                          <span
                                            key={ri}
                                            className="rounded-full px-1.5 py-0.2 text-[9px] font-bold text-slate-950"
                                            style={{ backgroundColor: rm.bg }}
                                          >
                                            {rm.label}
                                          </span>
                                        );
                                      })}
                                    </div>
                                    <span
                                      className="mt-0.5 border-b-2 px-1 text-xs font-semibold"
                                      style={{ borderColor: meta.underline }}
                                    >
                                      {f.text}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  支持多课节整包 JSON（即使只含英文和中文也会自动补全音标与双视图）
                </span>
                <div className="flex items-center gap-2">
                  <input
                    ref={jsonFileInputRef}
                    type="file"
                    accept=".json"
                    onChange={(e) => void handleUploadJsonFile(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => jsonFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    选择 JSON 文件
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJsonTemplate}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-blue-600 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    下载模板
                  </button>
                </div>
              </div>
              <textarea
                rows={9}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='{"title":"我的课程","lessons":[{"title":"Lesson 1","sentences":[{"originalText":"Good morning.","translationCN":"早上好。"}]}]}'
                className="w-full rounded-xl border border-slate-200 p-3 font-mono text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              取消
            </button>
            <button
              onClick={() => void handleSaveCourse()}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              保存多课节课程并开始练习
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
