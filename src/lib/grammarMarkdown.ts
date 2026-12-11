import type {
  GrammarChapter,
  GrammarConfusionGroup,
  GrammarDeckMeta,
  GrammarReadingExample,
  GrammarReadingSection,
  GrammarSentenceItem,
} from '../data/grammarConfusionData';

export type GrammarTemplateMode = 'smart' | 'confusion' | 'reading' | 'markdown';

export const CONFUSION_MD_TEMPLATE = `# 标题：雅思与职场高频易混词精讲
> 副标题：精选写作与口语最容易写混的高频词对
> 分类：易混辨析
> 模式：学习/阅读

## 第一章：高频形近词与词义辨析

### affect / effect
口诀：动词“影响” ➡️ affect　｜　名词“效果/影响” ➡️ effect
标签：词性形近词
- Lack of sleep can ___ your concentration at work. | affect | 睡眠不足会影响你的工作专注力。 | 情态动词 can 后必须接动词原形 affect。
- The new policy had a positive ___ on local businesses. | effect | 新政策对当地企业产生了积极影响。 | 形容词 positive 后需要名词 effect。

### everyday / every day
口诀：合写形容词修饰名词 ➡️ everyday　｜　分开副词放句末表“每天” ➡️ every day
标签：拼写与词性
- Good communication is an essential ___ skill. | everyday | 良好的沟通是一项必备的日常技能。 | 修饰名词 skill 作定语，用合写的形容词 everyday。
- She practices speaking English aloud for twenty minutes ___. | every day | 她每天大声练习二十分钟英语口语。 | 放句末作时间状语表示“每一天”，用分开的 every day。`;

export const READING_MD_TEMPLATE = `# 标题：英语核心时态速通手册
> 副标题：通过时间轴与对比场景彻底掌握高频时态
> 分类：语法阅读
> 模式：阅读

## 第一章：现在时态体系

### 一般现在时 vs 现在进行时
公式：do/does（长期习惯/真理） vs am/is/are + doing（此刻正在发生）
摘要：一般现在时表达规律性习惯、客观事实和既定时刻表；现在进行时表达说话此刻正在进行或近期已安排好的动作。
要点：
- 状态动词（know / believe / belong / prefer）通常不使用进行时
- 航班、列车等固定时刻表可用一般现在时表示将来（The train leaves at 8）
例句：
- Water boils at 100 degrees Celsius under standard pressure. | 标准大气压下水在 100 摄氏度沸腾。 | 客观真理固定使用一般现在时
- She is preparing her slides for the afternoon meeting right now. | 她此刻正在为下午的会议准备幻灯片。 | right now 标示此刻正在发生
易错：不要把“我现在知道答案”说成 I am knowing the answer，正确表达为 I know the answer。

### 现在完成时 vs 一般过去时
公式：have/has + done（过去影响现在/持续至今） vs did（纯过去已结束）
摘要：只要句中出现明确的过去时间点（yesterday / last year / in 2020），就必须使用一般过去时；强调经历或对现在造成的结果用现在完成时。
要点：
- 看到 yesterday / ago / last week 一律优先用一般过去时
- 看到 since / for + 时间段 / already / yet 常搭配现在完成时
例句：
- I lost my keys yesterday, so I had to call a locksmith. | 我昨天丢了钥匙，只好叫了开锁师傅。 | 有明确过去时间 yesterday，用一般过去时
- I have lost my keys, so I cannot open the front door right now. | 我把钥匙弄丢了，现在进不了家门。 | 强调过去动作对当下的直接影响
易错：不要说 I have seen him yesterday，应改为 I saw him yesterday。`;

export function buildExternalSkillPrompt(template: 'confusion' | 'reading', topicHint: string): string {
  const topic = topicHint.trim() || '英语高频易混词/核心语法专题';
  if (template === 'confusion') {
    return `请作为资深英语语法教研专家，为主题「${topic}」生成一份可直接导入我本地学习系统的标准 Markdown 课程，严格遵守以下格式（不要输出多余解释）：

${CONFUSION_MD_TEMPLATE}

要求：
1. 每组用 \`### 词1 / 词2\` 作为标题，紧跟 \`口诀：\`（简洁箭头对比，不要写“记口诀”三字）与 \`标签：\`。
2. 每条练习句严格用 \`- 含单个 ___ 挖空的英文原句 | 准确答案（必须与标题选项之一完全一致） | 中文翻译 | 语境与解析\` 格式。
3. 至少生成 1 个章节、6~10 组高频且不重复的对比词组，每组 2~4 句地道自然英文。`;
  }

  return `请作为资深英语语法教研专家，为主题「${topic}」生成一份可直接导入我本地学习系统的标准 Markdown 语法精读笔记，严格遵守以下格式（不要输出多余解释）：

${READING_MD_TEMPLATE}

要求：
1. 用 \`## 第一章：...\` 划分章节，用 \`### 小节标题\` 划分知识点。
2. 每个小节包含 \`公式：\`、\`摘要：\`、\`要点：\`（- 列表）、\`例句：\`（\`- 英文原句 | 中文翻译 | 简短语境提示\`）和 \`易错：\`。
3. 保证英文地道自然、中文解析直击痛点、无水字数。`;
}

export function parseGrammarMarkdown(rawMd: string): GrammarDeckMeta {
  const text = rawMd.replace(/\r\n/g, '\n').trim();
  if (!text) {
    throw new Error('请先粘贴或填写 Markdown 语法内容');
  }

  const lines = text.split('\n');
  let title = '';
  let subtitle = '';
  let category = '';
  let modeHint = '';

  const deckId = `custom-grammar-${Date.now()}`;

  // Detect whether markdown looks like confusion or reading
  let hasConfusionMarkers = false;
  let hasReadingMarkers = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (!title && line.startsWith('# ')) {
      title = line.replace(/^#\s*(?:标题[:：]\s*)?/, '').trim();
    } else if (line.startsWith('>')) {
      const meta = line.replace(/^>\s*/, '').trim();
      if (/^副标题[:：]/.test(meta)) subtitle = meta.replace(/^副标题[:：]\s*/, '').trim();
      else if (/^分类[:：]/.test(meta)) category = meta.replace(/^分类[:：]\s*/, '').trim();
      else if (/^模式[:：]/.test(meta)) modeHint = meta.replace(/^模式[:：]\s*/, '').trim();
      else if (!subtitle) subtitle = meta;
    }
    if (/^口诀[:：]/.test(line) || /___/.test(line)) hasConfusionMarkers = true;
    if (/^(公式|摘要|要点|例句|易错)[:：]/.test(line)) hasReadingMarkers = true;
  }

  const isReading =
    modeHint === '阅读' || (hasReadingMarkers && !hasConfusionMarkers);

  const deckType: 'confusion' | 'reading' = isReading ? 'reading' : 'confusion';
  const finalTitle = title || (deckType === 'reading' ? '自建语法精读专题' : '自建易混词解析专题');
  const finalSubtitle =
    subtitle ||
    (deckType === 'reading'
      ? '结构化语法规则、例句朗读与避坑指南'
      : '互动填空练习与全展开阅读复盘');

  if (deckType === 'confusion') {
    const chapters: GrammarChapter[] = [];
    let currentChapter: GrammarChapter | null = null;
    let currentGroup: GrammarConfusionGroup | null = null;

    const ensureChapter = () => {
      if (!currentChapter) {
        currentChapter = {
          id: `ch${chapters.length + 1}`,
          orderIndex: chapters.length + 1,
          title: `第 ${chapters.length + 1} 章：核心辨析`,
          subtitle: finalSubtitle,
          description: finalSubtitle,
          groups: [],
        };
        chapters.push(currentChapter);
      }
      return currentChapter;
    };

    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('# ') || line.startsWith('>')) continue;

      if (line.startsWith('## ')) {
        const chTitle = line.replace(/^##\s*/, '').trim();
        currentChapter = {
          id: `ch${chapters.length + 1}`,
          orderIndex: chapters.length + 1,
          title: chTitle,
          subtitle: '',
          description: '',
          groups: [],
        };
        chapters.push(currentChapter);
        currentGroup = null;
        continue;
      }

      if (line.startsWith('### ')) {
        const ch = ensureChapter();
        const heading = line.replace(/^###\s*/, '').trim();
        const contrastWords = heading
          .split(/\s*(?:\/|\bvs\.?\b|｜|\|)\s*/i)
          .map((w) => w.trim())
          .filter(Boolean);
        if (contrastWords.length === 0) continue;

        currentGroup = {
          id: `${deckId}-${ch.id}-g${ch.groups.length + 1}`,
          chapterId: ch.id,
          orderIndex: ch.groups.length + 1,
          contrastWords,
          options: Array.from(new Set(contrastWords)),
          mnemonic: '',
          tag: '易混辨析',
          sentences: [],
        };
        ch.groups.push(currentGroup);
        continue;
      }

      if (currentGroup) {
        if (/^口诀[:：]/.test(line)) {
          currentGroup.mnemonic = line.replace(/^口诀[:：]\s*/, '').trim();
          continue;
        }
        if (/^标签[:：]/.test(line)) {
          currentGroup.tag = line.replace(/^标签[:：]\s*/, '').trim();
          continue;
        }
        if (/^[-*•]\s+/.test(line) || /^\d+[.)、]\s+/.test(line)) {
          const itemStr = line.replace(/^(?:[-*•]|\d+[.)、])\s+/, '').trim();
          const parts = itemStr.split('|').map((p) => p.trim());
          if (parts.length >= 2 && parts[0].includes('___')) {
            const template = parts[0];
            const answer = parts[1];
            const translationCn = parts[2] || '';
            const explanation = parts[3] || currentGroup.mnemonic || `此处语境应填入 ${answer}。`;
            if (answer && !currentGroup.options.includes(answer)) {
              currentGroup.options.push(answer);
            }
            const sent: GrammarSentenceItem = {
              id: `${currentGroup.id}-s${currentGroup.sentences.length + 1}`,
              template,
              answer,
              fullSentence: template.replace('___', answer),
              translationCn,
              explanation,
            };
            currentGroup.sentences.push(sent);
          }
        }
      }
    }

    // Filter out empty groups/chapters
    const validChapters = chapters
      .map((ch, idx) => {
        const validGroups = ch.groups
          .filter((g) => g.sentences.length > 0)
          .map((g, gIdx) => ({
            ...g,
            orderIndex: gIdx + 1,
            mnemonic:
              g.mnemonic ||
              g.contrastWords.map((w) => `语境辨析 ➡️ ${w}`).join('　｜　'),
          }));
        return {
          ...ch,
          orderIndex: idx + 1,
          subtitle: ch.subtitle || `共 ${validGroups.length} 组互动填空与语境解析`,
          description: ch.description || `包含 ${validGroups.length} 组自定义易混词对比`,
          groups: validGroups,
        };
      })
      .filter((ch) => ch.groups.length > 0);

    if (validChapters.length === 0) {
      throw new Error(
        '未能从 Markdown 中解析出有效挖空例句（请确认每句包含 ___ 且用 | 分隔答案，或切换到「AI 智能识别」模式自动整理）'
      );
    }

    return {
      id: deckId,
      title: finalTitle,
      subtitle: finalSubtitle,
      description: finalSubtitle,
      deckType: 'confusion',
      modeTag: '填空/阅读',
      contentTypes: ['word'],
      roomModes: ['fill', 'read'],
      level: '中级',
      category: category || '我的自建',
      coverTheme: 'custom-ai',
      isCustom: true,
      chapters: validChapters,
    };
  }

  // Reading deck parser
  const chapters: GrammarChapter[] = [];
  let currentChapter: GrammarChapter | null = null;
  let currentSection: GrammarReadingSection | null = null;
  let listMode: 'points' | 'examples' | null = null;

  const ensureChapter = () => {
    if (!currentChapter) {
      currentChapter = {
        id: `ch${chapters.length + 1}`,
        orderIndex: chapters.length + 1,
        title: `第 ${chapters.length + 1} 章：核心语法精读`,
        subtitle: finalSubtitle,
        description: finalSubtitle,
        groups: [],
        readingSections: [],
      };
      chapters.push(currentChapter);
    }
    return currentChapter;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('# ') || line.startsWith('>')) continue;

    if (line.startsWith('## ')) {
      currentChapter = {
        id: `ch${chapters.length + 1}`,
        orderIndex: chapters.length + 1,
        title: line.replace(/^##\s*/, '').trim(),
        subtitle: '',
        description: '',
        groups: [],
        readingSections: [],
      };
      chapters.push(currentChapter);
      currentSection = null;
      listMode = null;
      continue;
    }

    if (line.startsWith('### ')) {
      const ch = ensureChapter();
      const secs = ch.readingSections || [];
      currentSection = {
        id: `${deckId}-${ch.id}-sec${secs.length + 1}`,
        orderIndex: secs.length + 1,
        title: line.replace(/^###\s*/, '').trim(),
        summary: '',
        keyPoints: [],
        examples: [],
      };
      secs.push(currentSection);
      ch.readingSections = secs;
      listMode = null;
      continue;
    }

    if (!currentSection) {
      const ch = ensureChapter();
      const secs = ch.readingSections || [];
      currentSection = {
        id: `${deckId}-${ch.id}-sec1`,
        orderIndex: 1,
        title: ch.title,
        summary: '',
        keyPoints: [],
        examples: [],
      };
      secs.push(currentSection);
      ch.readingSections = secs;
    }

    if (/^公式[:：]/.test(line)) {
      currentSection.formula = line.replace(/^公式[:：]\s*/, '').trim();
      listMode = null;
    } else if (/^摘要[:：]/.test(line)) {
      currentSection.summary = line.replace(/^摘要[:：]\s*/, '').trim();
      listMode = null;
    } else if (/^易错[:：]/.test(line)) {
      currentSection.pitfall = line.replace(/^易错[:：]\s*/, '').trim();
      listMode = null;
    } else if (/^要点[:：]/.test(line)) {
      const inline = line.replace(/^要点[:：]\s*/, '').trim();
      if (inline) currentSection.keyPoints.push(inline);
      listMode = 'points';
    } else if (/^例句[:：]/.test(line)) {
      listMode = 'examples';
    } else if (/^[-*•]\s+/.test(line) || /^\d+[.)、]\s+/.test(line)) {
      const body = line.replace(/^(?:[-*•]|\d+[.)、])\s+/, '').trim();
      if (listMode === 'examples' || body.includes('|')) {
        const parts = body.split('|').map((p) => p.trim());
        const ex: GrammarReadingExample = {
          en: parts[0],
          cn: parts[1] || '',
          note: parts[2] || undefined,
        };
        if (ex.en) currentSection.examples.push(ex);
      } else {
        currentSection.keyPoints.push(body);
      }
    } else if (!currentSection.summary) {
      currentSection.summary = line;
    } else {
      currentSection.keyPoints.push(line);
    }
  }

  const validChapters = chapters
    .map((ch, idx) => {
      const secs = (ch.readingSections || [])
        .filter((s) => s.summary || s.keyPoints.length > 0 || s.examples.length > 0)
        .map((s, sIdx) => ({ ...s, orderIndex: sIdx + 1 }));
      return {
        ...ch,
        orderIndex: idx + 1,
        subtitle: ch.subtitle || `共 ${secs.length} 节结构化语法精读`,
        description: ch.description || `包含 ${secs.length} 个核心语法小节与例句朗读`,
        readingSections: secs,
      };
    })
    .filter((ch) => (ch.readingSections || []).length > 0);

  if (validChapters.length === 0) {
    throw new Error('未能解析出有效语法精读章节，请检查 Markdown 格式或改用「AI 智能识别」');
  }

  return {
    id: deckId,
    title: finalTitle,
    subtitle: finalSubtitle,
    description: finalSubtitle,
    deckType: 'reading',
    modeTag: '阅读',
    contentTypes: ['article'],
    roomModes: ['read'],
    level: '中级',
    category: category || '我的自建',
    coverTheme: 'daily-select',
    isCustom: true,
    chapters: validChapters,
  };
}
