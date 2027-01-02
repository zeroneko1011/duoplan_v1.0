import { useState } from 'react';
import {
  AlertCircle,
  Cloud,
  Loader2,
  Lock,
  LockOpen,
  LogOut,
  ScanFace,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { LockScreen } from './components/LockScreen';
import { ProfileSection } from './components/ProfileSection';
import { CountdownSection } from './components/CountdownSection';
import { WishListSection } from './components/WishListSection';
import { RouletteSection } from './components/RouletteSection';
import { useAuth } from './hooks/useAuth';
import { useBiometricLock } from './hooks/useBiometricLock';
import { useFirestoreBoard } from './hooks/useFirestoreBoard';
import { isFirebaseConfigured } from './lib/firebase';

export function App() {
  const [showLockPanel, setShowLockPanel] = useState(false);

  const {
    user,
    loading: authLoading,
    signingIn,
    authError,
    isAllowed,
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
    lockNow,
    unlock,
    skipLock,
    clearFeedback,
  } = useBiometricLock();

  const canSync = isFirebaseConfigured && !authLoading && isAllowed;

  const {
    events,
    items,
    myProfile,
    partnerProfile,
    loading: boardLoading,
    error: boardError,
    addEvent,
    updateEvent,
    deleteEvent,
    saveMyProfile,
    addItem,
    updateItem,
    toggleItem,
    deleteItem,
  } = useFirestoreBoard(canSync, user);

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
    setShowLockPanel((prev) => !prev);
  };

  const renderContent = () => {
    if (!isFirebaseConfigured) {
      return <AuthScreen mode="unconfigured" />;
    }
    if (authLoading) {
      return <AuthScreen mode="loading" />;
    }
    if (!user) {
      return (
        <AuthScreen
          mode="login"
          signingIn={signingIn}
          authError={authError}
          onSignIn={signInWithGoogle}
        />
      );
    }
    if (!isAllowed) {
      return <AuthScreen mode="unauthorized" user={user} onLogout={logout} />;
    }
    if (isLocked) {
      return (
        <LockScreen
          busy={lockBusy}
          feedback={lockFeedback}
          onUnlock={unlock}
          onSkip={skipLock}
          onDisableLock={disableLock}
        />
      );
    }

    return (
      <div className="space-y-5">
        {/* ヘッダー */}
        <header className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="DuoPlan"
              className="w-9 h-9 rounded-[11px] object-cover ring-1 ring-white/80 shadow-[0_4px_12px_-4px_rgba(30,58,76,0.22)] shrink-0"
            />
            <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-[#1E3A4C]">
              DuoPlan
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="liquid-pill px-2.5 py-1.5 rounded-full text-[11px] font-medium text-[#5C7A8C] flex items-center gap-1.5">
              {boardLoading ? (
                <Loader2
                  className="w-3.5 h-3.5 text-[#4AA3C2] animate-spin"
                  strokeWidth={1.75}
                />
              ) : (
                <Cloud
                  className="w-3.5 h-3.5 text-[#4AA3C2]"
                  strokeWidth={1.75}
                />
              )}
              <span>{boardLoading ? '読込中' : '同期中'}</span>
            </span>

            <button
              type="button"
              onClick={handleTogglePanel}
              title="生体認証ロック設定"
              aria-label="生体認証ロック設定"
              className={`liquid-pill p-2 rounded-full cursor-pointer ${
                showLockPanel || lockEnabled
                  ? 'text-[#4AA3C2] ring-1 ring-[#4AA3C2]/35'
                  : 'text-[#5C7A8C] hover:text-[#1E3A4C]'
              }`}
            >
              {lockEnabled ? (
                <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
              ) : (
                <LockOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              title="ログアウト"
              aria-label="ログアウト"
              className="liquid-pill p-2 rounded-full text-[#5C7A8C] hover:text-[#1E3A4C] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </header>

        {/* 生体認証ロック設定パネル */}
        {showLockPanel && (
          <section className="liquid-glass rounded-[24px] p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="liquid-surface w-9 h-9 rounded-2xl flex items-center justify-center text-[#4AA3C2] shrink-0">
                  <ScanFace className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#1E3A4C]">
                    Face ID / Touch ID ロック
                  </p>
                  <p className="text-[11px] text-[#5C7A8C] mt-0.5">
                    {isLockSupported === false
                      ? 'この環境では未対応のため自動的にスキップされます'
                      : '起動時に生体認証でロック解除します（この端末のみ）'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={lockEnabled}
                disabled={lockBusy || (isLockSupported === false && !lockEnabled)}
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
                    setShowLockPanel(false);
                    lockNow();
                  }}
                  className="liquid-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium text-[#1E3A4C] cursor-pointer"
                >
                  <Lock className="w-3 h-3 text-[#4AA3C2]" strokeWidth={1.75} />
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
          </section>
        )}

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

        {/* プロフィール＆ステータス */}
        <ProfileSection
          myProfile={myProfile}
          partnerProfile={partnerProfile}
          googlePhotoUrl={user.photoURL ?? ''}
          onSave={saveMyProfile}
        />

        {/* 予定カウントダウン */}
        <CountdownSection
          events={events}
          onAdd={addEvent}
          onUpdate={updateEvent}
          onDelete={deleteEvent}
        />

        {/* リスト */}
        <WishListSection
          items={items}
          onAdd={addItem}
          onUpdate={updateItem}
          onToggle={toggleItem}
          onDelete={deleteItem}
        />

        {/* ルーレット */}
        <RouletteSection items={items} />
      </div>
    );
  };

  return (
    <div className="relative min-h-screen overflow-x-clip">
      {/* Liquid Glass アンビエント・メッシュグラデーション背景 */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none overflow-hidden z-0 bg-[#F4FBFF]"
      >
        <div className="absolute -top-24 -left-24 w-[380px] h-[380px] rounded-full bg-[#CFEBF8]/85 blur-[96px]" />
        <div className="absolute top-[22%] -right-28 w-[340px] h-[340px] rounded-full bg-[#4AA3C2]/18 blur-[110px]" />
        <div className="absolute top-[58%] -left-24 w-[360px] h-[360px] rounded-full bg-[#CFEBF8]/75 blur-[104px]" />
        <div className="absolute -bottom-24 right-[-10%] w-[320px] h-[320px] rounded-full bg-[#4AA3C2]/14 blur-[100px]" />
      </div>

      <main className="relative z-10 max-w-md mx-auto safe-area-main">
        {renderContent()}
      </main>
    </div>
  );
}

export default App;
