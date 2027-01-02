import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Download,
  FileText,
  ListChecks,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  ScanFace,
  Send,
  Settings2,
  Sun,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { LockScreen } from './components/LockScreen';
import { BottomTabBar } from './components/BottomTabBar';
import { BoardSkeleton } from './components/BoardSkeleton';
import { ProfileSection } from './components/ProfileSection';
import { AnniversaryCard } from './components/AnniversaryCard';
import { PillHomeCard } from './components/PillHomeCard';
import { MemorySpotlightCard } from './components/MemorySpotlightCard';
import { EventIcon, GeminiSparkIcon } from './components/BoardIcons';
import type { GeminiMessage } from './components/GeminiSheet';
import { useAuth } from './hooks/useAuth';
import { useBiometricLock } from './hooks/useBiometricLock';
import { useFirestoreBoard } from './hooks/useFirestoreBoard';
import { usePushNotifications } from './hooks/usePushNotifications';
import { useThemeMode, type ThemeMode } from './hooks/useThemeMode';
import { downloadBackupJson } from './lib/backupExport';
import { isFirebaseConfigured } from './lib/firebase';
import { buildGeminiBoardContext } from './lib/geminiContext';
import {
  parseTabKey,
  persistActiveTab,
  resolveInitialTab,
} from './lib/tabPersistence';
import type { TabKey } from './types/board';

const loadCalendarPage = () => import('./components/CalendarPage');
const loadWishListSection = () => import('./components/WishListSection');
const loadRouletteSection = () => import('./components/RouletteSection');
const loadMemoriesPage = () => import('./components/MemoriesPage');
const loadNotesPage = () => import('./components/NotesPage');
const loadGeminiSheet = () => import('./components/GeminiSheet');

function preloadTabChunk(tab: TabKey): void {
  switch (tab) {
    case 'calendar':
      void loadCalendarPage();
      break;
    case 'list':
      void loadWishListSection();
      void loadRouletteSection();
      break;
    case 'memories':
      void loadMemoriesPage();
      break;
    case 'notes':
      void loadNotesPage();
      break;
    default:
      break;
  }
}

// ホーム以外のタブでリロードした直後にチャンク取得を最優先で並列開始する
const INITIAL_TAB: TabKey = resolveInitialTab();
if (INITIAL_TAB !== 'home') {
  preloadTabChunk(INITIAL_TAB);
}

const CalendarPage = lazy(() =>
  loadCalendarPage().then((m) => ({ default: m.CalendarPage }))
);
const WishListSection = lazy(() =>
  loadWishListSection().then((m) => ({ default: m.WishListSection }))
);
const RouletteSection = lazy(() =>
  loadRouletteSection().then((m) => ({ default: m.RouletteSection }))
);
const MemoriesPage = lazy(() =>
  loadMemoriesPage().then((m) => ({ default: m.MemoriesPage }))
);
const NotesPage = lazy(() =>
  loadNotesPage().then((m) => ({ default: m.NotesPage }))
);
const GeminiSheet = lazy(() =>
  loadGeminiSheet().then((m) => ({ default: m.GeminiSheet }))
);

function getDaysDiff(dateStr: string): number | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatJapaneseDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  const dow = ['日', '月', '火', '水', '木', '金', '土'][dt.getDay()];
  return `${dt.getFullYear()}年${dt.getMonth() + 1}月${dt.getDate()}日（${dow}）`;
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>(INITIAL_TAB);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
  const [showGemini, setShowGemini] = useState(false);
  const [geminiMessages, setGeminiMessages] = useState<GeminiMessage[]>([]);
  const headerRef = useRef<HTMLElement | null>(null);

  const { mode: themeMode, setMode: setThemeMode } = useThemeMode();

  const {
    user,
    cachedSession,
    loading: authLoading,
    signingIn,
    authError,
    isAllowed,
    isOptimisticAllowed,
    signInWithGoogle,
    logout,
  } = useAuth();

  const {
    lockEnabled,
    isSupported: isLockSupported,
    isLocked,
    busy: lockBusy,
    feedback: lockFeedback,
    enableLock,
    disableLock,
    resetLockOnLogout,
    lockNow,
    unlock,
    clearFeedback,
  } = useBiometricLock();

  const canSync = isFirebaseConfigured && !authLoading && isAllowed;
  const canRenderApp =
    isFirebaseConfigured && (isAllowed || isOptimisticAllowed);
  const activeUserLike = user ?? (isOptimisticAllowed ? cachedSession : null);

  const {
    anniversary,
    pillTracker,
    expenseRecords,
    packingTemplates,
    events,
    items,
    profiles,
    memories,
    notes,
    myProfile,
    partnerProfile,
    loading: boardLoading,
    tabReady,
    hasCachedSnapshot,
    isSyncing,
    isSaving,
    toast,
    error: boardError,
    notifyToast,
    refreshNow,
    saveAnniversary,
    savePillConfig,
    savePillReminder,
    togglePillLog,
    savePeriodRecord,
    deletePeriodRecord,
    saveDailyHealthLog,
    updateRemainingSheets,
    addEvent,
    updateEvent,
    deleteEvent,
    saveMyProfile,
    updateMyStatus,
    setPartnerReaction,
    upsertMyPushSubscription,
    removeMyPushSubscription,
    addItem,
    updateItem,
    toggleItem,
    deleteItem,
    addMemory,
    updateMemory,
    deleteMemory,
    addNote,
    updateNote,
    toggleNotePin,
    deleteNote,
    addExpense,
    deleteExpense,
    settleAllExpenses,
    createPackingTemplate,
    renamePackingTemplate,
    deletePackingTemplate,
    addPackingItem,
    togglePackingItem,
    deletePackingItem,
    resetPackingChecks,
  } = useFirestoreBoard(canSync, user, activeTab, activeUserLike);

  const {
    supported: isPushSupported,
    needsHomeScreenInstall: pushNeedsHomeScreen,
    isSubscribedOnThisDevice: pushEnabledOnDevice,
    registeredDeviceCount: pushDeviceCount,
    busy: pushBusy,
    testing: pushTesting,
    feedback: pushFeedback,
    togglePush,
    sendTestNotification,
    clearFeedback: clearPushFeedback,
  } = usePushNotifications({
    user,
    myProfile,
    onUpsertSubscription: upsertMyPushSubscription,
    onRemoveSubscription: removeMyPushSubscription,
    onNotifyToast: notifyToast,
  });

  // ログイン済み表示中のみ URL ハッシュと sessionStorage を同期（認証リダイレクト中の URL を触らない）
  useEffect(() => {
    if (!canRenderApp) return;
    persistActiveTab(activeTab);
  }, [activeTab, canRenderApp]);

  useEffect(() => {
    const handleHashChange = () => {
      const fromHash = parseTabKey(window.location.hash);
      if (fromHash) {
        setActiveTab(fromHash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const nextUpcomingEvent = useMemo(() => {
    const upcoming = events
      .map((ev) => ({ event: ev, diffDays: getDaysDiff(ev.date) }))
      .filter((x) => x.diffDays === null || x.diffDays >= 0)
      .sort((a, b) => a.event.date.localeCompare(b.event.date));
    return upcoming[0] ?? null;
  }, [events]);

  const remainingWishCount = useMemo(
    () => items.filter((item) => !item.done).length,
    [items]
  );

  // Gemini シートを開いているときだけ文脈を構築し、通常操作・リロード時の計算コストを削減
  const geminiBoardContext = useMemo(
    () =>
      showGemini
        ? buildGeminiBoardContext({
            anniversary,
            events,
            items,
            notes,
            memories,
            pillTracker,
          })
        : '',
    [showGemini, anniversary, events, items, notes, memories, pillTracker]
  );

  const handleTabChange = (nextTab: TabKey) => {
    preloadTabChunk(nextTab);
    setActiveTab(nextTab);
    persistActiveTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleLockSetting = () => {
    if (!user) return;
    if (lockEnabled) {
      disableLock();
    } else {
      void enableLock(user.uid, user.email ?? user.displayName ?? 'DuoPlan');
    }
  };

  const handleTogglePanel = () => {
    clearFeedback();
    clearPushFeedback();
    setShowSettingsPanel((prev) => !prev);
  };

  const handleDownloadBackup = () => {
    downloadBackupJson({
      anniversary,
      pillTracker,
      expenseRecords,
      packingTemplates,
      events,
      items,
      profiles,
      memories,
      notes,
    });
    setShowSettingsPanel(false);
    notifyToast('バックアップを保存しました');
  };

  const handleLogoutFromLockScreen = () => {
    resetLockOnLogout();
    void logout();
  };

  const isMainAppVisible = canRenderApp && !isLocked;
  const isHeaderSyncing = authLoading || isSyncing;

  // 固定ヘッダーの実高さを ResizeObserver で計測し、--header-offset へ常時同期（ヘッダー裏隠れ防止）
  useEffect(() => {
    const root = document.documentElement;
    if (!isMainAppVisible) {
      root.style.removeProperty('--header-offset');
      return;
    }

    const headerEl = headerRef.current;
    if (!headerEl) return;

    const updateHeaderOffset = () => {
      const h = Math.ceil(headerEl.getBoundingClientRect().height);
      if (h > 0) {
        root.style.setProperty('--header-offset', `${h}px`);
      }
    };

    updateHeaderOffset();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateHeaderOffset);
      observer.observe(headerEl);
    }
    window.addEventListener('resize', updateHeaderOffset);
    window.addEventListener('orientationchange', updateHeaderOffset);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateHeaderOffset);
      window.removeEventListener('orientationchange', updateHeaderOffset);
    };
  }, [isMainAppVisible]);

  // 現在アクティブなタブを最優先し、非アクティブタブのチャンクはアイドル時に先読み
  useEffect(() => {
    if (!isMainAppVisible) return;
    preloadTabChunk(activeTab);

    const otherTabs: TabKey[] = (
      ['calendar', 'list', 'memories', 'notes'] as TabKey[]
    ).filter((t) => t !== activeTab);

    const win = window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number }
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const runPreload = () => {
      otherTabs.forEach(preloadTabChunk);
    };

    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(runPreload, { timeout: 1200 });
      return () => {
        if (typeof win.cancelIdleCallback === 'function') {
          win.cancelIdleCallback(idleId);
        }
      };
    }

    const timer = window.setTimeout(runPreload, 700);
    return () => window.clearTimeout(timer);
  }, [isMainAppVisible, activeTab]);

  const renderContent = () => {
    if (!isFirebaseConfigured) {
      return <AuthScreen mode="unconfigured" />;
    }
    // WebAuthn 生体認証ロックは楽観的表示より常に最優先（セキュリティ維持）
    if (isLocked && (canRenderApp || !authLoading)) {
      if (canRenderApp) {
        return (
          <LockScreen
            busy={lockBusy}
            feedback={lockFeedback}
            onUnlock={unlock}
            onLogoutReset={handleLogoutFromLockScreen}
          />
        );
      }
    }
    if (authLoading && !isOptimisticAllowed) {
      return <AuthScreen mode="loading" />;
    }
    if (!authLoading && !user) {
      return (
        <AuthScreen
          mode="login"
          signingIn={signingIn}
          authError={authError}
          onSignIn={signInWithGoogle}
        />
      );
    }
    if (!authLoading && user && !isAllowed) {
      return <AuthScreen mode="unauthorized" user={user} onLogout={logout} />;
    }
    if (isLocked) {
      return (
        <LockScreen
          busy={lockBusy}
          feedback={lockFeedback}
          onUnlock={unlock}
          onLogoutReset={handleLogoutFromLockScreen}
        />
      );
    }

    return (
      <div className="space-y-5">
        {/* Firestore エラーバナー */}
        {boardError && (
          <div className="rounded-2xl bg-rose-50/85 backdrop-blur-xl border border-rose-200/80 px-4 py-3 text-xs font-medium text-rose-800 flex items-start gap-2.5 shadow-sm">
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-rose-600"
              strokeWidth={1.75}
            />
            <p className="leading-relaxed">{boardError}</p>
          </div>
        )}

        {/* キャッシュが一切ない初回のみスケルトンを表示。リロード時は既存表示を維持 */}
        {!tabReady[activeTab] && !hasCachedSnapshot ? (
          <BoardSkeleton activeTab={activeTab} />
        ) : (
          <Suspense fallback={<BoardSkeleton activeTab={activeTab} />}>
        {/* タブ1: ホーム */}
        {activeTab === 'home' && (
          <div className="space-y-5">
            <ProfileSection
              myProfile={myProfile}
              partnerProfile={partnerProfile}
              googlePhotoUrl={activeUserLike?.photoURL ?? ''}
              onSave={saveMyProfile}
              onQuickStatus={updateMyStatus}
              onReactPartner={setPartnerReaction}
            />

            <AnniversaryCard
              anniversary={anniversary}
              onSave={saveAnniversary}
            />

            <PillHomeCard
              tracker={pillTracker}
              onToggleToday={togglePillLog}
              onOpenCalendar={() => handleTabChange('calendar')}
            />

            {/* 次の予定サマリー */}
            <section className="liquid-glass rounded-[28px] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar
                    className="w-4 h-4 text-[#4AA3C2]"
                    strokeWidth={1.75}
                  />
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
                    次の予定
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => handleTabChange('calendar')}
                  className="text-xs font-medium text-[#4AA3C2] inline-flex items-center gap-0.5 hover:opacity-80 cursor-pointer"
                >
                  <span>カレンダー</span>
                  <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>

              {nextUpcomingEvent ? (
                <button
                  type="button"
                  onClick={() => handleTabChange('calendar')}
                  className="liquid-surface w-full rounded-3xl p-4 text-left hover:bg-white/75 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#CFEBF8]/65 text-[#1E3A4C] text-xs font-medium">
                      <EventIcon
                        iconKey={nextUpcomingEvent.event.emoji}
                        className="w-3.5 h-3.5 text-[#377B96]"
                      />
                      <span>{nextUpcomingEvent.event.title}</span>
                    </span>
                    <span className="text-[11px] text-[#5C7A8C] tabular-nums">
                      {formatJapaneseDate(nextUpcomingEvent.event.date)}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-center gap-1.5 py-1.5">
                    {nextUpcomingEvent.diffDays === 0 ? (
                      <span className="px-3.5 py-1 rounded-full bg-[#4AA3C2] text-white text-sm font-medium">
                        当日
                      </span>
                    ) : (
                      <>
                        <span className="text-xs font-medium text-[#5C7A8C]">
                          あと
                        </span>
                        <span className="text-[54px] font-light tracking-[-0.04em] text-[#1E3A4C] tabular-nums leading-none">
                          {nextUpcomingEvent.diffDays ?? 0}
                        </span>
                        <span className="text-sm font-medium text-[#5C7A8C]">
                          日
                        </span>
                      </>
                    )}
                  </div>

                  {nextUpcomingEvent.event.memo && (
                    <p className="text-xs text-[#5C7A8C] text-center mt-1.5 line-clamp-2">
                      {nextUpcomingEvent.event.memo}
                    </p>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleTabChange('calendar')}
                  className="liquid-surface w-full rounded-3xl p-5 text-center text-xs text-[#5C7A8C] hover:bg-white/75 transition cursor-pointer"
                >
                  予定を追加する
                </button>
              )}
            </section>

            <MemorySpotlightCard
              memories={memories}
              onOpenMemories={() => handleTabChange('memories')}
            />

            {/* 他タブへのクイック導線 */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => handleTabChange('list')}
                className="liquid-glass rounded-[22px] p-3.5 text-left hover:bg-white/60 transition cursor-pointer"
              >
                <ListChecks
                  className="w-4 h-4 text-[#4AA3C2] mb-2"
                  strokeWidth={1.75}
                />
                <p className="text-[11px] text-[#5C7A8C]">リスト</p>
                <p className="text-[15px] font-medium text-[#1E3A4C] tabular-nums mt-0.5">
                  残り {remainingWishCount}件
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange('memories')}
                className="liquid-glass rounded-[22px] p-3.5 text-left hover:bg-white/60 transition cursor-pointer"
              >
                <BookOpen
                  className="w-4 h-4 text-[#4AA3C2] mb-2"
                  strokeWidth={1.75}
                />
                <p className="text-[11px] text-[#5C7A8C]">記録</p>
                <p className="text-[15px] font-medium text-[#1E3A4C] tabular-nums mt-0.5">
                  {memories.length}件
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange('notes')}
                className="liquid-glass rounded-[22px] p-3.5 text-left hover:bg-white/60 transition cursor-pointer"
              >
                <FileText
                  className="w-4 h-4 text-[#4AA3C2] mb-2"
                  strokeWidth={1.75}
                />
                <p className="text-[11px] text-[#5C7A8C]">ノート</p>
                <p className="text-[15px] font-medium text-[#1E3A4C] tabular-nums mt-0.5">
                  {notes.length}件
                </p>
              </button>
            </div>
          </div>
        )}

        {/* タブ2: 予定（月間カレンダー＋ピル・生理管理＋予定一覧） */}
        {activeTab === 'calendar' && (
          <CalendarPage
            events={events}
            anniversary={anniversary}
            pillTracker={pillTracker}
            onAdd={addEvent}
            onUpdate={updateEvent}
            onDelete={deleteEvent}
            onSavePillConfig={savePillConfig}
            onSavePillReminder={savePillReminder}
            onTogglePillLog={togglePillLog}
            onSavePeriodRecord={savePeriodRecord}
            onDeletePeriodRecord={deletePeriodRecord}
            onSaveDailyHealthLog={saveDailyHealthLog}
            onUpdateRemainingSheets={updateRemainingSheets}
          />
        )}

        {/* タブ3: リスト＆ルーレット */}
        {activeTab === 'list' && (
          <div className="space-y-5">
            <WishListSection
              items={items}
              onAdd={addItem}
              onUpdate={updateItem}
              onToggle={toggleItem}
              onDelete={deleteItem}
            />
            <RouletteSection items={items} />
          </div>
        )}

        {/* タブ4: 記録（デート記録・ミニ日記） */}
        {activeTab === 'memories' && (
          <MemoriesPage
            memories={memories}
            onAdd={addMemory}
            onUpdate={updateMemory}
            onDelete={deleteMemory}
          />
        )}

        {/* タブ5: ノート（共有ノート・立て替え精算・持ち物リスト） */}
        {activeTab === 'notes' && (
          <NotesPage
            notes={notes}
            expenseRecords={expenseRecords}
            packingTemplates={packingTemplates}
            myProfile={myProfile}
            partnerProfile={partnerProfile}
            onAdd={addNote}
            onUpdate={updateNote}
            onTogglePin={toggleNotePin}
            onDelete={deleteNote}
            onAddExpense={addExpense}
            onDeleteExpense={deleteExpense}
            onSettleAllExpenses={settleAllExpenses}
            onCreatePackingTemplate={createPackingTemplate}
            onRenamePackingTemplate={renamePackingTemplate}
            onDeletePackingTemplate={deletePackingTemplate}
            onAddPackingItem={addPackingItem}
            onTogglePackingItem={togglePackingItem}
            onDeletePackingItem={deletePackingItem}
            onResetPackingChecks={resetPackingChecks}
          />
        )}
          </Suspense>
        )}
      </div>
    );
  };

  return (
    <div className="relative min-h-screen w-full max-w-full overflow-x-clip">
      {/* Liquid Glass アンビエント・メッシュグラデーション背景（top: 0 でダイナミックアイランド裏まで全面表示） */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none overflow-hidden z-0 bg-gradient-to-b from-[#EAF6FF] via-[#F2FAFF] to-[#F4FBFF] dark:from-[#0A1520] dark:via-[#0D1C2B] dark:to-[#112233] transition-colors duration-300"
      >
        <div className="absolute -top-24 -left-24 w-[380px] h-[380px] rounded-full bg-[#CFEBF8]/85 dark:bg-[#235474]/30 blur-[96px]" />
        <div className="absolute top-[22%] -right-28 w-[340px] h-[340px] rounded-full bg-[#4AA3C2]/18 dark:bg-[#4AA3C2]/18 blur-[110px]" />
        <div className="absolute top-[58%] -left-24 w-[360px] h-[360px] rounded-full bg-[#CFEBF8]/75 dark:bg-[#1B425E]/28 blur-[104px]" />
        <div className="absolute -bottom-24 right-[-10%] w-[320px] h-[320px] rounded-full bg-[#4AA3C2]/14 dark:bg-[#3A8AA8]/16 blur-[100px]" />
      </div>

      {/* 固定ヘッダー */}
      {isMainAppVisible && (
        <header
          ref={headerRef}
          className="fixed top-0 inset-x-0 z-40 liquid-header w-full max-w-full"
        >
          <div className="max-w-md mx-auto flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setShowSettingsPanel(false);
                handleTabChange('home');
              }}
              className="flex items-center gap-2.5 min-w-0 shrink cursor-pointer"
            >
              <img
                src="/pwa-192x192.png"
                alt="DuoPlan"
                className="w-9 h-9 rounded-[11px] object-cover ring-1 ring-white/80 shadow-[0_4px_12px_-4px_rgba(30,58,76,0.22)] shrink-0"
              />
              <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-[#1E3A4C] whitespace-nowrap truncate">
                DuoPlan
              </h1>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowSettingsPanel(false);
                  setShowGemini(true);
                }}
                title="Gemini に相談"
                aria-label="Gemini に相談"
                className="liquid-pill p-2 rounded-full cursor-pointer shrink-0"
              >
                <GeminiSparkIcon className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                disabled={!canSync || isHeaderSyncing || isSaving}
                onClick={() => void refreshNow()}
                title="タップして最新データに同期"
                aria-label="最新データに同期"
                className={`liquid-sync-pill px-2.5 py-1.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default ${
                  isSaving ||
                  isHeaderSyncing ||
                  (boardLoading && !hasCachedSnapshot)
                    ? 'liquid-sync-pill-active'
                    : ''
                }`}
              >
                {isSaving ? (
                  <Loader2
                    className="w-3.5 h-3.5 text-[#4AA3C2] animate-spin shrink-0"
                    strokeWidth={1.75}
                  />
                ) : (
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-[#4AA3C2] shrink-0 ${
                      isHeaderSyncing || (boardLoading && !hasCachedSnapshot)
                        ? 'glacier-spin'
                        : ''
                    }`}
                    strokeWidth={1.75}
                  />
                )}
                <span>
                  {isSaving
                    ? '保存中'
                    : isHeaderSyncing
                      ? '同期中'
                      : boardLoading && !hasCachedSnapshot
                        ? '読込中'
                        : '同期済み'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleTogglePanel}
                title="設定（外観・ロック・バックアップ）"
                aria-label="設定を開く"
                aria-expanded={showSettingsPanel}
                className={`liquid-pill relative p-2 rounded-full cursor-pointer shrink-0 ${
                  showSettingsPanel || lockEnabled
                    ? 'text-[#4AA3C2] ring-1 ring-[#4AA3C2]/35'
                    : 'text-[#5C7A8C] hover:text-[#1E3A4C]'
                }`}
              >
                <Settings2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                {lockEnabled && (
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[#4AA3C2] absolute top-1 right-1"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={logout}
                title="ログアウト"
                aria-label="ログアウト"
                className="liquid-pill p-2 rounded-full text-[#5C7A8C] hover:text-[#1E3A4C] cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* 固定ヘッダー直下の設定パネル（外観モード・生体認証ロック・データバックアップ） */}
      {isMainAppVisible && showSettingsPanel && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setShowSettingsPanel(false)}
            className="fixed inset-0 z-30"
          />
          <div
            className="fixed inset-x-0 z-40 px-4 pointer-events-none"
            style={{ top: 'calc(var(--header-offset) + 0.5rem)' }}
          >
            <section className="liquid-glass liquid-sheet max-w-md mx-auto rounded-[24px] p-4 space-y-4 pointer-events-auto">
              {/* 外観テーマ切替 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12.5px] font-semibold text-[#1E3A4C]">
                    外観テーマ
                  </p>
                  <span className="text-[10.5px] text-[#5C7A8C]">
                    {themeMode === 'system'
                      ? 'システム連動'
                      : themeMode === 'dark'
                        ? 'ミッドナイト'
                        : 'ライト'}
                  </span>
                </div>
                <div className="liquid-segment p-1 rounded-full grid grid-cols-3 gap-0.5">
                  {(
                    [
                      { id: 'system', label: 'システム', Icon: Monitor },
                      { id: 'light', label: 'ライト', Icon: Sun },
                      { id: 'dark', label: 'ダーク', Icon: Moon },
                    ] as { id: ThemeMode; label: string; Icon: typeof Sun }[]
                  ).map(({ id, label, Icon }) => {
                    const active = themeMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setThemeMode(id)}
                        className={`py-1.5 px-2 rounded-full text-[11px] font-medium inline-flex items-center justify-center gap-1 transition cursor-pointer ${
                          active
                            ? 'liquid-segment-active'
                            : 'text-[#5C7A8C] hover:text-[#1E3A4C]'
                        }`}
                      >
                        <Icon
                          className={`w-3.5 h-3.5 ${
                            active ? 'text-[#4AA3C2]' : ''
                          }`}
                          strokeWidth={1.75}
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Web Push 通知設定 */}
              <div className="pt-3 border-t border-white/60 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="liquid-surface w-9 h-9 rounded-2xl flex items-center justify-center text-[#4AA3C2] shrink-0">
                      <Bell className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-[#1E3A4C]">
                        通知を受け取る（この端末）
                      </p>
                      <p className="text-[10.5px] text-[#5C7A8C] mt-0.5">
                        {pushNeedsHomeScreen
                          ? 'ホーム画面に追加してから設定してください'
                          : !isPushSupported
                            ? 'この環境は Web Push 通知に未対応です'
                            : pushEnabledOnDevice
                              ? `受信オン（登録端末 ${pushDeviceCount}台）`
                              : '予定リマインド・ピル定時通知を受け取ります'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={pushEnabledOnDevice}
                    aria-label="通知を受け取る（この端末）"
                    disabled={
                      pushBusy ||
                      !user ||
                      (!isPushSupported && !pushEnabledOnDevice)
                    }
                    onClick={togglePush}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      pushEnabledOnDevice ? 'bg-[#4AA3C2]' : 'bg-[#1E3A4C]/15'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition ${
                        pushEnabledOnDevice ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {(pushEnabledOnDevice || pushDeviceCount > 0) && user && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={pushTesting || pushBusy}
                      onClick={() => void sendTestNotification()}
                      className="liquid-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium text-[#1E3A4C] cursor-pointer disabled:opacity-50"
                    >
                      <Send
                        className="w-3 h-3 text-[#4AA3C2]"
                        strokeWidth={1.75}
                      />
                      <span>
                        {pushTesting ? '送信中...' : 'テスト通知を送る'}
                      </span>
                    </button>
                  </div>
                )}

                {pushFeedback && (
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-[11px] font-medium border ${
                      pushFeedback.type === 'error'
                        ? 'bg-rose-50/80 border-rose-200/80 text-rose-800'
                        : 'bg-white/60 border-white/80 text-[#3B6B80]'
                    }`}
                  >
                    {pushFeedback.text}
                  </div>
                )}
              </div>

              {/* Face ID / Touch ID ロック */}
              <div className="pt-3 border-t border-white/60 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="liquid-surface w-9 h-9 rounded-2xl flex items-center justify-center text-[#4AA3C2] shrink-0">
                      <ScanFace className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-[#1E3A4C]">
                        Face ID / Touch ID ロック
                      </p>
                      <p className="text-[10.5px] text-[#5C7A8C] mt-0.5">
                        {isLockSupported === false
                          ? 'この環境は生体認証に未対応です'
                          : '起動時とバックグラウンド復帰時に認証を要求'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={lockEnabled}
                    disabled={
                      lockBusy || (isLockSupported === false && !lockEnabled)
                    }
                    onClick={handleToggleLockSetting}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      lockEnabled ? 'bg-[#4AA3C2]' : 'bg-[#1E3A4C]/15'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition ${
                        lockEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {lockEnabled && isLockSupported && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSettingsPanel(false);
                        lockNow();
                      }}
                      className="liquid-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium text-[#1E3A4C] cursor-pointer"
                    >
                      <Lock
                        className="w-3 h-3 text-[#4AA3C2]"
                        strokeWidth={1.75}
                      />
                      <span>今すぐロック</span>
                    </button>
                  </div>
                )}

                {lockFeedback && (
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-[11px] font-medium border ${
                      lockFeedback.type === 'error'
                        ? 'bg-rose-50/80 border-rose-200/80 text-rose-800'
                        : 'bg-white/60 border-white/80 text-[#3B6B80]'
                    }`}
                  >
                    {lockFeedback.text}
                  </div>
                )}
              </div>

              {/* データバックアップ（JSON） */}
              <div className="pt-3 border-t border-white/60 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12.5px] font-semibold text-[#1E3A4C]">
                    データ管理
                  </p>
                  <span className="text-[10.5px] text-[#5C7A8C] tabular-nums">
                    予定 {events.length} · 記録 {memories.length} · ノート{' '}
                    {notes.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="liquid-pill w-full py-2.5 px-3.5 rounded-2xl text-xs font-medium text-[#1E3A4C] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download
                    className="w-3.5 h-3.5 text-[#4AA3C2]"
                    strokeWidth={1.75}
                  />
                  <span>データをバックアップ（JSON）</span>
                </button>
              </div>
            </section>
          </div>
        </>
      )}

      <main
        className={`relative z-10 w-full max-w-md mx-auto overflow-x-clip ${
          isMainAppVisible ? 'safe-area-main-fixed' : 'safe-area-main'
        }`}
      >
        {renderContent()}
      </main>

      {/* 固定ヘッダー直下のフローティング保存完了トースト */}
      {isMainAppVisible && toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="toast-in fixed left-1/2 z-50 pointer-events-none"
          style={{ top: 'calc(var(--header-offset) + 0.5rem)' }}
        >
          <div className="liquid-tabbar rounded-full px-3.5 py-2 flex items-center gap-2 text-xs font-medium text-[#1E3A4C] whitespace-nowrap">
            <Check className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={2.2} />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {isMainAppVisible && (
        <BottomTabBar activeTab={activeTab} onChange={handleTabChange} />
      )}

      {isMainAppVisible && user && showGemini && (
        <Suspense fallback={null}>
          <GeminiSheet
            open={showGemini}
            user={user}
            boardContext={geminiBoardContext}
            messages={geminiMessages}
            onMessagesChange={setGeminiMessages}
            onAddEvent={addEvent}
            onAddItem={addItem}
            onAddNote={addNote}
            onClose={() => setShowGemini(false)}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
