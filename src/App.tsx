import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Lock, Menu, RefreshCw, Settings, Sparkles, Volume2, X } from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Sidebar } from './components/Sidebar';
import { api, setStoredPasscode } from './lib/api';
import { soundEngine } from './lib/sound';
import {
  dismissTtsStatusNotice,
  subscribeTtsStatusNotice,
  syncSpeechSettings,
  type TtsStatusNotice,
} from './lib/speech';
import { CourseMarketPage } from './pages/CourseMarketPage';
import {
  getGrammarDeckById,
  mergeGrammarDecksWithState,
  type GrammarDeckMeta,
  type GrammarDeckStateItem,
} from './data/grammarConfusionData';
import { mergeArticleCoursesWithState } from './data/englishArticleCourses';
import { mergeSpeakingChatCoursesWithState } from './data/speakingChatCourses';
import { HomePage } from './pages/HomePage';
import { MistakeBookPage } from './pages/MistakeBookPage';
import { MyCoursesPage } from './pages/MyCoursesPage';
import { VocabStudyPage } from './pages/VocabStudyPage';
import { buildUnifiedCatalog, type UnifiedCatalogItem } from './lib/unifiedCatalog';
import type {
  AIProviderPreset,
  AppSettingsData,
  ArticleCourseProgressResponse,
  ArticleCourseStateItem,
  CourseDetailResponse,
  CourseSummary,
  DashboardData,
  EnglishArticleCourseMeta,
  GrammarProgressResponse,
  NavTab,
  PracticeSessionResponse,
  SpeakingChatCourseStateItem,
  VocabPlanSummary,
} from './types';

// Code-split heavy full-screen rooms, detail views & heavy modals to slash initial bundle size!
const AICourseModal = lazy(() =>
  import('./components/AICourseModal').then((m) => ({ default: m.AICourseModal }))
);
const AIGrammarModal = lazy(() =>
  import('./components/AIGrammarModal').then((m) => ({ default: m.AIGrammarModal }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const CourseDetailPage = lazy(() =>
  import('./pages/CourseDetailPage').then((m) => ({ default: m.CourseDetailPage }))
);
const GrammarDetailPage = lazy(() =>
  import('./pages/GrammarDetailPage').then((m) => ({ default: m.GrammarDetailPage }))
);
const ArticleDetailPage = lazy(() =>
  import('./pages/ArticleDetailPage').then((m) => ({ default: m.ArticleDetailPage }))
);
const SpeakingChatDetailPage = lazy(() =>
  import('./pages/SpeakingChatDetailPage').then((m) => ({ default: m.SpeakingChatDetailPage }))
);
const PracticeRoom = lazy(() =>
  import('./pages/PracticeRoom').then((m) => ({ default: m.PracticeRoom }))
);
const VocabLearnRoom = lazy(() =>
  import('./pages/VocabLearnRoom').then((m) => ({ default: m.VocabLearnRoom }))
);
const GrammarConfusionRoom = lazy(() =>
  import('./pages/GrammarConfusionRoom').then((m) => ({ default: m.GrammarConfusionRoom }))
);
const GrammarReadingRoom = lazy(() =>
  import('./pages/GrammarReadingRoom').then((m) => ({ default: m.GrammarReadingRoom }))
);
const ArticleStudyRoom = lazy(() =>
  import('./pages/ArticleStudyRoom').then((m) => ({ default: m.ArticleStudyRoom }))
);
const SpeakingChatRoom = lazy(() =>
  import('./pages/SpeakingChatRoom').then((m) => ({ default: m.SpeakingChatRoom }))
);

const RoomFallback: React.FC = () => (
  <div className="flex h-dvh w-full items-center justify-center bg-[#081020] text-slate-300">
    <div className="flex items-center gap-2.5 text-sm font-medium">
      <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
      <span>正在进入专注学习空间...</span>
    </div>
  </div>
);

const DetailFallback: React.FC = () => (
  <div className="flex h-64 items-center justify-center text-sm text-slate-400 gap-2">
    <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
    <span>正在加载课程详情...</span>
  </div>
);

export const App: React.FC = () => {
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [lockedPasscode, setLockedPasscode] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState('');
  const [deleteCourseTarget, setDeleteCourseTarget] = useState<{
    courseId: string;
    title?: string;
  } | null>(null);
  const [deletingCourse, setDeletingCourse] = useState(false);

  const [settings, setSettings] = useState<AppSettingsData | null>(null);
  const [aiPresets, setAiPresets] = useState<AIProviderPreset[]>([]);
  const [cloudflareAiBound, setCloudflareAiBound] = useState(false);
  const [ttsNotice, setTtsNotice] = useState<TtsStatusNotice | null>(null);

  useEffect(() => subscribeTtsStatusNotice(setTtsNotice), []);

  const isDarkTheme = (() => {
    if (settings?.theme) return settings.theme === 'dark';
    try {
      return localStorage.getItem('enenlish_theme') !== 'light';
    } catch {
      return true;
    }
  })();

  useEffect(() => {
    const themeVal = isDarkTheme ? 'dark' : 'light';
    document.documentElement.dataset.theme = themeVal;
    try {
      localStorage.setItem('enenlish_theme', themeVal);
    } catch {
      // ignore
    }
  }, [isDarkTheme]);

  const [activeTab, setActiveTab] = useState<NavTab>('my-courses');
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);

  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [courseDetail, setCourseDetail] = useState<CourseDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [activePractice, setActivePractice] = useState<{
    session: PracticeSessionResponse;
    isReview: boolean;
  } | null>(null);

  const [activeVocabSession, setActiveVocabSession] = useState<{
    plan: VocabPlanSummary;
    bookFile: string;
  } | null>(null);

  const [selectedGrammarDeckId, setSelectedGrammarDeckId] = useState<string | null>(null);
  const [customGrammarDecks, setCustomGrammarDecks] = useState<GrammarDeckMeta[]>([]);
  const [grammarDeckStates, setGrammarDeckStates] = useState<Record<string, GrammarDeckStateItem>>(
    {}
  );
  const [grammarProgressMap, setGrammarProgressMap] = useState<
    Record<string, GrammarProgressResponse>
  >({});
  const [activeGrammarSession, setActiveGrammarSession] = useState<{
    deckId: string;
    chapterId: string;
    initialMode: 'learn' | 'read';
    initialGroupIndex?: number;
  } | null>(null);

  // English Listening & Reading Article Courses
  const [selectedArticleCourseId, setSelectedArticleCourseId] = useState<string | null>(null);
  const [articleCourseStates, setArticleCourseStates] = useState<
    Record<string, ArticleCourseStateItem>
  >({});
  const [articleProgressMap, setArticleProgressMap] = useState<
    Record<string, ArticleCourseProgressResponse>
  >({});
  const [customArticleCourses, setCustomArticleCourses] = useState<EnglishArticleCourseMeta[]>([]);
  const [activeArticleSession, setActiveArticleSession] = useState<{
    courseId: string;
    articleIndex: number;
    initialMode: 'listen' | 'read';
  } | null>(null);

  // Speaking Chat (口语对话) Courses
  const [selectedSpeakingChatCourseId, setSelectedSpeakingChatCourseId] = useState<string | null>(
    null
  );
  const [speakingChatStates, setSpeakingChatStates] = useState<
    Record<string, SpeakingChatCourseStateItem>
  >({});
  const [speakingChatEngineInfo, setSpeakingChatEngineInfo] = useState({
    activeAiLabel: '默认免费助教引擎',
    activeSttLabel: '浏览器免费语音识别',
    hasCloudStt: false,
  });
  const [activeSpeakingChatSession, setActiveSpeakingChatSession] = useState<{
    courseId: string;
    chapterIndex: number;
  } | null>(null);
  const [mistakeBookInitialTab, setMistakeBookInitialTab] = useState<
    'all' | 'mistakes' | 'favorites' | 'grammar' | 'words' | 'speaking-chat'
  >('all');

  const effectiveGrammarDecks = useMemo(
    () => mergeGrammarDecksWithState(customGrammarDecks, grammarDeckStates),
    [customGrammarDecks, grammarDeckStates]
  );

  const effectiveArticleCourses = useMemo(
    () => mergeArticleCoursesWithState(customArticleCourses, articleCourseStates),
    [customArticleCourses, articleCourseStates]
  );

  const effectiveSpeakingChatCourses = useMemo(
    () => mergeSpeakingChatCoursesWithState(speakingChatStates),
    [speakingChatStates]
  );

  const unifiedCatalogItems = useMemo(
    () =>
      buildUnifiedCatalog({
        sentenceCourses: courses,
        grammarDecks: effectiveGrammarDecks,
        articleCourses: effectiveArticleCourses,
        speakingChatCourses: effectiveSpeakingChatCourses,
        grammarProgressMap,
        articleProgressMap,
        speakingChatStates,
      }),
    [
      courses,
      effectiveGrammarDecks,
      effectiveArticleCourses,
      effectiveSpeakingChatCourses,
      grammarProgressMap,
      articleProgressMap,
      speakingChatStates,
    ]
  );

  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsSubView, setSettingsSubView] = useState<'grid' | 'voice'>('grid');
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [grammarModalOpen, setGrammarModalOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mainScrollRef = useRef<HTMLElement | null>(null);

  // Always reset scroll position to top whenever switching pages, tabs, detail views, or exiting rooms
  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
    if (typeof window !== 'undefined' && window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
  }, [
    activeTab,
    selectedCourseId,
    selectedGrammarDeckId,
    selectedArticleCourseId,
    selectedSpeakingChatCourseId,
    activePractice,
    activeVocabSession,
    activeGrammarSession,
    activeArticleSession,
    activeSpeakingChatSession,
  ]);

  const TAB_TITLES: Record<NavTab, string> = {
    home: '主页',
    'my-courses': '我的课程',
    market: '课程市场',
    mistakes: '错题本',
    vocab: '背单词',
  };

  const refreshCoreData = useCallback(async () => {
    const [coursesRes, dashRes, grammarDecksRes, articleStateRes, speakingChatStateRes] =
      await Promise.all([
        api.getCourses(),
        api.getDashboard(),
        api.getCustomGrammarDecks().catch(() => ({ decks: [], deckStates: {} })),
        api.getArticleCoursesState().catch(() => ({
          states: {},
          progressByCourse: {},
          customCourses: [],
        })),
        api.getSpeakingChatState().catch(() => ({
          states: {},
          activeAiLabel: '默认免费助教引擎',
          activeSttLabel: '浏览器免费语音识别',
          hasCloudStt: false,
        })),
      ]);
    setCourses(coursesRes.courses);
    setDashboard(dashRes);
    const nextDecks = grammarDecksRes.decks || [];
    const nextStates = grammarDecksRes.deckStates || {};
    setCustomGrammarDecks(nextDecks);
    setGrammarDeckStates(nextStates);
    setArticleCourseStates(articleStateRes.states || {});
    setArticleProgressMap(articleStateRes.progressByCourse || {});
    setCustomArticleCourses(articleStateRes.customCourses || []);
    setSpeakingChatStates(speakingChatStateRes.states || {});
    setSpeakingChatEngineInfo({
      activeAiLabel: speakingChatStateRes.activeAiLabel || '默认免费助教引擎',
      activeSttLabel: speakingChatStateRes.activeSttLabel || '浏览器免费语音识别',
      hasCloudStt: Boolean(speakingChatStateRes.hasCloudStt),
    });

    const merged = mergeGrammarDecksWithState(nextDecks, nextStates);
    if (merged.length > 0) {
      const progEntries = await Promise.all(
        merged.map(async (d) => {
          try {
            const p = await api.getGrammarProgress(d.id);
            return [d.id, p] as const;
          } catch {
            return null;
          }
        })
      );
      const nextProg: Record<string, GrammarProgressResponse> = {};
      for (const item of progEntries) {
        if (item) nextProg[item[0]] = item[1];
      }
      setGrammarProgressMap(nextProg);
    } else {
      setGrammarProgressMap({});
    }
  }, []);

  const bootstrap = useCallback(async () => {
    setBootLoading(true);
    setBootError(null);
    try {
      const boot = await api.getBootstrap();
      setSettings(boot.settings);
      syncSpeechSettings(boot.settings);
      soundEngine.preloadProfile(boot.settings.typingSfx);
      setAiPresets(boot.aiPresets);
      setCloudflareAiBound(boot.cloudflareAiBound);
      setLockedPasscode(false);
      await refreshCoreData();
    } catch (err) {
      const e = err as Error & { requirePasscode?: boolean; status?: number };
      if (e.requirePasscode || e.status === 401) {
        setLockedPasscode(true);
      } else {
        setBootError(e.message || '无法连接到后端服务，请检查网络或本地服务状态后重试');
      }
    } finally {
      setBootLoading(false);
    }
  }, [refreshCoreData]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeError('');
    try {
      await api.verifyPasscode(passcodeInput.trim());
      setStoredPasscode(passcodeInput.trim());
      await bootstrap();
    } catch {
      setPasscodeError('口令错误，请重试');
    }
  };

  const handleUpdateSettings = async (patch: Partial<AppSettingsData>) => {
    const res = await api.updateSettings(patch);
    setSettings(res.settings);
    syncSpeechSettings(res.settings);
    soundEngine.preloadProfile(res.settings.typingSfx);
  };

  const handleOpenCourse = async (courseId: string) => {
    setSelectedCourseId(courseId);
    setLoadingDetail(true);
    try {
      const detail = await api.getCourseDetail(courseId);
      setCourseDetail(detail);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleStartLesson = async (lessonId: string, startSentenceIndex?: number) => {
    const session = await api.getLessonPractice(lessonId);
    if (
      typeof startSentenceIndex === 'number' &&
      Number.isFinite(startSentenceIndex) &&
      session.sentences.length > 0
    ) {
      session.startIndex = Math.max(
        0,
        Math.min(session.sentences.length - 1, Math.floor(startSentenceIndex))
      );
    }
    setActivePractice({ session, isReview: false });
  };

  const handleStartMistakeReview = async (scope: 'mistakes' | 'favorites' | 'all' = 'mistakes') => {
    const session = await api.getMistakePractice(scope);
    if (session.sentences.length === 0) return;
    setActivePractice({ session, isReview: true });
  };

  const handleStartNextLesson = async (nextLessonId: string) => {
    await refreshCoreData();
    await handleStartLesson(nextLessonId, 0);
  };

  const handleExitPractice = async () => {
    setActivePractice(null);
    await refreshCoreData();
    if (selectedCourseId) {
      await handleOpenCourse(selectedCourseId);
    }
  };

  const handleJoinCourse = async (courseId: string) => {
    await api.joinCourse(courseId);
    await refreshCoreData();
  };

  const handleOpenCatalogItem = (item: UnifiedCatalogItem) => {
    setSelectedCourseId(null);
    setSelectedGrammarDeckId(null);
    setSelectedArticleCourseId(null);
    setSelectedSpeakingChatCourseId(null);
    if (item.kind === 'sentence') {
      void handleOpenCourse(item.id);
    } else if (item.kind === 'grammar') {
      setSelectedGrammarDeckId(item.id);
    } else if (item.kind === 'speaking-chat') {
      setSelectedSpeakingChatCourseId(item.id);
    } else {
      setSelectedArticleCourseId(item.id);
    }
  };

  const handleJoinCatalogItem = async (item: UnifiedCatalogItem) => {
    if (item.kind === 'sentence') {
      await handleJoinCourse(item.id);
    } else if (item.kind === 'grammar') {
      await api.joinGrammarDeck(item.id);
      await refreshCoreData();
    } else if (item.kind === 'speaking-chat') {
      await api.joinSpeakingChatCourse(item.id);
      await refreshCoreData();
    } else {
      await api.joinArticleCourse(item.id);
      await refreshCoreData();
    }
  };

  const handleRemoveCourse = async (courseId: string, isCustom: boolean) => {
    if (isCustom) {
      const c = courses.find((item) => item.id === courseId);
      setDeleteCourseTarget({ courseId, title: c?.title });
      return;
    }
    await api.unjoinCourse(courseId);
    setSelectedCourseId(null);
    setCourseDetail(null);
    await refreshCoreData();
  };

  const handleConfirmDeleteCourse = async () => {
    if (!deleteCourseTarget || deletingCourse) return;
    setDeletingCourse(true);
    try {
      await api.deleteCourse(deleteCourseTarget.courseId);
      setDeleteCourseTarget(null);
      setSelectedCourseId(null);
      setCourseDetail(null);
      await refreshCoreData();
    } finally {
      setDeletingCourse(false);
    }
  };

  if (bootLoading) {
    return (
      <div
        className={`flex h-dvh items-center justify-center bg-[#f1f4fd] text-slate-500 ${
          isDarkTheme ? 'app-shell-dark' : ''
        }`}
      >
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          正在初始化个人英语学习空间...
        </div>
      </div>
    );
  }

  if (bootError && !settings) {
    return (
      <div
        className={`flex h-dvh items-center justify-center bg-[#f1f4fd] p-4 ${
          isDarkTheme ? 'app-shell-dark' : ''
        }`}
      >
        <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-lg border border-slate-100 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">初始化加载失败</h1>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{bootError}</p>
          </div>
          <button
            type="button"
            onClick={() => void bootstrap()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 transition cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            重新加载
          </button>
        </div>
      </div>
    );
  }

  if (lockedPasscode) {
    return (
      <div
        className={`flex h-dvh items-center justify-center bg-[#f1f4fd] p-4 ${
          isDarkTheme ? 'app-shell-dark' : ''
        }`}
      >
        <form
          onSubmit={(e) => void handleUnlock(e)}
          className="w-full max-w-sm rounded-2xl bg-white p-7 shadow-lg border border-slate-100 text-center"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-extrabold text-slate-900">个人学习空间已加锁</h1>
          <p className="mt-1 text-xs text-slate-500">请输入你部署时设置的 ACCESS_PASSCODE 访问口令</p>
          <input
            type="password"
            value={passcodeInput}
            onChange={(e) => setPasscodeInput(e.target.value)}
            placeholder="输入访问口令"
            className="mt-5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
          />
          {passcodeError && <p className="mt-2 text-xs text-rose-500">{passcodeError}</p>}
          <button
            type="submit"
            className="mt-4 w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700 cursor-pointer"
          >
            解锁进入
          </button>
        </form>
      </div>
    );
  }

  // Decide active full-screen room or main dashboard shell, while mounting ONE single top-level SettingsModal!
  let activeView: React.ReactNode;

  if (activeVocabSession && settings) {
    activeView = (
      <Suspense fallback={<RoomFallback />}>
        <VocabLearnRoom
          plan={activeVocabSession.plan}
          bookFile={activeVocabSession.bookFile}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onOpenVoiceSettings={() => {
            setSettingsSubView('voice');
            setSettingsModalOpen(true);
          }}
          onExit={() => {
            setActiveVocabSession(null);
            void refreshCoreData();
          }}
        />
      </Suspense>
    );
  } else if (activeGrammarSession && settings) {
    const activeDeck = getGrammarDeckById(activeGrammarSession.deckId, effectiveGrammarDecks);
    activeView =
      activeDeck?.deckType === 'reading' ? (
        <Suspense fallback={<RoomFallback />}>
          <GrammarReadingRoom
            deckId={activeGrammarSession.deckId}
            customDecks={effectiveGrammarDecks}
            initialChapterId={activeGrammarSession.chapterId}
            initialMode={activeGrammarSession.initialMode}
            initialGroupIndex={activeGrammarSession.initialGroupIndex}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onOpenVoiceSettings={() => {
              setSettingsSubView('voice');
              setSettingsModalOpen(true);
            }}
            onProgressChanged={() => {
              void refreshCoreData();
            }}
            onExit={() => {
              setActiveGrammarSession(null);
              void refreshCoreData();
            }}
          />
        </Suspense>
      ) : (
        <Suspense fallback={<RoomFallback />}>
          <GrammarConfusionRoom
            deckId={activeGrammarSession.deckId}
            customDecks={effectiveGrammarDecks}
            initialChapterId={activeGrammarSession.chapterId}
            initialMode={activeGrammarSession.initialMode}
            initialGroupIndex={activeGrammarSession.initialGroupIndex}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onOpenVoiceSettings={() => {
              setSettingsSubView('voice');
              setSettingsModalOpen(true);
            }}
            onProgressChanged={() => {
              void refreshCoreData();
            }}
            onExit={() => {
              setActiveGrammarSession(null);
              void refreshCoreData();
            }}
          />
        </Suspense>
      );
  } else if (activeArticleSession && settings) {
    const activeArticleCourse = effectiveArticleCourses.find(
      (c) => c.id === activeArticleSession.courseId
    );
    activeView = activeArticleCourse ? (
      <Suspense fallback={<RoomFallback />}>
        <ArticleStudyRoom
          course={activeArticleCourse}
          extraArticles={articleCourseStates[activeArticleCourse.id]?.extraArticles}
          initialArticleIndex={activeArticleSession.articleIndex}
          initialMode={activeArticleSession.initialMode}
          initialProgress={articleProgressMap[activeArticleCourse.id]}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onOpenVoiceSettings={() => {
            setSettingsSubView('voice');
            setSettingsModalOpen(true);
          }}
          onProgressUpdated={refreshCoreData}
          onExit={() => {
            setActiveArticleSession(null);
            void refreshCoreData();
          }}
        />
      </Suspense>
    ) : null;
  } else if (activeSpeakingChatSession && settings) {
    const activeChatCourse = effectiveSpeakingChatCourses.find(
      (c) => c.id === activeSpeakingChatSession.courseId
    );
    activeView = activeChatCourse ? (
      <Suspense fallback={<RoomFallback />}>
        <SpeakingChatRoom
          course={activeChatCourse}
          extraChapters={speakingChatStates[activeChatCourse.id]?.extraChapters}
          initialChapterIndex={activeSpeakingChatSession.chapterIndex}
          settings={settings}
          initialAiLabel={speakingChatEngineInfo.activeAiLabel}
          initialSttLabel={speakingChatEngineInfo.activeSttLabel}
          initialHasCloudStt={speakingChatEngineInfo.hasCloudStt}
          onUpdateSettings={handleUpdateSettings}
          onOpenVoiceSettings={() => {
            setSettingsSubView('voice');
            setSettingsModalOpen(true);
          }}
          onSessionSaved={() => void refreshCoreData()}
          onOpenMistakeBook={() => {
            setActiveSpeakingChatSession(null);
            setSelectedSpeakingChatCourseId(null);
            setMistakeBookInitialTab('speaking-chat');
            setActiveTab('mistakes');
            void refreshCoreData();
          }}
          onExit={() => {
            setActiveSpeakingChatSession(null);
            void refreshCoreData();
          }}
        />
      </Suspense>
    ) : null;
  } else if (activePractice && settings) {
    activeView = (
      <Suspense fallback={<RoomFallback />}>
        <PracticeRoom
          key={activePractice.session.lesson.id}
          session={activePractice.session}
          settings={settings}
          isReviewSession={activePractice.isReview}
          settingsOpen={settingsModalOpen}
          onOpenSettings={() => {
            setSettingsSubView('grid');
            setSettingsModalOpen(true);
          }}
          onExit={() => void handleExitPractice()}
          onNextLesson={
            !activePractice.isReview
              ? (nextLessonId) => void handleStartNextLesson(nextLessonId)
              : undefined
          }
        />
      </Suspense>
    );
  } else {
    activeView = (
      <div
        className={`flex h-dvh w-full flex-col md:flex-row overflow-hidden bg-[#f1f4fd] ${
          isDarkTheme ? 'app-shell-dark' : ''
        }`}
      >
        {/* Mobile Top Navigation Bar (Phone + Tablet friendly for Cloudflare cross-device use!) */}
        <header className="flex md:hidden items-center justify-between border-b border-slate-200 bg-white px-4 py-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileNavOpen(true)}
              aria-label="打开菜单"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-base font-extrabold text-slate-900">
              {selectedCourseId
                ? '课程详情'
                : selectedGrammarDeckId
                  ? '专题详情'
                  : selectedArticleCourseId
                    ? '文章课程'
                    : selectedSpeakingChatCourseId
                      ? '口语对话'
                      : TAB_TITLES[activeTab]}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAiModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-600"
            >
              <Sparkles className="h-3.5 w-3.5" />
              导入/建课
            </button>
            <button
              onClick={() => {
                setSettingsSubView('grid');
                setSettingsModalOpen(true);
              }}
              aria-label="打开设置"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Left Sidebar (Desktop persistent + Mobile drawer) */}
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            setSelectedCourseId(null);
            setSelectedGrammarDeckId(null);
            setSelectedArticleCourseId(null);
            setSelectedSpeakingChatCourseId(null);
            if (tab !== 'mistakes') {
              setMistakeBookInitialTab('all');
            }
            if (tab === 'home' || tab === 'my-courses' || tab === 'market') {
              void refreshCoreData();
            }
          }}
          onOpenSettings={() => {
            setSettingsSubView('grid');
            setSettingsModalOpen(true);
          }}
          onOpenAICreator={() => setAiModalOpen(true)}
          mistakeCount={dashboard?.mistakes.active || 0}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        {/* Right Scrollable Main Area */}
        <main ref={mainScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-7">
          <div className="mx-auto max-w-[1280px]">
            {selectedCourseId ? (
              <Suspense fallback={<DetailFallback />}>
                <CourseDetailPage
                  detail={courseDetail}
                  loading={loadingDetail}
                  onBack={() => {
                    setSelectedCourseId(null);
                    setCourseDetail(null);
                  }}
                  onStartLesson={(lessonId, startSentenceIndex) =>
                    void handleStartLesson(lessonId, startSentenceIndex)
                  }
                  onRemoveCourse={handleRemoveCourse}
                  onRefreshDetail={async () => {
                    await Promise.all([refreshCoreData(), handleOpenCourse(selectedCourseId)]);
                  }}
                />
              </Suspense>
            ) : selectedGrammarDeckId ? (
              <Suspense fallback={<DetailFallback />}>
                <GrammarDetailPage
                  deckId={selectedGrammarDeckId}
                  allDecks={effectiveGrammarDecks}
                  onBack={() => setSelectedGrammarDeckId(null)}
                  onStartChapter={(chapterId, mode, startGroupIndex) =>
                    setActiveGrammarSession({
                      deckId: selectedGrammarDeckId,
                      chapterId,
                      initialMode: mode,
                      initialGroupIndex: startGroupIndex,
                    })
                  }
                  onToggleJoinDeck={async (deckId, currentlyJoined) => {
                    if (currentlyJoined) {
                      await api.unjoinGrammarDeck(deckId);
                    } else {
                      await api.joinGrammarDeck(deckId);
                    }
                    await refreshCoreData();
                  }}
                  onDeleteDeck={async (deckId) => {
                    await api.deleteCustomGrammarDeck(deckId);
                    setSelectedGrammarDeckId(null);
                    await refreshCoreData();
                  }}
                  onRefreshDecks={refreshCoreData}
                />
              </Suspense>
            ) : selectedArticleCourseId ? (
              (() => {
                const selectedArticleCourse = effectiveArticleCourses.find(
                  (c) => c.id === selectedArticleCourseId
                );
                if (!selectedArticleCourse) return null;
                return (
                  <Suspense fallback={<DetailFallback />}>
                    <ArticleDetailPage
                      course={selectedArticleCourse}
                      extraArticles={articleCourseStates[selectedArticleCourse.id]?.extraArticles}
                      progress={articleProgressMap[selectedArticleCourse.id]}
                      onBack={() => setSelectedArticleCourseId(null)}
                      onStartArticle={(articleIndex, initialMode) =>
                        setActiveArticleSession({
                          courseId: selectedArticleCourse.id,
                          articleIndex,
                          initialMode,
                        })
                      }
                      onToggleJoin={async (cid, currentlyJoined) => {
                        if (currentlyJoined) {
                          await api.unjoinArticleCourse(cid);
                        } else {
                          await api.joinArticleCourse(cid);
                        }
                        await refreshCoreData();
                      }}
                      onRefresh={refreshCoreData}
                      onDeleteCustom={
                        selectedArticleCourse.isCustom
                          ? async (cid) => {
                              await api.deleteCustomArticleCourse(cid);
                              setSelectedArticleCourseId(null);
                              await refreshCoreData();
                            }
                          : undefined
                      }
                    />
                  </Suspense>
                );
              })()
            ) : selectedSpeakingChatCourseId ? (
              (() => {
                const selectedChatCourse = effectiveSpeakingChatCourses.find(
                  (c) => c.id === selectedSpeakingChatCourseId
                );
                if (!selectedChatCourse) return null;
                return (
                  <Suspense fallback={<DetailFallback />}>
                    <SpeakingChatDetailPage
                      course={selectedChatCourse}
                      courseState={speakingChatStates[selectedChatCourse.id]}
                      onBack={() => setSelectedSpeakingChatCourseId(null)}
                      onStartChapter={(chapterIndex) =>
                        setActiveSpeakingChatSession({
                          courseId: selectedChatCourse.id,
                          chapterIndex,
                        })
                      }
                      onToggleJoin={async (cid, currentlyJoined) => {
                        if (currentlyJoined) {
                          await api.unjoinSpeakingChatCourse(cid);
                        } else {
                          await api.joinSpeakingChatCourse(cid);
                        }
                        await refreshCoreData();
                      }}
                      onRefresh={refreshCoreData}
                    />
                  </Suspense>
                );
              })()
            ) : activeTab === 'home' ? (
              <HomePage
                dashboard={dashboard}
                loading={bootLoading}
                onStartLesson={(lessonId) => void handleStartLesson(lessonId)}
                onOpenCourse={(cid) => void handleOpenCourse(cid)}
                onNavigate={(tab) => setActiveTab(tab)}
                onStartMistakeReview={() => void handleStartMistakeReview('mistakes')}
              />
            ) : activeTab === 'my-courses' ? (
              <MyCoursesPage
                items={unifiedCatalogItems}
                dashboard={dashboard}
                onStartLesson={(lessonId) => void handleStartLesson(lessonId)}
                onOpenItem={handleOpenCatalogItem}
                onOpenAICreator={() => setAiModalOpen(true)}
                onGoMarket={() => setActiveTab('market')}
              />
            ) : activeTab === 'market' ? (
              <CourseMarketPage
                items={unifiedCatalogItems}
                onJoinItem={handleJoinCatalogItem}
                onOpenItem={handleOpenCatalogItem}
                onOpenAICreator={() => setAiModalOpen(true)}
                onOpenGrammarCreator={() => setGrammarModalOpen(true)}
              />
            ) : activeTab === 'mistakes' ? (
              <MistakeBookPage
                accent={settings?.accent || 'us'}
                speed={settings?.ttsSpeed || 1.0}
                initialTab={mistakeBookInitialTab}
                onStartReview={(scope) => void handleStartMistakeReview(scope)}
                onOpenGrammarMistake={(deckId, chapterId) => {
                  setActiveGrammarSession({
                    deckId,
                    chapterId,
                    initialMode: 'learn',
                  });
                }}
                onGoVocabBook={() => {
                  setActiveTab('vocab');
                  setSelectedCourseId(null);
                  setSelectedGrammarDeckId(null);
                  setSelectedArticleCourseId(null);
                  setSelectedSpeakingChatCourseId(null);
                }}
                onDataChanged={() => void refreshCoreData()}
              />
            ) : activeTab === 'vocab' && settings ? (
              <VocabStudyPage
                settings={settings}
                onStartPlanSession={(plan, bookFile) => setActiveVocabSession({ plan, bookFile })}
                onDataChanged={() => void refreshCoreData()}
              />
            ) : (
              <HomePage
                dashboard={dashboard}
                loading={bootLoading}
                onStartLesson={(lessonId) => void handleStartLesson(lessonId)}
                onOpenCourse={(cid) => void handleOpenCourse(cid)}
                onNavigate={(tab) => setActiveTab(tab)}
                onStartMistakeReview={() => void handleStartMistakeReview('mistakes')}
              />
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <>
      {activeView}

      {/* Global TTS Status / Strict Error / Fallback Toast (visible across all Rooms & Dashboard) */}
      {ttsNotice && (
        <div className="fixed bottom-5 left-1/2 z-[90] w-[min(92vw,540px)] -translate-x-1/2 pointer-events-auto">
          <div
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-md ${
              ttsNotice.kind === 'error'
                ? 'border-rose-500/50 bg-[#1a0f18]/95 text-rose-100'
                : ttsNotice.kind === 'fallback'
                  ? 'border-amber-400/50 bg-[#1c160b]/95 text-amber-100'
                  : 'border-cyan-400/45 bg-[#0b162c]/95 text-cyan-100'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {ttsNotice.kind === 'loading' ? (
                <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
              ) : ttsNotice.kind === 'fallback' ? (
                <Volume2 className="h-4 w-4 text-amber-400" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-rose-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold">{ttsNotice.title}</div>
              <p className="mt-0.5 text-[11px] leading-relaxed opacity-85 break-words">
                {ttsNotice.detail}
              </p>
              {ttsNotice.openVoiceSettings && settings && (
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      dismissTtsStatusNotice(ttsNotice.id);
                      setSettingsSubView('voice');
                      setSettingsModalOpen(true);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      ttsNotice.kind === 'error'
                        ? 'bg-rose-500/25 text-rose-100 hover:bg-rose-500/35 border border-rose-400/40'
                        : 'bg-amber-500/25 text-amber-100 hover:bg-amber-500/35 border border-amber-400/40'
                    }`}
                  >
                    打开声源设置
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label="关闭提示"
              onClick={() => dismissTtsStatusNotice(ttsNotice.id)}
              className="shrink-0 rounded-lg p-1 opacity-70 hover:opacity-100 hover:bg-white/10 transition cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Single Top-Level Lazy Settings Modal shared across ALL rooms & dashboard */}
      {settings && settingsModalOpen && (
        <Suspense fallback={null}>
          <SettingsModal
            open={settingsModalOpen}
            settings={settings}
            aiPresets={aiPresets}
            cloudflareAiBound={cloudflareAiBound}
            onUpdate={handleUpdateSettings}
            onClose={() => setSettingsModalOpen(false)}
            initialSubView={settingsSubView}
            activeRoomLabel={
              activePractice
                ? 'PracticeRoom（练句房）'
                : activeVocabSession
                  ? 'VocabLearnRoom（背单词房）'
                  : activeArticleSession
                    ? 'ArticleStudyRoom（精听精读房）'
                    : activeSpeakingChatSession
                      ? 'SpeakingChatRoom（口语对话房）'
                      : activeGrammarSession
                        ? getGrammarDeckById(activeGrammarSession.deckId, effectiveGrammarDecks)
                            ?.deckType === 'reading'
                          ? 'GrammarReadingRoom（词典与攻略阅读房）'
                          : 'GrammarConfusionRoom（易混词填空房）'
                        : undefined
            }
          />
        </Suspense>
      )}

      {/* Non-Room Modals inherit unified dark/light shell theme */}
      <div className={isDarkTheme ? 'app-shell-dark' : ''}>
        {/* Lazy AI Course Creator Modal */}
        {settings && aiModalOpen && (
          <Suspense fallback={null}>
            <AICourseModal
              open={aiModalOpen}
              settings={settings}
              aiPresets={aiPresets}
              cloudflareAiBound={cloudflareAiBound}
              onUpdateSettings={handleUpdateSettings}
              onCreated={(courseId, lessonId) => {
                void refreshCoreData();
                void handleStartLesson(lessonId);
                void handleOpenCourse(courseId);
              }}
              onClose={() => setAiModalOpen(false)}
            />
          </Suspense>
        )}

        {/* Lazy AI Grammar / Word / Article Deck Creator Modal */}
        {grammarModalOpen && (
          <Suspense fallback={null}>
            <AIGrammarModal
              open={grammarModalOpen}
              onClose={() => setGrammarModalOpen(false)}
              onCreated={(deck) => {
                setGrammarModalOpen(false);
                void refreshCoreData();
                setSelectedGrammarDeckId(deck.id);
              }}
            />
          </Suspense>
        )}

        {/* Shared Delete Course Confirmation Dialog */}
        <ConfirmDialog
          open={Boolean(deleteCourseTarget)}
          title={`永久删除自建课程${deleteCourseTarget?.title ? `「${deleteCourseTarget.title}」` : ''}？`}
          description="删除后该自建课程下的所有章节、句子与练习进度将被永久清除，无法恢复。"
          confirmText="确认删除"
          busy={deletingCourse}
          onConfirm={() => void handleConfirmDeleteCourse()}
          onCancel={() => setDeleteCourseTarget(null)}
        />
      </div>
    </>
  );
};

export default App;
