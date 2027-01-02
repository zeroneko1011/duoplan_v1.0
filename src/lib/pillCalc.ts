import type {
  PeriodRecord,
  PillConfig,
  PillTrackerData,
} from '../types/board';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function getTodayDateString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function getCurrentTimeString(): string {
  const now = new Date();
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function parseDateStr(dateStr: string): Date | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function formatDateStr(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseDateStr(dateStr);
  if (!dt) return dateStr;
  dt.setDate(dt.getDate() + days);
  return formatDateStr(dt);
}

export function diffDays(fromStr: string, toStr: string): number {
  const a = parseDateStr(fromStr);
  const b = parseDateStr(toStr);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatShortJaDate(dateStr: string): string {
  const dt = parseDateStr(dateStr);
  if (!dt) return dateStr;
  return `${dt.getMonth() + 1}月${dt.getDate()}日`;
}

export type PillPhase = 'active' | 'placebo' | 'break';

export type SheetDayInfo = {
  date: string;
  dayInSheet: number; // 1..cycleDays
  phase: PillPhase;
  takenAt: string | null;
  isToday: boolean;
  isPredictedPeriod: boolean;
};

export type SheetStatus = {
  sheetNumber: number;
  dayInSheet: number;
  cycleDays: number;
  phase: PillPhase;
  phaseLabel: string;
  needsPillToday: boolean;
  takenAt: string | null;
  sheetStartDate: string;
  days: SheetDayInfo[];
};

export function getSheetStatus(
  tracker: PillTrackerData,
  todayStr: string = getTodayDateString()
): SheetStatus | null {
  const cfg = tracker.config;
  if (!cfg || !cfg.sheetStartDate) return null;

  const activeDays = Math.max(1, cfg.activeDays);
  const breakDays = Math.max(0, cfg.breakDays);
  const cycleDays = activeDays + breakDays;
  const elapsed = diffDays(cfg.sheetStartDate, todayStr);

  // 開始日が未来の場合はシート1の開始前として扱う
  const sheetIndex = elapsed >= 0 ? Math.floor(elapsed / cycleDays) : 0;
  const currentSheetStart = addDays(cfg.sheetStartDate, sheetIndex * cycleDays);
  const dayInSheet = elapsed >= 0 ? (elapsed % cycleDays) + 1 : 0;

  const getPhaseForDay = (dayNum: number): PillPhase => {
    if (dayNum <= activeDays) return 'active';
    return cfg.isPlacebo ? 'placebo' : 'break';
  };

  const phase: PillPhase =
    dayInSheet > 0 ? getPhaseForDay(dayInSheet) : 'active';
  const phaseLabel =
    dayInSheet === 0
      ? '開始前'
      : phase === 'active'
        ? '実薬期間'
        : phase === 'placebo'
          ? '偽薬期間'
          : '休薬期間';

  const periodStartDay = activeDays + 1 + Math.max(0, cfg.periodOffsetDays);
  const periodEndDay = periodStartDay + Math.max(1, cfg.periodDurationDays) - 1;

  const days: SheetDayInfo[] = Array.from({ length: cycleDays }, (_, idx) => {
    const dayNum = idx + 1;
    const date = addDays(currentSheetStart, idx);
    const p = getPhaseForDay(dayNum);
    const log = tracker.pillLogs[date];
    const isPredictedPeriod =
      breakDays > 0 && dayNum >= periodStartDay && dayNum <= periodEndDay;

    return {
      date,
      dayInSheet: dayNum,
      phase: p,
      takenAt: log?.takenAt ?? null,
      isToday: date === todayStr,
      isPredictedPeriod,
    };
  });

  const todayLog = tracker.pillLogs[todayStr];

  return {
    sheetNumber: sheetIndex + 1,
    dayInSheet,
    cycleDays,
    phase,
    phaseLabel,
    needsPillToday: dayInSheet > 0 && phase !== 'break',
    takenAt: todayLog?.takenAt ?? null,
    sheetStartDate: currentSheetStart,
    days,
  };
}

export type PeriodWindow = {
  startDate: string;
  endDate: string;
};

/**
 * 指定期間 [rangeStart, rangeEnd] に重なる生理予定（消退出血予定）の日付セットを返す
 */
export function getPredictedPeriodDatesInRange(
  config: PillConfig | null,
  rangeStart: string,
  rangeEnd: string
): Set<string> {
  const result = new Set<string>();
  if (!config || !config.sheetStartDate || config.breakDays <= 0) return result;

  const activeDays = Math.max(1, config.activeDays);
  const breakDays = Math.max(0, config.breakDays);
  const cycleDays = activeDays + breakDays;
  const duration = Math.max(1, config.periodDurationDays);
  const offset = Math.max(0, config.periodOffsetDays);

  const startDiff = diffDays(config.sheetStartDate, rangeStart);
  const endDiff = diffDays(config.sheetStartDate, rangeEnd);
  const firstSheet = Math.max(0, Math.floor((startDiff - duration) / cycleDays));
  const lastSheet = Math.max(firstSheet, Math.floor(endDiff / cycleDays) + 1);

  for (let s = firstSheet; s <= lastSheet; s += 1) {
    const pStart = addDays(
      config.sheetStartDate,
      s * cycleDays + activeDays + offset
    );
    for (let d = 0; d < duration; d += 1) {
      const ds = addDays(pStart, d);
      if (ds >= rangeStart && ds <= rangeEnd) {
        result.add(ds);
      }
    }
  }
  return result;
}

/**
 * 実際の生理記録に含まれる日付セットを返す
 */
export function getActualPeriodDatesInRange(
  records: PeriodRecord[],
  defaultDuration: number,
  rangeStart: string,
  rangeEnd: string
): Set<string> {
  const result = new Set<string>();
  const fallbackSpan = Math.max(1, defaultDuration);

  for (const rec of records) {
    if (!rec.startDate) continue;
    const end =
      rec.endDate && rec.endDate >= rec.startDate
        ? rec.endDate
        : addDays(rec.startDate, fallbackSpan - 1);
    const span = Math.min(20, Math.max(0, diffDays(rec.startDate, end)));
    for (let d = 0; d <= span; d += 1) {
      const ds = addDays(rec.startDate, d);
      if (ds >= rangeStart && ds <= rangeEnd) {
        result.add(ds);
      }
    }
  }
  return result;
}

export type NextPeriodSummary =
  | {
      kind: 'ongoing_actual';
      dayCount: number;
      startDate: string;
    }
  | {
      kind: 'ongoing_predicted';
      dayCount: number;
      startDate: string;
      endDate: string;
    }
  | {
      kind: 'upcoming';
      daysUntil: number;
      startDate: string;
      endDate: string;
    };

export function getNextPeriodSummary(
  tracker: PillTrackerData,
  todayStr: string = getTodayDateString()
): NextPeriodSummary | null {
  const cfg = tracker.config;
  const duration = Math.max(1, cfg?.periodDurationDays ?? 5);

  // 1. 記録上の進行中生理があれば最優先
  for (const rec of tracker.periodRecords) {
    if (!rec.startDate) continue;
    const end =
      rec.endDate && rec.endDate >= rec.startDate
        ? rec.endDate
        : addDays(rec.startDate, duration - 1);
    if (todayStr >= rec.startDate && todayStr <= end) {
      return {
        kind: 'ongoing_actual',
        dayCount: diffDays(rec.startDate, todayStr) + 1,
        startDate: rec.startDate,
      };
    }
  }

  if (!cfg || !cfg.sheetStartDate || cfg.breakDays <= 0) return null;

  const activeDays = Math.max(1, cfg.activeDays);
  const breakDays = Math.max(0, cfg.breakDays);
  const cycleDays = activeDays + breakDays;
  const offset = Math.max(0, cfg.periodOffsetDays);

  const elapsed = diffDays(cfg.sheetStartDate, todayStr);
  const baseSheet = Math.max(0, Math.floor(elapsed / cycleDays) - 1);

  for (let s = baseSheet; s <= baseSheet + 3; s += 1) {
    const pStart = addDays(
      cfg.sheetStartDate,
      s * cycleDays + activeDays + offset
    );
    const pEnd = addDays(pStart, duration - 1);

    if (todayStr >= pStart && todayStr <= pEnd) {
      return {
        kind: 'ongoing_predicted',
        dayCount: diffDays(pStart, todayStr) + 1,
        startDate: pStart,
        endDate: pEnd,
      };
    }
    if (pStart > todayStr) {
      return {
        kind: 'upcoming',
        daysUntil: diffDays(todayStr, pStart),
        startDate: pStart,
        endDate: pEnd,
      };
    }
  }

  return null;
}
