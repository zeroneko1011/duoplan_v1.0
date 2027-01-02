import { useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  LogOut,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AuthErrorDetail } from '../hooks/useAuth';

type AuthScreenProps = {
  mode: 'unconfigured' | 'loading' | 'login' | 'unauthorized';
  user?: User | null;
  signingIn?: boolean;
  authError?: AuthErrorDetail | null;
  onSignIn?: () => void;
  onLogout?: () => void;
};

function AppIconBadge() {
  return (
    <img
      src="/pwa-192x192.png"
      alt="DuoPlan"
      className="w-16 h-16 mx-auto rounded-[20px] object-cover ring-1 ring-white/90 shadow-[0_10px_24px_-8px_rgba(30,58,76,0.22)] mb-5"
    />
  );
}

export function AuthScreen({
  mode,
  user,
  signingIn = false,
  authError,
  onSignIn,
  onLogout,
}: AuthScreenProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // クリップボード非対応時は手動選択に委ねる
    }
  };

  return (
    <div className="min-h-[82dvh] flex flex-col items-center justify-center">
      <div className="liquid-glass rounded-[32px] p-8 w-full text-center">
        {mode === 'loading' && (
          <div className="py-6 flex flex-col items-center gap-3">
            <AppIconBadge />
            <div className="flex items-center gap-2 text-xs font-medium text-[#5C7A8C]">
              <Loader2
                className="w-4 h-4 text-[#4AA3C2] animate-spin"
                strokeWidth={1.75}
              />
              <span>読み込み中</span>
            </div>
          </div>
        )}

        {mode === 'unconfigured' && (
          <div>
            <div className="liquid-surface w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-5 text-[#4AA3C2]">
              <Wrench className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <h1 className="text-lg font-semibold text-[#1E3A4C] mb-2">
              Firebase の設定が必要です
            </h1>
            <p className="text-xs text-[#5C7A8C] leading-relaxed mb-5">
              プロジェクト直下に{' '}
              <code className="px-1.5 py-0.5 rounded bg-white/70 text-[#1E3A4C]">
                .env.local
              </code>{' '}
              を作成し、環境変数を設定して再起動してください。
            </p>
            <div className="liquid-surface text-left rounded-2xl p-3.5 text-[11px] text-[#5C7A8C] space-y-1 font-mono">
              <p className="font-sans font-medium text-[#1E3A4C] mb-1">
                必須項目
              </p>
              <p>VITE_FIREBASE_API_KEY</p>
              <p>VITE_FIREBASE_AUTH_DOMAIN</p>
              <p>VITE_FIREBASE_PROJECT_ID</p>
              <p>VITE_FIREBASE_APP_ID</p>
              <p>VITE_ALLOWED_UIDS</p>
            </div>
          </div>
        )}

        {mode === 'login' && (
          <div>
            <AppIconBadge />
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#1E3A4C] mb-1.5">
              DuoPlan
            </h1>
            <p className="text-xs text-[#5C7A8C] mb-7">
              許可されたアカウントでログインしてください
            </p>

            {authError && (
              <div className="mb-4 rounded-2xl bg-rose-50/85 border border-rose-200/80 px-3.5 py-2.5 text-left">
                <p className="text-xs font-medium text-rose-800">
                  {authError.message}
                </p>
                {authError.code && (
                  <p className="mt-1 text-[10px] font-mono text-rose-700/80 break-all">
                    code: {authError.code}
                  </p>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="liquid-surface w-full py-3.5 px-4 rounded-2xl text-sm font-medium text-[#1E3A4C] hover:bg-white/85 active:scale-[0.985] disabled:opacity-55 transition flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.65z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.1-6.7-4.93H1.29v3.1A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.3 14.32A7.2 7.2 0 0 1 4.92 12c0-.8.14-1.58.38-2.32v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.42l4.01-3.1z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.58l4.01 3.1C6.24 6.85 8.88 4.75 12 4.75z"
                />
              </svg>
              <span>{signingIn ? 'ログイン中...' : 'Googleでログイン'}</span>
            </button>
          </div>
        )}

        {mode === 'unauthorized' && (
          <div>
            <div className="liquid-surface w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-5 text-rose-500">
              <ShieldAlert className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <h1 className="text-lg font-semibold text-[#1E3A4C] mb-1.5">
              アクセス権限がありません
            </h1>
            <p className="text-xs text-[#5C7A8C] leading-relaxed mb-5">
              このアプリは許可された2つのアカウント専用です。
              {user?.email && (
                <span className="block mt-1 text-[11px] text-[#7D99AA]">
                  {user.email}
                </span>
              )}
            </p>

            {user?.uid && (
              <div className="liquid-surface mb-5 rounded-2xl p-3.5 text-left">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] font-medium text-[#5C7A8C]">
                    UID
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium text-[#1E3A4C] cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check
                          className="w-3 h-3 text-[#4AA3C2]"
                          strokeWidth={1.75}
                        />
                        <span>コピー済み</span>
                      </>
                    ) : (
                      <>
                        <Copy
                          className="w-3 h-3 text-[#5C7A8C]"
                          strokeWidth={1.75}
                        />
                        <span>コピー</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs font-mono text-[#1E3A4C] break-all select-all">
                  {user.uid}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="liquid-btn-dark w-full py-3 rounded-2xl text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
              <span>ログアウト</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
