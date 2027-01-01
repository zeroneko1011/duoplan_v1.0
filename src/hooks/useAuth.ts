import { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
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

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const isAllowed = user !== null && ALLOWED_UIDS.includes(user.uid);

  const signInWithGoogle = async () => {
    if (!auth || signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('[DuoPlan Auth Error]', err);
      setAuthError(formatAuthError(err));
    } finally {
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
