export type SyntacticRole =
  | 'subject'
  | 'predicate'
  | 'object'
  | 'attributive'
  | 'adverbial'
  | 'complement'
  | 'predicative'
  | 'conjunction'
  | 'interjection';

export interface GrammarFragment {
  text: string;
  roles: SyntacticRole[];
  ipa: string;
  meaning: string;
}

export interface WordTokenAnalysis {
  word: string;
  pos: string;
  ipa: string;
  meaning: string;
  isPunctuation?: boolean;
}

export interface WordPhonetic {
  word: string;
  us: string;
  uk: string;
}

export interface GrammarNotes {
  tense: string;
  structure: string;
  points: string[];
}

export interface PracticeSentence {
  id: string;
  lessonId: string;
  courseId: string;
  orderIndex: number;
  originalText: string;
  translationCN: string;
  fragments: GrammarFragment[];
  wordAnalysis: WordTokenAnalysis[];
  phonetics: WordPhonetic[];
  grammarNotes: GrammarNotes;
  completed: boolean;
  isFavorite: boolean;
  isMistake: boolean;
  mistakeCount: number;
  bestSpeakingScore: number;
}

export interface CourseSummary {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: string;
  coverTheme: string;
  isJoined: boolean;
  isCustom: boolean;
  learnerCount: number;
  joinedAt: string | null;
  lastPracticedAt: string | null;
  totalLessons: number;
  completedLessons: number;
  totalSentences: number;
  completedSentences: number;
  progressPercent: number;
  activeLesson: {
    id: string;
    orderIndex: number;
    title: string;
    totalSentences: number;
    completedSentences: number;
  } | null;
}

export interface LessonSummary {
  id: string;
  orderIndex: number;
  title: string;
  description: string;
  totalSentences: number;
  completedSentences: number;
  isCompleted: boolean;
  isCustom?: boolean;
}

export interface CourseDetailResponse {
  course: CourseSummary;
  stats: {
    practiceTimes: number;
    completedSentences: number;
    mistakeCount: number;
    estimatedMinutes: number;
  };
  lessons: LessonSummary[];
}

export interface PracticeSessionResponse {
  lesson: {
    id: string;
    title: string;
    orderIndex: number;
    courseId: string;
    courseTitle: string;
  };
  nextLesson?: {
    id: string;
    title: string;
    orderIndex: number;
  } | null;
  startIndex: number;
  sentences: PracticeSentence[];
}

export interface DashboardData {
  today: {
    date: string;
    durationSeconds: number;
    durationMinutes: number;
    sentencesPracticed: number;
    coursesPracticedCount: number;
    grammarGroups?: number;
    readingSeconds?: number;
    readingMinutes?: number;
  };
  totals: {
    durationSeconds: number;
    durationHours: number;
    sentencesPracticed: number;
    mistakesMade: number;
    streakDays: number;
    grammarGroups?: number;
    readingSeconds?: number;
    readingMinutes?: number;
  };
  mistakes: {
    active: number;
    favoriteSentences: number;
    mastered: number;
  };
  vocab: {
    totalWords: number;
    savedWords: number;
    learnedWords: number;
    masteredWords: number;
    todayNewWords: number;
    todayReviewedWords: number;
    streakDays: number;
    masteryRate: number;
  };
  studyLogs: Array<{
    date: string;
    sentences: number;
    durationSeconds: number;
    minutes: number;
    wordsNew: number;
    wordsReviewed: number;
    grammarGroups?: number;
    readingSeconds?: number;
    readingMinutes?: number;
  }>;
  continueInfo: {
    courseId: string;
    courseTitle: string;
    coverTheme: string;
    level: string;
    totalLessons: number;
    completedLessons: number;
    progressPercent: number;
    lastPracticedAt: string | null;
    activeLesson: {
      id: string;
      orderIndex: number;
      title: string;
      totalSentences: number;
      completedSentences: number;
    } | null;
  } | null;
}

export interface MistakeItem {
  sentenceId: string;
  lessonId: string;
  courseId: string;
  courseTitle: string;
  lessonTitle: string;
  originalText: string;
  translationCN: string;
  fragments: GrammarFragment[];
  wordAnalysis: WordTokenAnalysis[];
  grammarNotes: GrammarNotes;
  isMistake: boolean;
  isMastered: boolean;
  isFavorite: boolean;
  mistakeCount: number;
  lastPracticedAt: string | null;
}

export interface VocabBook {
  id: string;
  title: string;
  category: string;
  description: string;
  totalWords: number;
  masteredWords: number;
}

export interface VocabItem {
  id: string;
  word: string;
  bookId: string;
  ipaUs: string;
  ipaUk: string;
  pos: string;
  meaningCn: string;
  exampleEn: string;
  exampleCn: string;
  isFavorite: boolean;
  masteryLevel: number;
  mistakeCount: number;
}

export interface WordbookCatalogItem {
  id: string;
  title: string;
  shortLabel: string;
  subLabel: string;
  category: string;
  description: string;
  wordCount: number;
  file: string;
  coverTheme: string;
}

export interface WordbookEntry {
  w: string;
  us?: string;
  uk?: string;
  pos: string;
  cn: string;
  tr?: Array<{ p?: string; cn: string; en?: string }>;
  ex?: Array<[string, string]>;
  ph?: Array<[string, string]>;
  syn?: string[];
  rel?: Array<[string, string, string]>;
  mem?: string;
  rank?: number;
  band?: string;
}

export interface VocabPlanSummary {
  id: string;
  bookId: string;
  bookTitle: string;
  category: string;
  coverTheme: string;
  totalWords: number;
  dailyGoal: number;
  learnedCount: number;
  masteredCount: number;
  todayLearnedCount: number;
  todayReviewedCount: number;
  dueReviewCount: number;
  progressPercent: number;
  daysRemaining: number;
  estimatedFinishDate: string;
  studyDays: number;
  createdAt: string;
  lastStudiedAt: string | null;
}

export interface VocabDashboardData {
  plans: VocabPlanSummary[];
  stats: {
    streakDays: number;
    totalCheckinDays: number;
    vocabEstimate: number;
    todayDone: number;
    todayGoal: number;
    totalSessions: number;
    totalWordsStudied: number;
    avgAccuracy: number;
    sessionStudyDays: number;
  };
  calendarLogs: Array<{
    date: string;
    wordsNew: number;
    wordsReviewed: number;
    totalWords: number;
    durationSeconds: number;
  }>;
  savedWordsCount: number;
}

export interface VocabPlanProgressResponse {
  plan: {
    id: string;
    bookId: string;
    bookTitle: string;
    category: string;
    coverTheme: string;
    totalWords: number;
    dailyGoal: number;
  };
  progress: Array<{
    word: string;
    masteryLevel: number;
    correctCount: number;
    wrongCount: number;
    isMastered: boolean;
    firstLearnedDate: string;
    lastReviewedDate: string;
    nextReviewAt: string | null;
  }>;
  todayNewWords: string[];
  dueReviewWords: string[];
  ignoredWords: string[];
}

export interface VocabSessionRecord {
  id: string;
  planId: string;
  bookId: string;
  bookTitle: string;
  mode: 'follow' | 'dictation' | string;
  phase: 'new' | 'review' | string;
  wordsStudied: number;
  correctCount: number;
  wrongCount: number;
  accuracy: number;
  maxCombo: number;
  durationSeconds: number;
  studyDate: string;
  createdAt: string;
}

export interface VocabSessionsResponse {
  summary: {
    totalSessions: number;
    studyDays: number;
    totalWords: number;
    avgAccuracy: number;
  };
  sessions: VocabSessionRecord[];
}

export interface DictEntryResult {
  word: string;
  ipaUs: string;
  ipaUk: string;
  meaningCn: string;
  definitions: Array<{ pos: string; en: string; cn?: string; example?: string }>;
  examples: Array<{ en: string; cn: string }>;
  synonyms: string[];
  phrases: Array<{ en: string; cn: string }>;
  inVocabBook: boolean;
}

export type AIProviderId =
  | 'builtin-free'
  | 'cloudflare-ai'
  | 'zhipu-free'
  | 'siliconflow-free'
  | 'gemini-free'
  | 'groq-free'
  | 'custom';

export interface AIProviderPreset {
  id: AIProviderId;
  name: string;
  badge: string;
  requiresKey: boolean;
  isFree: boolean;
  baseUrl: string;
  keyUrl?: string;
  models: Array<{ id: string; label: string }>;
  hint: string;
}

export type TypingSfxStyle =
  | 'modern-tap'
  | 'nk-cream'
  | 'holy-panda'
  | 'black-ink'
  | 'alpaca'
  | 'topre'
  | 'cherry-brown'
  | 'cherry-blue'
  | 'linear-red'
  | 'typewriter'
  | 'bubble'
  | 'off'
  | 'blue'
  | 'brown';

export interface AppSettingsData {
  theme: 'dark' | 'light';
  accent: 'us' | 'uk';
  ttsEngine: 'browser' | 'free-cloud' | 'cloudflare-aura' | 'openai' | 'azure' | 'free';
  browserVoiceName: string;
  cloudVoiceId: string;
  preferredUsVoice: string;
  preferredUkVoice: string;
  hiddenVoices: string[];
  ttsSpeed: number;
  openaiTtsKey: string;
  openaiTtsBaseUrl: string;
  openaiTtsVoice: string;
  azureSpeechKey: string;
  azureSpeechRegion: string;
  azureVoiceName: string;
  typingSfx: TypingSfxStyle;
  sfxVolume: number;
  autoPlayCount: number;
  correctPlayCount: number;
  autoNext: boolean;
  ignoreApostrophe: boolean;
  revealAfterErrors: number;
  showPhonetics: boolean;
  showChinese: boolean;
  showNextPreview: boolean;
  showFireworks: boolean;
  showShortcutHints: boolean;
  inputFont: 'default' | 'modern' | 'rounded' | 'classic';
  inputFontSize: number;
  inputStyle: 'underline' | 'box';
  shortcuts: {
    playAudio: string;
    showAnswer: string;
    favorite: string;
    prev: string;
    next: string;
  };
  aiProvider: AIProviderId;
  aiBaseUrl: string;
  aiApiKey: string;
  aiModel: string;
  speakingEngine: 'browser' | 'azure' | 'openai';
  idleReminderEnabled: boolean;
  idleReminderMinutes: number;
}

export interface GrammarGroupProgressItem {
  chapterId: string;
  groupId: string;
  completedSentenceIds: string[];
  isCompleted: boolean;
  completedCount: number;
  mistakeCount: number;
  lastPracticedAt: string | null;
}

export interface GrammarProgressResponse {
  deckId: string;
  progress: Record<string, GrammarGroupProgressItem>;
  summary: {
    completedGroups: number;
    completedSentences: number;
    totalCompletions: number;
    totalMistakes: number;
  };
}

export type PracticeMode = 'dictation' | 'blind' | 'shadow' | 'puzzle' | 'speaking';

export type NavTab = 'home' | 'my-courses' | 'market' | 'mistakes' | 'vocab' | 'grammar' | 'dictionary';
