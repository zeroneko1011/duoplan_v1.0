import { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ALLOWED_UIDS, auth, googleProvider } from '../lib/firebase';

function formatAuthError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String(error.code);
    switch (code) {
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'ログインがキャンセルされました。';
      case 'auth/popup-blocked':
        return 'ポップアップがブロックされました。ブラウザの設定を確認してください。';
      case 'auth/unauthorized-domain':
        return 'このドメインは Firebase の承認済みドメインに登録されていません。';
      case 'auth/network-request-failed':
        return 'ネットワークエラーが発生しました。接続を確認してください。';
      default:
        return `ログインに失敗しました（${code}）。`;
    }
  }
  return 'ログインに失敗しました。時間をおいて再度お試しください。';
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(() => auth !== null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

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
    } catch {
      setAuthError('ログアウトに失敗しました。');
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
