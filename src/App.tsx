import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Lock, Menu, Settings, Sparkles } from 'lucide-react';
import { AICourseModal } from './components/AICourseModal';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { api, setStoredPasscode } from './lib/api';
import { soundEngine } from './lib/sound';
import { syncSpeechSettings } from './lib/speech';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { CourseMarketPage } from './pages/CourseMarketPage';
import { GrammarConfusionRoom } from './pages/GrammarConfusionRoom';
import { GrammarDetailPage } from './pages/GrammarDetailPage';
import { GrammarPage } from './pages/GrammarPage';
import { GrammarReadingRoom } from './pages/GrammarReadingRoom';
import {
  getGrammarDeckById,
  mergeGrammarDecksWithState,
  type GrammarDeckMeta,
  type GrammarDeckStateItem,
} from './data/grammarConfusionData';
import { HomePage } from './pages/HomePage';
import { MistakeBookPage } from './pages/MistakeBookPage';
import { MyCoursesPage } from './pages/MyCoursesPage';
import { PracticeRoom } from './pages/PracticeRoom';
import { VocabLearnRoom } from './pages/VocabLearnRoom';
import { VocabStudyPage } from './pages/VocabStudyPage';
import type {
  AIProviderPreset,
  AppSettingsData,
  CourseDetailResponse,
  CourseSummary,
  DashboardData,
  GrammarProgressResponse,
  NavTab,
  PracticeSessionResponse,
  VocabPlanSummary,
} from './types';

export const App: React.FC = () => {
  const [bootLoading, setBootLoading] = useState(true);
  const [lockedPasscode, setLockedPasscode] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState('');

  const [settings, setSettings] = useState<AppSettingsData | null>(null);
  const [aiPresets, setAiPresets] = useState<AIProviderPreset[]>([]);
  const [cloudflareAiBound, setCloudflareAiBound] = useState(false);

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

  const effectiveGrammarDecks = useMemo(
    () => mergeGrammarDecksWithState(customGrammarDecks, grammarDeckStates),
    [customGrammarDecks, grammarDeckStates]
  );

  const joinedGrammarDecks = useMemo(
    () => effectiveGrammarDecks.filter((d) => d.isJoined),
    [effectiveGrammarDecks]
  );

  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsSubView, setSettingsSubView] = useState<'grid' | 'voice'>('grid');
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const TAB_TITLES: Record<NavTab, string> = {
    home: '主页',
    'my-courses': '我的课程',
    market: '课程市场',
    mistakes: '错题本',
    vocab: '背单词',
    grammar: '语法',
    dictionary: '主页',
  };

  const refreshCoreData = useCallback(async () => {
    const [coursesRes, dashRes, grammarDecksRes] = await Promise.all([
      api.getCourses(),
      api.getDashboard(),
      api.getCustomGrammarDecks().catch(() => ({ decks: [], deckStates: {} })),
    ]);
    setCourses(coursesRes.courses);
    setDashboard(dashRes);
    const nextDecks = grammarDecksRes.decks || [];
    const nextStates = grammarDecksRes.deckStates || {};
    setCustomGrammarDecks(nextDecks);
    setGrammarDeckStates(nextStates);

    const merged = mergeGrammarDecksWithState(nextDecks, nextStates);
    const joined = merged.filter((d) => d.isJoined);
    if (joined.length > 0) {
      const progEntries = await Promise.all(
        joined.map(async (d) => {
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

  const handleRemoveCourse = async (courseId: string, isCustom: boolean) => {
    if (isCustom) {
      if (!window.confirm('确认永久删除该自建课程及其进度吗？')) return;
      await api.deleteCourse(courseId);
    } else {
      await api.unjoinCourse(courseId);
    }
    setSelectedCourseId(null);
    setCourseDetail(null);
    await refreshCoreData();
  };

  if (bootLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f1f4fd] text-slate-500">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          正在初始化个人英语学习空间...
        </div>
      </div>
    );
  }

  if (lockedPasscode) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f1f4fd] p-4">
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

  // Full-screen Immersive Dark Vocab Study Room (1:1 /User/VocabLearn)
  if (activeVocabSession && settings) {
    return (
      <>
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
        <SettingsModal
          open={settingsModalOpen}
          settings={settings}
          aiPresets={aiPresets}
          cloudflareAiBound={cloudflareAiBound}
          onUpdate={handleUpdateSettings}
          onClose={() => setSettingsModalOpen(false)}
          initialSubView={settingsSubView}
        />
      </>
    );
  }

  // Full-screen Immersive Grammar Room (Confusion Learn/Read OR Reading Guide)
  if (activeGrammarSession && settings) {
    const activeDeck = getGrammarDeckById(activeGrammarSession.deckId, effectiveGrammarDecks);
    if (activeDeck?.deckType === 'reading') {
      return (
        <GrammarReadingRoom
          deckId={activeGrammarSession.deckId}
          customDecks={effectiveGrammarDecks}
          initialChapterId={activeGrammarSession.chapterId}
          initialMode={activeGrammarSession.initialMode}
          initialGroupIndex={activeGrammarSession.initialGroupIndex}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onProgressChanged={() => {
            void refreshCoreData();
          }}
          onExit={() => {
            setActiveGrammarSession(null);
            void refreshCoreData();
          }}
        />
      );
    }

    return (
      <>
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
        <SettingsModal
          open={settingsModalOpen}
          settings={settings}
          aiPresets={aiPresets}
          cloudflareAiBound={cloudflareAiBound}
          onUpdate={handleUpdateSettings}
          onClose={() => setSettingsModalOpen(false)}
          initialSubView={settingsSubView}
        />
      </>
    );
  }

  // Full-screen Immersive Dark Practice Room
  if (activePractice && settings) {
    return (
      <PracticeRoom
        key={activePractice.session.lesson.id}
        session={activePractice.session}
        settings={settings}
        aiPresets={aiPresets}
        cloudflareAiBound={cloudflareAiBound}
        isReviewSession={activePractice.isReview}
        onUpdateSettings={handleUpdateSettings}
        onExit={() => void handleExitPractice()}
        onNextLesson={
          !activePractice.isReview
            ? (nextLessonId) => void handleStartNextLesson(nextLessonId)
            : undefined
        }
      />
    );
  }

  return (
    <div className="flex h-screen w-full flex-col md:flex-row overflow-hidden bg-[#f1f4fd]">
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
                ? '语法专题'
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
            onClick={() => setSettingsModalOpen(true)}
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
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-7">
        <div className="mx-auto max-w-[1280px]">
          {selectedCourseId ? (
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
          ) : selectedGrammarDeckId ? (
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
              courses={courses}
              joinedGrammarDecks={joinedGrammarDecks}
              grammarProgressMap={grammarProgressMap}
              dashboard={dashboard}
              onStartLesson={(lessonId) => void handleStartLesson(lessonId)}
              onOpenCourse={(cid) => void handleOpenCourse(cid)}
              onOpenGrammarDeck={(deckId) => setSelectedGrammarDeckId(deckId)}
              onOpenAICreator={() => setAiModalOpen(true)}
              onGoMarket={() => setActiveTab('market')}
            />
          ) : activeTab === 'market' ? (
            <CourseMarketPage
              courses={courses}
              onJoinCourse={handleJoinCourse}
              onOpenCourse={(cid) => void handleOpenCourse(cid)}
              onOpenAICreator={() => setAiModalOpen(true)}
            />
          ) : activeTab === 'mistakes' ? (
            <MistakeBookPage
              accent={settings?.accent || 'us'}
              speed={settings?.ttsSpeed || 1.0}
              onStartReview={(scope) => void handleStartMistakeReview(scope)}
              onDataChanged={() => void refreshCoreData()}
            />
          ) : activeTab === 'vocab' && settings ? (
            <VocabStudyPage
              settings={settings}
              onStartPlanSession={(plan, bookFile) => setActiveVocabSession({ plan, bookFile })}
              onDataChanged={() => void refreshCoreData()}
            />
          ) : activeTab === 'grammar' ? (
            <GrammarPage
              decks={effectiveGrammarDecks}
              onOpenDeck={(deckId) => setSelectedGrammarDeckId(deckId)}
              onJoinDeck={async (deckId) => {
                await api.joinGrammarDeck(deckId);
                await refreshCoreData();
              }}
              onDeckCreated={(deck) => {
                void refreshCoreData();
                setSelectedGrammarDeckId(deck.id);
              }}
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

      {/* Global Settings Modal */}
      {settings && (
        <SettingsModal
          open={settingsModalOpen}
          settings={settings}
          aiPresets={aiPresets}
          cloudflareAiBound={cloudflareAiBound}
          onUpdate={handleUpdateSettings}
          onClose={() => setSettingsModalOpen(false)}
          initialSubView={settingsSubView}
        />
      )}

      {/* AI Course Creator Modal */}
      {settings && (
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
      )}
    </div>
  );
};

export default App;
