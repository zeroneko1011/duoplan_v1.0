import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type { PushSubscriptionRecord, UserProfile } from '../types/board';

export type PushFeedback = {
  type: 'info' | 'error';
  text: string;
};

type UsePushNotificationsParams = {
  user: User | null;
  myProfile: UserProfile;
  onUpsertSubscription: (record: PushSubscriptionRecord) => Promise<void>;
  onRemoveSubscription: (endpoint: string) => Promise<void>;
  onNotifyToast: (message: string) => void;
};

const VAPID_PUBLIC_KEY = (
  import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
)?.trim() ?? '';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function detectIosBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function detectStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  );
}

function checkPushApisSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function usePushNotifications({
  user,
  myProfile,
  onUpsertSubscription,
  onRemoveSubscription,
  onNotifyToast,
}: UsePushNotificationsParams) {
  const supported = checkPushApisSupported();
  const isIos = detectIosBrowser();
  const isStandalone = detectStandalonePwa();
  const needsHomeScreenInstall = isIos && !isStandalone && !supported;
  const vapidConfigured = Boolean(VAPID_PUBLIC_KEY);

  const [permission, setPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => (supported ? Notification.permission : 'unsupported'));
  const [deviceEndpoint, setDeviceEndpoint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<PushFeedback | null>(null);

  const storedSubscriptions = myProfile.pushSubscriptions ?? [];
  const isSubscribedOnThisDevice = Boolean(
    deviceEndpoint &&
      storedSubscriptions.some((s) => s.endpoint === deviceEndpoint)
  );

  // この端末の現在の PushSubscription を静かに確認
  useEffect(() => {
    if (!supported || !user) {
      setDeviceEndpoint(null);
      return;
    }

    let cancelled = false;
    setPermission(Notification.permission);

    void navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (!cancelled) {
          setDeviceEndpoint(sub?.endpoint ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) setDeviceEndpoint(null);
      });

    return () => {
      cancelled = true;
    };
  }, [supported, user]);

  const enablePush = useCallback(async () => {
    if (busy) return;
    setFeedback(null);

    if (needsHomeScreenInstall) {
      setFeedback({
        type: 'info',
        text: 'ホーム画面に追加してから通知を設定してください。',
      });
      return;
    }

    if (!supported) {
      setFeedback({
        type: 'info',
        text: 'この端末・ブラウザは Web Push 通知に未対応です。',
      });
      return;
    }

    if (!vapidConfigured) {
      setFeedback({
        type: 'error',
        text: 'VITE_VAPID_PUBLIC_KEY が未設定です。Vercel の環境変数を確認してください。',
      });
      return;
    }

    if (!user) {
      setFeedback({
        type: 'info',
        text: 'ログイン確認が完了するまで少しお待ちください。',
      });
      return;
    }

    setBusy(true);
    try {
      const nextPermission = await Notification.requestPermission();
      setPermission(nextPermission);

      if (nextPermission !== 'granted') {
        setFeedback({
          type: 'info',
          text:
            nextPermission === 'denied'
              ? '通知がブロックされています。端末またはブラウザの設定から DuoPlan の通知を許可してください。'
              : '通知の許可がキャンセルされました。',
        });
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        });
      }

      const json = subscription.toJSON();
      const endpoint = json.endpoint ?? subscription.endpoint;
      const p256dh = json.keys?.p256dh ?? '';
      const auth = json.keys?.auth ?? '';

      if (!endpoint || !p256dh || !auth) {
        throw new Error('通知購読キーの取得に失敗しました。');
      }

      await onUpsertSubscription({
        endpoint,
        expirationTime: json.expirationTime ?? null,
        keys: { p256dh, auth },
        userAgent: navigator.userAgent.slice(0, 120),
        updatedAt: Date.now(),
      });
      setDeviceEndpoint(endpoint);
      setFeedback({
        type: 'info',
        text: 'この端末でリマインド通知を受け取れるようになりました。',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : '通知の登録に失敗しました。時間をおいてお試しください。',
      });
    } finally {
      setBusy(false);
    }
  }, [
    busy,
    needsHomeScreenInstall,
    onUpsertSubscription,
    supported,
    user,
    vapidConfigured,
  ]);

  const disablePush = useCallback(async () => {
    if (busy) return;
    setFeedback(null);
    setBusy(true);
    try {
      let targetEndpoint = deviceEndpoint;
      if (supported) {
        const registration = await navigator.serviceWorker.ready;
        const sub = await registration.pushManager.getSubscription();
        if (sub) {
          targetEndpoint = targetEndpoint || sub.endpoint;
          await sub.unsubscribe();
        }
      }
      if (targetEndpoint) {
        await onRemoveSubscription(targetEndpoint);
      }
      setDeviceEndpoint(null);
      setFeedback({
        type: 'info',
        text: 'この端末での通知をオフにしました。',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error ? err.message : '通知の解除に失敗しました。',
      });
    } finally {
      setBusy(false);
    }
  }, [busy, deviceEndpoint, onRemoveSubscription, supported]);

  const togglePush = useCallback(() => {
    if (isSubscribedOnThisDevice) {
      void disablePush();
    } else {
      void enablePush();
    }
  }, [disablePush, enablePush, isSubscribedOnThisDevice]);

  const sendTestNotification = useCallback(async () => {
    if (testing || !user) return;
    setFeedback(null);
    setTesting(true);
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/push-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
      });
      const contentType = resp.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          '通知 API に接続できませんでした。Vercel デプロイ環境でお試しください。'
        );
      }
      const data = (await resp.json()) as {
        sent?: number;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'テスト通知の送信に失敗しました。');
      }
      onNotifyToast('テスト通知を送信しました');
      setFeedback({
        type: 'info',
        text: `テスト通知を送信しました（対象端末: ${data.sent ?? 1}台）`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'テスト通知の送信に失敗しました。',
      });
    } finally {
      setTesting(false);
    }
  }, [onNotifyToast, testing, user]);

  const clearFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  return {
    supported,
    needsHomeScreenInstall,
    vapidConfigured,
    permission,
    isSubscribedOnThisDevice,
    registeredDeviceCount: storedSubscriptions.length,
    busy,
    testing,
    feedback,
    togglePush,
    sendTestNotification,
    clearFeedback,
  };
}
