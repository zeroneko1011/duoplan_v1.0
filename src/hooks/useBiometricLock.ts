import { useCallback, useEffect, useRef, useState } from 'react';

const LOCK_ENABLED_KEY = 'duoplan:lock-enabled';
const CREDENTIAL_ID_KEY = 'duoplan:lock-credential-id';
const AUTO_RELOCK_MS = 60 * 1000;

function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(base64Url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(base64 + pad);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(length);
  const bytes = new Uint8Array(buffer);
  crypto.getRandomValues(bytes);
  return bytes;
}

function stringToBytes(value: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(value);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const bytes = new Uint8Array(buffer);
  bytes.set(encoded);
  return bytes;
}

function readStoredFlag(): boolean {
  try {
    return localStorage.getItem(LOCK_ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

function readStoredCredentialId(): string | null {
  try {
    return localStorage.getItem(CREDENTIAL_ID_KEY);
  } catch {
    return null;
  }
}

export type LockFeedback = {
  type: 'error' | 'info';
  text: string;
};

export function useBiometricLock() {
  const [lockEnabled, setLockEnabled] = useState<boolean>(readStoredFlag);
  const [credentialId, setCredentialId] = useState<string | null>(
    readStoredCredentialId
  );
  const [isSupported, setIsSupported] = useState<boolean | null>(null);
  const [isLocked, setIsLocked] = useState<boolean>(
    () => readStoredFlag() && Boolean(readStoredCredentialId())
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<LockFeedback | null>(null);
  const hiddenAtRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;

    async function checkSupport() {
      const hasWebAuthn =
        typeof window !== 'undefined' &&
        window.isSecureContext &&
        typeof window.PublicKeyCredential !== 'undefined' &&
        typeof navigator.credentials !== 'undefined';

      if (!hasWebAuthn) {
        if (active) {
          setIsSupported(false);
          setIsLocked(false);
        }
        return;
      }

      try {
        const available =
          await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        if (active) {
          setIsSupported(available);
          if (!available) {
            setIsLocked(false);
          }
        }
      } catch {
        if (active) {
          setIsSupported(false);
          setIsLocked(false);
        }
      }
    }

    void checkSupport();
    return () => {
      active = false;
    };
  }, []);

  // バックグラウンドに60秒以上置かれた場合は復帰時に自動再ロック
  useEffect(() => {
    if (!lockEnabled || !isSupported || !credentialId) return;

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible') {
        const hiddenAt = hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (hiddenAt !== null && Date.now() - hiddenAt >= AUTO_RELOCK_MS) {
          setFeedback(null);
          setIsLocked(true);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [lockEnabled, isSupported, credentialId]);

  const enableLock = useCallback(
    async (userId: string, userLabel: string) => {
      if (busy) return;
      setFeedback(null);

      if (!isSupported) {
        setFeedback({
          type: 'info',
          text: 'この端末・ブラウザは Face ID / Touch ID ロックに未対応です（スマホのHTTPS環境でご利用ください）。',
        });
        return;
      }

      setBusy(true);
      try {
        const credential = (await navigator.credentials.create({
          publicKey: {
            challenge: randomBytes(32),
            rp: {
              name: 'DuoPlan',
              id: window.location.hostname,
            },
            user: {
              id: stringToBytes(userId),
              name: userLabel || 'DuoPlan User',
              displayName: userLabel || 'DuoPlan User',
            },
            pubKeyCredParams: [
              { alg: -7, type: 'public-key' },
              { alg: -257, type: 'public-key' },
            ],
            authenticatorSelection: {
              authenticatorAttachment: 'platform',
              userVerification: 'required',
            },
            timeout: 60000,
          },
        })) as PublicKeyCredential | null;

        if (!credential) {
          setFeedback({
            type: 'error',
            text: '生体認証の登録を完了できませんでした。',
          });
          return;
        }

        const encodedId = toBase64Url(credential.rawId);
        localStorage.setItem(CREDENTIAL_ID_KEY, encodedId);
        localStorage.setItem(LOCK_ENABLED_KEY, 'true');
        setCredentialId(encodedId);
        setLockEnabled(true);
        setFeedback({
          type: 'info',
          text: 'Face ID / Touch ID ロックをONにしました。次回起動時およびバックグラウンド復帰時にロックされます。',
        });
      } catch (err) {
        const name =
          typeof err === 'object' && err !== null && 'name' in err
            ? String(err.name)
            : '';
        if (name === 'NotAllowedError') {
          setFeedback({
            type: 'info',
            text: '生体認証の登録がキャンセルされました。',
          });
        } else {
          setFeedback({
            type: 'error',
            text: 'この環境では生体認証ロックを登録できませんでした。',
          });
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, isSupported]
  );

  const disableLock = useCallback(() => {
    try {
      localStorage.removeItem(CREDENTIAL_ID_KEY);
      localStorage.setItem(LOCK_ENABLED_KEY, 'false');
    } catch {
      // ignore storage errors
    }
    setCredentialId(null);
    setLockEnabled(false);
    setIsLocked(false);
    setFeedback({
      type: 'info',
      text: 'Face ID / Touch ID ロックをOFFにしました。',
    });
  }, []);

  const resetLockOnLogout = useCallback(() => {
    try {
      localStorage.removeItem(CREDENTIAL_ID_KEY);
      localStorage.setItem(LOCK_ENABLED_KEY, 'false');
    } catch {
      // ignore storage errors
    }
    setCredentialId(null);
    setLockEnabled(false);
    setIsLocked(false);
    setFeedback(null);
  }, []);

  const lockNow = useCallback(() => {
    if (!lockEnabled || !isSupported || !credentialId) return;
    setFeedback(null);
    setIsLocked(true);
  }, [lockEnabled, isSupported, credentialId]);

  const unlock = useCallback(async () => {
    if (busy) return;
    setFeedback(null);

    if (!isSupported || !credentialId) {
      setIsLocked(false);
      return;
    }

    setBusy(true);
    try {
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge: randomBytes(32),
          rpId: window.location.hostname,
          allowCredentials: [
            {
              id: fromBase64Url(credentialId),
              type: 'public-key',
            },
          ],
          userVerification: 'required',
          timeout: 60000,
        },
      });

      if (assertion) {
        setIsLocked(false);
      }
    } catch (err) {
      const name =
        typeof err === 'object' && err !== null && 'name' in err
          ? String(err.name)
          : '';
      if (name === 'NotAllowedError') {
        setFeedback({
          type: 'info',
          text: '認証がキャンセルされました。もう一度 Face ID / Touch ID を試してください。',
        });
      } else {
        setFeedback({
          type: 'error',
          text: '生体認証での解除に失敗しました。再度お試しいただくか、ログアウトして Google で再ログインしてください。',
        });
      }
    } finally {
      setBusy(false);
    }
  }, [busy, credentialId, isSupported]);

  const clearFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  return {
    lockEnabled,
    isSupported,
    isLocked,
    busy,
    feedback,
    enableLock,
    disableLock,
    resetLockOnLogout,
    lockNow,
    unlock,
    clearFeedback,
  };
}
