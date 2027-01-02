import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  readBoardSnapshot,
  writeBoardSnapshot,
} from '../lib/boardCache';
import type {
  AnniversaryConfig,
  AvatarBgKey,
  BoardEvent,
  CareRequestTag,
  Category,
  DailyHealthLog,
  EventReminder,
  EventReminderMode,
  ExpenseRecord,
  ExpenseSplitMode,
  HealthSymptom,
  MemoryEntry,
  NoteTag,
  PackingItem,
  PackingTemplate,
  PartnerReaction,
  PeriodCondition,
  PeriodRecord,
  PillConfig,
  PillLogEntry,
  PillPresetId,
  PillReminderConfig,
  PillTrackerData,
  PillType,
  Priority,
  ProfileReactionKey,
  PushSubscriptionRecord,
  SharedNote,
  TabKey,
  TrackingMode,
  UserProfile,
  WishItem,
} from '../types/board';
import { getCurrentTimeString } from '../lib/pillCalc';
import { resolveEventReminderTarget } from '../lib/reminderCalc';

export type EventInput = {
  title: string;
  date: string;
  memo: string;
  emoji: string;
  reminder?: EventReminder | null;
};

export type ProfileInput = Omit<
  UserProfile,
  'uid' | 'updatedAt' | 'statusUpdatedAt' | 'partnerReaction' | 'pushSubscriptions'
>;

export type MemoryInput = {
  title: string;
  date: string;
  place: string;
  note: string;
  photoDataUrl: string;
};

export type NoteInput = {
  title: string;
  body: string;
  tag: NoteTag;
  url: string;
};

export type ExpenseInput = {
  title: string;
  amount: number;
  payerUid: string;
  splitMode: ExpenseSplitMode;
  date: string;
};

export type PillConfigInput = Omit<PillConfig, 'updatedAt'>;

export type DailyHealthLogInput = {
  condition?: PeriodCondition;
  symptoms: HealthSymptom[];
  careRequest?: CareRequestTag | '';
  note: string;
};

export type PeriodRecordInput = {
  startDate: string;
  endDate: string;
  condition: PeriodCondition;
  note: string;
};

export type ToastNotice = {
  id: number;
  message: string;
};

const EMPTY_PILL_TRACKER: PillTrackerData = {
  config: null,
  reminder: null,
  pillLogs: {},
  periodRecords: [],
  dailyLogs: {},
};

function isValidEventReminderMode(value: unknown): value is EventReminderMode {
  return (
    value === 'day_before' ||
    value === 'same_day' ||
    value === 'custom_datetime'
  );
}

function parseEventReminder(raw: unknown): EventReminder | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const enabled = Boolean(r.enabled);
  const mode: EventReminderMode = isValidEventReminderMode(r.mode)
    ? r.mode
    : 'day_before';
  const time =
    typeof r.time === 'string' && /^\d{2}:\d{2}$/.test(r.time)
      ? r.time
      : mode === 'same_day'
        ? '08:00'
        : '20:00';
  const customDateTime =
    typeof r.customDateTime === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(r.customDateTime)
      ? r.customDateTime
      : '';
  return {
    enabled,
    mode,
    time,
    ...(customDateTime ? { customDateTime } : {}),
    notifiedAt: typeof r.notifiedAt === 'number' ? r.notifiedAt : null,
    ...(typeof r.notifiedTarget === 'string' && r.notifiedTarget
      ? { notifiedTarget: r.notifiedTarget }
      : {}),
  };
}

function parsePushSubscriptions(raw: unknown): PushSubscriptionRecord[] {
  if (!Array.isArray(raw)) return [];
  const list: PushSubscriptionRecord[] = [];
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
    list.push({
      endpoint,
      expirationTime:
        typeof s.expirationTime === 'number' ? s.expirationTime : null,
      keys: { p256dh, auth },
      ...(typeof s.userAgent === 'string' ? { userAgent: s.userAgent } : {}),
      updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : 0,
    });
  }
  return list;
}

function sanitizeEventReminderForWrite(
  eventDate: string,
  reminder?: EventReminder | null,
  previous?: EventReminder | null
): EventReminder | null {
  if (!reminder || !reminder.enabled) {
    return null;
  }
  const mode: EventReminderMode = isValidEventReminderMode(reminder.mode)
    ? reminder.mode
    : 'day_before';
  const time = /^\d{2}:\d{2}$/.test(reminder.time)
    ? reminder.time
    : mode === 'same_day'
      ? '08:00'
      : '20:00';
  const customDateTime =
    mode === 'custom_datetime' &&
    reminder.customDateTime &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(reminder.customDateTime)
      ? reminder.customDateTime
      : '';

  const draft: EventReminder = {
    enabled: true,
    mode,
    time,
    ...(customDateTime ? { customDateTime } : {}),
  };

  const nextTarget = resolveEventReminderTarget(eventDate, draft);
  if (!nextTarget) return null;

  const sameAsNotified =
    previous?.notifiedTarget &&
    previous.notifiedTarget === nextTarget &&
    typeof previous.notifiedAt === 'number';

  return {
    ...draft,
    notifiedAt: sameAsNotified ? previous.notifiedAt ?? null : null,
    notifiedTarget: sameAsNotified ? previous.notifiedTarget : '',
  };
}

function isValidPillType(value: unknown): value is PillType {
  return (
    value === '28_21_7' ||
    value === '21_21_7' ||
    value === '28_24_4' ||
    value === 'custom'
  );
}

function isValidPillPresetId(value: unknown): value is PillPresetId {
  return (
    value === 'triquilar_28' ||
    value === 'marvelon_28' ||
    value === 'favoir_28' ||
    value === 'ange_labelle_28' ||
    value === 'droeth_yaz_28' ||
    value === 'yazflex' ||
    value === 'pill_21' ||
    value === 'minipill' ||
    value === 'natural' ||
    value === 'custom'
  );
}

function isValidTrackingMode(value: unknown): value is TrackingMode {
  return value === 'pill' || value === 'natural';
}

function isValidPeriodCondition(value: unknown): value is PeriodCondition {
  return (
    value === 'good' ||
    value === 'normal' ||
    value === 'tired' ||
    value === 'heavy'
  );
}

function isValidHealthSymptom(value: unknown): value is HealthSymptom {
  return (
    value === 'cramps' ||
    value === 'headache' ||
    value === 'sleepy' ||
    value === 'fatigue' ||
    value === 'mood' ||
    value === 'swelling' ||
    value === 'nausea' ||
    value === 'skin'
  );
}

function isValidCareRequestTag(value: unknown): value is CareRequestTag {
  return (
    value === 'rest' ||
    value === 'quiet' ||
    value === 'warm_drink' ||
    value === 'sweet' ||
    value === 'cuddle'
  );
}

function parsePillTracker(raw: unknown): PillTrackerData {
  if (typeof raw !== 'object' || raw === null) return EMPTY_PILL_TRACKER;
  const obj = raw as Record<string, unknown>;

  let config: PillConfig | null = null;
  if (typeof obj.config === 'object' && obj.config !== null) {
    const c = obj.config as Record<string, unknown>;
    if (typeof c.sheetStartDate === 'string' && c.sheetStartDate) {
      const presetId = isValidPillPresetId(c.presetId) ? c.presetId : undefined;
      const trackingMode: TrackingMode = isValidTrackingMode(c.trackingMode)
        ? c.trackingMode
        : presetId === 'natural'
          ? 'natural'
          : 'pill';

      config = {
        pillType: isValidPillType(c.pillType) ? c.pillType : '28_21_7',
        ...(presetId ? { presetId } : {}),
        ...(typeof c.customName === 'string' && c.customName.trim()
          ? { customName: c.customName.trim() }
          : {}),
        trackingMode,
        sheetStartDate: c.sheetStartDate,
        activeDays:
          typeof c.activeDays === 'number' && c.activeDays >= 1
            ? Math.min(120, c.activeDays)
            : 21,
        breakDays:
          typeof c.breakDays === 'number' && c.breakDays >= 0
            ? Math.min(14, c.breakDays)
            : 7,
        isPlacebo: typeof c.isPlacebo === 'boolean' ? c.isPlacebo : true,
        periodOffsetDays:
          typeof c.periodOffsetDays === 'number' && c.periodOffsetDays >= 0
            ? Math.min(7, c.periodOffsetDays)
            : 2,
        periodDurationDays:
          typeof c.periodDurationDays === 'number' && c.periodDurationDays >= 1
            ? Math.min(12, c.periodDurationDays)
            : 5,
        pmsLeadDays:
          typeof c.pmsLeadDays === 'number' && c.pmsLeadDays >= 0
            ? Math.min(14, c.pmsLeadDays)
            : 7,
        ...(typeof c.reminderTime === 'string' &&
        /^\d{2}:\d{2}$/.test(c.reminderTime)
          ? { reminderTime: c.reminderTime }
          : {}),
        ...(typeof c.remainingSheets === 'number' && c.remainingSheets >= 0
          ? { remainingSheets: Math.min(24, Math.floor(c.remainingSheets)) }
          : {}),
        updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : 0,
      };
    }
  }

  const pillLogs: Record<string, PillLogEntry> = {};
  if (typeof obj.pillLogs === 'object' && obj.pillLogs !== null) {
    for (const [dateKey, val] of Object.entries(
      obj.pillLogs as Record<string, unknown>
    )) {
      if (
        typeof val === 'object' &&
        val !== null &&
        typeof (val as Record<string, unknown>).takenAt === 'string'
      ) {
        pillLogs[dateKey] = {
          takenAt: String((val as Record<string, unknown>).takenAt),
        };
      }
    }
  }

  const periodRecords: PeriodRecord[] = [];
  if (Array.isArray(obj.periodRecords)) {
    for (const item of obj.periodRecords) {
      if (typeof item !== 'object' || item === null) continue;
      const r = item as Record<string, unknown>;
      if (typeof r.id === 'string' && typeof r.startDate === 'string' && r.startDate) {
        periodRecords.push({
          id: r.id,
          startDate: r.startDate,
          endDate: typeof r.endDate === 'string' ? r.endDate : '',
          condition: isValidPeriodCondition(r.condition)
            ? r.condition
            : 'normal',
          note: typeof r.note === 'string' ? r.note : '',
          updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : 0,
        });
      }
    }
    periodRecords.sort((a, b) => b.startDate.localeCompare(a.startDate));
  }

  const dailyLogs: Record<string, DailyHealthLog> = {};
  if (typeof obj.dailyLogs === 'object' && obj.dailyLogs !== null) {
    for (const [dateKey, val] of Object.entries(
      obj.dailyLogs as Record<string, unknown>
    )) {
      if (typeof val !== 'object' || val === null) continue;
      const d = val as Record<string, unknown>;
      const condition = isValidPeriodCondition(d.condition)
        ? d.condition
        : undefined;
      const symptoms = Array.isArray(d.symptoms)
        ? d.symptoms.filter(isValidHealthSymptom)
        : [];
      const careRequest = isValidCareRequestTag(d.careRequest)
        ? d.careRequest
        : '';
      const note = typeof d.note === 'string' ? d.note.trim() : '';
      if (condition || symptoms.length > 0 || careRequest || note) {
        dailyLogs[dateKey] = {
          ...(condition ? { condition } : {}),
          symptoms,
          ...(careRequest ? { careRequest } : {}),
          note,
          updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : 0,
        };
      }
    }
  }

  let reminder: PillReminderConfig | null = null;
  if (typeof obj.reminder === 'object' && obj.reminder !== null) {
    const rm = obj.reminder as Record<string, unknown>;
    const time =
      typeof rm.time === 'string' && /^\d{2}:\d{2}$/.test(rm.time)
        ? rm.time
        : '22:00';
    reminder = {
      enabled: Boolean(rm.enabled),
      time,
      ...(typeof rm.lastNotifiedDate === 'string' && rm.lastNotifiedDate
        ? { lastNotifiedDate: rm.lastNotifiedDate }
        : {}),
      ...(typeof rm.updatedAt === 'number' ? { updatedAt: rm.updatedAt } : {}),
    };
  }

  return { config, reminder, pillLogs, periodRecords, dailyLogs };
}

function isValidCategory(value: unknown): value is Category {
  return value === 'eat' || value === 'go' || value === 'watch' || value === 'buy';
}

function isValidPriority(value: unknown): value is Priority {
  return value === 'high' || value === 'medium' || value === 'low';
}

function isValidNoteTag(value: unknown): value is NoteTag {
  return (
    value === 'trip' ||
    value === 'place' ||
    value === 'preference' ||
    value === 'memo'
  );
}

function isValidAvatarBg(value: unknown): value is AvatarBgKey {
  return (
    value === 'ice' ||
    value === 'mint' ||
    value === 'lavender' ||
    value === 'peach' ||
    value === 'lemon'
  );
}

function isValidProfileReactionKey(value: unknown): value is ProfileReactionKey {
  return (
    value === 'heart' ||
    value === 'coffee' ||
    value === 'sparkles' ||
    value === 'thumbsUp'
  );
}

function parsePartnerReaction(raw: unknown): PartnerReaction | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  if (!isValidProfileReactionKey(obj.key)) return null;
  return {
    key: obj.key,
    targetStatusUpdatedAt:
      typeof obj.targetStatusUpdatedAt === 'number'
        ? obj.targetStatusUpdatedAt
        : 0,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : 0,
  };
}

function isValidExpenseSplitMode(value: unknown): value is ExpenseSplitMode {
  return value === 'half' || value === 'full';
}

function parseExpenseRecords(raw: unknown): ExpenseRecord[] {
  if (!Array.isArray(raw)) return [];
  const list: ExpenseRecord[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const r = item as Record<string, unknown>;
    if (
      typeof r.id === 'string' &&
      typeof r.title === 'string' &&
      typeof r.amount === 'number' &&
      Number.isFinite(r.amount) &&
      r.amount > 0 &&
      typeof r.payerUid === 'string' &&
      r.payerUid
    ) {
      list.push({
        id: r.id,
        title: r.title.trim() || '立て替え',
        amount: Math.round(r.amount),
        payerUid: r.payerUid,
        splitMode: isValidExpenseSplitMode(r.splitMode) ? r.splitMode : 'half',
        date: typeof r.date === 'string' ? r.date : '',
        createdAt: typeof r.createdAt === 'number' ? r.createdAt : 0,
      });
    }
  }
  list.sort((a, b) => b.createdAt - a.createdAt);
  return list;
}

function parsePackingTemplates(raw: unknown): PackingTemplate[] {
  if (!Array.isArray(raw)) return [];
  const list: PackingTemplate[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const t = item as Record<string, unknown>;
    if (typeof t.id !== 'string' || typeof t.title !== 'string') continue;
    const items: PackingItem[] = [];
    if (Array.isArray(t.items)) {
      for (const sub of t.items) {
        if (typeof sub !== 'object' || sub === null) continue;
        const s = sub as Record<string, unknown>;
        if (typeof s.id === 'string' && typeof s.label === 'string' && s.label.trim()) {
          items.push({
            id: s.id,
            label: s.label.trim(),
            checked: Boolean(s.checked),
          });
        }
      }
    }
    list.push({
      id: t.id,
      title: t.title.trim() || '持ち物リスト',
      items,
      updatedAt: typeof t.updatedAt === 'number' ? t.updatedAt : 0,
    });
  }
  list.sort((a, b) => b.updatedAt - a.updatedAt);
  return list;
}

type DisplayUserLike = {
  uid: string;
  displayName?: string | null;
  photoURL?: string | null;
};

function createFallbackProfile(user: DisplayUserLike | null): UserProfile {
  const defaultName = user?.displayName?.trim().split(/\s+/)[0] || '自分';
  const photo = user?.photoURL ?? '';
  return {
    uid: user?.uid ?? '',
    displayName: defaultName,
    statusMessage: '',
    avatarType: photo ? 'image' : 'emoji',
    avatarEmoji: 'snowflake',
    avatarBg: 'ice',
    avatarImage: photo,
    updatedAt: 0,
  };
}

function formatFirestoreError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String(error.code);
    if (code === 'permission-denied') {
      return 'Firestore のアクセス権限がありません。最新の firestore.rules（events / profiles / memories / notes を含むルール）が Firebase コンソールに公開されているか確認してください。';
    }
    if (code === 'unavailable') {
      return 'Firestore に接続できませんでした。ネットワーク状況を確認してください。';
    }
    return `データの同期中にエラーが発生しました（${code}）。`;
  }
  return 'データの同期中にエラーが発生しました。';
}

type CollectionKey =
  | 'config'
  | 'events'
  | 'items'
  | 'profiles'
  | 'memories'
  | 'notes';

function getPrimaryCollectionsForTab(tab: TabKey): CollectionKey[] {
  switch (tab) {
    case 'calendar':
      return ['config', 'events'];
    case 'list':
      return ['items'];
    case 'memories':
      return ['memories'];
    case 'notes':
      return ['notes', 'config', 'profiles'];
    case 'home':
    default:
      return ['config', 'events', 'profiles'];
  }
}

function scheduleDeferred(fn: () => void, delayMs = 80): () => void {
  const win = window as Window & {
    requestIdleCallback?: (
      cb: () => void,
      opts?: { timeout: number }
    ) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof win.requestIdleCallback === 'function') {
    const id = win.requestIdleCallback(fn, { timeout: 350 });
    return () => {
      if (typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(id);
      }
    };
  }
  const timer = window.setTimeout(fn, delayMs);
  return () => window.clearTimeout(timer);
}

export function useFirestoreBoard(
  enabled: boolean,
  currentUser: User | null,
  activeTab: TabKey = 'home',
  optimisticUser: DisplayUserLike | null = null
) {
  const effectiveUser = currentUser ?? optimisticUser;
  const effectiveUid = effectiveUser?.uid ?? null;
  const initialSnapshotRef = useRef(readBoardSnapshot(effectiveUid));
  const initialSnap = initialSnapshotRef.current;

  const [hasCachedSnapshot, setHasCachedSnapshot] = useState<boolean>(() =>
    Boolean(initialSnap)
  );
  const [anniversary, setAnniversary] = useState<AnniversaryConfig | null>(
    () => initialSnap?.anniversary ?? null
  );
  const [pillTracker, setPillTracker] = useState<PillTrackerData>(
    () => initialSnap?.pillTracker ?? EMPTY_PILL_TRACKER
  );
  const [expenseRecords, setExpenseRecords] = useState<ExpenseRecord[]>(
    () => initialSnap?.expenseRecords ?? []
  );
  const [packingTemplates, setPackingTemplates] = useState<PackingTemplate[]>(
    () => initialSnap?.packingTemplates ?? []
  );
  const [events, setEvents] = useState<BoardEvent[]>(
    () => initialSnap?.events ?? []
  );
  const [items, setItems] = useState<WishItem[]>(
    () => initialSnap?.items ?? []
  );
  const [profiles, setProfiles] = useState<UserProfile[]>(
    () => initialSnap?.profiles ?? []
  );
  const [memories, setMemories] = useState<MemoryEntry[]>(
    () => initialSnap?.memories ?? []
  );
  const [notes, setNotes] = useState<SharedNote[]>(
    () => initialSnap?.notes ?? []
  );

  const [configLoaded, setConfigLoaded] = useState(false);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  const [itemsLoaded, setItemsLoaded] = useState(false);
  const [profilesLoaded, setProfilesLoaded] = useState(false);
  const [memoriesLoaded, setMemoriesLoaded] = useState(false);
  const [notesLoaded, setNotesLoaded] = useState(false);

  const [serverSynced, setServerSynced] = useState<Record<CollectionKey, boolean>>({
    config: false,
    events: false,
    items: false,
    profiles: false,
    memories: false,
    notes: false,
  });
  const [syncTimedOut, setSyncTimedOut] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [pendingWrites, setPendingWrites] = useState(0);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [error, setError] = useState<string | null>(null);

  const migrationCheckedRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const initialTabRef = useRef<TabKey>(activeTab);

  // 別アカウントへ切り替わった／ログアウトした場合はキャッシュ由来状態をリセット
  useEffect(() => {
    if (!effectiveUid) {
      setHasCachedSnapshot(false);
      setAnniversary(null);
      setPillTracker(EMPTY_PILL_TRACKER);
      setExpenseRecords([]);
      setPackingTemplates([]);
      setEvents([]);
      setItems([]);
      setProfiles([]);
      setMemories([]);
      setNotes([]);
      return;
    }

    const snap = readBoardSnapshot(effectiveUid);
    if (snap && !configLoaded && !eventsLoaded && !itemsLoaded) {
      setAnniversary(snap.anniversary);
      setPillTracker(snap.pillTracker);
      setExpenseRecords(snap.expenseRecords);
      setPackingTemplates(snap.packingTemplates);
      setEvents(snap.events);
      setItems(snap.items);
      setProfiles(snap.profiles);
      setMemories(snap.memories);
      setNotes(snap.notes);
      setHasCachedSnapshot(true);
    }
  }, [effectiveUid, configLoaded, eventsLoaded, itemsLoaded]);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), message });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const runWrite = useCallback(
    async (
      action: () => Promise<void>,
      successMessage: string,
      rethrow = false
    ) => {
      setError(null);
      setPendingWrites((n) => n + 1);
      try {
        await action();
        showToast(successMessage);
      } catch (err) {
        setError(formatFirestoreError(err));
        if (rethrow) throw err;
      } finally {
        setPendingWrites((n) => Math.max(0, n - 1));
      }
    },
    [showToast]
  );

  // アクティブタブ優先＋非アクティブ遅延購読（画面を消さず Stale-While-Revalidate）
  useEffect(() => {
    if (!enabled || !db) {
      setConfigLoaded(false);
      setEventsLoaded(false);
      setItemsLoaded(false);
      setProfilesLoaded(false);
      setMemoriesLoaded(false);
      setNotesLoaded(false);
      setServerSynced({
        config: false,
        events: false,
        items: false,
        profiles: false,
        memories: false,
        notes: false,
      });
      setSyncTimedOut(false);
      setError(null);
      return;
    }

    const firestore = db;
    const unsubs: Array<() => void> = [];
    let disposed = false;

    const markSynced = (key: CollectionKey, fromCache: boolean) => {
      if (!fromCache) {
        setServerSynced((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
      }
    };

    // オフライン等でサーバー応答が返らない場合も4秒後に回転アイコンを静かに止める
    const syncTimeoutId = window.setTimeout(() => {
      setSyncTimedOut(true);
    }, 4000);

    const subscribeCollection = (key: CollectionKey) => {
      if (disposed) return;

      if (key === 'config') {
        unsubs.push(
          onSnapshot(
            doc(firestore, 'app', 'config'),
            { includeMetadataChanges: true },
            (snapshot) => {
              if (snapshot.exists()) {
                const data = snapshot.data();
                if (
                  typeof data.anniversaryDate === 'string' &&
                  data.anniversaryDate
                ) {
                  setAnniversary({
                    date: data.anniversaryDate,
                    label:
                      typeof data.anniversaryLabel === 'string' &&
                      data.anniversaryLabel.trim()
                        ? data.anniversaryLabel.trim()
                        : '記念日',
                    updatedAt:
                      typeof data.anniversaryUpdatedAt === 'number'
                        ? data.anniversaryUpdatedAt
                        : 0,
                  });
                } else {
                  setAnniversary(null);
                }
                setPillTracker(parsePillTracker(data.pillTracker));
                setExpenseRecords(parseExpenseRecords(data.expenseRecords));
                setPackingTemplates(
                  parsePackingTemplates(data.packingTemplates)
                );
              } else {
                setAnniversary(null);
                setPillTracker(EMPTY_PILL_TRACKER);
                setExpenseRecords([]);
                setPackingTemplates([]);
              }
              setConfigLoaded(true);
              markSynced('config', snapshot.metadata.fromCache);
            },
            (err) => {
              setError(formatFirestoreError(err));
              setConfigLoaded(true);
              markSynced('config', false);
            }
          )
        );
        return;
      }

      if (key === 'events') {
        const eventsQuery = query(
          collection(firestore, 'events'),
          orderBy('date', 'asc')
        );
        unsubs.push(
          onSnapshot(
            eventsQuery,
            { includeMetadataChanges: true },
            (snapshot) => {
              const nextEvents: BoardEvent[] = snapshot.docs.map((docSnap) => {
                const data = docSnap.data();
                return {
                  id: docSnap.id,
                  title:
                    typeof data.title === 'string' && data.title.trim()
                      ? data.title
                      : '予定',
                  date: typeof data.date === 'string' ? data.date : '',
                  memo: typeof data.memo === 'string' ? data.memo : '',
                  emoji:
                    typeof data.emoji === 'string' && data.emoji.trim()
                      ? data.emoji
                      : 'calendar',
                  reminder: parseEventReminder(data.reminder),
                  createdAt:
                    typeof data.createdAt === 'number' ? data.createdAt : 0,
                  updatedAt:
                    typeof data.updatedAt === 'number' ? data.updatedAt : 0,
                };
              });
              setEvents(nextEvents);
              setEventsLoaded(true);
              markSynced('events', snapshot.metadata.fromCache);

              // 旧 app/config の予定を1回だけ events コレクションへ自動引き継ぎ
              if (
                snapshot.empty &&
                !snapshot.metadata.fromCache &&
                !migrationCheckedRef.current
              ) {
                migrationCheckedRef.current = true;
                void (async () => {
                  try {
                    const configRef = doc(firestore, 'app', 'config');
                    const configSnap = await getDoc(configRef);
                    if (!configSnap.exists()) return;
                    const data = configSnap.data();
                    if (data.migratedToEvents === true) return;
                    if (
                      typeof data.targetDate !== 'string' ||
                      !data.targetDate
                    ) {
                      return;
                    }

                    const now = Date.now();
                    await addDoc(collection(firestore, 'events'), {
                      title:
                        typeof data.targetTitle === 'string' &&
                        data.targetTitle.trim()
                          ? data.targetTitle.trim()
                          : '次のデート',
                      date: data.targetDate,
                      memo:
                        typeof data.memo === 'string' ? data.memo.trim() : '',
                      emoji: 'calendar',
                      createdAt: now,
                      updatedAt: now,
                    });
                    await setDoc(
                      configRef,
                      { migratedToEvents: true },
                      { merge: true }
                    );
                  } catch {
                    // 引き継ぎ失敗時はスキップ
                  }
                })();
              }
            },
            (err) => {
              setError(formatFirestoreError(err));
              setEventsLoaded(true);
              markSynced('events', false);
            }
          )
        );
        return;
      }

      if (key === 'items') {
        const itemsQuery = query(
          collection(firestore, 'items'),
          orderBy('createdAt', 'desc')
        );
        unsubs.push(
          onSnapshot(
            itemsQuery,
            { includeMetadataChanges: true },
            (snapshot) => {
              const nextItems: WishItem[] = snapshot.docs.map((docSnap) => {
                const data = docSnap.data();
                return {
                  id: docSnap.id,
                  title: typeof data.title === 'string' ? data.title : '',
                  category: isValidCategory(data.category)
                    ? data.category
                    : 'eat',
                  priority: isValidPriority(data.priority)
                    ? data.priority
                    : 'medium',
                  done: Boolean(data.done),
                  createdAt:
                    typeof data.createdAt === 'number' ? data.createdAt : 0,
                };
              });
              setItems(nextItems);
              setItemsLoaded(true);
              markSynced('items', snapshot.metadata.fromCache);
            },
            (err) => {
              setError(formatFirestoreError(err));
              setItemsLoaded(true);
              markSynced('items', false);
            }
          )
        );
        return;
      }

      if (key === 'profiles') {
        unsubs.push(
          onSnapshot(
            collection(firestore, 'profiles'),
            { includeMetadataChanges: true },
            (snapshot) => {
              const nextProfiles: UserProfile[] = snapshot.docs.map(
                (docSnap) => {
                  const data = docSnap.data();
                  const statusMessage =
                    typeof data.statusMessage === 'string'
                      ? data.statusMessage
                      : '';
                  const updatedAt =
                    typeof data.updatedAt === 'number' ? data.updatedAt : 0;
                  const statusUpdatedAt =
                    typeof data.statusUpdatedAt === 'number'
                      ? data.statusUpdatedAt
                      : statusMessage
                        ? updatedAt
                        : 0;
                  return {
                    uid: docSnap.id,
                    displayName:
                      typeof data.displayName === 'string' &&
                      data.displayName.trim()
                        ? data.displayName
                        : 'ユーザー',
                    statusMessage,
                    statusUpdatedAt,
                    partnerReaction: parsePartnerReaction(data.partnerReaction),
                    pushSubscriptions: parsePushSubscriptions(
                      data.pushSubscriptions
                    ),
                    avatarType: data.avatarType === 'image' ? 'image' : 'emoji',
                    avatarEmoji:
                      typeof data.avatarEmoji === 'string' &&
                      data.avatarEmoji.trim()
                        ? data.avatarEmoji
                        : 'snowflake',
                    avatarBg: isValidAvatarBg(data.avatarBg)
                      ? data.avatarBg
                      : 'ice',
                    avatarImage:
                      typeof data.avatarImage === 'string'
                        ? data.avatarImage
                        : '',
                    updatedAt,
                  };
                }
              );
              setProfiles(nextProfiles);
              setProfilesLoaded(true);
              markSynced('profiles', snapshot.metadata.fromCache);
            },
            (err) => {
              setError(formatFirestoreError(err));
              setProfilesLoaded(true);
              markSynced('profiles', false);
            }
          )
        );
        return;
      }

      if (key === 'memories') {
        const memoriesQuery = query(
          collection(firestore, 'memories'),
          orderBy('date', 'desc')
        );
        unsubs.push(
          onSnapshot(
            memoriesQuery,
            { includeMetadataChanges: true },
            (snapshot) => {
              const nextMemories: MemoryEntry[] = snapshot.docs.map(
                (docSnap) => {
                  const data = docSnap.data();
                  return {
                    id: docSnap.id,
                    title: typeof data.title === 'string' ? data.title : '',
                    date: typeof data.date === 'string' ? data.date : '',
                    place: typeof data.place === 'string' ? data.place : '',
                    note: typeof data.note === 'string' ? data.note : '',
                    photoDataUrl:
                      typeof data.photoDataUrl === 'string'
                        ? data.photoDataUrl
                        : '',
                    authorUid:
                      typeof data.authorUid === 'string' ? data.authorUid : '',
                    createdAt:
                      typeof data.createdAt === 'number' ? data.createdAt : 0,
                    updatedAt:
                      typeof data.updatedAt === 'number' ? data.updatedAt : 0,
                  };
                }
              );
              setMemories(nextMemories);
              setMemoriesLoaded(true);
              markSynced('memories', snapshot.metadata.fromCache);
            },
            (err) => {
              setError(formatFirestoreError(err));
              setMemoriesLoaded(true);
              markSynced('memories', false);
            }
          )
        );
        return;
      }

      if (key === 'notes') {
        const notesQuery = query(
          collection(firestore, 'notes'),
          orderBy('updatedAt', 'desc')
        );
        unsubs.push(
          onSnapshot(
            notesQuery,
            { includeMetadataChanges: true },
            (snapshot) => {
              const nextNotes: SharedNote[] = snapshot.docs.map((docSnap) => {
                const data = docSnap.data();
                return {
                  id: docSnap.id,
                  title: typeof data.title === 'string' ? data.title : '',
                  body: typeof data.body === 'string' ? data.body : '',
                  tag: isValidNoteTag(data.tag) ? data.tag : 'memo',
                  url: typeof data.url === 'string' ? data.url : '',
                  pinned: Boolean(data.pinned),
                  createdAt:
                    typeof data.createdAt === 'number' ? data.createdAt : 0,
                  updatedAt:
                    typeof data.updatedAt === 'number' ? data.updatedAt : 0,
                };
              });
              setNotes(nextNotes);
              setNotesLoaded(true);
              markSynced('notes', snapshot.metadata.fromCache);
            },
            (err) => {
              setError(formatFirestoreError(err));
              setNotesLoaded(true);
              markSynced('notes', false);
            }
          )
        );
      }
    };

    const allKeys: CollectionKey[] = [
      'config',
      'events',
      'items',
      'profiles',
      'notes',
      'memories',
    ];
    const primaryKeys = getPrimaryCollectionsForTab(initialTabRef.current);
    const secondaryKeys = allKeys.filter((k) => !primaryKeys.includes(k));

    // 1. 現在アクティブなタブに必要なデータだけ即時購読
    primaryKeys.forEach(subscribeCollection);

    // 2. 非アクティブタブ（特に写真を含む memories）はアイドル時に裏側から購読
    const cancelDeferred = scheduleDeferred(() => {
      secondaryKeys.forEach(subscribeCollection);
    }, 80);

    return () => {
      disposed = true;
      window.clearTimeout(syncTimeoutId);
      cancelDeferred();
      unsubs.forEach((fn) => fn());
    };
  }, [enabled]);

  // 最新スナップショットを localStorage へデバウンス保存（次回リロード即時描画用）
  useEffect(() => {
    if (!enabled || !currentUser) return;
    const anyLoaded =
      configLoaded ||
      eventsLoaded ||
      itemsLoaded ||
      profilesLoaded ||
      memoriesLoaded ||
      notesLoaded;
    if (!anyLoaded) return;

    const timer = window.setTimeout(() => {
      writeBoardSnapshot(currentUser.uid, {
        anniversary,
        pillTracker,
        expenseRecords,
        packingTemplates,
        events,
        items,
        profiles,
        memories,
        notes,
      });
      setHasCachedSnapshot(true);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [
    enabled,
    currentUser,
    configLoaded,
    eventsLoaded,
    itemsLoaded,
    profilesLoaded,
    memoriesLoaded,
    notesLoaded,
    anniversary,
    pillTracker,
    expenseRecords,
    packingTemplates,
    events,
    items,
    profiles,
    memories,
    notes,
  ]);

  const autoProfileInitRef = useRef<string | null>(null);

  // 初回ログイン時に自分のプロフィールが Firestore に未登録なら自動登録
  useEffect(() => {
    if (!enabled || !db || !profilesLoaded || !currentUser) return;
    const exists = profiles.some((p) => p.uid === currentUser.uid);
    if (exists) {
      autoProfileInitRef.current = currentUser.uid;
      return;
    }
    if (autoProfileInitRef.current === currentUser.uid) return;
    autoProfileInitRef.current = currentUser.uid;

    const initial = createFallbackProfile(currentUser);
    void setDoc(
      doc(db, 'profiles', currentUser.uid),
      {
        ...initial,
        updatedAt: Date.now(),
      },
      { merge: true }
    ).catch(() => {
      // 権限エラー等の場合は手動保存に委ねる
    });
  }, [enabled, profilesLoaded, profiles, currentUser]);

  const myProfile = useMemo(() => {
    if (!effectiveUser) return createFallbackProfile(null);
    const stored = profiles.find((p) => p.uid === effectiveUser.uid);
    return stored ?? createFallbackProfile(effectiveUser);
  }, [effectiveUser, profiles]);

  const partnerProfile = useMemo(() => {
    if (!effectiveUser) return null;
    return profiles.find((p) => p.uid !== effectiveUser.uid) ?? null;
  }, [effectiveUser, profiles]);

  // ヘッダーの同期アイコンタップ用：画面を消さずにサーバーから最新を再取得
  const refreshNow = useCallback(async () => {
    if (!enabled || !db || isRefreshing) return;
    const firestore = db;
    setIsRefreshing(true);
    setError(null);
    try {
      const targetKeys = Array.from(
        new Set<CollectionKey>([
          ...getPrimaryCollectionsForTab(activeTab),
          'config',
        ])
      );
      await Promise.all(
        targetKeys.map(async (key) => {
          if (key === 'config') {
            await getDocFromServer(doc(firestore, 'app', 'config'));
          } else if (key === 'events') {
            await getDocsFromServer(
              query(collection(firestore, 'events'), orderBy('date', 'asc'))
            );
          } else if (key === 'items') {
            await getDocsFromServer(
              query(collection(firestore, 'items'), orderBy('createdAt', 'desc'))
            );
          } else if (key === 'profiles') {
            await getDocsFromServer(collection(firestore, 'profiles'));
          } else if (key === 'memories') {
            await getDocsFromServer(
              query(collection(firestore, 'memories'), orderBy('date', 'desc'))
            );
          } else if (key === 'notes') {
            await getDocsFromServer(
              query(collection(firestore, 'notes'), orderBy('updatedAt', 'desc'))
            );
          }
        })
      );
      showToast('最新データに同期しました');
    } catch {
      showToast('オフラインのためキャッシュを表示中です');
    } finally {
      setIsRefreshing(false);
    }
  }, [activeTab, enabled, isRefreshing, showToast]);

  const saveAnniversary = useCallback(
    async (date: string, label: string) => {
      if (!db || !date) return;
      const firestore = db;
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'app', 'config'),
            {
              anniversaryDate: date,
              anniversaryLabel: label.trim() || '記念日',
              anniversaryUpdatedAt: Date.now(),
            },
            { merge: true }
          );
        },
        '記念日を保存しました',
        true
      );
    },
    [runWrite]
  );

  const savePillConfig = useCallback(
    async (input: PillConfigInput) => {
      if (!db || !input.sheetStartDate) return;
      const firestore = db;
      // Firestore に undefined を書かないように正規化
      const nextConfig: PillConfig = {
        pillType: input.pillType,
        ...(input.presetId ? { presetId: input.presetId } : {}),
        ...(input.customName?.trim()
          ? { customName: input.customName.trim() }
          : {}),
        trackingMode: input.trackingMode ?? 'pill',
        sheetStartDate: input.sheetStartDate,
        activeDays: input.activeDays,
        breakDays: input.breakDays,
        isPlacebo: input.isPlacebo,
        periodOffsetDays: input.periodOffsetDays,
        periodDurationDays: input.periodDurationDays,
        pmsLeadDays: input.pmsLeadDays ?? 7,
        ...(input.reminderTime && /^\d{2}:\d{2}$/.test(input.reminderTime)
          ? { reminderTime: input.reminderTime }
          : {}),
        ...(typeof input.remainingSheets === 'number' &&
        !Number.isNaN(input.remainingSheets) &&
        input.remainingSheets >= 0
          ? { remainingSheets: Math.min(24, Math.floor(input.remainingSheets)) }
          : {}),
        updatedAt: Date.now(),
      };
      const nextTracker: PillTrackerData = {
        ...pillTracker,
        config: nextConfig,
      };
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'app', 'config'),
            { pillTracker: nextTracker },
            { merge: true }
          );
        },
        input.trackingMode === 'natural'
          ? '周期設定を保存しました'
          : 'ピル設定を保存しました',
        true
      );
    },
    [pillTracker, runWrite]
  );

  const savePillReminder = useCallback(
    async (nextEnabled: boolean, nextTime: string) => {
      if (!db) return;
      const firestore = db;
      const normalizedTime = /^\d{2}:\d{2}$/.test(nextTime)
        ? nextTime
        : '22:00';
      const prev = pillTracker.reminder;
      const timeChanged = prev?.time !== normalizedTime || !prev?.enabled;
      const nextReminder: PillReminderConfig = {
        enabled: nextEnabled,
        time: normalizedTime,
        ...(!timeChanged && prev?.lastNotifiedDate
          ? { lastNotifiedDate: prev.lastNotifiedDate }
          : {}),
        updatedAt: Date.now(),
      };
      const nextConfig: PillConfig | null = pillTracker.config
        ? {
            ...pillTracker.config,
            reminderTime: nextEnabled
              ? normalizedTime
              : pillTracker.config.reminderTime,
            updatedAt: Date.now(),
          }
        : null;
      const nextTracker: PillTrackerData = {
        ...pillTracker,
        config: nextConfig,
        reminder: nextReminder,
      };
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'app', 'config'),
            { pillTracker: nextTracker },
            { merge: true }
          );
        },
        nextEnabled
          ? `ピル定時通知を ${normalizedTime} に設定しました`
          : 'ピル定時通知をオフにしました',
        true
      );
    },
    [pillTracker, runWrite]
  );

  const updateRemainingSheets = useCallback(
    async (delta: number) => {
      if (!db || !pillTracker.config) return;
      const firestore = db;
      const current = pillTracker.config.remainingSheets ?? 0;
      const nextVal = Math.max(0, Math.min(24, current + delta));
      const nextTracker: PillTrackerData = {
        ...pillTracker,
        config: {
          ...pillTracker.config,
          remainingSheets: nextVal,
          updatedAt: Date.now(),
        },
      };
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'app', 'config'),
            { pillTracker: nextTracker },
            { merge: true }
          );
        },
        delta > 0 ? '予備シートを追加しました' : '予備シート数を更新しました'
      );
    },
    [pillTracker, runWrite]
  );

  const saveDailyHealthLog = useCallback(
    async (dateStr: string, input: DailyHealthLogInput) => {
      if (!db || !dateStr) return;
      const firestore = db;
      const trimmedNote = input.note.trim();
      const hasContent = Boolean(
        input.condition ||
          input.symptoms.length > 0 ||
          input.careRequest ||
          trimmedNote
      );
      const nextDailyLogs = { ...pillTracker.dailyLogs };
      if (!hasContent) {
        delete nextDailyLogs[dateStr];
      } else {
        nextDailyLogs[dateStr] = {
          ...(input.condition ? { condition: input.condition } : {}),
          symptoms: input.symptoms,
          ...(input.careRequest ? { careRequest: input.careRequest } : {}),
          note: trimmedNote,
          updatedAt: Date.now(),
        };
      }
      const nextTracker: PillTrackerData = {
        ...pillTracker,
        dailyLogs: nextDailyLogs,
      };
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'app', 'config'),
            { pillTracker: nextTracker },
            { merge: true }
          );
        },
        hasContent ? '体調を記録しました' : '体調記録をクリアしました',
        true
      );
    },
    [pillTracker, runWrite]
  );

  const togglePillLog = useCallback(
    async (dateStr: string) => {
      if (!db || !dateStr) return;
      const firestore = db;
      const exists = Boolean(pillTracker.pillLogs[dateStr]);
      const nextLogs = { ...pillTracker.pillLogs };
      if (exists) {
        delete nextLogs[dateStr];
      } else {
        nextLogs[dateStr] = { takenAt: getCurrentTimeString() };
      }
      const nextTracker: PillTrackerData = {
        ...pillTracker,
        pillLogs: nextLogs,
      };
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'app', 'config'),
            { pillTracker: nextTracker },
            { merge: true }
          );
        },
        exists ? '服用記録を取り消しました' : '服用を記録しました'
      );
    },
    [pillTracker, runWrite]
  );

  const savePeriodRecord = useCallback(
    async (input: PeriodRecordInput, editId?: string) => {
      if (!db || !input.startDate) return;
      const firestore = db;
      const now = Date.now();
      const nextRecords = editId
        ? pillTracker.periodRecords.map((r) =>
            r.id === editId
              ? {
                  ...r,
                  startDate: input.startDate,
                  endDate: input.endDate,
                  condition: input.condition,
                  note: input.note.trim(),
                  updatedAt: now,
                }
              : r
          )
        : [
            {
              id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
              startDate: input.startDate,
              endDate: input.endDate,
              condition: input.condition,
              note: input.note.trim(),
              updatedAt: now,
            },
            ...pillTracker.periodRecords,
          ];
      nextRecords.sort((a, b) => b.startDate.localeCompare(a.startDate));
      const nextTracker: PillTrackerData = {
        ...pillTracker,
        periodRecords: nextRecords,
      };
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'app', 'config'),
            { pillTracker: nextTracker },
            { merge: true }
          );
        },
        editId ? '生理記録を更新しました' : '生理記録を保存しました',
        true
      );
    },
    [pillTracker, runWrite]
  );

  const deletePeriodRecord = useCallback(
    async (id: string) => {
      if (!db) return;
      const firestore = db;
      const nextTracker: PillTrackerData = {
        ...pillTracker,
        periodRecords: pillTracker.periodRecords.filter((r) => r.id !== id),
      };
      await runWrite(async () => {
        await setDoc(
          doc(firestore, 'app', 'config'),
          { pillTracker: nextTracker },
          { merge: true }
        );
      }, '生理記録を削除しました');
    },
    [pillTracker, runWrite]
  );

  const addEvent = useCallback(
    async (input: EventInput) => {
      if (!db) return;
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle || !input.date) return;
      const firestore = db;
      const now = Date.now();
      const reminder = sanitizeEventReminderForWrite(
        input.date,
        input.reminder
      );
      await runWrite(async () => {
        await addDoc(collection(firestore, 'events'), {
          title: trimmedTitle,
          date: input.date,
          memo: input.memo.trim(),
          emoji: input.emoji || 'calendar',
          reminder,
          createdAt: now,
          updatedAt: now,
        });
      }, '予定を追加しました');
    },
    [runWrite]
  );

  const updateEvent = useCallback(
    async (id: string, input: EventInput) => {
      if (!db) return;
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle || !input.date) return;
      const firestore = db;
      const existing = events.find((e) => e.id === id);
      const reminder = sanitizeEventReminderForWrite(
        input.date,
        input.reminder,
        existing?.reminder
      );
      await runWrite(async () => {
        await updateDoc(doc(firestore, 'events', id), {
          title: trimmedTitle,
          date: input.date,
          memo: input.memo.trim(),
          emoji: input.emoji || 'calendar',
          reminder,
          updatedAt: Date.now(),
        });
      }, '予定を更新しました');
    },
    [events, runWrite]
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      if (!db) return;
      const firestore = db;
      await runWrite(async () => {
        await deleteDoc(doc(firestore, 'events', id));
      }, '予定を削除しました');
    },
    [runWrite]
  );

  const saveMyProfile = useCallback(
    async (input: ProfileInput) => {
      if (!db || !currentUser) return;
      const firestore = db;
      const now = Date.now();
      const trimmedStatus = input.statusMessage.trim();
      const statusChanged = trimmedStatus !== myProfile.statusMessage;
      const nextStatusUpdatedAt = statusChanged
        ? trimmedStatus
          ? now
          : 0
        : (myProfile.statusUpdatedAt ?? (trimmedStatus ? myProfile.updatedAt : 0));

      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'profiles', currentUser.uid),
            {
              uid: currentUser.uid,
              displayName: input.displayName.trim() || '自分',
              statusMessage: trimmedStatus,
              statusUpdatedAt: nextStatusUpdatedAt,
              avatarType: input.avatarType,
              avatarEmoji: input.avatarEmoji || 'snowflake',
              avatarBg: input.avatarBg,
              avatarImage: input.avatarImage,
              updatedAt: now,
            },
            { merge: true }
          );
        },
        'プロフィールを保存しました',
        true
      );
    },
    [currentUser, myProfile.statusMessage, myProfile.statusUpdatedAt, myProfile.updatedAt, runWrite]
  );

  const updateMyStatus = useCallback(
    async (statusMessage: string) => {
      if (!db || !currentUser) return;
      const firestore = db;
      const trimmed = statusMessage.trim();
      const now = Date.now();
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'profiles', currentUser.uid),
            {
              uid: currentUser.uid,
              displayName: myProfile.displayName,
              statusMessage: trimmed,
              statusUpdatedAt: trimmed ? now : 0,
              updatedAt: now,
            },
            { merge: true }
          );
        },
        trimmed ? 'ステータスを更新しました' : 'ステータスをクリアしました'
      );
    },
    [currentUser, myProfile.displayName, runWrite]
  );

  const upsertMyPushSubscription = useCallback(
    async (record: PushSubscriptionRecord) => {
      if (!db || !currentUser || !record.endpoint) return;
      const firestore = db;
      const currentList = myProfile.pushSubscriptions ?? [];
      const filtered = currentList.filter((s) => s.endpoint !== record.endpoint);
      const nextList = [record, ...filtered].slice(0, 8);
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'profiles', currentUser.uid),
            {
              uid: currentUser.uid,
              pushSubscriptions: nextList,
              updatedAt: Date.now(),
            },
            { merge: true }
          );
        },
        'この端末での通知を有効にしました',
        true
      );
    },
    [currentUser, myProfile.pushSubscriptions, runWrite]
  );

  const removeMyPushSubscription = useCallback(
    async (endpoint: string) => {
      if (!db || !currentUser || !endpoint) return;
      const firestore = db;
      const currentList = myProfile.pushSubscriptions ?? [];
      const nextList = currentList.filter((s) => s.endpoint !== endpoint);
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'profiles', currentUser.uid),
            {
              uid: currentUser.uid,
              pushSubscriptions: nextList,
              updatedAt: Date.now(),
            },
            { merge: true }
          );
        },
        'この端末での通知をオフにしました',
        true
      );
    },
    [currentUser, myProfile.pushSubscriptions, runWrite]
  );

  const setPartnerReaction = useCallback(
    async (key: ProfileReactionKey | null, targetStatusUpdatedAt: number) => {
      if (!db || !currentUser) return;
      const firestore = db;
      const now = Date.now();
      const nextReaction: PartnerReaction | null = key
        ? {
            key,
            targetStatusUpdatedAt,
            updatedAt: now,
          }
        : null;
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'profiles', currentUser.uid),
            {
              uid: currentUser.uid,
              partnerReaction: nextReaction,
            },
            { merge: true }
          );
        },
        key ? 'リアクションを送りました' : 'リアクションを取り消しました'
      );
    },
    [currentUser, runWrite]
  );

  const addItem = useCallback(
    async (title: string, category: Category, priority: Priority = 'medium') => {
      if (!db) return;
      const trimmed = title.trim();
      if (!trimmed) return;
      const firestore = db;
      await runWrite(async () => {
        await addDoc(collection(firestore, 'items'), {
          title: trimmed,
          category,
          priority,
          done: false,
          createdAt: Date.now(),
        });
      }, 'リストに追加しました');
    },
    [runWrite]
  );

  const updateItem = useCallback(
    async (
      id: string,
      title: string,
      category: Category,
      priority: Priority = 'medium'
    ) => {
      if (!db) return;
      const trimmed = title.trim();
      if (!trimmed) return;
      const firestore = db;
      await runWrite(async () => {
        await updateDoc(doc(firestore, 'items', id), {
          title: trimmed,
          category,
          priority,
        });
      }, 'リストを更新しました');
    },
    [runWrite]
  );

  const toggleItem = useCallback(
    async (id: string) => {
      if (!db) return;
      const target = items.find((item) => item.id === id);
      if (!target) return;
      const firestore = db;
      const nextDone = !target.done;
      await runWrite(
        async () => {
          await updateDoc(doc(firestore, 'items', id), {
            done: nextDone,
          });
        },
        nextDone ? '完了にしました' : '未完了に戻しました'
      );
    },
    [items, runWrite]
  );

  const deleteItem = useCallback(
    async (id: string) => {
      if (!db) return;
      const firestore = db;
      await runWrite(async () => {
        await deleteDoc(doc(firestore, 'items', id));
      }, '項目を削除しました');
    },
    [runWrite]
  );

  const addMemory = useCallback(
    async (input: MemoryInput) => {
      if (!db || !currentUser) return;
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle || !input.date) return;
      const firestore = db;
      const now = Date.now();
      await runWrite(
        async () => {
          await addDoc(collection(firestore, 'memories'), {
            title: trimmedTitle,
            date: input.date,
            place: input.place.trim(),
            note: input.note.trim(),
            photoDataUrl: input.photoDataUrl,
            authorUid: currentUser.uid,
            createdAt: now,
            updatedAt: now,
          });
        },
        '記録を保存しました',
        true
      );
    },
    [currentUser, runWrite]
  );

  const updateMemory = useCallback(
    async (id: string, input: MemoryInput) => {
      if (!db) return;
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle || !input.date) return;
      const firestore = db;
      await runWrite(
        async () => {
          await updateDoc(doc(firestore, 'memories', id), {
            title: trimmedTitle,
            date: input.date,
            place: input.place.trim(),
            note: input.note.trim(),
            photoDataUrl: input.photoDataUrl,
            updatedAt: Date.now(),
          });
        },
        '記録を更新しました',
        true
      );
    },
    [runWrite]
  );

  const deleteMemory = useCallback(
    async (id: string) => {
      if (!db) return;
      const firestore = db;
      await runWrite(async () => {
        await deleteDoc(doc(firestore, 'memories', id));
      }, '記録を削除しました');
    },
    [runWrite]
  );

  const addNote = useCallback(
    async (input: NoteInput) => {
      if (!db) return;
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle) return;
      const firestore = db;
      const now = Date.now();
      await runWrite(
        async () => {
          await addDoc(collection(firestore, 'notes'), {
            title: trimmedTitle,
            body: input.body.trim(),
            tag: input.tag,
            url: input.url.trim(),
            pinned: false,
            createdAt: now,
            updatedAt: now,
          });
        },
        'ノートを保存しました',
        true
      );
    },
    [runWrite]
  );

  const updateNote = useCallback(
    async (id: string, input: NoteInput) => {
      if (!db) return;
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle) return;
      const firestore = db;
      await runWrite(
        async () => {
          await updateDoc(doc(firestore, 'notes', id), {
            title: trimmedTitle,
            body: input.body.trim(),
            tag: input.tag,
            url: input.url.trim(),
            updatedAt: Date.now(),
          });
        },
        'ノートを更新しました',
        true
      );
    },
    [runWrite]
  );

  const toggleNotePin = useCallback(
    async (id: string) => {
      if (!db) return;
      const target = notes.find((n) => n.id === id);
      if (!target) return;
      const firestore = db;
      const nextPinned = !target.pinned;
      await runWrite(
        async () => {
          await updateDoc(doc(firestore, 'notes', id), {
            pinned: nextPinned,
          });
        },
        nextPinned ? 'ピン留めしました' : 'ピン留めを解除しました'
      );
    },
    [notes, runWrite]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      if (!db) return;
      const firestore = db;
      await runWrite(async () => {
        await deleteDoc(doc(firestore, 'notes', id));
      }, 'ノートを削除しました');
    },
    [runWrite]
  );

  // 立て替え精算（app/config.expenseRecords に保存・firestore.rules 変更不要）
  const addExpense = useCallback(
    async (input: ExpenseInput) => {
      if (!db) return;
      const trimmedTitle = input.title.trim();
      const amount = Math.round(Number(input.amount));
      if (!trimmedTitle || !Number.isFinite(amount) || amount <= 0 || !input.payerUid) {
        return;
      }
      const firestore = db;
      const now = Date.now();
      const nextList: ExpenseRecord[] = [
        {
          id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
          title: trimmedTitle,
          amount,
          payerUid: input.payerUid,
          splitMode: input.splitMode,
          date: input.date,
          createdAt: now,
        },
        ...expenseRecords,
      ];
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'app', 'config'),
            { expenseRecords: nextList },
            { merge: true }
          );
        },
        '立て替えを記録しました',
        true
      );
    },
    [expenseRecords, runWrite]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      if (!db) return;
      const firestore = db;
      const nextList = expenseRecords.filter((r) => r.id !== id);
      await runWrite(async () => {
        await setDoc(
          doc(firestore, 'app', 'config'),
          { expenseRecords: nextList },
          { merge: true }
        );
      }, '立て替えを削除しました');
    },
    [expenseRecords, runWrite]
  );

  const settleAllExpenses = useCallback(async () => {
    if (!db) return;
    const firestore = db;
    await runWrite(async () => {
      await setDoc(
        doc(firestore, 'app', 'config'),
        { expenseRecords: [] },
        { merge: true }
      );
    }, '精算完了としてリセットしました');
  }, [runWrite]);

  // 持ち物チェックリスト（app/config.packingTemplates に保存・firestore.rules 変更不要）
  const savePackingTemplates = useCallback(
    async (nextTemplates: PackingTemplate[], message: string, rethrow = false) => {
      if (!db) return;
      const firestore = db;
      await runWrite(
        async () => {
          await setDoc(
            doc(firestore, 'app', 'config'),
            { packingTemplates: nextTemplates },
            { merge: true }
          );
        },
        message,
        rethrow
      );
    },
    [runWrite]
  );

  const createPackingTemplate = useCallback(
    async (title: string, initialLabels: string[] = []): Promise<string | null> => {
      const trimmed = title.trim();
      if (!trimmed) return null;
      const now = Date.now();
      const id = `pack-${now}-${Math.random().toString(36).slice(2, 7)}`;
      const items: PackingItem[] = initialLabels
        .map((label) => label.trim())
        .filter(Boolean)
        .map((label, idx) => ({
          id: `item-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          label,
          checked: false,
        }));
      const nextTemplates: PackingTemplate[] = [
        { id, title: trimmed, items, updatedAt: now },
        ...packingTemplates,
      ];
      await savePackingTemplates(
        nextTemplates,
        '持ち物テンプレートを作成しました',
        true
      );
      return id;
    },
    [packingTemplates, savePackingTemplates]
  );

  const renamePackingTemplate = useCallback(
    async (templateId: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const now = Date.now();
      const nextTemplates = packingTemplates.map((t) =>
        t.id === templateId ? { ...t, title: trimmed, updatedAt: now } : t
      );
      await savePackingTemplates(nextTemplates, 'テンプレート名を更新しました', true);
    },
    [packingTemplates, savePackingTemplates]
  );

  const deletePackingTemplate = useCallback(
    async (templateId: string) => {
      const nextTemplates = packingTemplates.filter((t) => t.id !== templateId);
      await savePackingTemplates(nextTemplates, 'テンプレートを削除しました');
    },
    [packingTemplates, savePackingTemplates]
  );

  const addPackingItem = useCallback(
    async (templateId: string, label: string) => {
      const trimmed = label.trim();
      if (!trimmed) return;
      const now = Date.now();
      const nextTemplates = packingTemplates.map((t) =>
        t.id === templateId
          ? {
              ...t,
              items: [
                ...t.items,
                {
                  id: `item-${now}-${Math.random().toString(36).slice(2, 6)}`,
                  label: trimmed,
                  checked: false,
                },
              ],
              updatedAt: now,
            }
          : t
      );
      await savePackingTemplates(nextTemplates, '持ち物を追加しました', true);
    },
    [packingTemplates, savePackingTemplates]
  );

  const togglePackingItem = useCallback(
    async (templateId: string, itemId: string) => {
      const nextTemplates = packingTemplates.map((t) =>
        t.id === templateId
          ? {
              ...t,
              items: t.items.map((item) =>
                item.id === itemId ? { ...item, checked: !item.checked } : item
              ),
              updatedAt: Date.now(),
            }
          : t
      );
      await savePackingTemplates(nextTemplates, 'チェックを更新しました');
    },
    [packingTemplates, savePackingTemplates]
  );

  const deletePackingItem = useCallback(
    async (templateId: string, itemId: string) => {
      const nextTemplates = packingTemplates.map((t) =>
        t.id === templateId
          ? {
              ...t,
              items: t.items.filter((item) => item.id !== itemId),
              updatedAt: Date.now(),
            }
          : t
      );
      await savePackingTemplates(nextTemplates, '持ち物を削除しました');
    },
    [packingTemplates, savePackingTemplates]
  );

  const resetPackingChecks = useCallback(
    async (templateId: string) => {
      const nextTemplates = packingTemplates.map((t) =>
        t.id === templateId
          ? {
              ...t,
              items: t.items.map((item) => ({ ...item, checked: false })),
              updatedAt: Date.now(),
            }
          : t
      );
      await savePackingTemplates(nextTemplates, 'チェックをリセットしました');
    },
    [packingTemplates, savePackingTemplates]
  );

  const loading =
    enabled &&
    (!configLoaded ||
      !eventsLoaded ||
      !itemsLoaded ||
      !profilesLoaded ||
      !memoriesLoaded ||
      !notesLoaded);

  const tabReady: Record<TabKey, boolean> = useMemo(
    () => ({
      home:
        hasCachedSnapshot ||
        !enabled ||
        (configLoaded && eventsLoaded && profilesLoaded),
      calendar:
        hasCachedSnapshot || !enabled || (configLoaded && eventsLoaded),
      list: hasCachedSnapshot || !enabled || itemsLoaded,
      memories: hasCachedSnapshot || !enabled || memoriesLoaded,
      notes: hasCachedSnapshot || !enabled || (notesLoaded && configLoaded),
    }),
    [
      hasCachedSnapshot,
      enabled,
      configLoaded,
      eventsLoaded,
      profilesLoaded,
      itemsLoaded,
      memoriesLoaded,
      notesLoaded,
    ]
  );

  const isOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;
  const activeTabPrimarySynced = useMemo(() => {
    const required = getPrimaryCollectionsForTab(activeTab);
    return required.every((k) => serverSynced[k]);
  }, [activeTab, serverSynced]);

  const isRevalidating =
    enabled && !isOffline && !syncTimedOut && !activeTabPrimarySynced;
  const isSyncing = isRefreshing || isRevalidating;
  const isSaving = pendingWrites > 0;

  return {
    anniversary,
    pillTracker,
    expenseRecords,
    packingTemplates,
    events,
    items,
    profiles,
    memories,
    notes,
    myProfile,
    partnerProfile,
    loading,
    tabReady,
    hasCachedSnapshot,
    isSyncing,
    isSaving,
    toast,
    error,
    notifyToast: showToast,
    refreshNow,
    saveAnniversary,
    savePillConfig,
    savePillReminder,
    togglePillLog,
    savePeriodRecord,
    deletePeriodRecord,
    saveDailyHealthLog,
    updateRemainingSheets,
    addEvent,
    updateEvent,
    deleteEvent,
    saveMyProfile,
    updateMyStatus,
    setPartnerReaction,
    upsertMyPushSubscription,
    removeMyPushSubscription,
    addItem,
    updateItem,
    toggleItem,
    deleteItem,
    addMemory,
    updateMemory,
    deleteMemory,
    addNote,
    updateNote,
    toggleNotePin,
    deleteNote,
    addExpense,
    deleteExpense,
    settleAllExpenses,
    createPackingTemplate,
    renamePackingTemplate,
    deletePackingTemplate,
    addPackingItem,
    togglePackingItem,
    deletePackingItem,
    resetPackingChecks,
  };
}
