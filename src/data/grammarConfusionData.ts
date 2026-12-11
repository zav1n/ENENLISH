import type { CourseContentType, RoomModeId } from '../types';
import {
  CHAPTER_4_LEXKITE_GROUPS,
  LEXKITE_DATASET_META,
  LEXKITE_OVERLAP_ENRICHMENTS,
} from './lexkiteConfusionData';

export interface GrammarWordProfile {
  word: string;
  pos: string;
  defEn: string;
}

export interface GrammarMistakeExample {
  wrong: string;
  right: string;
  note: string;
  noteCn?: string;
}

export interface GrammarSentenceItem {
  id: string;
  /** Sentence with a single `___` placeholder for the missing answer */
  template: string;
  /** Exact option string that fills `___` */
  answer: string;
  /** Complete natural English sentence (used for TTS & reading/completed view) */
  fullSentence: string;
  /** Chinese translation */
  translationCn: string;
  /** Optional scenario badge (e.g. 地点场景 / 时间场景 / 交通场景) */
  contextLabel?: string;
  /** Detailed context & grammar explanation */
  explanation: string;
}

export interface GrammarConfusionGroup {
  id: string;
  chapterId: string;
  orderIndex: number;
  /** Words displayed as contrast items in the top header */
  contrastWords: string[];
  /** Deduplicated answer bank options shown in the fixed bottom bar */
  options: string[];
  /** Concise memory rule shown directly under the contrast words (without '记口诀') */
  mnemonic: string;
  /** Optional original English memory tip (e.g. from Lexkite dataset) */
  memoryTipEn?: string;
  /** Optional POS contrast pattern (e.g. 'n ↔ v', 'v ↔ v') */
  posPattern?: string;
  /** Optional English word profiles (word + POS + concise English definition) */
  wordProfiles?: GrammarWordProfile[];
  /** Optional documented learner typical mistakes with correction & notes */
  mistakes?: GrammarMistakeExample[];
  /** Optional related grammar topic tag */
  relatedLesson?: string;
  /** Optional dataset attribution */
  sourceName?: string;
  /** Short category tag */
  tag: string;
  sentences: GrammarSentenceItem[];
}

export interface GrammarReadingExample {
  en: string;
  cn: string;
  note?: string;
}

export interface GrammarReadingSection {
  id: string;
  orderIndex: number;
  title: string;
  summary: string;
  formula?: string;
  keyPoints: string[];
  examples: GrammarReadingExample[];
  pitfall?: string;
}

export interface GrammarChapter {
  id: string;
  orderIndex: number;
  title: string;
  subtitle: string;
  description: string;
  sourceUrl?: string;
  sourceLicense?: string;
  groups: GrammarConfusionGroup[];
  /** Used when deckType === 'reading' */
  readingSections?: GrammarReadingSection[];
  externalChapterFile?: string;
  wordCount?: number;
  groupCountOverride?: number;
  /** True for fixed built-in chapters that cannot be deleted; false for AI/user-generated chapters */
  isBuiltin?: boolean;
}

export interface GrammarDeckMeta {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  deckType: 'confusion' | 'reading';
  readingLayout?: 'sections' | 'wordlink' | 'article';
  modeTag: string;
  contentTypes: CourseContentType[];
  roomModes: RoomModeId[];
  level: '初级' | '中级' | '高级';
  category: string;
  coverTheme: string;
  sourceUrl?: string;
  manifestUrl?: string;
  statsSummary?: {
    totalChapters: number;
    totalGroups: number;
    totalWords?: number;
    totalSentences: number;
  };
  isCustom?: boolean;
  isJoined?: boolean;
  joinedAt?: string | null;
  chapters: GrammarChapter[];
}

export interface GrammarDeckStateItem {
  isJoined: boolean;
  isDeleted: boolean;
  joinedAt: string | null;
  extraChapters?: GrammarChapter[];
  chapterAdditions?: Record<
    string,
    { groups?: GrammarConfusionGroup[]; readingSections?: GrammarReadingSection[] }
  >;
  deletedChapterIds?: string[];
}

const CHAPTER_PREFIX_RE = /^第\s*[0-9一二三四五六七八九十百零两]+\s*章\s*[:：\-—]?\s*/;

export function toChineseChapterNumber(n: number): string {
  const digits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (!Number.isFinite(n) || n < 1 || n >= 100) return String(Math.max(1, Math.floor(n || 1)));
  const num = Math.floor(n);
  if (num < 10) return digits[num];
  if (num === 10) return '十';
  if (num < 20) return `十${digits[num - 10]}`;
  const tens = Math.floor(num / 10);
  const ones = num % 10;
  return `${digits[tens]}十${ones > 0 ? digits[ones] : ''}`;
}

export function stripGrammarChapterPrefix(title: string): string {
  return title.replace(CHAPTER_PREFIX_RE, '').trim();
}

export function formatGrammarChapterTitle(
  rawTitle: string,
  orderIndex: number,
  fallbackTopic = 'AI 进阶专题'
): string {
  const topic = stripGrammarChapterPrefix(rawTitle) || fallbackTopic;
  return `第${toChineseChapterNumber(orderIndex)}章：${topic}`;
}

const CHAPTER_1_GROUPS: GrammarConfusionGroup[] = [
  {
    id: 'ch1-do-are',
    chapterId: 'ch1',
    orderIndex: 1,
    contrastWords: ['Do', 'Are'],
    options: ['Do', 'Are'],
    mnemonic: '句中有实义动词 ➡️ Do　｜　后接形容词/名词/状态 ➡️ Are',
    tag: '助动词 vs 系动词',
    sentences: [
      {
        id: 'ch1-do-are-1',
        template: '___ you drink coffee every morning?',
        answer: 'Do',
        fullSentence: 'Do you drink coffee every morning?',
        translationCn: '你每天早上都喝咖啡吗？',
        contextLabel: '实义动词提问',
        explanation: '句中已有实义动词 drink（喝），构成一般现在时疑问句必须用助动词 Do，不能用 Are。',
      },
      {
        id: 'ch1-do-are-2',
        template: '___ you ready for the afternoon presentation?',
        answer: 'Are',
        fullSentence: 'Are you ready for the afternoon presentation?',
        translationCn: '你准备好下午的演示汇报了吗？',
        contextLabel: '状态形容词提问',
        explanation: 'ready 是形容词表示“准备好的”状态，句中没有实义动词，因此需要系动词 Are 构成主系表疑问句。',
      },
    ],
  },
  {
    id: 'ch1-left-forget-forgot',
    chapterId: 'ch1',
    orderIndex: 2,
    contrastWords: ['left', 'forget', 'forgot'],
    options: ['left', 'forget', 'forgot'],
    mnemonic: '有具体遗落地点 ➡️ left　｜　原形/祈使提醒 ➡️ forget　｜　过去忘记某事（无地点） ➡️ forgot',
    tag: '动词辨析',
    sentences: [
      {
        id: 'ch1-lff-1',
        template: 'I ___ my umbrella on the subway this morning.',
        answer: 'left',
        fullSentence: 'I left my umbrella on the subway this morning.',
        translationCn: '我今天早上把雨伞落在地铁上了。',
        contextLabel: '带地点遗落',
        explanation: '句尾出现了具体地点 on the subway（在地铁上），英语中“把某物落在某地”必须用 leave 的过去式 left，不能用 forgot。',
      },
      {
        id: 'ch1-lff-2',
        template: "Don't ___ to bring your passport to the airport.",
        answer: 'forget',
        fullSentence: "Don't forget to bring your passport to the airport.",
        translationCn: '别忘了带护照去机场。',
        contextLabel: '否定祈使提醒',
        explanation: "Don't 后必须接动词原形，forget to do sth. 表示“忘记去做某事（还没做）”。",
      },
      {
        id: 'ch1-lff-3',
        template: 'Sorry, I completely ___ your room number.',
        answer: 'forgot',
        fullSentence: 'Sorry, I completely forgot your room number.',
        translationCn: '抱歉，我完全忘了你的房间号。',
        contextLabel: '过去单纯忘记',
        explanation: '句中没有提到把东西落在某个地点，单纯表示过去“忘记了某事”，用 forget 的过去式 forgot。',
      },
    ],
  },
  {
    id: 'ch1-little-small',
    chapterId: 'ch1',
    orderIndex: 3,
    contrastWords: ['little', 'small'],
    options: ['little', 'small'],
    mnemonic: '带可爱/亲昵情感或年幼 ➡️ little　｜　客观物理尺寸小 ➡️ small',
    tag: '形容词辨析',
    sentences: [
      {
        id: 'ch1-ls-1',
        template: 'Look at that cute ___ puppy sleeping on the rug.',
        answer: 'little',
        fullSentence: 'Look at that cute little puppy sleeping on the rug.',
        translationCn: '看那只在地毯上睡觉的可爱小狗。',
        contextLabel: '感情色彩/可爱',
        explanation: 'little 常带有喜爱、亲切、年幼等主观感情色彩，常与 cute/sweet/poor 连用（如 cute little puppy）。',
      },
      {
        id: 'ch1-ls-2',
        template: 'This jacket is too ___ for me; do you have a larger size?',
        answer: 'small',
        fullSentence: 'This jacket is too small for me; do you have a larger size?',
        translationCn: '这件夹克对我来说太小了，有大一号的吗？',
        contextLabel: '客观尺寸大小',
        explanation: 'small 强调客观体积、尺码、面积上的“小”，反义词是 large/big，且可作表语（too small），little 一般不单独作表语表尺寸。',
      },
    ],
  },
  {
    id: 'ch1-to-for',
    chapterId: 'ch1',
    orderIndex: 4,
    contrastWords: ['to', 'for'],
    options: ['to', 'for'],
    mnemonic: '移动方向/动作传递对象 ➡️ to　｜　为了某人/用途/原因 ➡️ for',
    tag: '核心介词',
    sentences: [
      {
        id: 'ch1-tf-1',
        template: 'Please hand this signed contract ___ the manager.',
        answer: 'to',
        fullSentence: 'Please hand this signed contract to the manager.',
        translationCn: '请把这份签好的合同递给经理。',
        contextLabel: '动作传递方向',
        explanation: 'hand/give/send sth. to sb. 强调物品从一方转移到另一方的方向与接收者，用 to。',
      },
      {
        id: 'ch1-tf-2',
        template: 'I picked out a handmade scarf ___ my mother.',
        answer: 'for',
        fullSentence: 'I picked out a handmade scarf for my mother.',
        translationCn: '我给妈妈挑了一条手工围巾。',
        contextLabel: '受益对象/为了谁',
        explanation: 'buy/cook/pick sth. for sb. 强调“为了某人的利益或心意”去做某事，用 for。',
      },
      {
        id: 'ch1-tf-3',
        template: 'Our flight is heading ___ Osaka early tomorrow morning.',
        answer: 'to',
        fullSentence: 'Our flight is heading to Osaka early tomorrow morning.',
        translationCn: '我们的航班明天一早飞往大阪。',
        contextLabel: '目的地方向',
        explanation: 'go/fly/head to + 地点，表达朝着某个终点移动的方向，固定使用 to。',
      },
      {
        id: 'ch1-tf-4',
        template: 'Thank you so much ___ fixing the bug so quickly.',
        answer: 'for',
        fullSentence: 'Thank you so much for fixing the bug so quickly.',
        translationCn: '非常感谢你这么快就修复了这个故障。',
        contextLabel: '表达原因/用途',
        explanation: 'thank sb. for (doing) sth. / sorry for / famous for 中，for 引出感谢、道歉或出名的具体原因。',
      },
    ],
  },
  {
    id: 'ch1-how-what',
    chapterId: 'ch1',
    orderIndex: 5,
    contrastWords: ['how', 'what'],
    options: ['how', 'what'],
    mnemonic: '问方式/程度或感叹形容词 ➡️ how　｜　问事物内容或感叹名词 ➡️ what',
    tag: '疑问与感叹词',
    sentences: [
      {
        id: 'ch1-hw-1',
        template: 'Could you explain ___ you solved this tricky math puzzle?',
        answer: 'how',
        fullSentence: 'Could you explain how you solved this tricky math puzzle?',
        translationCn: '你能解释一下你是怎么解开这道棘手数学题的吗？',
        contextLabel: '方式与方法',
        explanation: '询问做事的方式、手段（“怎么/如何”）用 how。',
      },
      {
        id: 'ch1-hw-2',
        template: "I'm not sure ___ we should order for dinner tonight.",
        answer: 'what',
        fullSentence: "I'm not sure what we should order for dinner tonight.",
        translationCn: '我不确定今晚晚餐我们该点什么。',
        contextLabel: '询问具体事物',
        explanation: 'order 后缺少宾语（点“什么菜”），指代未知事物或内容必须用 what。',
      },
      {
        id: 'ch1-hw-3',
        template: 'Look ___ smoothly the new app runs on older phones!',
        answer: 'how',
        fullSentence: 'Look how smoothly the new app runs on older phones!',
        translationCn: '看这个新应用在旧手机上运行得多流畅！',
        contextLabel: '修饰副词/形容词',
        explanation: '紧接副词 smoothly（或形容词），强调程度“多么……”，必须用 how。',
      },
      {
        id: 'ch1-hw-4',
        template: "You wouldn't believe ___ a warm welcome they gave us.",
        answer: 'what',
        fullSentence: "You wouldn't believe what a warm welcome they gave us.",
        translationCn: '你难以置信他们给了我们多么热烈的欢迎。',
        contextLabel: '感叹名词短语',
        explanation: '后接可数名词短语 a warm welcome，固定结构为 what + a/an + adj. + n.。',
      },
    ],
  },
  {
    id: 'ch1-doing-to-do',
    chapterId: 'ch1',
    orderIndex: 6,
    contrastWords: ['putting', 'to put'],
    options: ['putting', 'to put'],
    mnemonic: '已做过/避免/享受 ➡️ putting (doing)　｜　打算/决定/记得去做 ➡️ to put (to do)',
    tag: '动名词 vs 不定式',
    sentences: [
      {
        id: 'ch1-dtd-1',
        template: 'Please remember ___ the milk back in the fridge after breakfast.',
        answer: 'to put',
        fullSentence: 'Please remember to put the milk back in the fridge after breakfast.',
        translationCn: '早饭后请记得把牛奶放回冰箱。',
        contextLabel: 'remember to do（未做）',
        explanation: 'remember to do sth. 表示“记得要去做某事”（事情还没发生，属于未来的待办动作）。',
      },
      {
        id: 'ch1-dtd-2',
        template: 'I clearly remember ___ my keys in this jacket pocket yesterday.',
        answer: 'putting',
        fullSentence: 'I clearly remember putting my keys in this jacket pocket yesterday.',
        translationCn: '我清楚地记得昨天把钥匙放进这件夹克口袋了。',
        contextLabel: 'remember doing（已做）',
        explanation: 'remember doing sth. 表示“记得曾经做过某事”（动作已经发生，在回忆过去）。',
      },
      {
        id: 'ch1-dtd-3',
        template: 'The team decided ___ off the outdoor event because of the storm.',
        answer: 'to put',
        fullSentence: 'The team decided to put off the outdoor event because of the storm.',
        translationCn: '因为暴风雨，团队决定推迟这场户外活动。',
        contextLabel: 'decide + to do',
        explanation: 'decide / plan / want / hope 等表意图和决定的动词，后面只能接不定式 to do。',
      },
      {
        id: 'ch1-dtd-4',
        template: 'He tries to avoid ___ too much sugar in his afternoon tea.',
        answer: 'putting',
        fullSentence: 'He tries to avoid putting too much sugar in his afternoon tea.',
        translationCn: '他尽量避免在下午茶里放太多糖。',
        contextLabel: 'avoid + doing',
        explanation: 'avoid / enjoy / finish / mind / practice 等动词后必须接动名词 doing。',
      },
    ],
  },
  {
    id: 'ch1-of-from',
    chapterId: 'ch1',
    orderIndex: 7,
    contrastWords: ['of', 'from'],
    options: ['of', 'from'],
    mnemonic: '看得出原材料/所属关系 ➡️ of　｜　看不出原材料/来自某处 ➡️ from',
    tag: '核心介词',
    sentences: [
      {
        id: 'ch1-of-1',
        template: 'This minimalist dining table is made ___ solid oak wood.',
        answer: 'of',
        fullSentence: 'This minimalist dining table is made of solid oak wood.',
        translationCn: '这张极简餐桌是用实心橡木做的。',
        contextLabel: '物理制成（看得出原料）',
        explanation: 'be made of 用于制成品仍能直接看出原材料（物理变化，木头做成桌子）。',
      },
      {
        id: 'ch1-of-2',
        template: 'Traditional paper is made ___ wood pulp and plant fibers.',
        answer: 'from',
        fullSentence: 'Traditional paper is made from wood pulp and plant fibers.',
        translationCn: '传统纸张是由木浆和植物纤维制成的。',
        contextLabel: '化学/深度加工（看不出原料）',
        explanation: 'be made from 用于原材料经发酵、化学或深度加工后已看不出原貌（如葡萄酿酒、木浆造纸）。',
      },
      {
        id: 'ch1-of-3',
        template: 'The roof ___ that old cottage was repaired last spring.',
        answer: 'of',
        fullSentence: 'The roof of that old cottage was repaired last spring.',
        translationCn: '那座老农舍的屋顶去年春天修好了。',
        contextLabel: '所属关系',
        explanation: 'A of B 表示“B 的 A”，表达部分与整体的所属关系。',
      },
      {
        id: 'ch1-of-4',
        template: 'I just got a lovely handwritten postcard ___ my friend in Kyoto.',
        answer: 'from',
        fullSentence: 'I just got a lovely handwritten postcard from my friend in Kyoto.',
        translationCn: '我刚收到京都朋友寄来的一张可爱手写明信片。',
        contextLabel: '来源/起点',
        explanation: 'from 表示来源、出发点（“来自某人或某地”）。',
      },
    ],
  },
  {
    id: 'ch1-hope-wish',
    chapterId: 'ch1',
    orderIndex: 8,
    contrastWords: ['hope', 'wish'],
    options: ['hope', 'wish'],
    mnemonic: '现实可能实现 ➡️ hope　｜　虚拟难实现/节庆祝福（wish sb. sth.） ➡️ wish',
    tag: '动词辨析',
    sentences: [
      {
        id: 'ch1-hope-1',
        template: 'I ___ the weather stays clear for our hike tomorrow.',
        answer: 'hope',
        fullSentence: 'I hope the weather stays clear for our hike tomorrow.',
        translationCn: '我希望明天徒步时天气保持晴朗。',
        contextLabel: '现实可能实现',
        explanation: '明天天气晴朗是完全可能发生的现实期望，用 hope，且从句使用正常时态。',
      },
      {
        id: 'ch1-hope-2',
        template: 'I ___ I could travel back in time and see that concert.',
        answer: 'wish',
        fullSentence: 'I wish I could travel back in time and see that concert.',
        translationCn: '我真希望我能穿越回过去看那场演唱会。',
        contextLabel: '与事实相反的虚拟愿望',
        explanation: '穿越回过去无法实现，从句用了虚拟语气 could，必须用 wish。',
      },
      {
        id: 'ch1-hope-3',
        template: 'We ___ you a peaceful holiday and a bright new year.',
        answer: 'wish',
        fullSentence: 'We wish you a peaceful holiday and a bright new year.',
        translationCn: '我们祝你假期安宁、新年光明灿烂。',
        contextLabel: '双宾语祝福句型',
        explanation: '英语中只能说 wish sb. sth.（祝某人……），不能说 hope sb. sth.。',
      },
    ],
  },
  {
    id: 'ch1-get-grow-turn-become',
    chapterId: 'ch1',
    orderIndex: 9,
    contrastWords: ['get', 'grow', 'turn', 'become'],
    options: ['get', 'grow', 'turn', 'become'],
    mnemonic: '日常状态变化 ➡️ get　｜　缓慢渐进成长 ➡️ grow　｜　颜色/性质转变 ➡️ turn　｜　正式身份/职业 ➡️ become',
    tag: '变化类系动词',
    sentences: [
      {
        id: 'ch1-ggtb-1',
        template: "Let's head back before it starts to ___ dark.",
        answer: 'get',
        fullSentence: "Let's head back before it starts to get dark.",
        translationCn: '趁天还没黑，咱们往回走吧。',
        contextLabel: '口语日常状态变化',
        explanation: 'get 是口语中最通用的“变得”，常接常见状态形容词：get dark / cold / tired / hungry。',
      },
      {
        id: 'ch1-ggtb-2',
        template: 'Over the years, the two classmates began to ___ closer.',
        answer: 'grow',
        fullSentence: 'Over the years, the two classmates began to grow closer.',
        translationCn: '这些年来，两位同学的关系渐渐变得更亲密了。',
        contextLabel: '缓慢逐渐演变',
        explanation: 'grow 强调经过较长时间、自然缓慢地“渐渐变得”（如 grow old / grow quieter / grow closer）。',
      },
      {
        id: 'ch1-ggtb-3',
        template: 'The maple leaves ___ bright crimson every October.',
        answer: 'turn',
        fullSentence: 'The maple leaves turn bright crimson every October.',
        translationCn: '每年十月枫叶都会变成鲜艳的深红色。',
        contextLabel: '颜色/表象明显转变',
        explanation: '表示颜色变化（turn red / yellow / pale）或变质（turn sour）时，固定首选 turn。',
      },
      {
        id: 'ch1-ggtb-4',
        template: 'After five years of residency, she hopes to ___ a pediatric doctor.',
        answer: 'become',
        fullSentence: 'After five years of residency, she hopes to become a pediatric doctor.',
        translationCn: '经过五年住院医师培训，她希望成为一名儿科医生。',
        contextLabel: '职业/身份转变',
        explanation: '后接带冠词的职业或身份名词（a doctor / a leader）时，需用较正式的 become，不能用 get。',
      },
    ],
  },
  {
    id: 'ch1-must-have-to',
    chapterId: 'ch1',
    orderIndex: 10,
    contrastWords: ['must', 'have to'],
    options: ['must', 'have to'],
    mnemonic: '主观内心强烈意愿 ➡️ must　｜　外部规定/客观不得不 ➡️ have to',
    tag: '情态动词',
    sentences: [
      {
        id: 'ch1-mht-1',
        template: 'I really ___ call my grandmother tonight; I miss her so much.',
        answer: 'must',
        fullSentence: 'I really must call my grandmother tonight; I miss her so much.',
        translationCn: '我今晚一定要给奶奶打电话，我太想她了。',
        contextLabel: '主观强烈情感',
        explanation: '说话人发自内心的强烈主动要求（“我非做不可”），用 must。',
      },
      {
        id: 'ch1-mht-2',
        template: 'All visitors ___ show a valid photo ID at the security gate.',
        answer: 'have to',
        fullSentence: 'All visitors have to show a valid photo ID at the security gate.',
        translationCn: '所有访客在安检口都必须出示有效带照片的身份证件。',
        contextLabel: '客观规定与制度',
        explanation: '受外部规章、法律或环境迫使“不得不”做某事时，更自然准确地使用 have to。',
      },
    ],
  },
  {
    id: 'ch1-comparative-progression',
    chapterId: 'ch1',
    orderIndex: 11,
    contrastWords: ['cold', 'colder', 'colder and colder', 'longer and longer', 'bigger and bigger'],
    options: ['cold', 'colder', 'colder and colder', 'longer and longer', 'bigger and bigger'],
    mnemonic: '单一描述 ➡️ 原级 cold　｜　两者对比（than） ➡️ colder　｜　持续递进“越来越…” ➡️ 比较级 + and + 比较级',
    tag: '原级 / 比较级 / 越来越',
    sentences: [
      {
        id: 'ch1-comp-1',
        template: 'The morning breeze feels quite ___ today, so grab a scarf.',
        answer: 'cold',
        fullSentence: 'The morning breeze feels quite cold today, so grab a scarf.',
        translationCn: '今天早晨的风感觉挺冷的，带条围巾吧。',
        contextLabel: '原级描述状态',
        explanation: '句中没有比较对象，前面有程度副词 quite 修饰，使用形容词原级 cold。',
      },
      {
        id: 'ch1-comp-2',
        template: 'This winter is noticeably ___ than last winter.',
        answer: 'colder',
        fullSentence: 'This winter is noticeably colder than last winter.',
        translationCn: '今年冬天明显比去年冬天更冷。',
        contextLabel: '两者对比（than）',
        explanation: '出现标志词 than，将今年冬天和去年冬天两者直接对比，使用比较级 colder。',
      },
      {
        id: 'ch1-comp-3',
        template: 'As November passes, the evenings are getting ___.',
        answer: 'colder and colder',
        fullSentence: 'As November passes, the evenings are getting colder and colder.',
        translationCn: '随着十一月过去，傍晚变得越来越冷了。',
        contextLabel: '气温持续递进',
        explanation: '表达天气随时间持续变冷（“越来越冷”），用“比较级 + and + 比较级”结构：colder and colder。',
      },
      {
        id: 'ch1-comp-4',
        template: 'After the spring equinox, the days grow ___.',
        answer: 'longer and longer',
        fullSentence: 'After the spring equinox, the days grow longer and longer.',
        translationCn: '春分过后，白昼变得越来越长。',
        contextLabel: '时长持续递进',
        explanation: '白昼随季节推移持续拉长（“越来越长”），用 longer and longer。',
      },
      {
        id: 'ch1-comp-5',
        template: 'With word of mouth spreading, the coffee shop is getting ___.',
        answer: 'bigger and bigger',
        fullSentence: 'With word of mouth spreading, the coffee shop is getting bigger and bigger.',
        translationCn: '随着口碑传开，这家咖啡馆越做越大。',
        contextLabel: '规模持续壮大',
        explanation: '重读闭音节词 big 双写尾字母变比较级 bigger，表达规模“越来越大”用 bigger and bigger。',
      },
    ],
  },
  {
    id: 'ch1-to-of-s',
    chapterId: 'ch1',
    orderIndex: 12,
    contrastWords: ['to', 'of', "'s"],
    options: ['to', 'of', "'s"],
    mnemonic: '唯一对应（钥匙/答案/入口） ➡️ to　｜　无生命物体所属 ➡️ of　｜　有生命的人/时间所属 ➡️ \'s',
    tag: '所属格对比',
    sentences: [
      {
        id: 'ch1-tos-1',
        template: 'Have you seen the key ___ the front storage room?',
        answer: 'to',
        fullSentence: 'Have you seen the key to the front storage room?',
        translationCn: '你看到前面储藏室的钥匙了吗？',
        contextLabel: '唯一对应关系',
        explanation: 'the key / answer / entrance / ticket / solution 等表示“一对一对应关系”的名词，固定搭配介词 to，不用 of。',
      },
      {
        id: 'ch1-tos-2',
        template: 'The cover ___ that vintage notebook is made of linen.',
        answer: 'of',
        fullSentence: 'The cover of that vintage notebook is made of linen.',
        translationCn: '那本复古笔记本的封面是亚麻布做的。',
        contextLabel: '无生命物体所属',
        explanation: 'notebook 是无生命物体，表示“……的封面”标准使用 of 所属结构。',
      },
      {
        id: 'ch1-tos-3',
        template: 'That blue umbrella on the chair is Sarah___ favorite one.',
        answer: "'s",
        fullSentence: "That blue umbrella on the chair is Sarah's favorite one.",
        translationCn: '椅子上那把蓝色雨伞是莎拉最喜欢的一把。',
        contextLabel: '人名所有格',
        explanation: '有生命的人名（Sarah）后直接加 \'s 构成名词所有格，表示“莎拉的”。',
      },
    ],
  },
  {
    id: 'ch1-open-turn-on',
    chapterId: 'ch1',
    orderIndex: 13,
    contrastWords: ['open', 'turn on'],
    options: ['open', 'turn on'],
    mnemonic: '物理推开/翻开门窗书本 ➡️ open　｜　接通电源/灯光/水流开关 ➡️ turn on',
    tag: '中式英语高频坑',
    sentences: [
      {
        id: 'ch1-oto-1',
        template: 'Could you please ___ the window to let some fresh air in?',
        answer: 'open',
        fullSentence: 'Could you please open the window to let some fresh air in?',
        translationCn: '请你把窗户打开透透气好吗？',
        contextLabel: '物理开合动作',
        explanation: '门、窗、盒子、书本等通过物理推开或翻开的动作，用 open。',
      },
      {
        id: 'ch1-oto-2',
        template: "It's getting dim in here; please ___ the desk lamp.",
        answer: 'turn on',
        fullSentence: "It's getting dim in here; please turn on the desk lamp.",
        translationCn: '屋里变暗了，请把台灯打开。',
        contextLabel: '电器/开关启动',
        explanation: '电灯、电视、空调、水龙头等通过开关启动的设备，必须用 turn on（或 switch on），不能直译成 open the light。',
      },
    ],
  },
  {
    id: 'ch1-do-can-could-you',
    chapterId: 'ch1',
    orderIndex: 14,
    contrastWords: ['Do you', 'Can you', 'Could you'],
    options: ['Do you', 'Can you', 'Could you'],
    mnemonic: '问日常习惯/事实 ➡️ Do you　｜　熟人间随意请求/问能力 ➡️ Can you　｜　礼貌委婉正式请求 ➡️ Could you',
    tag: '交际语气梯度',
    sentences: [
      {
        id: 'ch1-dcc-1',
        template: '___ usually work from home on Fridays?',
        answer: 'Do you',
        fullSentence: 'Do you usually work from home on Fridays?',
        translationCn: '你周五通常居家办公吗？',
        contextLabel: '询问日常习惯',
        explanation: '句中有频率副词 usually，询问对方客观习惯或事实，用一般现在时 Do you。',
      },
      {
        id: 'ch1-dcc-2',
        template: '___ pass me the remote control? Thanks, buddy.',
        answer: 'Can you',
        fullSentence: 'Can you pass me the remote control? Thanks, buddy.',
        translationCn: '能帮我递一下遥控器吗？谢啦哥们。',
        contextLabel: '熟人随意请求',
        explanation: '面对朋友、家人（buddy）提出轻松直接的顺手帮忙请求，用 Can you 最自然地道。',
      },
      {
        id: 'ch1-dcc-3',
        template: '___ possibly email me the revised invoice by tomorrow noon?',
        answer: 'Could you',
        fullSentence: 'Could you possibly email me the revised invoice by tomorrow noon?',
        translationCn: '不知您能否在明天中午前把修改后的发票发给我？',
        contextLabel: '礼貌委婉职场请求',
        explanation: '职场、陌生人或较正式场合使用 Could you（常配 possibly/please），比 Can you 更客气委婉。',
      },
    ],
  },
  {
    id: 'ch1-no-dont',
    chapterId: 'ch1',
    orderIndex: 15,
    contrastWords: ['No', "Don't"],
    options: ['No', "Don't"],
    mnemonic: '后接名词/动名词（标语禁止） ➡️ No　｜　后接动词原形（否定祈使） ➡️ Don\'t',
    tag: '否定结构',
    sentences: [
      {
        id: 'ch1-nd-1',
        template: '___ parking in front of the emergency exit at any time.',
        answer: 'No',
        fullSentence: 'No parking in front of the emergency exit at any time.',
        translationCn: '任何时候都禁止在紧急出口前停车。',
        contextLabel: 'No + 动名词（公共标语）',
        explanation: 'parking 是动名词，公共提示牌常用 “No + V-ing / 名词” 表示禁止（如 No smoking / No parking）。',
      },
      {
        id: 'ch1-nd-2',
        template: '___ touch the freshly painted railing along the stairs.',
        answer: "Don't",
        fullSentence: "Don't touch the freshly painted railing along the stairs.",
        translationCn: '别碰楼梯旁刚刷过漆的栏杆。',
        contextLabel: "Don't + 动词原形",
        explanation: 'touch 是动词原形，直接告诫某人不要做某事需用否定祈使句 Don\'t + 动词原形。',
      },
      {
        id: 'ch1-nd-3',
        template: '___ flash photography is permitted inside this exhibition hall.',
        answer: 'No',
        fullSentence: 'No flash photography is permitted inside this exhibition hall.',
        translationCn: '本展厅内禁止使用闪光灯拍照。',
        contextLabel: 'No + 名词主语',
        explanation: 'flash photography 是名词短语，可直接用限定词 No 修饰表示“没有/禁止”。',
      },
    ],
  },
  {
    id: 'ch1-in-on-at',
    chapterId: 'ch1',
    orderIndex: 16,
    contrastWords: ['in', 'on', 'at'],
    options: ['in', 'on', 'at'],
    mnemonic: '大空间/年季月/小汽车 ➡️ in　｜　表面/具体某天/大型公交 ➡️ on　｜　精准点/具体时刻/活动状态 ➡️ at',
    tag: '介词三大核心',
    sentences: [
      {
        id: 'ch1-ioa-1',
        template: 'My older brother has lived ___ Chengdu for almost six years.',
        answer: 'in',
        fullSentence: 'My older brother has lived in Chengdu for almost six years.',
        translationCn: '我哥哥在成都住了快六年了。',
        contextLabel: '地点场景 · 大范围空间',
        explanation: '国家、城市、地区或封闭三维空间内部（in China / in a room）统一使用 in。',
      },
      {
        id: 'ch1-ioa-2',
        template: 'She left a handwritten sticky note ___ the refrigerator door.',
        answer: 'on',
        fullSentence: 'She left a handwritten sticky note on the refrigerator door.',
        translationCn: '她在冰箱门上留了一张手写便利贴。',
        contextLabel: '地点场景 · 物体表面接触',
        explanation: '只要贴附或放置在二维表面（墙面、桌面、门面、地板），均用 on。',
      },
      {
        id: 'ch1-ioa-3',
        template: "Let's meet ___ the south entrance of the museum.",
        answer: 'at',
        fullSentence: "Let's meet at the south entrance of the museum.",
        translationCn: '我们在博物馆南入口集合吧。',
        contextLabel: '地点场景 · 精准坐标点',
        explanation: '把地点视作地图上的一个具体汇合点（门口、路口、车站、门牌号）时用 at。',
      },
      {
        id: 'ch1-ioa-4',
        template: 'The cherry blossoms usually bloom ___ April.',
        answer: 'in',
        fullSentence: 'The cherry blossoms usually bloom in April.',
        translationCn: '樱花通常在四月盛开。',
        contextLabel: '时间场景 · 年/季/月长时段',
        explanation: '年份、季节、月份以及泛指的早中晚（in 2026 / in spring / in April / in the morning）用 in。',
      },
      {
        id: 'ch1-ioa-5',
        template: 'Our product design review is scheduled ___ Wednesday afternoon.',
        answer: 'on',
        fullSentence: 'Our product design review is scheduled on Wednesday afternoon.',
        translationCn: '我们的产品设计评审定在周三下午。',
        contextLabel: '时间场景 · 具体某天',
        explanation: '具体到星期几、某月某日、节日当天，或具体某一天的早中晚（on Wednesday afternoon），一律用 on。',
      },
      {
        id: 'ch1-ioa-6',
        template: 'The morning express train departs ___ 7:15 sharp.',
        answer: 'at',
        fullSentence: 'The morning express train departs at 7:15 sharp.',
        translationCn: '早班快车于七点十五分准时发车。',
        contextLabel: '时间场景 · 精确时刻点',
        explanation: '精确到几点几分（at 7:15）以及 at noon / at midnight / at night 等时间点，使用 at。',
      },
      {
        id: 'ch1-ioa-7',
        template: 'He accidentally dropped his earbuds ___ the taxi.',
        answer: 'in',
        fullSentence: 'He accidentally dropped his earbuds in the taxi.',
        translationCn: '他不小心把耳机掉在出租车里了。',
        contextLabel: '交通场景 · 弯腰坐入的小车',
        explanation: '小轿车、出租车（in a car / in a taxi）空间狭小、人只能弯腰坐进内部，用 in。',
      },
      {
        id: 'ch1-ioa-8',
        template: 'I enjoy listening to audiobooks while riding ___ the subway.',
        answer: 'on',
        fullSentence: 'I enjoy listening to audiobooks while riding on the subway.',
        translationCn: '我喜欢坐地铁的时候听有声书。',
        contextLabel: '交通场景 · 可站立走动的大型交通',
        explanation: '地铁、公交、火车、飞机、轮船（on the bus/train/plane）内部可站立走动且有甲板/过道感，以及两轮车（on a bike），都用 on。',
      },
      {
        id: 'ch1-ioa-9',
        template: "Please don't call her now; she is still ___ work.",
        answer: 'at',
        fullSentence: "Please don't call her now; she is still at work.",
        translationCn: '现在别给她打电话，她还在上班呢。',
        contextLabel: '状态场景 · 常规活动状态',
        explanation: 'at work / at school / at home / at dinner 不强调建筑内部，而是强调正在进行的常规活动状态。',
      },
    ],
  },
  {
    id: 'ch1-will-be-going-to',
    chapterId: 'ch1',
    orderIndex: 17,
    contrastWords: ['will', 'be going to'],
    options: ['will', 'am going to'],
    mnemonic: '临时决定/主观预测/承诺 ➡️ will　｜　早已计划/眼前明显迹象 ➡️ be going to',
    tag: '将来时对比',
    sentences: [
      {
        id: 'ch1-wbg-1',
        template: 'The doorbell is ringing — stay seated, I ___ get it.',
        answer: 'will',
        fullSentence: 'The doorbell is ringing — stay seated, I will get it.',
        translationCn: '门铃响了——你坐着别动，我去开门。',
        contextLabel: '说话当下临时决定',
        explanation: '听到门铃才瞬间做出的反应与决定，英语里必须用 will（口语常缩为 I\'ll），不用 be going to。',
      },
      {
        id: 'ch1-wbg-2',
        template: 'I ___ visit my cousin in Hangzhou next weekend; the train tickets are booked.',
        answer: 'am going to',
        fullSentence: 'I am going to visit my cousin in Hangzhou next weekend; the train tickets are booked.',
        translationCn: '我下周末打算去杭州看表哥，火车票都已经订好了。',
        contextLabel: '事先已定好的计划',
        explanation: '票都订好了说明是说话之前就已敲定的安排，强调既定计划与意图，用 am going to。',
      },
      {
        id: 'ch1-wbg-3',
        template: 'I promise I ___ send you the photos as soon as I get home.',
        answer: 'will',
        fullSentence: 'I promise I will send you the photos as soon as I get home.',
        translationCn: '我保证一到家就把照片发给你。',
        contextLabel: '做出承诺/保证',
        explanation: '表承诺、主动提供帮助或主观猜测（I think / I promise），习惯使用 will。',
      },
      {
        id: 'ch1-wbg-4',
        template: 'Look at how dark the sky just turned — I ___ definitely need my raincoat.',
        answer: 'am going to',
        fullSentence: 'Look at how dark the sky just turned — I am going to definitely need my raincoat.',
        translationCn: '看天一下子黑成这样——我肯定要用到雨衣了。',
        contextLabel: '基于眼前明显迹象的推断',
        explanation: '看到乌云密布这一当下可见证据而做出的即将发生判断，用 be going to 最贴切。',
      },
    ],
  },
  {
    id: 'ch1-in-by-with',
    chapterId: 'ch1',
    orderIndex: 18,
    contrastWords: ['in', 'by', 'with'],
    options: ['in', 'by', 'with'],
    mnemonic: '用语言/材料/媒介 ➡️ in　｜　通过交通/方式（无冠词） ➡️ by　｜　使用具体工具/身体部位 ➡️ with',
    tag: '方式工具介词',
    sentences: [
      {
        id: 'ch1-ibw-1',
        template: 'Please complete the customs declaration form ___ black ink.',
        answer: 'in',
        fullSentence: 'Please complete the customs declaration form in black ink.',
        translationCn: '请用黑色墨水填写这份海关申报单。',
        contextLabel: '语言/书写材料',
        explanation: '表示“用某种材料、语言或声音方式”（in ink / in pencil / in English / in a low voice）时用 in。',
      },
      {
        id: 'ch1-ibw-2',
        template: 'Most commuters in this district travel to work ___ subway.',
        answer: 'by',
        fullSentence: 'Most commuters in this district travel to work by subway.',
        translationCn: '这个片区的大多数通勤者乘地铁上班。',
        contextLabel: '交通与通信手段',
        explanation: 'by + 交通工具/方式名词（中间不加 the/a），如 by subway / by email / by credit card。',
      },
      {
        id: 'ch1-ibw-3',
        template: 'She sliced the fresh sourdough loaf ___ a serrated knife.',
        answer: 'with',
        fullSentence: 'She sliced the fresh sourdough loaf with a serrated knife.',
        translationCn: '她用一把锯齿刀切开了刚出炉的酸面包。',
        contextLabel: '具体手持工具',
        explanation: '借助具体有形的工具或身体器官完成动作（with a knife / with chopsticks / with my own eyes），用 with。',
      },
    ],
  },
  {
    id: 'ch1-look-watch-see',
    chapterId: 'ch1',
    orderIndex: 19,
    contrastWords: ['look', 'watch', 'see'],
    options: ['look', 'watch', 'see'],
    mnemonic: '强调“看”的动作（常接 at） ➡️ look　｜　专注观看动态过程 ➡️ watch　｜　强调“看见”的结果 ➡️ see',
    tag: '视觉动词对比',
    sentences: [
      {
        id: 'ch1-lws-1',
        template: 'Please ___ closely at the two charts before answering.',
        answer: 'look',
        fullSentence: 'Please look closely at the two charts before answering.',
        translationCn: '回答前请仔细看这两张图表。',
        contextLabel: '有意识投向视线',
        explanation: 'look 是不及物动词，强调“把眼睛转向某处”的动作，接宾语时必须搭配介词 at。',
      },
      {
        id: 'ch1-lws-2',
        template: 'We stayed up late to ___ the live World Cup final.',
        answer: 'watch',
        fullSentence: 'We stayed up late to watch the live World Cup final.',
        translationCn: '我们熬夜观看了世界杯决赛直播。',
        contextLabel: '专注观看动态画面',
        explanation: 'watch 强调持续、专注地观看变化或移动的画面（比赛、电影、电视、表演）。',
      },
      {
        id: 'ch1-lws-3',
        template: 'From the balcony, you can clearly ___ the distant harbor.',
        answer: 'see',
        fullSentence: 'From the balcony, you can clearly see the distant harbor.',
        translationCn: '从阳台上，你可以清楚地看见远处的港口。',
        contextLabel: '视觉接收结果',
        explanation: 'see 强调眼睛“看到/看见”的客观结果，常与 can/could 连用，后面直接跟宾语。',
      },
    ],
  },
  {
    id: 'ch1-very-really',
    chapterId: 'ch1',
    orderIndex: 20,
    contrastWords: ['very', 'really'],
    options: ['very', 'really'],
    mnemonic: '修饰普通形容词/副词（不能直接修饰动词） ➡️ very　｜　可修饰动词与极端形容词 ➡️ really',
    tag: '程度副词',
    sentences: [
      {
        id: 'ch1-vr-1',
        template: 'The boutique hotel was quiet and ___ comfortable.',
        answer: 'very',
        fullSentence: 'The boutique hotel was quiet and very comfortable.',
        translationCn: '这家精品酒店安静而且非常舒适。',
        contextLabel: '修饰普通可分级形容词',
        explanation: 'comfortable 是普通可分级形容词，用中性程度副词 very 修饰十分标准。',
      },
      {
        id: 'ch1-vr-2',
        template: 'I ___ appreciate you staying late to help us finish.',
        answer: 'really',
        fullSentence: 'I really appreciate you staying late to help us finish.',
        translationCn: '我真的非常感谢你留下来加班帮我们收尾。',
        contextLabel: '修饰实义动词',
        explanation: 'very 不能直接修饰实义动词（不能说 I very appreciate），修饰动词表示“非常/真的”必须用 really。',
      },
      {
        id: 'ch1-vr-3',
        template: 'The sunrise above the clouds was ___ breathtaking.',
        answer: 'really',
        fullSentence: 'The sunrise above the clouds was really breathtaking.',
        translationCn: '云海之上的日出简直令人叹为观止。',
        contextLabel: '修饰极端形容词',
        explanation: 'breathtaking / amazing / exhausted / freezing 等本身已含极致程度的形容词，不能用 very，需用 really / absolutely。',
      },
    ],
  },
  {
    id: 'ch1-make-do',
    chapterId: 'ch1',
    orderIndex: 21,
    contrastWords: ['make', 'do'],
    options: ['make', 'do'],
    mnemonic: '创造/产出结果（计划/错误/食物） ➡️ make　｜　执行日常任务/活动/工作 ➡️ do',
    tag: '高频轻动词',
    sentences: [
      {
        id: 'ch1-md-1',
        template: "Don't hesitate to speak up just because you might ___ a mistake.",
        answer: 'make',
        fullSentence: "Don't hesitate to speak up just because you might make a mistake.",
        translationCn: '别因为怕犯错而不敢开口。',
        contextLabel: '产生结果/决定',
        explanation: 'make a mistake / decision / plan / progress / dinner 强调从无到有“制造、产出”某结果。',
      },
      {
        id: 'ch1-md-2',
        template: 'Could you ___ me a quick favor and check this address?',
        answer: 'do',
        fullSentence: 'Could you do me a quick favor and check this address?',
        translationCn: '能帮我个小忙核对一下这个地址吗？',
        contextLabel: '执行帮忙/任务',
        explanation: 'do sb. a favor / do homework / do business / do exercise 强调完成某项任务、事务或活动。',
      },
      {
        id: 'ch1-md-3',
        template: "Let's ___ a clear budget before booking the hotels.",
        answer: 'make',
        fullSentence: "Let's make a clear budget before booking the hotels.",
        translationCn: '订酒店前我们先制定一份清晰的预算吧。',
        contextLabel: '制定方案/预算',
        explanation: '拟定预算、计划、清单（make a budget / list / reservation）属于产出具体成果，用 make。',
      },
      {
        id: 'ch1-md-4',
        template: 'I need to ___ the laundry before heading out tonight.',
        answer: 'do',
        fullSentence: 'I need to do the laundry before heading out tonight.',
        translationCn: '今晚出门前我得把衣服洗了。',
        contextLabel: '日常家务活动',
        explanation: '洗衣、洗碗、打扫卫生（do the laundry / dishes / housework）属于例行杂务，固定用 do。',
      },
    ],
  },
  {
    id: 'ch1-go-go-to',
    chapterId: 'ch1',
    orderIndex: 22,
    contrastWords: ['go', 'go to'],
    options: ['go', 'go to'],
    mnemonic: '后接地点副词（home/abroad/there/downtown） ➡️ go　｜　后接具体地点名词 ➡️ go to',
    tag: '固定搭配',
    sentences: [
      {
        id: 'ch1-ggt-1',
        template: "It's getting late; we should ___ home before the rain starts.",
        answer: 'go',
        fullSentence: "It's getting late; we should go home before the rain starts.",
        translationCn: '天不早了，咱们趁下雨前回家吧。',
        contextLabel: '接地点副词 home',
        explanation: 'home 在这里作地点副词（表示“朝家的方向”），前面绝对不能加介词 to。',
      },
      {
        id: 'ch1-ggt-2',
        template: 'The children ___ school by shuttle bus every weekday.',
        answer: 'go to',
        fullSentence: 'The children go to school by shuttle bus every weekday.',
        translationCn: '孩子们工作日每天坐校车去上学。',
        contextLabel: '接地点名词 school',
        explanation: 'school / work / bed / the hospital / the office 是地点名词，前面必须加方向介词 to。',
      },
      {
        id: 'ch1-ggt-3',
        template: "She plans to ___ abroad for her master's degree next fall.",
        answer: 'go',
        fullSentence: "She plans to go abroad for her master's degree next fall.",
        translationCn: '她计划明年秋天出国读硕士。',
        contextLabel: '接地点副词 abroad',
        explanation: 'abroad / here / there / upstairs / downtown 都是副词，直接用 go，不加 to。',
      },
    ],
  },
];

// =========================================================================
// 第二章：高频遗漏介词与核心介词短语全解析（20 组 · 零重复）
// =========================================================================
const CHAPTER_2_GROUPS: GrammarConfusionGroup[] = [
  {
    id: 'ch2-for-since-during',
    chapterId: 'ch2',
    orderIndex: 1,
    contrastWords: ['for', 'since', 'during'],
    options: ['for', 'since', 'during'],
    mnemonic: '接时间长度（多久） ➡️ for　｜　接过去起点（自从） ➡️ since　｜　接特定活动/名词期间 ➡️ during',
    tag: '时间介词',
    sentences: [
      {
        id: 'ch2-fsd-1',
        template: 'They have run this neighborhood bakery ___ over ten years.',
        answer: 'for',
        fullSentence: 'They have run this neighborhood bakery for over ten years.',
        translationCn: '他们经营这家社区面包店已经十多年了。',
        contextLabel: '持续时长',
        explanation: 'over ten years 是一段时间长度（回答 How long），必须用 for。',
      },
      {
        id: 'ch2-fsd-2',
        template: 'She has been working remotely ___ 2022.',
        answer: 'since',
        fullSentence: 'She has been working remotely since 2022.',
        translationCn: '从 2022 年起她就一直在远程办公。',
        contextLabel: '过去时间起点',
        explanation: '2022 是一个具体的过去时间起点，配合完成时表示“自从……以来一直”，用 since。',
      },
      {
        id: 'ch2-fsd-3',
        template: 'Please keep your phone on silent ___ the keynote speech.',
        answer: 'during',
        fullSentence: 'Please keep your phone on silent during the keynote speech.',
        translationCn: '主题演讲期间请将手机保持静音。',
        contextLabel: '某活动/事件期间',
        explanation: 'the keynote speech 是表示活动/时段的名词短语（回答 When），说明“在……期间”用 during，不能用 for。',
      },
    ],
  },
  {
    id: 'ch2-before-until-by',
    chapterId: 'ch2',
    orderIndex: 2,
    contrastWords: ['before', 'until', 'by'],
    options: ['before', 'until', 'by'],
    mnemonic: '在某时点之前 ➡️ before　｜　状态持续到某时点 ➡️ until　｜　截止期限不迟于 ➡️ by',
    tag: '时间节点介词',
    sentences: [
      {
        id: 'ch2-bub-1',
        template: 'He likes to stretch for ten minutes ___ breakfast.',
        answer: 'before',
        fullSentence: 'He likes to stretch for ten minutes before breakfast.',
        translationCn: '他喜欢在早饭前拉伸十分钟。',
        contextLabel: '先后顺序',
        explanation: '单纯表示某事发生在另一时间或事件“之前”，用 before。',
      },
      {
        id: 'ch2-bub-2',
        template: 'The campus library stays open ___ 10 p.m. on weekdays.',
        answer: 'until',
        fullSentence: 'The campus library stays open until 10 p.m. on weekdays.',
        translationCn: '校园图书馆工作日一直开放到晚上十点。',
        contextLabel: '状态持续至终点',
        explanation: 'stay open 是延续性状态，一直持续到 10 p.m. 才结束，必须用 until（直到……为止）。',
      },
      {
        id: 'ch2-bub-3',
        template: 'All applicants must submit their portfolios ___ Friday afternoon.',
        answer: 'by',
        fullSentence: 'All applicants must submit their portfolios by Friday afternoon.',
        translationCn: '所有申请人必须在周五下午之前（不迟于）提交作品集。',
        contextLabel: '截止日期 Deadline',
        explanation: 'submit 是瞬间完成动作，强调“不迟于某个截止时间完成”，必须用 by，不能用 until。',
      },
    ],
  },
  {
    id: 'ch2-over-above-under-below',
    chapterId: 'ch2',
    orderIndex: 3,
    contrastWords: ['over', 'above', 'under', 'below'],
    options: ['over', 'above', 'under', 'below'],
    mnemonic: '正上方/跨越 ➡️ over　｜　高于某基准 ➡️ above　｜　正下方/被覆盖 ➡️ under　｜　低于某刻度 ➡️ below',
    tag: '立体方位介词',
    sentences: [
      {
        id: 'ch2-oaub-1',
        template: 'A graceful stone bridge arches ___ the narrow canal.',
        answer: 'over',
        fullSentence: 'A graceful stone bridge arches over the narrow canal.',
        translationCn: '一座优雅的石桥横跨在狭窄的运河上方。',
        contextLabel: '正上方/横跨',
        explanation: 'over 强调位于正上方或从一端跨越到另一端（如桥跨河、灯悬于餐桌正上方）。',
      },
      {
        id: 'ch2-oaub-2',
        template: 'The mountain village sits two thousand meters ___ sea level.',
        answer: 'above',
        fullSentence: 'The mountain village sits two thousand meters above sea level.',
        translationCn: '这座山村坐落在海拔两千米以上。',
        contextLabel: '高于某水平/基准',
        explanation: 'above 强调位置或数值高于某一参照标准（如海拔、温度、平均分），不要求垂直正上方。',
      },
      {
        id: 'ch2-oaub-3',
        template: 'The shy kitten hid quietly ___ the wooden bed.',
        answer: 'under',
        fullSentence: 'The shy kitten hid quietly under the wooden bed.',
        translationCn: '这只害羞的小猫静静地躲在木床底下。',
        contextLabel: '正下方/遮蔽之下',
        explanation: 'under 对应 over，强调在物体正下方或被上方物体覆盖遮挡。',
      },
      {
        id: 'ch2-oaub-4',
        template: 'Temperatures are expected to drop ___ zero tonight.',
        answer: 'below',
        fullSentence: 'Temperatures are expected to drop below zero tonight.',
        translationCn: '预计今晚气温将降到零度以下。',
        contextLabel: '低于某刻度/标准',
        explanation: 'below 对应 above，常用于温度刻度、海拔基准、平均线或排名“低于……”。',
      },
    ],
  },
  {
    id: 'ch2-across-through-along-past',
    chapterId: 'ch2',
    orderIndex: 4,
    contrastWords: ['across', 'through', 'along', 'past'],
    options: ['across', 'through', 'along', 'past'],
    mnemonic: '表面横穿 ➡️ across　｜　内部穿透 ➡️ through　｜　顺着线状延伸 ➡️ along　｜　从旁经过 ➡️ past',
    tag: '路径运动介词',
    sentences: [
      {
        id: 'ch2-atlp-1',
        template: 'Always check both ways before walking ___ a busy street.',
        answer: 'across',
        fullSentence: 'Always check both ways before walking across a busy street.',
        translationCn: '穿过繁忙街道前一定要先看左右来车。',
        contextLabel: '平面横穿',
        explanation: 'across 强调从二维平面的一侧横穿到另一侧（如过马路、跨过广场、游过河面）。',
      },
      {
        id: 'ch2-atlp-2',
        template: 'The high-speed train sped ___ the long mountain tunnel.',
        answer: 'through',
        fullSentence: 'The high-speed train sped through the long mountain tunnel.',
        translationCn: '高铁飞速穿过了漫长的穿山隧道。',
        contextLabel: '三维内部穿过',
        explanation: 'through 强调从三维空间内部穿透（如隧道、森林、人群、窗户）。',
      },
      {
        id: 'ch2-atlp-3',
        template: 'We took a relaxing evening stroll ___ the riverfront path.',
        answer: 'along',
        fullSentence: 'We took a relaxing evening stroll along the riverfront path.',
        translationCn: '我们沿着河滨步道悠闲地散了会儿晚步。',
        contextLabel: '沿着线状路线',
        explanation: 'along 表示顺着道路、河岸、海岸线等狭长线条方向向前行进。',
      },
      {
        id: 'ch2-atlp-4',
        template: 'I walk ___ that corner flower shop every morning on my way to work.',
        answer: 'past',
        fullSentence: 'I walk past that corner flower shop every morning on my way to work.',
        translationCn: '我每天早上上班都会路过街角那家花店。',
        contextLabel: '从旁边经过',
        explanation: 'past 表示从某人或某建筑的旁边经过并继续向前（“路过”）。',
      },
    ],
  },
  {
    id: 'ch2-between-among',
    chapterId: 'ch2',
    orderIndex: 5,
    contrastWords: ['between', 'among'],
    options: ['between', 'among'],
    mnemonic: '明确两者（或逐一列举个体）之间 ➡️ between　｜　三者及以上群体之中 ➡️ among',
    tag: '范围介词',
    sentences: [
      {
        id: 'ch2-ba-1',
        template: 'The cozy cafe is tucked right ___ the bookstore and the cinema.',
        answer: 'between',
        fullSentence: 'The cozy cafe is tucked right between the bookstore and the cinema.',
        translationCn: '那家温馨的咖啡馆正好夹在书店和电影院之间。',
        contextLabel: '明确两者之间',
        explanation: 'between A and B 明确界定了两个独立参照物之间的位置或关系。',
      },
      {
        id: 'ch2-ba-2',
        template: 'Electric bicycles have become very popular ___ college students.',
        answer: 'among',
        fullSentence: 'Electric bicycles have become very popular among college students.',
        translationCn: '电动自行车在大学生群体中非常受欢迎。',
        contextLabel: '三者及以上群体之中',
        explanation: 'college students 代表不特定多数的群体集合，表示“在……群体之中”用 among。',
      },
    ],
  },
  {
    id: 'ch2-into-onto-outof-off',
    chapterId: 'ch2',
    orderIndex: 6,
    contrastWords: ['into', 'onto', 'out of', 'off'],
    options: ['into', 'onto', 'out of', 'off'],
    mnemonic: '进入内部 ➡️ into　｜　移到表面 ➡️ onto　｜　从内部出来 ➡️ out of　｜　脱离表面 ➡️ off',
    tag: '动态方向介词',
    sentences: [
      {
        id: 'ch2-iooo-1',
        template: 'She poured freshly brewed green tea ___ two ceramic cups.',
        answer: 'into',
        fullSentence: 'She poured freshly brewed green tea into two ceramic cups.',
        translationCn: '她把刚泡好的绿茶倒进了两个陶瓷杯里。',
        contextLabel: '由外向内进入',
        explanation: 'into 强调移动轨迹进入容器或空间的内部（in 的动态版）。',
      },
      {
        id: 'ch2-iooo-2',
        template: 'The playful cat leaped straight ___ the kitchen counter.',
        answer: 'onto',
        fullSentence: 'The playful cat leaped straight onto the kitchen counter.',
        translationCn: '这只调皮的猫一下子跳上了厨房台面。',
        contextLabel: '移动到物体表面',
        explanation: 'onto 强调动作最终落脚在某个平面之上（on 的动态版）。',
      },
      {
        id: 'ch2-iooo-3',
        template: 'He pulled his boarding pass ___ his backpack pocket.',
        answer: 'out of',
        fullSentence: 'He pulled his boarding pass out of his backpack pocket.',
        translationCn: '他从背包口袋里掏出了登机牌。',
        contextLabel: '从内部取出/走出',
        explanation: 'out of 是 into 的反义词，表示从封闭空间内部出来。',
      },
      {
        id: 'ch2-iooo-4',
        template: 'A thick dictionary slipped ___ the top shelf with a thud.',
        answer: 'off',
        fullSentence: 'A thick dictionary slipped off the top shelf with a thud.',
        translationCn: '一本厚词典从顶层书架滑落下来，发出咚的一声。',
        contextLabel: '从表面脱离掉落',
        explanation: 'off 是 onto 的反义词，表示离开原本接触的表面（如 fall off a bike / slip off the shelf）。',
      },
    ],
  },
  {
    id: 'ch2-except-besides',
    chapterId: 'ch2',
    orderIndex: 7,
    contrastWords: ['except', 'besides'],
    options: ['except', 'besides'],
    mnemonic: '排除在外（做减法） ➡️ except　｜　除此之外还有（做加法） ➡️ besides',
    tag: '包含与排除介词',
    sentences: [
      {
        id: 'ch2-eb-1',
        template: 'The neighborhood clinic is open every day ___ Sunday.',
        answer: 'except',
        fullSentence: 'The neighborhood clinic is open every day except Sunday.',
        translationCn: '社区诊所除周日外每天都开门。',
        contextLabel: '排除在外（不含）',
        explanation: '周日不开门，属于从整体中排除掉的部分，做减法用 except。',
      },
      {
        id: 'ch2-eb-2',
        template: 'She speaks fluent French and German ___ English.',
        answer: 'besides',
        fullSentence: 'She speaks fluent French and German besides English.',
        translationCn: '除了英语之外，她还会说流利的法语和德语。',
        contextLabel: '额外累加（包含）',
        explanation: '英语也会，法语和德语也会，表示“除……之外（还有）”，做加法用 besides。',
      },
    ],
  },
  {
    id: 'ch2-in-front-of-the',
    chapterId: 'ch2',
    orderIndex: 8,
    contrastWords: ['in front of', 'in the front of'],
    options: ['in front of', 'in the front of'],
    mnemonic: '物体外部的前面（无 the） ➡️ in front of　｜　空间内部的前排/前部（有 the） ➡️ in the front of',
    tag: '方位短语易错',
    sentences: [
      {
        id: 'ch2-ifo-1',
        template: 'He parked his bicycle neatly ___ the community library.',
        answer: 'in front of',
        fullSentence: 'He parked his bicycle neatly in front of the community library.',
        translationCn: '他把自行车整齐地停在了社区图书馆门前。',
        contextLabel: '建筑物外部前方',
        explanation: '自行车停在图书馆建筑外部的前面，不加 the，用 in front of。',
      },
      {
        id: 'ch2-ifo-2',
        template: 'She prefers sitting ___ the lecture hall to see the slides clearly.',
        answer: 'in the front of',
        fullSentence: 'She prefers sitting in the front of the lecture hall to see the slides clearly.',
        translationCn: '她更喜欢坐在报告厅的前排，以便看清幻灯片。',
        contextLabel: '空间内部的前部',
        explanation: '人坐在报告厅内部靠前的位置，加上 the 表示某一整体内部的前端区域：in the front of。',
      },
    ],
  },
  {
    id: 'ch2-arrive-reach',
    chapterId: 'ch2',
    orderIndex: 9,
    contrastWords: ['arrive in', 'arrive at', 'reach'],
    options: ['arrive in', 'arrive at', 'reach'],
    mnemonic: '到达大地点（城市/国家） ➡️ arrive in　｜　到达小地点（车站/酒店） ➡️ arrive at　｜　直接接地点不加介词 ➡️ reach',
    tag: '到达搭配辨析',
    sentences: [
      {
        id: 'ch2-ar-1',
        template: 'Our flight is scheduled to ___ Singapore around midnight.',
        answer: 'arrive in',
        fullSentence: 'Our flight is scheduled to arrive in Singapore around midnight.',
        translationCn: '我们的航班预计午夜左右抵达新加坡。',
        contextLabel: '到达城市/国家',
        explanation: 'arrive 是不及物动词，到达国家、大城市等较大地理范围时必须搭配 in。',
      },
      {
        id: 'ch2-ar-2',
        template: 'Please try to ___ the hotel lobby fifteen minutes early.',
        answer: 'arrive at',
        fullSentence: 'Please try to arrive at the hotel lobby fifteen minutes early.',
        translationCn: '请尽量提前十五分钟到达酒店大堂。',
        contextLabel: '到达具体小场所',
        explanation: '到达酒店、机场、车站、会议室等具体场所点时，arrive 搭配介词 at。',
      },
      {
        id: 'ch2-ar-3',
        template: 'If traffic stays light, we should ___ the mountain summit before noon.',
        answer: 'reach',
        fullSentence: 'If traffic stays light, we should reach the mountain summit before noon.',
        translationCn: '如果路况顺畅，我们应该能在中午前到达山顶。',
        contextLabel: '及物动词直连地点',
        explanation: 'reach 是及物动词，后面直接跟地点名词，既不加 in 也不加 at，且常带“经过努力抵达”的意味。',
      },
    ],
  },
  {
    id: 'ch2-in-time-on-time',
    chapterId: 'ch2',
    orderIndex: 10,
    contrastWords: ['in time', 'on time'],
    options: ['in time', 'on time'],
    mnemonic: '赶在最后关头/来得及 ➡️ in time　｜　严格按计划分秒不差准时 ➡️ on time',
    tag: '时间介词短语',
    sentences: [
      {
        id: 'ch2-itot-1',
        template: 'We ran through the terminal and arrived just ___ to catch the flight.',
        answer: 'in time',
        fullSentence: 'We ran through the terminal and arrived just in time to catch the flight.',
        translationCn: '我们一路狂奔穿过航站楼，刚好及时赶上了航班。',
        contextLabel: '及时赶上（没迟到/来得及）',
        explanation: 'in time (to do / for sth.) 强调赶在截止之前、还有余地“来得及”。',
      },
      {
        id: 'ch2-itot-2',
        template: 'The bullet train always leaves ___ at 8:00 a.m. sharp.',
        answer: 'on time',
        fullSentence: 'The bullet train always leaves on time at 8:00 a.m. sharp.',
        translationCn: '高铁总是在早上八点整准时发车。',
        contextLabel: '严格准点（按时刻表）',
        explanation: 'on time 强调严格遵守预定时间表，不早不晚“准时”。',
      },
    ],
  },
  {
    id: 'ch2-at-the-end-in-the-end',
    chapterId: 'ch2',
    orderIndex: 11,
    contrastWords: ['at the end', 'in the end'],
    options: ['at the end', 'in the end'],
    mnemonic: '在某段时间/空间的尽头（常接 of） ➡️ at the end　｜　历经波折“最终/终于” ➡️ in the end',
    tag: '时间空间短语',
    sentences: [
      {
        id: 'ch2-aeie-1',
        template: 'There is a quiet bakery right ___ of this narrow street.',
        answer: 'at the end',
        fullSentence: 'There is a quiet bakery right at the end of this narrow street.',
        translationCn: '这条窄街的尽头正好有一家安静的面包店。',
        contextLabel: '空间/时间末端（+ of）',
        explanation: 'at the end of + 名词，指时间或空间的具体末尾（如月底、街尾、电影结尾）。',
      },
      {
        id: 'ch2-aeie-2',
        template: 'We debated three design options, and ___ we picked the cleanest one.',
        answer: 'in the end',
        fullSentence: 'We debated three design options, and in the end we picked the cleanest one.',
        translationCn: '我们争论了三个设计方案，最终选了最简洁的那一个。',
        contextLabel: '最终结果（= finally）',
        explanation: 'in the end 后面不接 of，表示经过一番波折或考虑后的最终结局，相当于 finally / eventually。',
      },
    ],
  },
  {
    id: 'ch2-in-after',
    chapterId: 'ch2',
    orderIndex: 12,
    contrastWords: ['in', 'after'],
    options: ['in', 'after'],
    mnemonic: '从现在起“多久之后”（配将来时） ➡️ in　｜　某过去时间点/具体事件之后 ➡️ after',
    tag: '时间跨度对比',
    sentences: [
      {
        id: 'ch2-ia-1',
        template: 'The technician will arrive to fix the router ___ twenty minutes.',
        answer: 'in',
        fullSentence: 'The technician will arrive to fix the router in twenty minutes.',
        translationCn: '维修师傅二十分钟后就会到这儿修路由器。',
        contextLabel: '将来时 + 时间段',
        explanation: '以“现在”为起点算“多久之后发生”（配合 will 将来时），英语必须用 in + 时间段，不能用 after。',
      },
      {
        id: 'ch2-ia-2',
        template: 'He moved back to his hometown ___ five years of working abroad.',
        answer: 'after',
        fullSentence: 'He moved back to his hometown after five years of working abroad.',
        translationCn: '在海外工作五年之后，他搬回了家乡。',
        contextLabel: '过去时 + 时间段/事件',
        explanation: '描述过去发生的事情“过了多久之后”或接具体时间点/事件（after dinner / after 6 p.m.），使用 after。',
      },
    ],
  },
  {
    id: 'ch2-as-like',
    chapterId: 'ch2',
    orderIndex: 13,
    contrastWords: ['as', 'like'],
    options: ['as', 'like'],
    mnemonic: '真实身份/职业/用途（“作为”） ➡️ as　｜　打比方相似（“像……一样”） ➡️ like',
    tag: '身份 vs 比喻',
    sentences: [
      {
        id: 'ch2-al-1',
        template: 'Before launching his studio, he worked ___ a product architect for six years.',
        answer: 'as',
        fullSentence: 'Before launching his studio, he worked as a product architect for six years.',
        translationCn: '创办工作室之前，他曾担任产品架构师长达六年。',
        contextLabel: '真实身份与职责',
        explanation: 'as + 职业/身份表示“实际上就是这个身份、作为……来工作”。',
      },
      {
        id: 'ch2-al-2',
        template: 'This sparkling tea tastes almost ___ fresh peach juice.',
        answer: 'like',
        fullSentence: 'This sparkling tea tastes almost like fresh peach juice.',
        translationCn: '这款气泡茶喝起来几乎像新鲜桃汁一样。',
        contextLabel: '相似比喻（并非本体）',
        explanation: 'like 表示外形、味道或行为“像……一样”，本质上并不是对方。',
      },
    ],
  },
  {
    id: 'ch2-because-because-of',
    chapterId: 'ch2',
    orderIndex: 14,
    contrastWords: ['because', 'because of'],
    options: ['because', 'because of'],
    mnemonic: '后接完整主谓从句 ➡️ because　｜　后接名词/代词/动名词短语 ➡️ because of',
    tag: '连词 vs 介词短语',
    sentences: [
      {
        id: 'ch2-bb-1',
        template: 'We postponed the outdoor picnic ___ it started pouring heavily.',
        answer: 'because',
        fullSentence: 'We postponed the outdoor picnic because it started pouring heavily.',
        translationCn: '因为突然下起了倾盆大雨，我们推迟了户外野餐。',
        contextLabel: '引导原因状语从句',
        explanation: '后面 it started pouring 是带主语和谓语的完整句子，必须用连词 because。',
      },
      {
        id: 'ch2-bb-2',
        template: 'Several morning flights were delayed ___ the dense coastal fog.',
        answer: 'because of',
        fullSentence: 'Several morning flights were delayed because of the dense coastal fog.',
        translationCn: '由于沿海浓雾，几班早间航班延误了。',
        contextLabel: '后接名词短语',
        explanation: 'the dense coastal fog 是名词短语而非完整句子，必须用介词短语 because of。',
      },
    ],
  },
  {
    id: 'ch2-although-despite',
    chapterId: 'ch2',
    orderIndex: 15,
    contrastWords: ['although', 'despite'],
    options: ['although', 'despite'],
    mnemonic: '连词接完整从句（不可与 but 连用） ➡️ although　｜　介词接名词/动名词 ➡️ despite',
    tag: '让步连词 vs 介词',
    sentences: [
      {
        id: 'ch2-ad-1',
        template: 'She finished the half marathon ___ she had a slight cold.',
        answer: 'although',
        fullSentence: 'She finished the half marathon although she had a slight cold.',
        translationCn: '尽管有点轻微感冒，她还是跑完了半程马拉松。',
        contextLabel: '引导让步从句',
        explanation: '后面 she had a slight cold 是完整主谓句，使用让步连词 although。',
      },
      {
        id: 'ch2-ad-2',
        template: 'The team launched the new release on schedule ___ the tight deadline.',
        answer: 'despite',
        fullSentence: 'The team launched the new release on schedule despite the tight deadline.',
        translationCn: '尽管工期紧迫，团队还是按期发布了新版本。',
        contextLabel: '介词 + 名词短语',
        explanation: 'the tight deadline 是名词短语，必须用介词 despite（注意 despite 后面绝对不能加 of）。',
      },
    ],
  },
  {
    id: 'ch2-instead-instead-of',
    chapterId: 'ch2',
    orderIndex: 16,
    contrastWords: ['instead', 'instead of'],
    options: ['instead', 'instead of'],
    mnemonic: '副词单独放句首/句尾 ➡️ instead　｜　介词短语后必接被替代对象（名词/doing） ➡️ instead of',
    tag: '替代高频易错',
    sentences: [
      {
        id: 'ch2-iio-1',
        template: 'The Italian restaurant was fully booked, so we tried a ramen bar ___.',
        answer: 'instead',
        fullSentence: 'The Italian restaurant was fully booked, so we tried a ramen bar instead.',
        translationCn: '那家意大利餐厅订满了，所以我们改去了一家拉面馆。',
        contextLabel: '副词独立作状语',
        explanation: '句尾后面没有任何宾语，用副词 instead 单独表示“作为替代/取而代之”。',
      },
      {
        id: 'ch2-iio-2',
        template: 'She decided to walk home ___ taking a crowded bus.',
        answer: 'instead of',
        fullSentence: 'She decided to walk home instead of taking a crowded bus.',
        translationCn: '她决定走路回家，而不是去挤拥挤的公交车。',
        contextLabel: '后接动名词/名词',
        explanation: '后面紧跟被舍弃的选项 taking a crowded bus（动名词短语），必须用介词短语 instead of。',
      },
    ],
  },
  {
    id: 'ch2-in-the-way-on-the-way',
    chapterId: 'ch2',
    orderIndex: 17,
    contrastWords: ['in the way', 'on the way'],
    options: ['in the way', 'on the way'],
    mnemonic: '挡路/碍事/妨碍 ➡️ in the way　｜　在去的路上/即将到来 ➡️ on the way',
    tag: '高频介词短语',
    sentences: [
      {
        id: 'ch2-iwow-1',
        template: 'Could you move that cardboard box? It is right ___ of the doorway.',
        answer: 'in the way',
        fullSentence: 'Could you move that cardboard box? It is right in the way of the doorway.',
        translationCn: '能把那个纸箱挪一下吗？它正好挡在门口碍事。',
        contextLabel: '阻挡通行/妨碍',
        explanation: 'in the way (of sth.) 表示“挡道、碍手碍脚”，是口语里让别人或物品让路的常用表达。',
      },
      {
        id: 'ch2-iwow-2',
        template: 'I will pick up some fresh bread ___ home from the studio.',
        answer: 'on the way',
        fullSentence: 'I will pick up some fresh bread on the way home from the studio.',
        translationCn: '我从工作室回家的路上顺便买点新鲜面包。',
        contextLabel: '在途中/顺路',
        explanation: 'on the way (to / home) 表示“在去某地的路上”或“正在赶来/即将到来”。',
      },
    ],
  },
  {
    id: 'ch2-of-for-adj',
    chapterId: 'ch2',
    orderIndex: 18,
    contrastWords: ['of', 'for'],
    options: ['of', 'for'],
    mnemonic: '形容人的品性性格（kind/wise/rude） ➡️ of　｜　形容事情难易重要（important/hard/safe） ➡️ for',
    tag: 'It is + adj. 搭配',
    sentences: [
      {
        id: 'ch2-ofa-1',
        template: 'It was really thoughtful ___ you to bring warm tea for everyone.',
        answer: 'of',
        fullSentence: 'It was really thoughtful of you to bring warm tea for everyone.',
        translationCn: '你为大家带热茶真是太贴心了。',
        contextLabel: '评价人的品质',
        explanation: 'thoughtful / kind / generous / careless 是在夸奖或评价“你这个人的性格品行”，固定用 It is + adj. + of sb. to do。',
      },
      {
        id: 'ch2-ofa-2',
        template: 'It is essential ___ beginners to practice speaking aloud every day.',
        answer: 'for',
        fullSentence: 'It is essential for beginners to practice speaking aloud every day.',
        translationCn: '对初学者来说，每天大声开口练习至关重要。',
        contextLabel: '评价事情对某人的意义',
        explanation: 'essential / important / easy / difficult 形容的是“每天练习这件事”本身的性质，并非人的品格，固定用 for sb.。',
      },
    ],
  },
  {
    id: 'ch2-good-at-for-with',
    chapterId: 'ch2',
    orderIndex: 19,
    contrastWords: ['good at', 'good for', 'good with'],
    options: ['good at', 'good for', 'good with'],
    mnemonic: '擅长某项技能 ➡️ good at　｜　对健康/某事有益处 ➡️ good for　｜　善于与人/孩子/工具打交道 ➡️ good with',
    tag: '形容词+介词搭配',
    sentences: [
      {
        id: 'ch2-gafw-1',
        template: 'My colleague is remarkably ___ explaining complex algorithms simply.',
        answer: 'good at',
        fullSentence: 'My colleague is remarkably good at explaining complex algorithms simply.',
        translationCn: '我的同事非常擅长把复杂算法讲得通俗易懂。',
        contextLabel: '擅长技能/活动',
        explanation: 'be good at + 名词/doing 表示在某个领域或技能上做得很好。',
      },
      {
        id: 'ch2-gafw-2',
        template: 'Taking a brisk twenty-minute walk after lunch is ___ digestion.',
        answer: 'good for',
        fullSentence: 'Taking a brisk twenty-minute walk after lunch is good for digestion.',
        translationCn: '午饭后快走二十分钟对消化很有好处。',
        contextLabel: '对……有益处',
        explanation: 'be good for 表示对健康、成长或环境“有好处、有益”。',
      },
      {
        id: 'ch2-gafw-3',
        template: 'She is naturally ___ children, so the whole kindergarten adores her.',
        answer: 'good with',
        fullSentence: 'She is naturally good with children, so the whole kindergarten adores her.',
        translationCn: '她天生特别会和孩子相处，整个幼儿园都很喜欢她。',
        contextLabel: '善于打交道/驾驭',
        explanation: 'be good with + 人/动物/工具/数字（如 good with kids / hands / numbers）表示很懂得如何相处或应对。',
      },
    ],
  },
  {
    id: 'ch2-to-toward',
    chapterId: 'ch2',
    orderIndex: 20,
    contrastWords: ['to', 'toward'],
    options: ['to', 'toward'],
    mnemonic: '明确到达终点目的地 ➡️ to　｜　仅强调朝某方向靠近（未必到达） ➡️ toward',
    tag: '方向介词微差',
    sentences: [
      {
        id: 'ch2-tt-1',
        template: 'We drove all the way ___ the national park and camped inside.',
        answer: 'to',
        fullSentence: 'We drove all the way to the national park and camped inside.',
        translationCn: '我们一路开车直达国家公园并在里面露营。',
        contextLabel: '明确抵达终点',
        explanation: '后半句 camped inside 说明已经真实抵达终点，必须用表示终点的 to。',
      },
      {
        id: 'ch2-tt-2',
        template: 'Dark storm clouds are slowly drifting ___ the coastline.',
        answer: 'toward',
        fullSentence: 'Dark storm clouds are slowly drifting toward the coastline.',
        translationCn: '厚重的雷雨云正缓缓朝海岸线方向飘来。',
        contextLabel: '移动趋势与朝向',
        explanation: 'toward（英式亦作 towards）只强调运动的方向和趋近感，不保证最终抵达终点。',
      },
    ],
  },
];

// =========================================================================
// 第三章：高频易混动词、限定词与句型进阶（22 组 · 零重复）
// =========================================================================
const CHAPTER_3_GROUPS: GrammarConfusionGroup[] = [
  {
    id: 'ch3-say-speak-talk-tell',
    chapterId: 'ch3',
    orderIndex: 1,
    contrastWords: ['say', 'speak', 'talk', 'tell'],
    options: ['say', 'speak', 'talk', 'tell'],
    mnemonic: '强调说的内容 ➡️ say　｜　说某种语言/发言 ➡️ speak　｜　双方交谈（with/to/about） ➡️ talk　｜　告诉某人（直连人） ➡️ tell',
    tag: '四大“说”动词',
    sentences: [
      {
        id: 'ch3-sstt-1',
        template: 'What did the interviewer ___ about the start date?',
        answer: 'say',
        fullSentence: 'What did the interviewer say about the start date?',
        translationCn: '面试官关于入职日期是怎么说的？',
        contextLabel: '强调说话内容',
        explanation: 'say 侧重说出的具体字句和内容（say something / What did she say?），不能直接跟“人”作宾语。',
      },
      {
        id: 'ch3-sstt-2',
        template: 'Our tour guide can ___ three languages effortlessly.',
        answer: 'speak',
        fullSentence: 'Our tour guide can speak three languages effortlessly.',
        translationCn: '我们的导游能轻松说三种语言。',
        contextLabel: '讲某种语言',
        explanation: '表示“说某种语言”或在正式场合演讲发言时，固定使用 speak。',
      },
      {
        id: 'ch3-sstt-3',
        template: 'Can we ___ with the designer about the homepage layout later?',
        answer: 'talk',
        fullSentence: 'Can we talk with the designer about the homepage layout later?',
        translationCn: '我们稍后能和设计师聊聊首页布局吗？',
        contextLabel: '双向交谈沟通',
        explanation: 'talk 强调人与人之间的双向交流，常搭配 with/to sb. about sth.。',
      },
      {
        id: 'ch3-sstt-4',
        template: 'Please ___ me the truth so I can help you fix it.',
        answer: 'tell',
        fullSentence: 'Please tell me the truth so I can help you fix it.',
        translationCn: '请告诉我实话，这样我才能帮你解决。',
        contextLabel: '告知某人（直连人）',
        explanation: 'tell 是及物动词，直接接“人”作间接宾语：tell sb. sth. / tell the truth / tell a story。',
      },
    ],
  },
  {
    id: 'ch3-hear-listen-to',
    chapterId: 'ch3',
    orderIndex: 2,
    contrastWords: ['hear', 'listen to'],
    options: ['hear', 'listen to'],
    mnemonic: '自然听见结果 ➡️ hear　｜　有意识专注倾听 ➡️ listen to',
    tag: '听觉动词对比',
    sentences: [
      {
        id: 'ch3-hlt-1',
        template: 'Did you ___ that sudden thunder outside just now?',
        answer: 'hear',
        fullSentence: 'Did you hear that sudden thunder outside just now?',
        translationCn: '你刚才听到外面突然打雷了吗？',
        contextLabel: '无意间听见结果',
        explanation: 'hear 对应 see，强调声音自然传入耳朵的“听见”结果，直接接宾语。',
      },
      {
        id: 'ch3-hlt-2',
        template: 'I love to ___ English podcasts during my morning run.',
        answer: 'listen to',
        fullSentence: 'I love to listen to English podcasts during my morning run.',
        translationCn: '我喜欢晨跑时听英语播客。',
        contextLabel: '主动专注倾听',
        explanation: 'listen 对应 look，强调有意识地“听”的动作，后面接宾语必须带上介词 to。',
      },
    ],
  },
  {
    id: 'ch3-borrow-lend-keep',
    chapterId: 'ch3',
    orderIndex: 3,
    contrastWords: ['borrow', 'lend', 'keep'],
    options: ['borrow', 'lend', 'keep'],
    mnemonic: '借进来（from） ➡️ borrow　｜　借出去（to） ➡️ lend　｜　借用持续一段时间（配 for） ➡️ keep',
    tag: '方向与延续动词',
    sentences: [
      {
        id: 'ch3-blk-1',
        template: 'May I ___ a phone charger from you for an hour?',
        answer: 'borrow',
        fullSentence: 'May I borrow a phone charger from you for an hour?',
        translationCn: '我可以向你借一个手机充电器用一小时吗？',
        contextLabel: '向他人借入',
        explanation: 'borrow sth. from sb. 表示“从别人那里借进东西来用”。',
      },
      {
        id: 'ch3-blk-2',
        template: 'Could you ___ your spare umbrella to Liam? It is pouring outside.',
        answer: 'lend',
        fullSentence: 'Could you lend your spare umbrella to Liam? It is pouring outside.',
        translationCn: '你能把你的备用伞借给利亚姆吗？外面下倾盆大雨了。',
        contextLabel: '借出给他人',
        explanation: 'lend sth. to sb. 或 lend sb. sth. 表示“把自己的东西借给别人”。',
      },
      {
        id: 'ch3-blk-3',
        template: 'Members can ___ each library book for up to three weeks.',
        answer: 'keep',
        fullSentence: 'Members can keep each library book for up to three weeks.',
        translationCn: '会员每本图书馆藏书最长可以借阅三周。',
        contextLabel: '延续借用时长',
        explanation: 'borrow/lend 是瞬间动词，表示“借阅保留一段时间（for + 时长）”时必须用延续性动词 keep。',
      },
    ],
  },
  {
    id: 'ch3-spend-take-cost-pay',
    chapterId: 'ch3',
    orderIndex: 4,
    contrastWords: ['spend', 'take', 'cost', 'pay'],
    options: ['spend', 'take', 'cost', 'pay'],
    mnemonic: '人+spend(时间/钱)　｜　It+take(时间)　｜　物+cost(钱)　｜　人+pay(for)',
    tag: '四大“花费”句型',
    sentences: [
      {
        id: 'ch3-stcp-1',
        template: 'I try to ___ at least thirty minutes reading every evening.',
        answer: 'spend',
        fullSentence: 'I try to spend at least thirty minutes reading every evening.',
        translationCn: '我尽量每天晚上至少花三十分钟阅读。',
        contextLabel: '人作主语 + doing/on',
        explanation: '主语是人（I），后接“时间 + reading (doing)”，标准搭配为 sb. spend time/money (in) doing / on sth.。',
      },
      {
        id: 'ch3-stcp-2',
        template: 'It will ___ roughly forty minutes to reach the airport by metro.',
        answer: 'take',
        fullSentence: 'It will take roughly forty minutes to reach the airport by metro.',
        translationCn: '坐地铁去机场大约需要四十分钟。',
        contextLabel: 'It 作形式主语花时间',
        explanation: '固定句型 It takes (sb.) + 时间 + to do sth.，表达做某事需要耗费多少时间。',
      },
      {
        id: 'ch3-stcp-3',
        template: 'Replacing the cracked laptop screen might ___ around two hundred dollars.',
        answer: 'cost',
        fullSentence: 'Replacing the cracked laptop screen might cost around two hundred dollars.',
        translationCn: '更换裂掉的笔记本屏幕可能要花两百美元左右。',
        contextLabel: '事物作主语花钱',
        explanation: '主语是物或某件事，表示“价值/花费多少钱”，用 cost（不能用人作主语）。',
      },
      {
        id: 'ch3-stcp-4',
        template: 'You can ___ for the parking fee directly on your phone.',
        answer: 'pay',
        fullSentence: 'You can pay for the parking fee directly on your phone.',
        translationCn: '你可以直接在手机上支付停车费。',
        contextLabel: '人作主语 + pay for',
        explanation: '主语是人（You），且后面紧跟介词 for 引出付款项目，固定使用 pay for sth.。',
      },
    ],
  },
  {
    id: 'ch3-few-little-quantity',
    chapterId: 'ch3',
    orderIndex: 5,
    contrastWords: ['few', 'a few', 'little', 'a little'],
    options: ['few', 'a few', 'little', 'a little'],
    mnemonic: '可数：几乎没有 ➡️ few · 有几个 ➡️ a few　｜　不可数：几乎没有 ➡️ little · 有一点 ➡️ a little',
    tag: '数量限定词',
    sentences: [
      {
        id: 'ch3-flq-1',
        template: 'He just moved to the city, so he has very ___ close friends here.',
        answer: 'few',
        fullSentence: 'He just moved to the city, so he has very few close friends here.',
        translationCn: '他刚搬到这座城市，所以这里几乎没什么亲密朋友。',
        contextLabel: '可数复数 · 否定意味',
        explanation: 'friends 是可数名词复数，语境强调“刚搬来，几乎没有朋友”（否定语气），用 few。',
      },
      {
        id: 'ch3-flq-2',
        template: 'Could you wait ___ minutes while I print the handout?',
        answer: 'a few',
        fullSentence: 'Could you wait a few minutes while I print the handout?',
        translationCn: '我打印一下讲义，你能等几分钟吗？',
        contextLabel: '可数复数 · 肯定“几个”',
        explanation: 'minutes 为可数名词复数，表达肯定的“几分钟”，用带冠词的 a few。',
      },
      {
        id: 'ch3-flq-3',
        template: 'Hurry up! We have very ___ time left before boarding closes.',
        answer: 'little',
        fullSentence: 'Hurry up! We have very little time left before boarding closes.',
        translationCn: '快点！距离停止登机几乎没剩多少时间了。',
        contextLabel: '不可数名词 · 否定意味',
        explanation: 'time 是不可数名词，句首 Hurry up 提示时间紧迫（“几乎没有时间”），用否定意味的 little。',
      },
      {
        id: 'ch3-flq-4',
        template: 'Adding ___ fresh lemon juice makes the grilled fish taste brighter.',
        answer: 'a little',
        fullSentence: 'Adding a little fresh lemon juice makes the grilled fish taste brighter.',
        translationCn: '加一点新鲜柠檬汁会让烤鱼味道更清爽。',
        contextLabel: '不可数名词 · 肯定“一点”',
        explanation: 'lemon juice 是不可数名词，表达肯定的“加一点点”，用 a little。',
      },
    ],
  },
  {
    id: 'ch3-bring-take-fetch',
    chapterId: 'ch3',
    orderIndex: 6,
    contrastWords: ['bring', 'take', 'fetch'],
    options: ['bring', 'take', 'fetch'],
    mnemonic: '从别处带来这里 ➡️ bring　｜　从这里带去别处 ➡️ take　｜　过去拿了再带回来（往返） ➡️ fetch',
    tag: '方向动词辨析',
    sentences: [
      {
        id: 'ch3-btf-1',
        template: 'Remember to ___ your laptop when you come over to my office.',
        answer: 'bring',
        fullSentence: 'Remember to bring your laptop when you come over to my office.',
        translationCn: '你来我办公室时记得把笔记本电脑带来。',
        contextLabel: '向说话人方向带来',
        explanation: 'come over to my office 指向说话人所在处，从别处“带过来”用 bring。',
      },
      {
        id: 'ch3-btf-2',
        template: 'Could you ___ this parcel to the post office on your way home?',
        answer: 'take',
        fullSentence: 'Could you take this parcel to the post office on your way home?',
        translationCn: '你回家路上能顺便把这个包裹带去邮局吗？',
        contextLabel: '从此处带去别处',
        explanation: '把东西从说话人这里带到远离说话人的另一个地点（邮局），用 take。',
      },
      {
        id: 'ch3-btf-3',
        template: 'Wait a second — let me go upstairs and ___ my reading glasses.',
        answer: 'fetch',
        fullSentence: 'Wait a second — let me go upstairs and fetch my reading glasses.',
        translationCn: '等一下——我上楼去把我的老花镜拿下来。',
        contextLabel: '往返取来',
        explanation: 'fetch（或 go and get）强调“去到某处拿到东西再带回原点”的双程往返动作。',
      },
    ],
  },
  {
    id: 'ch3-used-to-be-used-to',
    chapterId: 'ch3',
    orderIndex: 7,
    contrastWords: ['used to', 'be used to'],
    options: ['used to', 'am used to'],
    mnemonic: '过去常常（接动词原形） ➡️ used to　｜　现在习惯于（接名词/doing） ➡️ be used to',
    tag: '经典句型陷阱',
    sentences: [
      {
        id: 'ch3-ubut-1',
        template: 'I ___ live near the ocean before moving inland for college.',
        answer: 'used to',
        fullSentence: 'I used to live near the ocean before moving inland for college.',
        translationCn: '上大学搬到内陆之前，我过去住在海边。',
        contextLabel: '过去习惯（如今已变）',
        explanation: '后面是动词原形 live，表示过去曾长期如此、但现在不再这样，用 used to do。',
      },
      {
        id: 'ch3-ubut-2',
        template: 'I ___ waking up at six every morning, so early flights feel easy.',
        answer: 'am used to',
        fullSentence: 'I am used to waking up at six every morning, so early flights feel easy.',
        translationCn: '我已经习惯每天早上六点起床了，所以赶早班机很轻松。',
        contextLabel: '现在习惯于（接 doing）',
        explanation: '后面是动名词 waking，be used to 里的 to 是介词，表示“习惯于某事/做某事”。',
      },
      {
        id: 'ch3-ubut-3',
        template: 'I ___ drink three cups of espresso a day, but now I prefer green tea.',
        answer: 'used to',
        fullSentence: 'I used to drink three cups of espresso a day, but now I prefer green tea.',
        translationCn: '我以前每天要喝三杯意式浓缩，不过现在更偏爱绿茶。',
        contextLabel: '过去与现在对比',
        explanation: '后接动词原形 drink 且后半句出现 but now 形成今昔对比，用 used to。',
      },
    ],
  },
  {
    id: 'ch3-already-yet-still',
    chapterId: 'ch3',
    orderIndex: 8,
    contrastWords: ['already', 'yet', 'still'],
    options: ['already', 'yet', 'still'],
    mnemonic: '肯定句“已经” ➡️ already　｜　否定/疑问句末“还没/已经” ➡️ yet　｜　持续未变“仍然” ➡️ still',
    tag: '高频时间副词',
    sentences: [
      {
        id: 'ch3-ays-1',
        template: 'No need to rush — we have ___ booked the dinner table.',
        answer: 'already',
        fullSentence: 'No need to rush — we have already booked the dinner table.',
        translationCn: '不用着急——我们已经订好晚饭的位子了。',
        contextLabel: '肯定句“已经完成”',
        explanation: '肯定句中表达某事比预期更早完成或已经完成，通常放在助动词与实义动词之间，用 already。',
      },
      {
        id: 'ch3-ays-2',
        template: "The courier hasn't delivered the replacement part ___.",
        answer: 'yet',
        fullSentence: "The courier hasn't delivered the replacement part yet.",
        translationCn: '快递员还没把替换零件送过来。',
        contextLabel: '否定句末“尚未”',
        explanation: '否定句或一般疑问句末尾表达“还没/已经了吗”，标准使用 yet。',
      },
      {
        id: 'ch3-ays-3',
        template: 'Even after two hours, it is ___ drizzling outside.',
        answer: 'still',
        fullSentence: 'Even after two hours, it is still drizzling outside.',
        translationCn: '就算过了两个小时，外面依然在下毛毛雨。',
        contextLabel: '状态延续未变',
        explanation: 'still 强调某个动作或状态从过去一直延续到现在仍未结束（“仍然/依然”）。',
      },
    ],
  },
  {
    id: 'ch3-other-another-the-other-others',
    chapterId: 'ch3',
    orderIndex: 9,
    contrastWords: ['other', 'another', 'the other', 'others'],
    options: ['other', 'another', 'the other', 'others'],
    mnemonic: '泛指+复数 ➡️ other　｜　三者+又一个 ➡️ another　｜　两者中的另一个 ➡️ the other　｜　单独指其他人/物 ➡️ others',
    tag: '不定代词核心',
    sentences: [
      {
        id: 'ch3-oato-1',
        template: 'Are there any ___ vegetarian options on the lunch menu?',
        answer: 'other',
        fullSentence: 'Are there any other vegetarian options on the lunch menu?',
        translationCn: '午餐菜单上还有其他素食选择吗？',
        contextLabel: '修饰复数名词',
        explanation: 'other 常作形容词修饰复数名词（other options / other people），表示泛指的“其他的”。',
      },
      {
        id: 'ch3-oato-2',
        template: 'This latte is delicious; I might order ___ cup after lunch.',
        answer: 'another',
        fullSentence: 'This latte is delicious; I might order another cup after lunch.',
        translationCn: '这杯拿铁真好喝，午饭后我可能会再来一杯。',
        contextLabel: '泛指再一个/又一个',
        explanation: 'another = an + other，后接单数可数名词，表示三者或不确定数量中的“再一个、另一个”。',
      },
      {
        id: 'ch3-oato-3',
        template: 'I found one hiking sock, but I cannot locate ___ one anywhere.',
        answer: 'the other',
        fullSentence: 'I found one hiking sock, but I cannot locate the other one anywhere.',
        translationCn: '我找到了一只徒步袜，但另一只到处都找不到。',
        contextLabel: '两者中的另一只',
        explanation: '袜子成双（总共两只），特指两者中剩下的那一个必须用 one ... the other ...。',
      },
      {
        id: 'ch3-oato-4',
        template: 'Some visitors prefer audio guides, while ___ enjoy reading the plaques.',
        answer: 'others',
        fullSentence: 'Some visitors prefer audio guides, while others enjoy reading the plaques.',
        translationCn: '有些游客偏爱语音导览，另一些则喜欢看文字展牌。',
        contextLabel: '单独作代词（some... others...）',
        explanation: 'others = other + 复数名词，后面不再接名词，常构成经典对比结构 some ... others ...。',
      },
    ],
  },
  {
    id: 'ch3-wear-put-on-dress',
    chapterId: 'ch3',
    orderIndex: 10,
    contrastWords: ['wear', 'put on', 'dress'],
    options: ['wear', 'put on', 'dress'],
    mnemonic: '穿着的状态（+衣物/饰品） ➡️ wear　｜　穿上的瞬间动作（+衣物） ➡️ put on　｜　给某人穿衣（+人） ➡️ dress',
    tag: '“穿衣”动词对比',
    sentences: [
      {
        id: 'ch3-wpd-1',
        template: 'You should ___ comfortable sneakers if we are walking all afternoon.',
        answer: 'wear',
        fullSentence: 'You should wear comfortable sneakers if we are walking all afternoon.',
        translationCn: '如果咱们一下午都在走路，你应该穿双舒服的运动鞋。',
        contextLabel: '持续穿着状态',
        explanation: 'wear 强调一直“穿着、戴着”的持续状态（wear glasses / a watch / sneakers）。',
      },
      {
        id: 'ch3-wpd-2',
        template: 'Wait a second — let me ___ my raincoat before we step outside.',
        answer: 'put on',
        fullSentence: 'Wait a second — let me put on my raincoat before we step outside.',
        translationCn: '等一下——出门前让我把雨衣穿上。',
        contextLabel: '穿上的瞬间动作',
        explanation: 'put on 强调“把衣物穿到身上”的动作过程，反义词是 take off。',
      },
      {
        id: 'ch3-wpd-3',
        template: 'Every morning he helps ___ his little daughter before preschool.',
        answer: 'dress',
        fullSentence: 'Every morning he helps dress his little daughter before preschool.',
        translationCn: '每天早上送去幼儿园前，他都会帮小女儿穿衣服。',
        contextLabel: '宾语必须是“人”',
        explanation: 'dress 的宾语是人（dress sb. / dress oneself），绝不能说 dress a coat。',
      },
    ],
  },
  {
    id: 'ch3-too-also-either',
    chapterId: 'ch3',
    orderIndex: 11,
    contrastWords: ['too', 'also', 'either'],
    options: ['too', 'also', 'either'],
    mnemonic: '肯定句句末 ➡️ too　｜　肯定句句中（be/助动词后、实义动词前） ➡️ also　｜　否定句句末 ➡️ either',
    tag: '“也”的三兄弟',
    sentences: [
      {
        id: 'ch3-tae-1',
        template: 'I love hiking in the autumn, and my sister enjoys it, ___.',
        answer: 'too',
        fullSentence: 'I love hiking in the autumn, and my sister enjoys it, too.',
        translationCn: '我喜欢秋天徒步，我妹妹也很喜欢。',
        contextLabel: '肯定句末尾',
        explanation: '肯定句中放在句末表示“也”，口语最常用 too。',
      },
      {
        id: 'ch3-tae-2',
        template: 'She speaks fluent Korean and ___ understands basic Japanese.',
        answer: 'also',
        fullSentence: 'She speaks fluent Korean and also understands basic Japanese.',
        translationCn: '她说一口流利的韩语，而且也懂基础日语。',
        contextLabel: '肯定句句中',
        explanation: 'also 通常放在句中（实义动词之前、be 动词或情态动词之后），语气略显书面工整。',
      },
      {
        id: 'ch3-tae-3',
        template: "I haven't visited Iceland yet, and my friends haven't been there ___.",
        answer: 'either',
        fullSentence: "I haven't visited Iceland yet, and my friends haven't been there either.",
        translationCn: '我还没去过冰岛，我的朋友们也没去过。',
        contextLabel: '否定句末尾',
        explanation: '否定句表示“也不……”，句末必须使用 either，不能用 too。',
      },
    ],
  },
  {
    id: 'ch3-so-such',
    chapterId: 'ch3',
    orderIndex: 12,
    contrastWords: ['so', 'such'],
    options: ['so', 'such'],
    mnemonic: '直接修饰形容词/副词 ➡️ so　｜　修饰名词短语（a/an + adj. + n.） ➡️ such',
    tag: '程度强调对比',
    sentences: [
      {
        id: 'ch3-ss-1',
        template: 'The documentary was ___ inspiring that we watched it twice.',
        answer: 'so',
        fullSentence: 'The documentary was so inspiring that we watched it twice.',
        translationCn: '这部纪录片太鼓舞人心了，我们看了两遍。',
        contextLabel: 'so + 形容词/副词',
        explanation: '后面紧跟单独的形容词 inspiring（没有中心名词），使用 so ... that ...。',
      },
      {
        id: 'ch3-ss-2',
        template: 'It was ___ a cozy little cabin that nobody wanted to leave.',
        answer: 'such',
        fullSentence: 'It was such a cozy little cabin that nobody wanted to leave.',
        translationCn: '那座小木屋太温馨了，谁都不想离开。',
        contextLabel: 'such + a/an + adj. + 名词',
        explanation: '后面核心是一个完整名词短语 a cozy little cabin，必须用 such。',
      },
    ],
  },
  {
    id: 'ch3-interested-interesting',
    chapterId: 'ch3',
    orderIndex: 13,
    contrastWords: ['interested', 'interesting'],
    options: ['interested', 'interesting'],
    mnemonic: '人感到有兴趣（常配 in） ➡️ interested (-ed)　｜　事物本身令人有趣 ➡️ interesting (-ing)',
    tag: '-ed vs -ing 形容词',
    sentences: [
      {
        id: 'ch3-ii-1',
        template: 'I have always been deeply ___ in architectural photography.',
        answer: 'interested',
        fullSentence: 'I have always been deeply interested in architectural photography.',
        translationCn: '我一直对建筑摄影抱有浓厚兴趣。',
        contextLabel: '描述人的感受',
        explanation: '主语是人（I），表达“某人对……感兴趣”用 be interested in。',
      },
      {
        id: 'ch3-ii-2',
        template: 'The museum curator shared several ___ stories behind the paintings.',
        answer: 'interesting',
        fullSentence: 'The museum curator shared several interesting stories behind the paintings.',
        translationCn: '博物馆策展人分享了好几个画作背后的有趣故事。',
        contextLabel: '描述事物的特征',
        explanation: '修饰 stories（故事本身让人觉得有意思），用 -ing 形式的 interesting。',
      },
    ],
  },
  {
    id: 'ch3-some-any',
    chapterId: 'ch3',
    orderIndex: 14,
    contrastWords: ['some', 'any'],
    options: ['some', 'any'],
    mnemonic: '肯定句 / 客气邀请希望肯定答复 ➡️ some　｜　否定句 / 一般疑问 / “任何一个” ➡️ any',
    tag: '限定词核心',
    sentences: [
      {
        id: 'ch3-sa-1',
        template: 'Would you like ___ freshly brewed jasmine tea?',
        answer: 'some',
        fullSentence: 'Would you like some freshly brewed jasmine tea?',
        translationCn: '想来点刚泡好的茉莉花茶吗？',
        contextLabel: '礼貌邀请/请求（例外用 some）',
        explanation: '虽然是疑问句，但 Would you like ...? 属于客气招待且期待对方答应，习惯用 some。',
      },
      {
        id: 'ch3-sa-2',
        template: "Sorry, I don't have ___ spare batteries in this drawer.",
        answer: 'any',
        fullSentence: "Sorry, I don't have any spare batteries in this drawer.",
        translationCn: '抱歉，这个抽屉里没有备用电池了。',
        contextLabel: '否定句',
        explanation: '常规否定句中表示“一些/任何”，必须用 any。',
      },
      {
        id: 'ch3-sa-3',
        template: 'Feel free to pick ___ seat you prefer in the front section.',
        answer: 'any',
        fullSentence: 'Feel free to pick any seat you prefer in the front section.',
        translationCn: '前排区域你喜欢哪个座位都可以随便挑。',
        contextLabel: '肯定句表“任意一个”',
        explanation: '肯定句里用 any + 单数名词，强调“随便哪一个都行”。',
      },
    ],
  },
  {
    id: 'ch3-much-many-a-lot-of',
    chapterId: 'ch3',
    orderIndex: 15,
    contrastWords: ['much', 'many', 'a lot of'],
    options: ['much', 'many', 'a lot of'],
    mnemonic: '不可数（多用于否定/疑问） ➡️ much　｜　可数名词复数 ➡️ many　｜　肯定句可数不可数通吃 ➡️ a lot of',
    tag: '“许多”限定词',
    sentences: [
      {
        id: 'ch3-mmal-1',
        template: "We don't have ___ patience left for endless delays.",
        answer: 'much',
        fullSentence: "We don't have much patience left for endless delays.",
        translationCn: '面对无休止的延误，我们没剩多少耐心了。',
        contextLabel: '否定句 + 不可数名词',
        explanation: 'patience 为不可数名词，且处于否定句中，最地道自然地使用 much。',
      },
      {
        id: 'ch3-mmal-2',
        template: 'How ___ freelance designers joined the workshop this year?',
        answer: 'many',
        fullSentence: 'How many freelance designers joined the workshop this year?',
        translationCn: '今年有多少自由设计师参加了这场工作坊？',
        contextLabel: '可数复数提问',
        explanation: 'designers 是可数名词复数，询问数量必须用 How many。',
      },
      {
        id: 'ch3-mmal-3',
        template: 'She received ___ warm encouragement after launching her blog.',
        answer: 'a lot of',
        fullSentence: 'She received a lot of warm encouragement after launching her blog.',
        translationCn: '博客上线后，她收到了许多温暖的鼓励。',
        contextLabel: '肯定句修饰不可数名词',
        explanation: '日常肯定句里修饰不可数名词（encouragement）一般不用单独的 much，用 a lot of 最地道自然。',
      },
    ],
  },
  {
    id: 'ch3-win-beat',
    chapterId: 'ch3',
    orderIndex: 16,
    contrastWords: ['win', 'beat'],
    options: ['win', 'beat'],
    mnemonic: '赢得比赛/奖牌/奖项（+物/赛） ➡️ win　｜　打败对手/队伍（+人/队） ➡️ beat',
    tag: '竞技高频动词',
    sentences: [
      {
        id: 'ch3-wb-1',
        template: 'Their short film managed to ___ the top prize at the festival.',
        answer: 'win',
        fullSentence: 'Their short film managed to win the top prize at the festival.',
        translationCn: '他们的短片成功赢得了电影节最高奖。',
        contextLabel: '赢得奖项/比赛',
        explanation: 'win 后接比赛、奖杯、荣誉或选票（win a game / prize / medal），不能接对手。',
      },
      {
        id: 'ch3-wb-2',
        template: 'Our neighborhood team finally managed to ___ the defending champions.',
        answer: 'beat',
        fullSentence: 'Our neighborhood team finally managed to beat the defending champions.',
        translationCn: '我们的社区球队终于击败了卫冕冠军。',
        contextLabel: '击败对手/竞争者',
        explanation: 'beat 后接被打败的“人或队伍”（beat an opponent / the champions），不能说 win the champions。',
      },
    ],
  },
  {
    id: 'ch3-raise-rise',
    chapterId: 'ch3',
    orderIndex: 17,
    contrastWords: ['raise', 'rise'],
    options: ['raise', 'rise'],
    mnemonic: '及物（外力举起/筹款/抚养，后必接宾语） ➡️ raise　｜　不及物（太阳/物价自己升起） ➡️ rise',
    tag: '及物 vs 不及物',
    sentences: [
      {
        id: 'ch3-rr-1',
        template: 'Please ___ your hand if you have any questions about the schedule.',
        answer: 'raise',
        fullSentence: 'Please raise your hand if you have any questions about the schedule.',
        translationCn: '如果对日程有任何疑问，请举手。',
        contextLabel: '及物动词 + 宾语',
        explanation: '后面紧跟宾语 your hand，由外力主动“举起/抬高/筹集”，必须用及物动词 raise。',
      },
      {
        id: 'ch3-rr-2',
        template: 'In summer, the sun starts to ___ before five o\'clock.',
        answer: 'rise',
        fullSentence: "In summer, the sun starts to rise before five o'clock.",
        translationCn: '夏天，太阳五点之前就开始升起了。',
        contextLabel: '不及物动词（自然上升）',
        explanation: '太阳、气温、水位、物价自己上升，后面不接宾语，必须用不及物动词 rise。',
      },
    ],
  },
  {
    id: 'ch3-lay-lie',
    chapterId: 'ch3',
    orderIndex: 18,
    contrastWords: ['lay', 'lie'],
    options: ['lay', 'lie'],
    mnemonic: '及物“平放某物/产卵”（后必接宾语） ➡️ lay　｜　不及物“人躺下/位于”（无宾语） ➡️ lie',
    tag: '头号形态陷阱',
    sentences: [
      {
        id: 'ch3-ll-1',
        template: 'Please ___ the clean tablecloth smoothly across the dining table.',
        answer: 'lay',
        fullSentence: 'Please lay the clean tablecloth smoothly across the dining table.',
        translationCn: '请把干净的桌布平整地铺在餐桌上。',
        contextLabel: '及物动词（放置某物）',
        explanation: '后面有明确宾语 the clean tablecloth，表示“把某物平放/铺好”，用及物动词 lay（过去式 laid）。',
      },
      {
        id: 'ch3-ll-2',
        template: 'After a long hike, I just want to ___ down on the sofa for twenty minutes.',
        answer: 'lie',
        fullSentence: 'After a long hike, I just want to lie down on the sofa for twenty minutes.',
        translationCn: '长途徒步之后，我只想在沙发上躺二十分钟。',
        contextLabel: '不及物动词（躺下）',
        explanation: 'lie down 表示人“躺下休息”，是不及物动词，后面不接宾语（注意其过去式拼作 lay）。',
      },
    ],
  },
  {
    id: 'ch3-job-work',
    chapterId: 'ch3',
    orderIndex: 19,
    contrastWords: ['job', 'work'],
    options: ['job', 'work'],
    mnemonic: '可数具体岗位/差事（可加 a / -s） ➡️ job　｜　不可数泛指工作/劳动 ➡️ work',
    tag: '可数 vs 不可数名词',
    sentences: [
      {
        id: 'ch3-jw-1',
        template: 'She recently landed a remote ___ as a UX researcher.',
        answer: 'job',
        fullSentence: 'She recently landed a remote job as a UX researcher.',
        translationCn: '她最近拿到了一份远程用户体验研究员的工作岗位。',
        contextLabel: '可数岗位（a + job）',
        explanation: '前面有不定冠词 a，指代一份具体的职业/岗位，必须用可数名词 job，不能说 a work。',
      },
      {
        id: 'ch3-jw-2',
        template: 'I still have a ton of ___ to wrap up before Friday evening.',
        answer: 'work',
        fullSentence: 'I still have a ton of work to wrap up before Friday evening.',
        translationCn: '周五傍晚前我还有一大堆工作要收尾。',
        contextLabel: '不可数事务总量',
        explanation: '泛指需要完成的工作量与任务，用不可数名词 work（注意 work 作可数复数 works 时指“艺术/文学作品”）。',
      },
    ],
  },
  {
    id: 'ch3-house-home-family',
    chapterId: 'ch3',
    orderIndex: 20,
    contrastWords: ['house', 'home', 'family'],
    options: ['house', 'home', 'family'],
    mnemonic: '物理房屋建筑 ➡️ house　｜　情感归属的“家” ➡️ home　｜　家庭成员/一家人 ➡️ family',
    tag: '高频名词微差',
    sentences: [
      {
        id: 'ch3-hhf-1',
        template: 'They spent six months renovating an old brick ___ near the park.',
        answer: 'house',
        fullSentence: 'They spent six months renovating an old brick house near the park.',
        translationCn: '他们花了六个月翻新公园附近的一栋老砖房。',
        contextLabel: '物理建筑实体',
        explanation: '翻新（renovate）、粉刷、买卖具体的砖木建筑实体，用 house。',
      },
      {
        id: 'ch3-hhf-2',
        template: 'No matter how far I travel, it always feels comforting to return ___.',
        answer: 'home',
        fullSentence: 'No matter how far I travel, it always feels comforting to return home.',
        translationCn: '无论走多远，回到家总让人感到无比安心。',
        contextLabel: '情感归属之地',
        explanation: 'home 承载温暖与归属感，且 return/go/come home 时作副词不加 to。',
      },
      {
        id: 'ch3-hhf-3',
        template: 'Her whole ___ gathers together every Mid-Autumn Festival.',
        answer: 'family',
        fullSentence: 'Her whole family gathers together every Mid-Autumn Festival.',
        translationCn: '每年中秋节，她全家人都会聚在一起。',
        contextLabel: '家庭成员集合',
        explanation: '指代家人、亲属集合（“全家人团聚”），必须用 family。',
      },
    ],
  },
  {
    id: 'ch3-alone-lonely',
    chapterId: 'ch3',
    orderIndex: 21,
    contrastWords: ['alone', 'lonely'],
    options: ['alone', 'lonely'],
    mnemonic: '客观独自一人（无感情色彩） ➡️ alone　｜　主观内心感到孤独寂寞 ➡️ lonely',
    tag: '客观状态 vs 主观情绪',
    sentences: [
      {
        id: 'ch3-alnl-1',
        template: 'He prefers studying ___ in a quiet corner of the library.',
        answer: 'alone',
        fullSentence: 'He prefers studying alone in a quiet corner of the library.',
        translationCn: '他更喜欢一个人待在图书馆安静的角落里学习。',
        contextLabel: '客观独自一人',
        explanation: 'alone 仅说明身边没有其他人陪伴（客观事实），甚至可以很享受独处，并可作副词修饰动词。',
      },
      {
        id: 'ch3-alnl-2',
        template: 'Even in a crowded metropolis, newcomers can sometimes feel ___.',
        answer: 'lonely',
        fullSentence: 'Even in a crowded metropolis, newcomers can sometimes feel lonely.',
        translationCn: '即使身处拥挤的大都市，初来乍到的人有时也会感到孤单。',
        contextLabel: '主观情绪孤独',
        explanation: 'lonely 是形容词，专门表达内心寂寞、渴望陪伴的主观失落感。',
      },
    ],
  },
  {
    id: 'ch3-may-be-maybe',
    chapterId: 'ch3',
    orderIndex: 22,
    contrastWords: ['may be', 'maybe'],
    options: ['may be', 'maybe'],
    mnemonic: '情态动词+be 作句中谓语（“可能是”） ➡️ may be　｜　副词放句首/单独回答（“也许”） ➡️ maybe',
    tag: '词性拼写高频错',
    sentences: [
      {
        id: 'ch3-mb-1',
        template: 'That quiet café around the corner ___ closed on Mondays.',
        answer: 'may be',
        fullSentence: 'That quiet café around the corner may be closed on Mondays.',
        translationCn: '拐角那家安静的咖啡馆周一可能歇业。',
        contextLabel: '句中充当谓语动词',
        explanation: '主语 café 后缺少谓语动词来连接表语 closed，必须拆开写成“情态动词 may + 系动词 be”。',
      },
      {
        id: 'ch3-mb-2',
        template: '___ we should leave ten minutes earlier to beat the rush hour.',
        answer: 'Maybe',
        fullSentence: 'Maybe we should leave ten minutes earlier to beat the rush hour.',
        translationCn: '也许我们应该早十分钟出发，避开高峰期。',
        contextLabel: '句首副词修饰整句',
        explanation: '后半句已有完整主谓 we should leave，句首用合写的副词 Maybe（= Perhaps）表推测或委婉建议。',
      },
    ],
  },
];

// Normalize case for ch3-mb-2 option match cleanly
CHAPTER_3_GROUPS[21].options = ['may be', 'Maybe'];
CHAPTER_3_GROUPS[21].contrastWords = ['may be', 'Maybe'];

function enrichGroupsWithLexkite(groups: GrammarConfusionGroup[]): GrammarConfusionGroup[] {
  return groups.map((g) => {
    const normKey = [...new Set(g.contrastWords.map((w) => w.toLowerCase().trim()))]
      .sort()
      .join('|');
    const extra = LEXKITE_OVERLAP_ENRICHMENTS[normKey];
    if (!extra) return g;
    return {
      ...g,
      posPattern: g.posPattern || extra.posPattern,
      wordProfiles: g.wordProfiles || extra.wordProfiles,
      mistakes: g.mistakes || extra.mistakes,
      memoryTipEn: g.memoryTipEn || extra.memoryTipEn,
      relatedLesson: g.relatedLesson || extra.relatedLesson,
      sourceName: g.sourceName || 'Lexkite 错句与释义增强 (CC BY 4.0)',
    };
  });
}

export const BUILTIN_GRAMMAR_DECKS: GrammarDeckMeta[] = [
  {
    id: 'confusing-words',
    title: '单词混淆解析',
    subtitle: '132 组高频易混词、介词盲区、词性对照与典型错句排雷精讲',
    description:
      '系统拆解英语日常与考试中最容易用错的介词、动词、限定词、固定句型及 Lexkite 开源易混词数据集。每组配精炼口诀、多句真实语境填空、即点即查词典、英英释义对比、典型错句排雷与一键全展开阅读复盘。',
    deckType: 'confusion',
    modeTag: '填空/阅读',
    contentTypes: ['word'],
    roomModes: ['fill', 'read'],
    level: '中级',
    category: '语法辨析',
    coverTheme: 'grammar-indigo',
    isCustom: false,
    chapters: [
      {
        id: 'ch1',
        orderIndex: 1,
        title: '第一章：高频易混词与核心搭配精讲',
        subtitle: '覆盖 Do/Are、left/forgot、in/on/at 九大场景等 22 组日常核心易错点',
        description:
          '从日常最高频的 22 组易混词出发，涵盖助动词、核心介词、动名词/不定式、比较级递进与核心轻动词，每组配有凝练口诀与语境实战句。',
        groups: enrichGroupsWithLexkite(CHAPTER_1_GROUPS),
      },
      {
        id: 'ch2',
        orderIndex: 2,
        title: '第二章：高频介词与介词短语全解析',
        subtitle: '完整补齐时间、空间、路径、包含排除与高频介词短语共 20 组（零重复）',
        description:
          '围绕英语最难啃的介词体系，系统攻克 for/since/during、before/until/by、across/through、in time/on time、because/because of、of/for 等 20 组高频介词陷阱。',
        groups: enrichGroupsWithLexkite(CHAPTER_2_GROUPS),
      },
      {
        id: 'ch3',
        orderIndex: 3,
        title: '第三章：高频易混动词、限定词与句型进阶',
        subtitle: '涵盖四大说/花费动词、数量词、及物不及物与形近词共 22 组（零重复）',
        description:
          '集中突破 say/speak/talk/tell、spend/take/cost/pay、few/little、wear/put on/dress、raise/rise、lay/lie、may be/Maybe 等 22 组高频失分点。',
        groups: enrichGroupsWithLexkite(CHAPTER_3_GROUPS),
      },
      {
        id: 'ch4',
        orderIndex: 4,
        title: '第四章：Lexkite 权威易混词精选（开源数据集精编）',
        subtitle: `来源：Lexkite 开源数据集（${LEXKITE_DATASET_META.license} · v${LEXKITE_DATASET_META.version}），去重收录 68 组全新易混词，附词性对照、英英释义、典型错句排雷与英文口诀`,
        description: `数据来源：Lexkite Editorial Team 发布的 Commonly Confused English Words 开源数据集（版本 ${LEXKITE_DATASET_META.version}，协议 ${LEXKITE_DATASET_META.license}，GitHub: lexkiteapp/confused-words-dataset，DOI: 10.5281/zenodo.23662626）。原数据集共 82 组高频易混词：其中 14 组已融入前 3 章并同步补充其典型错句与词性对照，本章完整收录其余 68 组全新易混词，每组保留原版词性模式（pos_pattern）、英英释义（definitions）、原创例句（example）、学习者典型错句与纠错解析（typical_mistake / mistake_note）及英文记忆口诀（memory_tip）。`,
        sourceUrl: LEXKITE_DATASET_META.githubUrl,
        sourceLicense: LEXKITE_DATASET_META.license,
        groups: CHAPTER_4_LEXKITE_GROUPS,
      },
    ],
  },
  {
    id: 'wordlink-chinese-companion',
    title: 'WordLink 形近搭子词典精读',
    subtitle: '25,308 词全量 JSON 中文详解 · 7,781 组形近异义「搭子」辨析学习与精读',
    description:
      '源自开源仓库 orionsheep/wordlink（data/word_chinese 全量 25,308 个单词 JSON）。将拼写高度相似、但意思不同的单词配对为「搭子」支持互动填空辨析学习与同屏精读，无形近搭子的单词支持闪卡主动回忆学习与独立精读。严格零造句、零加词、零遗漏，完整保留每个 JSON 内的读音、词形变化、全部中英释义、原配例句与 comparison 辨析；每章固定 50 组，共 333 章，支持秒级查词直达。',
    deckType: 'reading',
    readingLayout: 'wordlink',
    modeTag: '填空/阅读',
    contentTypes: ['word'],
    roomModes: ['fill', 'read'],
    level: '中级',
    category: '语法辨析',
    coverTheme: 'grammar-wordlink',
    sourceUrl: 'https://github.com/orionsheep/wordlink/tree/main/data/word_chinese',
    manifestUrl: '/data/wordlink/manifest.json',
    statsSummary: {
      totalChapters: 333,
      totalGroups: 16641,
      totalWords: 25308,
      totalSentences: 0,
    },
    isCustom: false,
    chapters: [],
  },
  {
    id: 'prepedu-confusing-guide',
    title: '易混淆英文單字全攻略（形音義三型破解）',
    subtitle: '形似、音似、義似三型破解法＋高中/多益大對照表＋兩回實戰練習與詳解',
    description:
      '原封不動完整收錄 PrepEdu 圖文長文攻略《易混淆英文單字全攻略：用形音義三型破解，多益與高中高頻字一次搞懂》，100% 保留全部正文、7 張完整對照表、8 張原版圖解、兩回共 20 題測驗與逐題詳解及 FAQ，零遺漏純淨排版閱讀。',
    deckType: 'reading',
    readingLayout: 'article',
    modeTag: '阅读',
    contentTypes: ['article'],
    roomModes: ['read'],
    level: '初级',
    category: '语法辨析',
    coverTheme: 'grammar-article',
    sourceUrl: 'https://prepedu.com/zh-hant/blog/english-confusing-word-pairs',
    manifestUrl: '/data/prepedu-confusing-guide.json',
    statsSummary: {
      totalChapters: 7,
      totalGroups: 7,
      totalSentences: 0,
    },
    isCustom: false,
    chapters: [
      {
        id: 'prepedu-ch1',
        orderIndex: 1,
        title: '第一章：導讀與什麼是易混淆英文單字？',
        subtitle: '文章導讀、封面圖與「為什麼背了還是會搞錯」核心拆解',
        description: '導讀與形音義混淆成因原版圖文',
        groups: [],
        readingSections: [],
      },
      {
        id: 'prepedu-ch2',
        orderIndex: 2,
        title: '第二章：形音義破解法：三型分類一次搞懂',
        subtitle: '形似字、音似字、義似字與一詞多義的三大判斷邏輯',
        description: '三型分類判斷邏輯詳解',
        groups: [],
        readingSections: [],
      },
      {
        id: 'prepedu-ch3',
        orderIndex: 3,
        title: '第三章：最容易混淆的英文單字對照表（大整理）',
        subtitle: '形似字、音似字、義似字完整三大型對照表與 3 張圖解',
        description: '三大總整理對照表與完整配圖',
        groups: [],
        readingSections: [],
      },
      {
        id: 'prepedu-ch4',
        orderIndex: 4,
        title: '第四章：高中與多益易混淆單字對照表',
        subtitle: '高中學測與多益職場商務情境高頻易混字完整表單與 2 張圖解',
        description: '學測與多益商務對照表',
        groups: [],
        readingSections: [],
      },
      {
        id: 'prepedu-ch5',
        orderIndex: 5,
        title: '第五章：4 個記住不再混的方法',
        subtitle: '從「認得」到「用對」的四套實戰記憶策略與圖解',
        description: '4 大記憶法與配圖',
        groups: [],
        readingSections: [],
      },
      {
        id: 'prepedu-ch6',
        orderIndex: 6,
        title: '第六章：易混淆單字練習題：兩回自我檢測（附詳解）',
        subtitle: '第一回與第二回共 20 題完整練習、解答對照表與逐題詳解',
        description: '兩回練習與完整解答詳解',
        groups: [],
        readingSections: [],
      },
      {
        id: 'prepedu-ch7',
        orderIndex: 7,
        title: '第七章：易混淆英文單字 FAQ 常見問題與結語',
        subtitle: '同音字差異、備考數量建議、分辨工具 FAQ 與完整結語',
        description: '常見問題 FAQ 與結語',
        groups: [],
        readingSections: [],
      },
    ],
  },
];

// Backward-compatible alias
export const GRAMMAR_DECKS = BUILTIN_GRAMMAR_DECKS;

export function mergeGrammarDecksWithState(
  customDecks: GrammarDeckMeta[],
  deckStates: Record<string, GrammarDeckStateItem> = {}
): GrammarDeckMeta[] {
  const builtinResolved = BUILTIN_GRAMMAR_DECKS.filter((d) => !deckStates[d.id]?.isDeleted).map(
    (d) => {
      const st = deckStates[d.id];
      const deletedChSet = new Set(st?.deletedChapterIds || []);
      const baseChapters = d.chapters
        .filter((ch) => !deletedChSet.has(ch.id))
        .map((ch) => {
          const add = st?.chapterAdditions?.[ch.id];
          if (!add) return { ...ch, isBuiltin: true };
          const mergedGroups = [...ch.groups, ...(add.groups || [])].map((g, idx) => ({
            ...g,
            chapterId: ch.id,
            orderIndex: idx + 1,
          }));
          const mergedSecs = [...(ch.readingSections || []), ...(add.readingSections || [])].map(
            (s, idx) => ({ ...s, orderIndex: idx + 1 })
          );
          return {
            ...ch,
            isBuiltin: true,
            groups: mergedGroups,
            readingSections: ch.readingSections || add.readingSections ? mergedSecs : undefined,
          };
        });
      const extraChapters = (st?.extraChapters || [])
        .filter((ch) => !deletedChSet.has(ch.id))
        .map((ch) => ({ ...ch, isBuiltin: false }));
      const allChapters = [...baseChapters, ...extraChapters].map((ch, idx) => ({
        ...ch,
        orderIndex: idx + 1,
      }));
      return {
        ...d,
        isJoined: Boolean(st?.isJoined),
        joinedAt: st?.joinedAt || null,
        chapters: allChapters,
      };
    }
  );

  const customResolved = customDecks
    .filter((d) => !deckStates[d.id]?.isDeleted)
    .map((d) => {
      const isReading = d.deckType === 'reading';
      return {
        ...d,
        level: d.level || '中级',
        contentTypes:
          Array.isArray(d.contentTypes) && d.contentTypes.length > 0
            ? d.contentTypes
            : isReading
              ? (['article'] as CourseContentType[])
              : (['word'] as CourseContentType[]),
        roomModes:
          Array.isArray(d.roomModes) && d.roomModes.length > 0
            ? d.roomModes
            : isReading
              ? (['read'] as RoomModeId[])
              : (['fill', 'read'] as RoomModeId[]),
        isCustom: true,
        isJoined: Boolean(deckStates[d.id]?.isJoined ?? d.isJoined),
        joinedAt: deckStates[d.id]?.joinedAt ?? d.joinedAt ?? null,
        chapters: (d.chapters || []).map((ch) => ({ ...ch, isBuiltin: false })),
      };
    });

  return [...builtinResolved, ...customResolved];
}

export function getDeckExistingDedupeLists(deck: GrammarDeckMeta): {
  contrastSets: string[];
  titles: string[];
} {
  const contrastSets: string[] = [];
  const titles: string[] = [];
  const seen = new Set<string>();
  for (const ch of deck.chapters) {
    for (const g of ch.groups || []) {
      const label = g.contrastWords.join(' / ');
      const norm = [...new Set(g.contrastWords.map((w) => w.toLowerCase().trim()))]
        .sort()
        .join('|');
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        contrastSets.push(label);
      }
    }
    for (const sec of ch.readingSections || []) {
      if (sec.title) titles.push(sec.title);
    }
  }
  return { contrastSets, titles };
}

export function getGrammarDeckById(
  deckId: string,
  allDecks: GrammarDeckMeta[] = BUILTIN_GRAMMAR_DECKS
): GrammarDeckMeta | undefined {
  return allDecks.find((d) => d.id === deckId) || BUILTIN_GRAMMAR_DECKS.find((d) => d.id === deckId);
}

export function getDeckTotals(deck: GrammarDeckMeta): {
  totalChapters: number;
  totalGroups: number;
  totalWords?: number;
  totalSentences: number;
} {
  if (
    deck.statsSummary &&
    (deck.chapters.length === 0 ||
      deck.readingLayout === 'article' ||
      deck.readingLayout === 'wordlink')
  ) {
    const chCount =
      deck.readingLayout === 'wordlink'
        ? deck.statsSummary.totalChapters + deck.chapters.length
        : deck.chapters.length > 0
          ? deck.chapters.length
          : deck.statsSummary.totalChapters;
    return {
      totalChapters: chCount,
      totalGroups:
        deck.readingLayout === 'article' || deck.readingLayout === 'wordlink'
          ? chCount
          : deck.statsSummary.totalGroups,
      totalWords: deck.statsSummary.totalWords,
      totalSentences: deck.statsSummary.totalSentences,
    };
  }
  let totalGroups = 0;
  let totalSentences = 0;
  for (const ch of deck.chapters) {
    if (deck.deckType === 'reading') {
      const secs = ch.readingSections || [];
      totalGroups += secs.length;
      for (const sec of secs) {
        totalSentences += sec.examples.length;
      }
    } else {
      totalGroups += ch.groups.length;
      for (const g of ch.groups) {
        totalSentences += g.sentences.length;
      }
    }
  }
  return {
    totalChapters: deck.chapters.length,
    totalGroups,
    totalSentences,
  };
}
