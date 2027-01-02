import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import webpush from 'web-push';

export type VercelRequest = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
};

export type VercelResponse = {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
};

export type StoredPushSubscription = {
  endpoint: string;
  expirationTime: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  updatedAt?: number;
};

export type ProfilePushTarget = {
  uid: string;
  subscriptions: StoredPushSubscription[];
};

export type PushNotificationPayload = {
  title: string;
  body: string;
  url: string;
  tag: string;
};

export type RawEventReminder = {
  enabled?: boolean;
  mode?: string;
  time?: string;
  customDateTime?: string;
  notifiedAt?: number | null;
  notifiedTarget?: string;
};

export type RawPillTracker = {
  config?: {
    trackingMode?: string;
    presetId?: string;
    customName?: string;
    sheetStartDate?: string;
    activeDays?: number;
    breakDays?: number;
    isPlacebo?: boolean;
  } | null;
  reminder?: {
    enabled?: boolean;
    time?: string;
    lastNotifiedDate?: string;
  } | null;
  pillLogs?: Record<string, { takenAt?: string }>;
};

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_RE = /^\d{2}:\d{2}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// GitHub Actions cron の遅延を考慮し、設定時刻から最大 180 分（3時間）までを通知対象とする
const DUE_WINDOW_MS = 180 * 60 * 1000;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string {
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0] ?? '';
  return val ?? '';
}

export function getJstNow(now: Date = new Date()): {
  dateStr: string;
  timeStr: string;
  dateTimeStr: string;
  minutesSinceMidnight: number;
  nowMs: number;
} {
  const shifted = new Date(now.getTime() + JST_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth() + 1;
  const d = shifted.getUTCDate();
  const hh = shifted.getUTCHours();
  const mm = shifted.getUTCMinutes();
  const dateStr = `${y}-${pad2(m)}-${pad2(d)}`;
  const timeStr = `${pad2(hh)}:${pad2(mm)}`;
  return {
    dateStr,
    timeStr,
    dateTimeStr: `${dateStr}T${timeStr}`,
    minutesSinceMidnight: hh * 60 + mm,
    nowMs: now.getTime(),
  };
}

export function addDaysYmd(dateStr: string, delta: number): string {
  if (!DATE_RE.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(
    dt.getUTCDate()
  )}`;
}

export function diffDaysYmd(fromStr: string, toStr: string): number {
  if (!DATE_RE.test(fromStr) || !DATE_RE.test(toStr)) return 0;
  const [fy, fm, fd] = fromStr.split('-').map(Number);
  const [ty, tm, td] = toStr.split('-').map(Number);
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  return Math.round((b - a) / DAY_MS);
}

export function parseJstDateTimeToUtcMs(dateTimeStr: string): number | null {
  if (!DATETIME_RE.test(dateTimeStr)) return null;
  const [dPart, tPart] = dateTimeStr.split('T');
  const [y, m, d] = dPart.split('-').map(Number);
  const [hh, mm] = tPart.split(':').map(Number);
  if (
    m < 1 ||
    m > 12 ||
    d < 1 ||
    d > 31 ||
    hh < 0 ||
    hh > 23 ||
    mm < 0 ||
    mm > 59
  ) {
    return null;
  }
  return Date.UTC(y, m - 1, d, hh, mm, 0) - JST_OFFSET_MS;
}

export function resolveEventTargetDateTime(
  eventDate: string,
  reminder?: RawEventReminder | null
): string | null {
  if (!reminder?.enabled) return null;
  const mode = reminder.mode || 'day_before';

  if (mode === 'custom_datetime') {
    const dt = typeof reminder.customDateTime === 'string' ? reminder.customDateTime.trim() : '';
    return DATETIME_RE.test(dt) ? dt : null;
  }

  if (!DATE_RE.test(eventDate)) return null;
  const time =
    typeof reminder.time === 'string' && TIME_RE.test(reminder.time)
      ? reminder.time
      : mode === 'same_day'
        ? '08:00'
        : '20:00';

  if (mode === 'day_before') {
    return `${addDaysYmd(eventDate, -1)}T${time}`;
  }
  return `${eventDate}T${time}`;
}

export function evaluateEventReminderDue(
  eventDate: string,
  reminder: RawEventReminder | null | undefined,
  now: Date = new Date()
): { due: boolean; targetDateTime: string | null } {
  const targetDateTime = resolveEventTargetDateTime(eventDate, reminder);
  if (!targetDateTime || !reminder?.enabled) {
    return { due: false, targetDateTime: null };
  }

  // 既にこの対象日時で送信済みならスキップ
  if (
    reminder.notifiedTarget === targetDateTime ||
    (typeof reminder.notifiedAt === 'number' &&
      reminder.notifiedAt > 0 &&
      !reminder.notifiedTarget)
  ) {
    return { due: false, targetDateTime };
  }

  const targetUtcMs = parseJstDateTimeToUtcMs(targetDateTime);
  if (targetUtcMs === null) {
    return { due: false, targetDateTime: null };
  }

  const diffMs = now.getTime() - targetUtcMs;
  const due = diffMs >= 0 && diffMs <= DUE_WINDOW_MS;
  return { due, targetDateTime };
}

export function evaluatePillReminderDue(
  tracker: RawPillTracker | null | undefined,
  now: Date = new Date()
): { due: boolean; todayDateStr: string; time: string } {
  const jst = getJstNow(now);
  const reminder = tracker?.reminder;
  if (!reminder?.enabled) {
    return { due: false, todayDateStr: jst.dateStr, time: '' };
  }

  const time =
    typeof reminder.time === 'string' && TIME_RE.test(reminder.time)
      ? reminder.time
      : '';
  if (!time) {
    return { due: false, todayDateStr: jst.dateStr, time: '' };
  }

  // 当日すでに通知済みならスキップ
  if (reminder.lastNotifiedDate === jst.dateStr) {
    return { due: false, todayDateStr: jst.dateStr, time };
  }

  const cfg = tracker?.config;
  // 自然周期モードではピル通知をスキップ
  if (cfg && (cfg.trackingMode === 'natural' || cfg.presetId === 'natural')) {
    return { due: false, todayDateStr: jst.dateStr, time };
  }

  // シート開始前または休薬期間（偽薬なし）は通知をスキップ
  if (cfg && typeof cfg.sheetStartDate === 'string' && DATE_RE.test(cfg.sheetStartDate)) {
    const activeDays = Math.max(1, Number(cfg.activeDays) || 21);
    const breakDays = Math.max(0, Number(cfg.breakDays) || 0);
    const cycleDays = activeDays + breakDays;
    const elapsed = diffDaysYmd(cfg.sheetStartDate, jst.dateStr);
    if (elapsed < 0) {
      return { due: false, todayDateStr: jst.dateStr, time };
    }
    const dayInSheet = (elapsed % cycleDays) + 1;
    const isBreakOnly = dayInSheet > activeDays && cfg.isPlacebo === false;
    if (isBreakOnly) {
      return { due: false, todayDateStr: jst.dateStr, time };
    }
  }

  // 当日すでに服用記録がある場合はスキップ
  const todayLog = tracker?.pillLogs?.[jst.dateStr];
  if (todayLog && typeof todayLog.takenAt === 'string' && todayLog.takenAt.trim()) {
    return { due: false, todayDateStr: jst.dateStr, time };
  }

  const targetUtcMs = parseJstDateTimeToUtcMs(`${jst.dateStr}T${time}`);
  if (targetUtcMs === null) {
    return { due: false, todayDateStr: jst.dateStr, time };
  }

  const diffMs = now.getTime() - targetUtcMs;
  const due = diffMs >= 0 && diffMs <= DUE_WINDOW_MS;
  return { due, todayDateStr: jst.dateStr, time };
}

export function getAdminFirestore(): Firestore {
  if (getApps().length === 0) {
    const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (!rawJson) {
      throw new Error(
        'FIREBASE_SERVICE_ACCOUNT_JSON が未設定です。Vercel の環境変数にサービスアカウント JSON を設定してください。'
      );
    }
    const parsed = JSON.parse(rawJson) as {
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON の形式が不正です。');
    }
    initializeApp({
      credential: cert({
        projectId: parsed.project_id,
        clientEmail: parsed.client_email,
        privateKey: parsed.private_key.replace(/\\n/g, '\n'),
      }),
    });
  }
  return getFirestore();
}

export function configureWebPush(): void {
  const publicKey =
    process.env.VAPID_PUBLIC_KEY?.trim() ||
    process.env.VITE_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || 'mailto:duoplan@example.com';

  if (!publicKey || !privateKey) {
    throw new Error(
      'VAPID_PUBLIC_KEY（または VITE_VAPID_PUBLIC_KEY）と VAPID_PRIVATE_KEY を設定してください。'
    );
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
}

export function extractValidSubscriptions(
  raw: unknown
): StoredPushSubscription[] {
  if (!Array.isArray(raw)) return [];
  const out: StoredPushSubscription[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const s = item as Record<string, unknown>;
    const endpoint = typeof s.endpoint === 'string' ? s.endpoint.trim() : '';
    const keys =
      typeof s.keys === 'object' && s.keys !== null
        ? (s.keys as Record<string, unknown>)
        : null;
    const p256dh = typeof keys?.p256dh === 'string' ? keys.p256dh : '';
    const auth = typeof keys?.auth === 'string' ? keys.auth : '';
    if (!endpoint || !p256dh || !auth || seen.has(endpoint)) continue;
    seen.add(endpoint);
    out.push({
      endpoint,
      expirationTime:
        typeof s.expirationTime === 'number' ? s.expirationTime : null,
      keys: { p256dh, auth },
      ...(typeof s.userAgent === 'string' ? { userAgent: s.userAgent } : {}),
      ...(typeof s.updatedAt === 'number' ? { updatedAt: s.updatedAt } : {}),
    });
  }
  return out;
}

export async function verifyFirebaseUser(idToken: string): Promise<string | null> {
  const firebaseApiKey =
    process.env.FIREBASE_API_KEY?.trim() ||
    process.env.VITE_FIREBASE_API_KEY?.trim();

  if (!firebaseApiKey || !idToken) return null;

  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );

  if (!resp.ok) return null;
  const data = (await resp.json()) as {
    users?: Array<{ localId?: string }>;
  };
  return data.users?.[0]?.localId ?? null;
}

/**
 * 複数の購読端末へ Web Push を送信し、HTTP 404 / 410 の期限切れ購読を自動クリーンアップする
 */
export async function sendPushToTargets(
  db: Firestore,
  targets: ProfilePushTarget[],
  payload: PushNotificationPayload
): Promise<{ sent: number; failed: number; removed: number }> {
  const body = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;
  const expiredByUid = new Map<string, Set<string>>();

  const tasks: Promise<void>[] = [];
  for (const target of targets) {
    for (const sub of target.subscriptions) {
      tasks.push(
        webpush
          .sendNotification(
            {
              endpoint: sub.endpoint,
              expirationTime: sub.expirationTime,
              keys: sub.keys,
            },
            body,
            { TTL: 60 * 60 }
          )
          .then(() => {
            sent += 1;
          })
          .catch((err: unknown) => {
            failed += 1;
            const statusCode =
              typeof err === 'object' && err !== null && 'statusCode' in err
                ? Number((err as { statusCode?: number }).statusCode)
                : 0;
            if (statusCode === 404 || statusCode === 410) {
              const set = expiredByUid.get(target.uid) ?? new Set<string>();
              set.add(sub.endpoint);
              expiredByUid.set(target.uid, set);
            } else {
              console.error('[DuoPlan Push Send Error]', statusCode, err);
            }
          })
      );
    }
  }

  await Promise.all(tasks);

  let removed = 0;
  for (const [uid, expiredEndpoints] of expiredByUid.entries()) {
    const target = targets.find((t) => t.uid === uid);
    if (!target) continue;
    const remaining = target.subscriptions.filter(
      (s) => !expiredEndpoints.has(s.endpoint)
    );
    removed += target.subscriptions.length - remaining.length;
    target.subscriptions = remaining;
    try {
      await db.collection('profiles').doc(uid).set(
        {
          pushSubscriptions: remaining,
          updatedAt: Date.now(),
        },
        { merge: true }
      );
    } catch (cleanupErr) {
      console.error('[DuoPlan Push Cleanup Error]', uid, cleanupErr);
    }
  }

  return { sent, failed, removed };
}
