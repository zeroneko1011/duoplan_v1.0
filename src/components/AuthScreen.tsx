import { useState } from 'react';
import { Check, Copy, LogOut, ShieldAlert, Snowflake, Wrench } from 'lucide-react';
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

function CrystalBadge() {
  return (
    <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-[#B8E3F5] to-[#7CC9E8] flex items-center justify-center shadow-md border-2 border-white mb-4">
      <svg
        width="34"
        height="34"
        viewBox="0 0 24 24"
        fill="none"
        stroke="white"
        strokeWidth="2"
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
    <div className="min-h-[85vh] flex flex-col items-center justify-center">
      <div className="ice-card rounded-[32px] p-8 w-full text-center">
        {mode === 'loading' && (
          <div className="py-6 flex flex-col items-center gap-3">
            <CrystalBadge />
            <div className="flex items-center gap-2 text-sm font-bold text-[#6B8AA6]">
              <Snowflake className="w-4 h-4 text-[#7CC9E8] animate-spin" />
              <span>読み込み中...</span>
            </div>
          </div>
        )}

        {mode === 'unconfigured' && (
          <div>
            <div className="w-16 h-16 mx-auto rounded-3xl bg-[#EAF6FF] border-2 border-white flex items-center justify-center shadow-sm mb-4">
              <Wrench className="w-7 h-7 text-[#5AA8D4]" />
            </div>
            <h1 className="text-xl font-extrabold text-[#2C4966] mb-2">
              Firebase の設定が必要です
            </h1>
            <p className="text-xs font-medium text-[#6B8AA6] leading-relaxed mb-5">
              プロジェクト直下に <code className="px-1.5 py-0.5 rounded bg-[#EAF6FF] text-[#2C4966]">.env.local</code> を作成し、
              <code className="px-1.5 py-0.5 rounded bg-[#EAF6FF] text-[#2C4966]">.env.example</code> の項目（Firebase設定と2人のUID）を入力して開発サーバーを再起動してください。
            </p>
            <div className="text-left bg-[#F4FAFF] border border-[#D8EEF9] rounded-2xl p-3.5 text-[11px] font-medium text-[#4C6E8A] space-y-1">
              <p className="font-bold text-[#2C4966]">必要な環境変数:</p>
              <p>• VITE_FIREBASE_API_KEY</p>
              <p>• VITE_FIREBASE_AUTH_DOMAIN</p>
              <p>• VITE_FIREBASE_PROJECT_ID</p>
              <p>• VITE_FIREBASE_APP_ID</p>
              <p>• VITE_ALLOWED_UIDS</p>
            </div>
          </div>
        )}

        {mode === 'login' && (
          <div>
            <CrystalBadge />
            <h1 className="text-2xl font-extrabold text-[#2C4966] mb-1">
              DuoPlan
            </h1>
            <p className="text-xs font-medium text-[#6B8AA6] mb-7">
              ふたりだけの招待制ボード ❄️
            </p>

            {authError && (
              <div className="mb-4 rounded-2xl bg-[#FFF3F6] border border-[#FAD4DE] px-3.5 py-2.5 text-left">
                <p className="text-xs font-bold text-[#B84A66]">
                  {authError.message}
                </p>
                {authError.code && (
                  <p className="mt-1 text-[10px] font-mono text-[#B84A66]/80 break-all">
                    code: {authError.code}
                  </p>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="w-full py-3.5 px-4 rounded-2xl bg-white border-2 border-[#D2ECF8] text-sm font-bold text-[#2C4966] hover:bg-[#F5FBFF] active:scale-[0.99] disabled:opacity-60 transition flex items-center justify-center gap-2.5 shadow-sm cursor-pointer"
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

            <p className="text-[11px] text-[#8DA8BC] mt-5">
              ※ 許可された2つのアカウントのみ利用できます
            </p>
          </div>
        )}

        {mode === 'unauthorized' && (
          <div>
            <div className="w-16 h-16 mx-auto rounded-3xl bg-[#FFF3F6] border-2 border-white flex items-center justify-center shadow-sm mb-4">
              <ShieldAlert className="w-7 h-7 text-[#E0758E]" />
            </div>
            <h1 className="text-xl font-extrabold text-[#2C4966] mb-1.5">
              このアプリは2人専用です
            </h1>
            <p className="text-xs font-medium text-[#6B8AA6] leading-relaxed mb-5">
              許可されたアカウントでログインしてください。
              {user?.email && (
                <span className="block mt-1 text-[11px] text-[#8DA8BC]">
                  現在のログイン: {user.email}
                </span>
              )}
            </p>

            {user?.uid && (
              <div className="mb-5 rounded-2xl bg-[#F4FAFF] border border-[#D8EEF9] p-3.5 text-left">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] font-bold text-[#6B8AA6]">
                    あなたの UID（初回設定用）
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#CBEAF8] text-[11px] font-bold text-[#4C87B0] hover:bg-[#EAF6FF] transition cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>コピー済み</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>コピー</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs font-mono text-[#2C4966] break-all select-all">
                  {user.uid}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="ice-btn w-full py-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>ログアウト</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
