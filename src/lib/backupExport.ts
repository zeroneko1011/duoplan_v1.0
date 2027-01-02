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

export type BackupDataInput = {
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

export type DuoPlanBackupPayload = {
  app: 'DuoPlan';
  schemaVersion: 1;
  exportedAt: string;
  summary: {
    events: number;
    items: number;
    profiles: number;
    memories: number;
    notes: number;
    expenseRecords: number;
    packingTemplates: number;
    periodRecords: number;
    pillLogs: number;
    dailyHealthLogs: number;
  };
  data: {
    appConfig: {
      anniversary: AnniversaryConfig | null;
      pillTracker: PillTrackerData;
      expenseRecords: ExpenseRecord[];
      packingTemplates: PackingTemplate[];
    };
    events: BoardEvent[];
    items: WishItem[];
    profiles: UserProfile[];
    memories: MemoryEntry[];
    notes: SharedNote[];
  };
};

function formatDateYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildBackupPayload(
  input: BackupDataInput,
  now: Date = new Date()
): DuoPlanBackupPayload {
  return {
    app: 'DuoPlan',
    schemaVersion: 1,
    exportedAt: now.toISOString(),
    summary: {
      events: input.events.length,
      items: input.items.length,
      profiles: input.profiles.length,
      memories: input.memories.length,
      notes: input.notes.length,
      expenseRecords: input.expenseRecords.length,
      packingTemplates: input.packingTemplates.length,
      periodRecords: input.pillTracker.periodRecords.length,
      pillLogs: Object.keys(input.pillTracker.pillLogs).length,
      dailyHealthLogs: Object.keys(input.pillTracker.dailyLogs).length,
    },
    data: {
      appConfig: {
        anniversary: input.anniversary,
        pillTracker: input.pillTracker,
        expenseRecords: input.expenseRecords,
        packingTemplates: input.packingTemplates,
      },
      events: input.events,
      items: input.items,
      profiles: input.profiles,
      memories: input.memories,
      notes: input.notes,
    },
  };
}

export function buildBackupFilename(now: Date = new Date()): string {
  return `duoplan-backup-${formatDateYmd(now)}.json`;
}

export function downloadBackupJson(
  input: BackupDataInput,
  now: Date = new Date()
): string {
  const payload = buildBackupPayload(input, now);
  const json = JSON.stringify(payload, null, 2);
  const filename = buildBackupFilename(now);

  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);

  return filename;
}
