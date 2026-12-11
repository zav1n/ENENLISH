import type {
  SpeakingChatChapter,
  SpeakingChatCourseMeta,
  SpeakingChatCourseStateItem,
} from '../types';

export const BUILTIN_SPEAKING_CHAT_COURSES: SpeakingChatCourseMeta[] = [
  {
    id: 'chat-daily-beginner',
    title: '日常对话聊天',
    subtitle: '6 个生活高频话题 · 从「今天做了什么」到周末美食追剧 · 微信式实时双边对话',
    description:
      '像和海外好友发微信/WhatsApp 一样练口语：每章围绕一个真实日常话题自然展开，支持语音转写、AI 助教即时纠错与地道说法示范、可选词组加分挑战，对话结束后自动生成总结并归档至错题本。',
    category: '实用口语',
    level: '初级',
    coverTheme: 'chat-emerald',
    contentTypes: ['sentence'],
    roomModes: ['speaking'],
    dataUrl: '/data/speaking-chats/daily-beginner.json',
    chapterCount: 6,
  },
  {
    id: 'chat-work-intermediate',
    title: '职场与社交畅聊',
    subtitle: '6 个职场真实沟通场景 · 站会同步、茶水间寒暄、协调排期与礼貌求助',
    description:
      '聚焦外企与跨国团队日常对话，告别生硬背诵。通过多轮上下文互动练习自然衔接、委婉拒绝与高效同步，助教逐句把关时态与职场得体度。',
    category: '职场商务',
    level: '中级',
    coverTheme: 'chat-sky',
    contentTypes: ['sentence'],
    roomModes: ['speaking'],
    dataUrl: '/data/speaking-chats/work-intermediate.json',
    chapterCount: 6,
  },
  {
    id: 'chat-topics-advanced',
    title: '时事热点与深度讨论',
    subtitle: '6 个当代热点思辨议题 · AI 变革、远程办公、注意力经济与慢旅行',
    description:
      '适合中高级学习者与雅思/托福高分备考者：就科技、效率、生活方式与职业规划展开有来有往的观点交锋，训练清晰论证、地道习语与自然反问能力。',
    category: '应试备考',
    level: '高级',
    coverTheme: 'chat-violet',
    contentTypes: ['sentence'],
    roomModes: ['speaking'],
    dataUrl: '/data/speaking-chats/topics-advanced.json',
    chapterCount: 6,
  },
];

const chapterCache = new Map<string, SpeakingChatChapter[]>();

export async function loadSpeakingChatChapters(
  course: SpeakingChatCourseMeta,
  extraChapters: SpeakingChatChapter[] = []
): Promise<SpeakingChatChapter[]> {
  let base = chapterCache.get(course.dataUrl);
  if (!base) {
    const res = await fetch(course.dataUrl);
    if (!res.ok) {
      throw new Error(`无法加载口语对话课程数据 (${res.status})`);
    }
    const data = (await res.json()) as { chapters?: SpeakingChatChapter[] } | SpeakingChatChapter[];
    base = Array.isArray(data) ? data : data.chapters || [];
    chapterCache.set(course.dataUrl, base);
  }
  if (!extraChapters.length) return base;
  const seen = new Set(base.map((c) => c.id));
  const merged = [...base];
  for (const ch of extraChapters) {
    if (ch && ch.id && !seen.has(ch.id)) {
      merged.push({ ...ch, isCustom: true });
      seen.add(ch.id);
    }
  }
  return merged;
}

export function mergeSpeakingChatCoursesWithState(
  states: Record<string, SpeakingChatCourseStateItem> = {}
): SpeakingChatCourseMeta[] {
  return BUILTIN_SPEAKING_CHAT_COURSES.map((c) => {
    const st = states[c.id];
    const extraCount = st?.extraChapters?.length || 0;
    return {
      ...c,
      chapterCount: c.chapterCount + extraCount,
      isJoined: Boolean(st?.isJoined),
      joinedAt: st?.joinedAt || null,
      lastPracticedAt: st?.lastPracticedAt || null,
    };
  });
}
