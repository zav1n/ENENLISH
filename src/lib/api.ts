import type {
  AIProviderId,
  AIProviderPreset,
  AppSettingsData,
  CourseDetailResponse,
  CourseSummary,
  DashboardData,
  DictEntryResult,
  GrammarProgressResponse,
  MistakeItem,
  PracticeSessionResponse,
  VocabBook,
  VocabDashboardData,
  VocabItem,
  VocabPlanProgressResponse,
  VocabSessionsResponse,
  WordbookCatalogItem,
  WordbookEntry,
} from '../types';

const PASSCODE_STORAGE_KEY = 'english_studio_access_passcode';

export function getStoredPasscode(): string {
  try {
    return localStorage.getItem(PASSCODE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredPasscode(code: string): void {
  try {
    localStorage.setItem(PASSCODE_STORAGE_KEY, code);
  } catch {
    // ignore
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers || {});
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const passcode = getStoredPasscode();
  if (passcode) {
    headers.set('X-Access-Passcode', passcode);
  }

  const resp = await fetch(path, { ...init, headers });
  const text = await resp.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text };
  }

  if (!resp.ok) {
    const errObj = data as { error?: string; requirePasscode?: boolean };
    const error = new Error(errObj.error || `请求失败 (${resp.status})`) as Error & {
      status?: number;
      requirePasscode?: boolean;
    };
    error.status = resp.status;
    error.requirePasscode = errObj.requirePasscode;
    throw error;
  }

  return data as T;
}

export const api = {
  getBootstrap: () =>
    apiFetch<{
      settings: AppSettingsData;
      aiPresets: AIProviderPreset[];
      cloudflareAiBound: boolean;
      requirePasscode: boolean;
    }>('/api/bootstrap'),

  verifyPasscode: (passcode: string) =>
    apiFetch<{ ok: boolean }>('/api/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  getSettings: () => apiFetch<{ settings: AppSettingsData }>('/api/settings'),

  updateSettings: (patch: Partial<AppSettingsData>) =>
    apiFetch<{ settings: AppSettingsData }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getDashboard: () => apiFetch<DashboardData>('/api/dashboard'),

  getCourses: (joinedOnly = false) =>
    apiFetch<{ courses: CourseSummary[] }>(`/api/courses${joinedOnly ? '?joined=1' : ''}`),

  getCourseDetail: (courseId: string) => apiFetch<CourseDetailResponse>(`/api/courses/${courseId}`),

  joinCourse: (courseId: string) =>
    apiFetch<{ ok: boolean }>(`/api/courses/${courseId}/join`, { method: 'POST' }),

  unjoinCourse: (courseId: string) =>
    apiFetch<{ ok: boolean }>(`/api/courses/${courseId}/join`, { method: 'DELETE' }),

  createCourse: (payload: {
    title: string;
    subtitle?: string;
    description?: string;
    category?: string;
    level?: string;
    coverTheme?: string;
    lessonTitle?: string;
    sentences?: Array<Record<string, unknown>>;
    lessons?: Array<{
      title: string;
      description?: string;
      sentences: Array<Record<string, unknown>>;
    }>;
  }) =>
    apiFetch<{ ok: boolean; courseId: string; lessonId: string; lessonCount?: number; sentenceCount?: number }>('/api/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteCourse: (courseId: string) =>
    apiFetch<{ ok: boolean }>(`/api/courses/${courseId}`, { method: 'DELETE' }),

  getLessonPractice: (lessonId: string) =>
    apiFetch<PracticeSessionResponse>(`/api/lessons/${lessonId}/practice`),

  getMistakePractice: (scope: 'mistakes' | 'favorites' | 'all' = 'mistakes') =>
    apiFetch<PracticeSessionResponse>(`/api/mistakes/practice?scope=${scope}`),

  recordSentenceProgress: (payload: {
    sentenceId: string;
    lessonId: string;
    courseId: string;
    completed?: boolean;
    mistakeTriggered?: boolean;
    durationSeconds?: number;
    speakingScore?: number;
    markMasteredIfReview?: boolean;
  }) =>
    apiFetch<{ ok: boolean }>('/api/progress/sentence', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  pingStudyDuration: (seconds: number, courseId?: string, readingSeconds?: number) =>
    apiFetch<{ ok: boolean }>('/api/study-logs/ping', {
      method: 'POST',
      body: JSON.stringify({ seconds, courseId, readingSeconds }),
    }),

  toggleFavoriteSentence: (sentenceId: string) =>
    apiFetch<{ isFavorite: boolean }>(`/api/favorites/sentence/${sentenceId}`, { method: 'POST' }),

  getMistakes: () =>
    apiFetch<{
      summary: {
        totalCollected: number;
        dueToday: number;
        masteredCount: number;
        masteryRate: number;
        mistakeCount: number;
        favoriteSentenceCount: number;
        favoriteWordCount: number;
      };
      items: MistakeItem[];
      favoriteWords: VocabItem[];
    }>('/api/mistakes'),

  markMistakeMastered: (sentenceId: string, mastered = true) =>
    apiFetch<{ ok: boolean }>(`/api/mistakes/${sentenceId}/master`, {
      method: 'POST',
      body: JSON.stringify({ mastered }),
    }),

  removeMistake: (sentenceId: string) =>
    apiFetch<{ ok: boolean }>(`/api/mistakes/${sentenceId}`, { method: 'DELETE' }),

  clearMistakes: () => apiFetch<{ ok: boolean }>('/api/mistakes', { method: 'DELETE' }),

  getVocab: (bookId?: string) =>
    apiFetch<{ books: VocabBook[]; items: VocabItem[] }>(
      `/api/vocab${bookId ? `?bookId=${encodeURIComponent(bookId)}` : ''}`
    ),

  saveVocabWord: (payload: {
    word: string;
    ipaUs?: string;
    ipaUk?: string;
    pos?: string;
    meaningCn?: string;
    exampleEn?: string;
    exampleCn?: string;
    sourceSentenceId?: string;
  }) =>
    apiFetch<{ ok: boolean; id: string; alreadyExisted?: boolean }>('/api/vocab', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateVocabWord: (
    id: string,
    payload: { masteryLevel?: number; isFavorite?: boolean; incrementMistake?: boolean }
  ) =>
    apiFetch<{ ok: boolean }>(`/api/vocab/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteVocabWord: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/vocab/${id}`, { method: 'DELETE' }),

  getWordbookCatalog: async (): Promise<WordbookCatalogItem[]> => {
    const resp = await fetch('/wordbooks/catalog.json');
    if (!resp.ok) throw new Error('无法加载词书目录');
    return resp.json() as Promise<WordbookCatalogItem[]>;
  },

  getWordbookEntries: async (fileUrl: string): Promise<WordbookEntry[]> => {
    const resp = await fetch(fileUrl);
    if (!resp.ok) throw new Error('无法加载词书数据');
    return resp.json() as Promise<WordbookEntry[]>;
  },

  getVocabDashboard: () => apiFetch<VocabDashboardData>('/api/vocab/dashboard'),

  createVocabPlan: (payload: {
    bookId: string;
    bookTitle: string;
    category: string;
    coverTheme?: string;
    totalWords: number;
    dailyGoal: number;
  }) =>
    apiFetch<{ ok: boolean; id: string; updated?: boolean }>('/api/vocab/plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateVocabPlan: (id: string, payload: { dailyGoal?: number; totalWords?: number }) =>
    apiFetch<{ ok: boolean }>(`/api/vocab/plans/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteVocabPlan: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/vocab/plans/${id}`, { method: 'DELETE' }),

  getVocabPlanProgress: (id: string) =>
    apiFetch<VocabPlanProgressResponse>(`/api/vocab/plans/${id}/progress`),

  recordVocabWordResult: (
    planId: string,
    payload: { word: string; correct: boolean; isReview?: boolean; durationSeconds?: number }
  ) =>
    apiFetch<{ ok: boolean; isBrandNew: boolean; masteryLevel: number; isMastered: boolean }>(
      `/api/vocab/plans/${planId}/word-result`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  setVocabWordIgnored: (planId: string, word: string, ignored: boolean) =>
    apiFetch<{ ok: boolean; word: string; ignored: boolean }>(
      `/api/vocab/plans/${planId}/ignore`,
      {
        method: 'POST',
        body: JSON.stringify({ word, ignored }),
      }
    ),

  getVocabSessions: () => apiFetch<VocabSessionsResponse>('/api/vocab/sessions'),

  saveVocabSession: (payload: {
    planId: string;
    bookId: string;
    bookTitle: string;
    mode: 'follow' | 'dictation';
    phase: 'new' | 'review';
    wordsStudied: number;
    correctCount: number;
    wrongCount: number;
    accuracy: number;
    maxCombo: number;
    durationSeconds: number;
  }) =>
    apiFetch<{ ok: boolean; id?: string }>('/api/vocab/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getExploreWords: () => apiFetch<{ words: VocabItem[] }>('/api/dict/explore'),

  lookupWord: (word: string) =>
    apiFetch<DictEntryResult>(`/api/dict/lookup?word=${encodeURIComponent(word)}`),

  fetchAIModels: (config: { provider: AIProviderId; baseUrl?: string; apiKey?: string; model?: string }) =>
    apiFetch<{ ok: boolean; models: Array<{ id: string; label: string }>; error?: string }>('/api/ai/models', {
      method: 'POST',
      body: JSON.stringify(config),
    }),

  testAI: (config: { provider: AIProviderId; baseUrl?: string; apiKey?: string; model?: string }) =>
    apiFetch<{ ok: boolean; latencyMs: number; message: string }>('/api/ai/test', {
      method: 'POST',
      body: JSON.stringify(config),
    }),

  parseSentencesAI: (
    rawText: string,
    config: { provider: AIProviderId; baseUrl?: string; apiKey?: string; model?: string }
  ) =>
    apiFetch<{ sentences: Array<Record<string, unknown>>; usedProvider: string }>(
      '/api/ai/parse-sentences',
      {
        method: 'POST',
        body: JSON.stringify({ rawText, config }),
      }
    ),

  createCourseLesson: (
    courseId: string,
    payload: { title: string; description?: string }
  ) =>
    apiFetch<{
      ok: boolean;
      lesson: {
        id: string;
        courseId: string;
        orderIndex: number;
        title: string;
        description: string;
        totalSentences: number;
        completedSentences: number;
        isCompleted: boolean;
      };
    }>(`/api/courses/${courseId}/lessons`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateCourseLessonAI: (
    courseId: string,
    payload: { title: string; description?: string; count: number; style?: string }
  ) =>
    apiFetch<{
      ok: boolean;
      lesson: {
        id: string;
        courseId: string;
        orderIndex: number;
        title: string;
        description: string;
        totalSentences: number;
        completedSentences: number;
        isCompleted: boolean;
      };
      addedCount: number;
      usedProvider: string;
    }>(`/api/courses/${courseId}/lessons/generate-ai`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteCourseLesson: (lessonId: string) =>
    apiFetch<{ ok: boolean; deletedLessonId: string; remainingLessons: number }>(
      `/api/lessons/${lessonId}`,
      { method: 'DELETE' }
    ),

  expandLessonAI: (
    lessonId: string,
    payload: { count?: number; style?: string; customHint?: string }
  ) =>
    apiFetch<{ ok: boolean; addedCount: number; totalInLesson: number; usedProvider: string }>(
      `/api/lessons/${lessonId}/expand-ai`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  getGrammarProgress: (deckId = 'confusing-words') =>
    apiFetch<GrammarProgressResponse>(`/api/grammar/progress?deckId=${encodeURIComponent(deckId)}`),

  recordGrammarProgress: (payload: {
    deckId: string;
    chapterId: string;
    groupId: string;
    completedSentenceIds: string[];
    isGroupCompleted: boolean;
    incrementGroupCompletion?: boolean;
    mistakeDelta?: number;
    durationSeconds?: number;
  }) =>
    apiFetch<{
      ok: boolean;
      groupId: string;
      completedSentenceIds: string[];
      isCompleted: boolean;
      completedCount: number;
      mistakeCount: number;
    }>('/api/grammar/progress', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCustomGrammarDecks: () =>
    apiFetch<{
      decks: import('../data/grammarConfusionData').GrammarDeckMeta[];
      deckStates: Record<string, import('../data/grammarConfusionData').GrammarDeckStateItem>;
    }>('/api/grammar/decks'),

  joinGrammarDeck: (deckId: string) =>
    apiFetch<{ ok: boolean; deckId: string; isJoined: boolean }>(
      `/api/grammar/decks/${encodeURIComponent(deckId)}/join`,
      { method: 'POST' }
    ),

  unjoinGrammarDeck: (deckId: string) =>
    apiFetch<{ ok: boolean; deckId: string; isJoined: boolean }>(
      `/api/grammar/decks/${encodeURIComponent(deckId)}/join`,
      { method: 'DELETE' }
    ),

  appendGrammarChapters: (deckId: string, chapters: unknown[]) =>
    apiFetch<{ ok: boolean; addedChapters: number }>(
      `/api/grammar/decks/${encodeURIComponent(deckId)}/chapters/append`,
      {
        method: 'POST',
        body: JSON.stringify({ chapters }),
      }
    ),

  appendGrammarChapterItems: (
    deckId: string,
    chapterId: string,
    payload: { groups?: unknown[]; readingSections?: unknown[] }
  ) =>
    apiFetch<{ ok: boolean; addedCount: number }>(
      `/api/grammar/decks/${encodeURIComponent(deckId)}/chapters/${encodeURIComponent(chapterId)}/items`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  deleteGrammarChapter: (deckId: string, chapterId: string) =>
    apiFetch<{ ok: boolean; deletedChapterId: string }>(
      `/api/grammar/decks/${encodeURIComponent(deckId)}/chapters/${encodeURIComponent(chapterId)}`,
      {
        method: 'DELETE',
      }
    ),

  generateGrammarBatchAI: (payload: {
    topicOrContent: string;
    templateMode: 'smart' | 'confusion' | 'reading';
    customPrompt?: string;
    targetCount?: number | 'auto';
    chapterOrderIndex?: number;
    existingContrastSets?: string[];
    existingTitles?: string[];
  }) =>
    apiFetch<{
      ok: boolean;
      deck: import('../data/grammarConfusionData').GrammarDeckMeta;
      usedProvider: string;
    }>('/api/grammar/generate-batch-ai', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createCustomGrammarDeck: (payload: {
    id?: string;
    title: string;
    subtitle?: string;
    description?: string;
    deckType: 'confusion' | 'reading';
    modeTag?: string;
    category?: string;
    coverTheme?: string;
    chapters: unknown[];
  }) =>
    apiFetch<{ ok: boolean; deck: import('../data/grammarConfusionData').GrammarDeckMeta }>(
      '/api/grammar/decks',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  generateGrammarDeckAI: (payload: {
    topicOrContent: string;
    templateMode: 'smart' | 'confusion' | 'reading';
    customPrompt?: string;
    targetCount?: number | 'auto';
  }) =>
    apiFetch<{
      ok: boolean;
      deck: import('../data/grammarConfusionData').GrammarDeckMeta;
      usedProvider: string;
    }>('/api/grammar/generate-ai', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteCustomGrammarDeck: (id: string) =>
    apiFetch<{ ok: boolean; deletedId: string }>(
      `/api/grammar/decks/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
};
