import { useState } from 'react';
import {
  AlertCircle,
  Cloud,
  Lock,
  LockOpen,
  LogOut,
  ScanFace,
  Snowflake,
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
      <div className="space-y-6">
        {/* ヘッダー */}
        <header className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* グレイシア風ロゴ（ひし形＋結晶） */}
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#B8E3F5] to-[#7CC9E8] flex items-center justify-center shadow-sm border border-white shrink-0">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path
                  d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"
                  fill="rgba(255,255,255,0.35)"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-extrabold tracking-tight text-[#2C4966] leading-tight">
                DuoPlan
              </h1>
              <p className="text-[11px] font-medium text-[#6B8AA6] truncate">
                ふたりだけのちいさなボード ❄️
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-2.5 py-1.5 rounded-full bg-white/80 border border-[#CBEAF8] text-[11px] font-bold text-[#5A85A8] flex items-center gap-1.5 shadow-sm">
              {boardLoading ? (
                <Snowflake className="w-3.5 h-3.5 text-[#7CC9E8] animate-spin" />
              ) : (
                <Cloud className="w-3.5 h-3.5 text-[#7CC9E8]" />
              )}
              <span>{boardLoading ? '読込中' : '同期中'}</span>
            </span>

            <button
              type="button"
              onClick={handleTogglePanel}
              title="Face ID / Touch ID ロック設定"
              aria-label="Face ID / Touch ID ロック設定"
              className={`p-2 rounded-full border transition shadow-sm cursor-pointer ${
                showLockPanel || lockEnabled
                  ? 'bg-[#EAF6FF] border-[#7CC9E8] text-[#4C87B0]'
                  : 'bg-white/80 border-[#CBEAF8] text-[#6B8AA6] hover:text-[#2C4966] hover:bg-white'
              }`}
            >
              {lockEnabled ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <LockOpen className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              title="ログアウト"
              aria-label="ログアウト"
              className="p-2 rounded-full bg-white/80 border border-[#CBEAF8] text-[#6B8AA6] hover:text-[#2C4966] hover:bg-white transition shadow-sm cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* 生体認証ロック設定パネル（開閉式） */}
        {showLockPanel && (
          <section className="ice-card rounded-[24px] p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#EAF6FF] flex items-center justify-center text-[#5AA8D4] shrink-0">
                  <ScanFace className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#2C4966]">
                    Face ID / Touch ID ロック
                  </p>
                  <p className="text-[11px] font-medium text-[#6B8AA6]">
                    {isLockSupported === false
                      ? 'この端末は未対応のため自動スキップされます'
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
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  lockEnabled ? 'bg-[#7CC9E8]' : 'bg-[#D3E7F2]'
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EAF6FF] hover:bg-[#DCF1FC] text-[11px] font-bold text-[#4C87B0] transition cursor-pointer"
                >
                  <Lock className="w-3 h-3" />
                  <span>今すぐロックして試す</span>
                </button>
              </div>
            )}

            {lockFeedback && (
              <div
                className={`rounded-2xl px-3 py-2 text-[11px] font-bold border ${
                  lockFeedback.type === 'error'
                    ? 'bg-[#FFF3F6] border-[#FAD4DE] text-[#B84A66]'
                    : 'bg-[#F2FAFF] border-[#D8EEF9] text-[#4C87B0]'
                }`}
              >
                {lockFeedback.text}
              </div>
            )}
          </section>
        )}

        {/* Firestore エラーバナー */}
        {boardError && (
          <div className="rounded-2xl bg-[#FFF3F6] border border-[#FAD4DE] px-4 py-3 text-xs font-bold text-[#B84A66] flex items-start gap-2 shadow-sm">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{boardError}</p>
          </div>
        )}

        {/* ふたりのプロフィール＆ステータス */}
        <ProfileSection
          myProfile={myProfile}
          partnerProfile={partnerProfile}
          googlePhotoUrl={user.photoURL ?? ''}
          onSave={saveMyProfile}
        />

        {/* セクション1: ふたりの予定（複数カウントダウン） */}
        <CountdownSection
          events={events}
          onAdd={addEvent}
          onUpdate={updateEvent}
          onDelete={deleteEvent}
        />

        {/* セクション2: ふたりの「やりたいこと・欲しいもの」リスト */}
        <WishListSection
          items={items}
          onAdd={addItem}
          onToggle={toggleItem}
          onDelete={deleteItem}
        />

        {/* セクション3: 即決ルーレット */}
        <RouletteSection items={items} />
      </div>
    );
  };

  return (
    <div className="relative min-h-screen">
      {/* 背景の装飾（雪の結晶モチーフ） */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none"
      >
        <div className="absolute top-12 -left-6 text-[#CBEAF8] text-7xl opacity-60 snow-float">
          ❄
        </div>
        <div
          className="absolute top-52 -right-4 text-[#B8E3F5] text-6xl opacity-50 snow-float"
          style={{ animationDelay: '1.2s' }}
        >
          ✦
        </div>
        <div
          className="absolute bottom-24 left-6 text-[#CBEAF8] text-5xl opacity-50 snow-float"
          style={{ animationDelay: '2.3s' }}
        >
          ❄
        </div>
      </div>

      <main className="relative z-10 max-w-md mx-auto px-4 py-6 pb-16">
        {renderContent()}
      </main>
    </div>
  );
}

export default App;
