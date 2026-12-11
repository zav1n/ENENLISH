export interface WorkersAIBinding {
  run: (model: string, input: Record<string, unknown>) => Promise<{ response?: string; [k: string]: unknown }>;
}

export interface Env {
  DB: D1Database;
  TTS_BUCKET?: R2Bucket;
  AI?: WorkersAIBinding;
  ACCESS_PASSCODE?: string;
  SETTINGS_ENCRYPTION_KEY?: string;
  ENEN_TTS_ORIGIN?: string;
  ENEN_TTS_TOKEN?: string;
}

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

export interface SeedSentence {
  id: string;
  originalText: string;
  translationCN: string;
  fragments: GrammarFragment[];
  wordAnalysis: WordTokenAnalysis[];
  phonetics: WordPhonetic[];
  grammarNotes: GrammarNotes;
}

export interface SeedLesson {
  id: string;
  title: string;
  description: string;
  sentences: SeedSentence[];
}

export interface SeedCourse {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: '实用口语' | '应试备考' | '职场商务' | '我的自建';
  level: '初级' | '中级' | '高级';
  coverTheme: string;
  isJoined: boolean;
  learnerCount: number;
  lessons: SeedLesson[];
}

export interface SeedVocabItem {
  id: string;
  word: string;
  bookId: string;
  ipaUs: string;
  ipaUk: string;
  pos: string;
  meaningCn: string;
  exampleEn: string;
  exampleCn: string;
}

export type AIProviderId =
  | 'builtin-free'
  | 'cloudflare-ai'
  | 'zhipu-free'
  | 'siliconflow-free'
  | 'gemini-free'
  | 'groq-free'
  | 'custom';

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

export interface AIProviderCredential {
  apiKey: string;
  baseUrl?: string;
  model?: string;
}

export type EnenTtsNodeId = 'r2' | 'remote' | 'local';

export interface EnenTtsChainItem {
  id: EnenTtsNodeId;
  enabled: boolean;
}

export interface SecretMeta {
  aiApiKey: boolean;
  openaiTtsKey: boolean;
  azureSpeechKey: boolean;
  enenRemoteTtsToken: boolean;
  aiProviders: Partial<Record<AIProviderId, boolean>>;
  encryptionActive: boolean;
}

export const DEFAULT_ENEN_TTS_CHAIN: EnenTtsChainItem[] = [
  { id: 'r2', enabled: true },
  { id: 'remote', enabled: true },
  { id: 'local', enabled: true },
];

export interface AppSettingsData {
  theme: 'dark' | 'light';
  accent: 'us' | 'uk';
  ttsEngine: 'browser' | 'free-cloud' | 'cloudflare-aura' | 'local-clone' | 'openai' | 'azure' | 'free';
  browserVoiceName: string;
  cloudVoiceId: string;
  localTtsUrl: string;
  ttsAllowFallback: boolean;
  enenRemoteTtsUrl: string;
  enenRemoteTtsToken: string;
  enenTtsChain: EnenTtsChainItem[];
  primaryVoice: string;
  preferredUsVoice: string;
  preferredUkVoice: string;
  preferredUsFemaleVoice: string;
  preferredUsMaleVoice: string;
  preferredUkFemaleVoice: string;
  preferredUkMaleVoice: string;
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
  aiProviderConfigs: Partial<Record<AIProviderId, AIProviderCredential>>;
  speakingEngine: 'browser' | 'azure' | 'openai';
  idleReminderEnabled: boolean;
  idleReminderMinutes: number;
  secretMeta?: SecretMeta;
}

export const DEFAULT_SETTINGS: AppSettingsData = {
  theme: 'dark',
  accent: 'us',
  ttsEngine: 'browser',
  browserVoiceName: '',
  cloudVoiceId: 'google-us',
  localTtsUrl: 'http://127.0.0.1:8765',
  ttsAllowFallback: false,
  enenRemoteTtsUrl: '',
  enenRemoteTtsToken: '',
  enenTtsChain: DEFAULT_ENEN_TTS_CHAIN.map((item) => ({ ...item })),
  primaryVoice: '',
  preferredUsVoice: '',
  preferredUkVoice: '',
  preferredUsFemaleVoice: '',
  preferredUsMaleVoice: '',
  preferredUkFemaleVoice: '',
  preferredUkMaleVoice: '',
  hiddenVoices: [],
  ttsSpeed: 1.0,
  openaiTtsKey: '',
  openaiTtsBaseUrl: 'https://api.openai.com/v1',
  openaiTtsVoice: 'nova',
  azureSpeechKey: '',
  azureSpeechRegion: 'eastus',
  azureVoiceName: 'en-US-AndrewNeural',
  typingSfx: 'holy-panda',
  sfxVolume: 0.78,
  autoPlayCount: 1,
  correctPlayCount: 1,
  autoNext: false,
  ignoreApostrophe: true,
  revealAfterErrors: 3,
  showPhonetics: true,
  showChinese: true,
  showNextPreview: true,
  showFireworks: true,
  showShortcutHints: true,
  inputFont: 'default',
  inputFontSize: 2.4,
  inputStyle: 'underline',
  shortcuts: {
    playAudio: 'Mod+P',
    showAnswer: 'Mod+A',
    favorite: 'Mod+U',
    prev: 'Mod+ArrowLeft',
    next: 'Mod+ArrowRight',
  },
  aiProvider: 'builtin-free',
  aiBaseUrl: '',
  aiApiKey: '',
  aiModel: 'builtin-smart-parser',
  aiProviderConfigs: {},
  speakingEngine: 'browser',
  idleReminderEnabled: true,
  idleReminderMinutes: 5,
};
