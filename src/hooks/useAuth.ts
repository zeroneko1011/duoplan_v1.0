import { useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { ALLOWED_UIDS, auth, googleProvider } from '../lib/firebase';

export type AuthErrorDetail = {
  message: string;
  code: string;
};

function formatAuthError(error: unknown): AuthErrorDetail {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String(error.code);
    switch (code) {
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return { message: 'ログインがキャンセルされました。', code };
      case 'auth/popup-blocked':
        return {
          message:
            'ポップアップがブロックされました。ブラウザの設定を確認してください。',
          code,
        };
      case 'auth/unauthorized-domain':
        return {
          message:
            'このドメインは Firebase の承認済みドメインに登録されていません。',
          code,
        };
      case 'auth/network-request-failed':
        return {
          message: 'ネットワークエラーが発生しました。接続を確認してください。',
          code,
        };
      default:
        return { message: 'ログインに失敗しました。', code };
    }
  }
  const fallbackCode =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : String(error ?? 'unknown');
  return {
    message: 'ログインに失敗しました。時間をおいて再度お試しください。',
    code: fallbackCode,
  };
}

const REDIRECT_PENDING_KEY = 'duoplan:redirect-pending';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(() => auth !== null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorDetail | null>(null);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    let hasPendingRedirect = false;
    try {
      hasPendingRedirect =
        sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1';
      if (hasPendingRedirect) {
        sessionStorage.removeItem(REDIRECT_PENDING_KEY);
      }
    } catch {
      hasPendingRedirect = false;
    }

    // 通常リロード時は getRedirectResult のネットワーク待機をスキップして即時復元
    if (!hasPendingRedirect) {
      const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
        setUser(nextUser);
        setLoading(false);
      });
      return () => unsubscribe();
    }

    let authReady = false;
    let redirectReady = false;
    const finishIfReady = () => {
      if (authReady && redirectReady) {
        setLoading(false);
      }
    };

    void getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          setUser(result.user);
        }
      })
      .catch((err) => {
        console.error('[DuoPlan Redirect Auth Error]', err);
        setAuthError(formatAuthError(err));
      })
      .finally(() => {
        redirectReady = true;
        finishIfReady();
      });

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      authReady = true;
      finishIfReady();
    });

    return () => unsubscribe();
  }, []);

  const isAllowed = user !== null && ALLOWED_UIDS.includes(user.uid);

  const signInWithGoogle = async () => {
    if (!auth || signingIn) return;
    setSigningIn(true);
    setAuthError(null);

    const runRedirect = async () => {
      if (!auth) return;
      try {
        try {
          sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
        } catch {
          // ignore storage errors
        }
        await signInWithRedirect(auth, googleProvider);
      } catch (redirectErr) {
        try {
          sessionStorage.removeItem(REDIRECT_PENDING_KEY);
        } catch {
          // ignore storage errors
        }
        console.error('[DuoPlan Redirect Auth Error]', redirectErr);
        setAuthError(formatAuthError(redirectErr));
        setSigningIn(false);
      }
    };

    // window.open が使えない環境では最初からリダイレクトログインを使用
    if (typeof window.open !== 'function') {
      await runRedirect();
      return;
    }

    try {
      await signInWithPopup(auth, googleProvider);
      setSigningIn(false);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String(err.code)
          : '';
      const shouldFallbackToRedirect =
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        err instanceof TypeError;

      if (shouldFallbackToRedirect) {
        await runRedirect();
        return;
      }

      console.error('[DuoPlan Auth Error]', err);
      setAuthError(formatAuthError(err));
      setSigningIn(false);
    }
  };

  const logout = async () => {
    if (!auth) return;
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (err) {
      console.error('[DuoPlan Logout Error]', err);
      setAuthError({
        message: 'ログアウトに失敗しました。',
        code:
          typeof err === 'object' && err !== null && 'code' in err
            ? String(err.code)
            : 'logout-failed',
      });
    }
  };

  return {
    user,
    loading,
    signingIn,
    authError,
    isAllowed,
    signInWithGoogle,
    logout,
  };
}
