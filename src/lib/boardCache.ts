import type {
  AnniversaryConfig,
  BoardEvent,
  ExpenseRecord,
  MemoryEntry,
  PackingTemplate,
  PillTrackerData,
  SharedNote,
  UserProfile,
  WishItem,
} from '../types/board';

const BOARD_SNAPSHOT_KEY = 'duoplan:board-snapshot:v1';
const MAX_AVATAR_DATA_URL_LENGTH = 32_000;
const MAX_SNAPSHOT_JSON_LENGTH = 450_000;

export type CachedBoardSnapshot = {
  uid: string;
  savedAt: number;
  anniversary: AnniversaryConfig | null;
  pillTracker: PillTrackerData;
  expenseRecords: ExpenseRecord[];
  packingTemplates: PackingTemplate[];
  events: BoardEvent[];
  items: WishItem[];
  profiles: UserProfile[];
  memories: MemoryEntry[];
  notes: SharedNote[];
};

function sanitizeProfileForCache(profile: UserProfile): UserProfile {
  const isLargeDataUrl =
    profile.avatarImage.startsWith('data:') &&
    profile.avatarImage.length > MAX_AVATAR_DATA_URL_LENGTH;
  if (!isLargeDataUrl) return profile;
  return {
    ...profile,
    avatarImage: '',
  };
}

function sanitizeMemoryForCache(entry: MemoryEntry): MemoryEntry {
  // 容量圧迫を防ぐため、大きな Base64 写真 Data URL はスナップショットから除外（IndexedDB から補完）
  if (entry.photoDataUrl.startsWith('data:')) {
    return {
      ...entry,
      photoDataUrl: '',
    };
  }
  return entry;
}

export function buildLightBoardSnapshot(
  uid: string,
  data: Omit<CachedBoardSnapshot, 'uid' | 'savedAt'>,
  now: number = Date.now()
): CachedBoardSnapshot {
  return {
    uid,
    savedAt: now,
    anniversary: data.anniversary,
    pillTracker: data.pillTracker,
    expenseRecords: data.expenseRecords,
    packingTemplates: data.packingTemplates,
    events: data.events,
    items: data.items,
    profiles: data.profiles.map(sanitizeProfileForCache),
    memories: data.memories.map(sanitizeMemoryForCache),
    notes: data.notes,
  };
}

export function readBoardSnapshot(expectedUid: string | null): CachedBoardSnapshot | null {
  if (!expectedUid) return null;
  try {
    const raw = window.localStorage.getItem(BOARD_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedBoardSnapshot> | null;
    if (!parsed || typeof parsed !== 'object' || parsed.uid !== expectedUid) {
      return null;
    }
    if (!parsed.pillTracker || typeof parsed.pillTracker !== 'object') {
      return null;
    }
    return {
      uid: parsed.uid,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : 0,
      anniversary: parsed.anniversary ?? null,
      pillTracker: {
        config: parsed.pillTracker.config ?? null,
        reminder: parsed.pillTracker.reminder ?? null,
        pillLogs: parsed.pillTracker.pillLogs ?? {},
        periodRecords: Array.isArray(parsed.pillTracker.periodRecords)
          ? parsed.pillTracker.periodRecords
          : [],
        dailyLogs: parsed.pillTracker.dailyLogs ?? {},
      },
      expenseRecords: Array.isArray(parsed.expenseRecords)
        ? parsed.expenseRecords
        : [],
      packingTemplates: Array.isArray(parsed.packingTemplates)
        ? parsed.packingTemplates
        : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      items: Array.isArray(parsed.items) ? parsed.items : [],
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      memories: Array.isArray(parsed.memories) ? parsed.memories : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    };
  } catch {
    return null;
  }
}

export function writeBoardSnapshot(
  uid: string,
  data: Omit<CachedBoardSnapshot, 'uid' | 'savedAt'>
): void {
  if (!uid) return;
  try {
    const snapshot = buildLightBoardSnapshot(uid, data);
    const json = JSON.stringify(snapshot);
    if (json.length > MAX_SNAPSHOT_JSON_LENGTH) {
      // 上限超過時は memories/notes 本文をさらに軽量化して再試行
      const compact: CachedBoardSnapshot = {
        ...snapshot,
        memories: snapshot.memories.slice(0, 20),
        notes: snapshot.notes.slice(0, 20),
      };
      const compactJson = JSON.stringify(compact);
      if (compactJson.length <= MAX_SNAPSHOT_JSON_LENGTH) {
        window.localStorage.setItem(BOARD_SNAPSHOT_KEY, compactJson);
      }
      return;
    }
    window.localStorage.setItem(BOARD_SNAPSHOT_KEY, json);
  } catch {
    // QuotaExceededError やプライベートブラウズ制限時は安全に無視
    try {
      window.localStorage.removeItem(BOARD_SNAPSHOT_KEY);
    } catch {
      // ignore
    }
  }
}

export function clearBoardSnapshot(): void {
  try {
    window.localStorage.removeItem(BOARD_SNAPSHOT_KEY);
  } catch {
    // ignore
  }
}
