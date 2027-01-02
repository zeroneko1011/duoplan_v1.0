import {
  PILL_PRESET_META,
  type DailyHealthLog,
  type PeriodRecord,
  type PillConfig,
  type PillGuideCategory,
  type PillTrackerData,
  type TrackingMode,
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

/**
 * 設定からトラッキングモード（ピル / 自然周期）を解決する
 */
export function resolveTrackingMode(config: PillConfig | null): TrackingMode {
  if (!config) return 'pill';
  if (config.trackingMode === 'natural' || config.presetId === 'natural') {
    return 'natural';
  }
  return 'pill';
}

/**
 * 設定から表示用の薬名・モード名を返す（既存レガシーデータにも配慮）
 */
export function getConfigDisplayName(config: PillConfig | null): string {
  if (!config) return '';
  if (config.customName && config.customName.trim()) {
    return config.customName.trim();
  }
  if (config.presetId && PILL_PRESET_META[config.presetId]) {
    return PILL_PRESET_META[config.presetId].shortLabel;
  }
  switch (config.pillType) {
    case '28_21_7':
      return '28日タイプ（21+7）';
    case '21_21_7':
      return '21日タイプ';
    case '28_24_4':
      return '28日タイプ（24+4）';
    default:
      return 'カスタム';
  }
}

/**
 * 飲み忘れ確認ガイドのカテゴリを解決する
 */
export function resolveGuideCategory(
  config: PillConfig | null
): PillGuideCategory {
  if (!config) return 'combined';
  if (resolveTrackingMode(config) === 'natural') return 'none';
  if (config.presetId && PILL_PRESET_META[config.presetId]) {
    return PILL_PRESET_META[config.presetId].guideCategory;
  }
  return config.breakDays === 0 ? 'minipill' : 'combined';
}

/**
 * 生理予定の自動算出が有効かどうか
 */
export function isPeriodPredictionEnabled(config: PillConfig | null): boolean {
  if (!config || !config.sheetStartDate) return false;
  if (resolveTrackingMode(config) === 'natural') return true;
  if (config.presetId === 'minipill') return false;
  return config.breakDays > 0;
}

/**
 * 自然周期の基準となる直近の生理開始日を返す
 * periodRecords に config.sheetStartDate より新しい開始日があればそちらを優先
 */
export function getNaturalCycleAnchor(
  config: PillConfig | null,
  periodRecords: PeriodRecord[] = [],
  referenceToday: string = getTodayDateString()
): string | null {
  if (!config || !config.sheetStartDate) return null;
  let anchor = config.sheetStartDate;
  for (const rec of periodRecords) {
    if (!rec.startDate) continue;
    if (rec.startDate <= referenceToday && rec.startDate > anchor) {
      anchor = rec.startDate;
    }
  }
  return anchor;
}

/**
 * 生理予定開始日のリストを [rangeStart, rangeEnd] に重なる範囲で返す
 */
function getPredictedPeriodStartsForRange(
  config: PillConfig | null,
  periodRecords: PeriodRecord[],
  rangeStart: string,
  rangeEnd: string,
  padBeforeDays = 0,
  referenceToday: string = getTodayDateString()
): string[] {
  if (!config || !isPeriodPredictionEnabled(config)) return [];

  const duration = Math.max(1, config.periodDurationDays);
  const mode = resolveTrackingMode(config);
  const starts: string[] = [];

  if (mode === 'natural') {
    const anchor = getNaturalCycleAnchor(config, periodRecords, referenceToday);
    if (!anchor) return [];
    const cycleDays = Math.max(21, Math.min(45, config.activeDays || 28));
    const startDiff = diffDays(anchor, rangeStart);
    const endDiff = diffDays(anchor, rangeEnd);
    const firstCycle = Math.floor((startDiff - duration) / cycleDays);
    const lastCycle = Math.ceil((endDiff + padBeforeDays) / cycleDays) + 1;

    for (let c = firstCycle; c <= lastCycle; c += 1) {
      const pStart = addDays(anchor, c * cycleDays);
      const pEnd = addDays(pStart, duration - 1);
      const windowStart = addDays(pStart, -padBeforeDays);
      if (pEnd >= rangeStart && windowStart <= rangeEnd) {
        starts.push(pStart);
      }
    }
    return starts;
  }

  // ピルモード
  const activeDays = Math.max(1, config.activeDays);
  const breakDays = Math.max(0, config.breakDays);
  const cycleDays = activeDays + breakDays;
  const offset = Math.max(0, config.periodOffsetDays);

  const startDiff = diffDays(config.sheetStartDate, rangeStart);
  const endDiff = diffDays(config.sheetStartDate, rangeEnd);
  const firstSheet = Math.max(0, Math.floor((startDiff - duration) / cycleDays));
  const lastSheet = Math.max(
    firstSheet,
    Math.floor((endDiff + padBeforeDays) / cycleDays) + 1
  );

  for (let s = firstSheet; s <= lastSheet; s += 1) {
    const pStart = addDays(
      config.sheetStartDate,
      s * cycleDays + activeDays + offset
    );
    const pEnd = addDays(pStart, duration - 1);
    const windowStart = addDays(pStart, -padBeforeDays);
    if (pEnd >= rangeStart && windowStart <= rangeEnd) {
      starts.push(pStart);
    }
  }
  return starts;
}

export type PillPhase = 'active' | 'placebo' | 'break';

export type SheetDayInfo = {
  date: string;
  dayInSheet: number; // 1..cycleDays
  phase: PillPhase;
  takenAt: string | null;
  isToday: boolean;
  isPredictedPeriod: boolean;
  isPms: boolean;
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
  if (resolveTrackingMode(cfg) === 'natural') return null;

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

  const canPredict = isPeriodPredictionEnabled(cfg);
  const periodStartDay = activeDays + 1 + Math.max(0, cfg.periodOffsetDays);
  const periodEndDay = periodStartDay + Math.max(1, cfg.periodDurationDays) - 1;
  const pmsLead = cfg.pmsLeadDays ?? 7;
  const pmsStartDay = periodStartDay - pmsLead;
  const pmsEndDay = periodStartDay - 1;

  const days: SheetDayInfo[] = Array.from({ length: cycleDays }, (_, idx) => {
    const dayNum = idx + 1;
    const date = addDays(currentSheetStart, idx);
    const p = getPhaseForDay(dayNum);
    const log = tracker.pillLogs[date];
    const isPredictedPeriod =
      canPredict && dayNum >= periodStartDay && dayNum <= periodEndDay;
    const isPms =
      canPredict &&
      pmsLead > 0 &&
      !isPredictedPeriod &&
      dayNum >= pmsStartDay &&
      dayNum <= pmsEndDay;

    return {
      date,
      dayInSheet: dayNum,
      phase: p,
      takenAt: log?.takenAt ?? null,
      isToday: date === todayStr,
      isPredictedPeriod,
      isPms,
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
  rangeEnd: string,
  periodRecords: PeriodRecord[] = []
): Set<string> {
  const result = new Set<string>();
  if (!config || !isPeriodPredictionEnabled(config)) return result;

  const duration = Math.max(1, config.periodDurationDays);
  const starts = getPredictedPeriodStartsForRange(
    config,
    periodRecords,
    rangeStart,
    rangeEnd
  );

  for (const pStart of starts) {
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

/**
 * 指定期間 [rangeStart, rangeEnd] に重なる PMS 目安の日付セットを返す
 * 生理記録日・生理予定日と重なる日付は除外する
 */
export function getPmsDatesInRange(
  tracker: PillTrackerData,
  rangeStart: string,
  rangeEnd: string,
  referenceToday: string = getTodayDateString()
): Set<string> {
  const result = new Set<string>();
  const cfg = tracker.config;
  if (!cfg || !isPeriodPredictionEnabled(cfg)) return result;

  const pmsLead = cfg.pmsLeadDays ?? 7;
  if (pmsLead <= 0) return result;

  const actualDates = getActualPeriodDatesInRange(
    tracker.periodRecords,
    cfg.periodDurationDays,
    rangeStart,
    rangeEnd
  );
  const predictedDates = getPredictedPeriodDatesInRange(
    cfg,
    rangeStart,
    rangeEnd,
    tracker.periodRecords
  );

  const starts = getPredictedPeriodStartsForRange(
    cfg,
    tracker.periodRecords,
    rangeStart,
    rangeEnd,
    pmsLead,
    referenceToday
  );

  for (const pStart of starts) {
    for (let d = 1; d <= pmsLead; d += 1) {
      const ds = addDays(pStart, -d);
      if (
        ds >= rangeStart &&
        ds <= rangeEnd &&
        !actualDates.has(ds) &&
        !predictedDates.has(ds)
      ) {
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

  if (!cfg || !isPeriodPredictionEnabled(cfg)) return null;

  const mode = resolveTrackingMode(cfg);

  if (mode === 'natural') {
    const anchor = getNaturalCycleAnchor(cfg, tracker.periodRecords, todayStr);
    if (!anchor) return null;
    const cycleDays = Math.max(21, Math.min(45, cfg.activeDays || 28));
    const elapsed = diffDays(anchor, todayStr);
    const baseCycle = Math.max(0, Math.floor(elapsed / cycleDays));

    for (let c = baseCycle; c <= baseCycle + 3; c += 1) {
      const pStart = addDays(anchor, c * cycleDays);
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

  // ピルモード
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

export type CyclePhaseKind =
  | 'before_start'
  | 'period_actual'
  | 'period_predicted'
  | 'pms'
  | 'follicular'
  | 'ovulation'
  | 'luteal'
  | 'active'
  | 'placebo'
  | 'break';

export type CyclePhaseSummary = {
  mode: TrackingMode;
  kind: CyclePhaseKind;
  phaseLabel: string;
  isPms: boolean;
  cycleDay: number;
  cycleDays: number;
  periodDurationDays: number;
  pmsLeadDays: number;
  ovulationStartDay?: number;
  ovulationEndDay?: number;
};

/**
 * 今日の周期フェーズと PMS 目安状態を返す（ピル・自然周期の両対応）
 */
export function getCyclePhaseSummary(
  tracker: PillTrackerData,
  todayStr: string = getTodayDateString()
): CyclePhaseSummary | null {
  const cfg = tracker.config;
  if (!cfg || !cfg.sheetStartDate) return null;

  const mode = resolveTrackingMode(cfg);
  const pmsLead = cfg.pmsLeadDays ?? 7;
  const periodDuration = Math.max(1, cfg.periodDurationDays || 5);
  const pmsToday = getPmsDatesInRange(tracker, todayStr, todayStr, todayStr).has(
    todayStr
  );
  const periodSummary = getNextPeriodSummary(tracker, todayStr);

  if (mode === 'natural') {
    const anchor = getNaturalCycleAnchor(cfg, tracker.periodRecords, todayStr);
    if (!anchor) return null;
    const cycleDays = Math.max(21, Math.min(45, cfg.activeDays || 28));
    const elapsed = diffDays(anchor, todayStr);
    const cycleDay = elapsed >= 0 ? (elapsed % cycleDays) + 1 : 0;

    // 排卵目安は次回生理予定の約14日前（前後2日）
    const ovuCenter = Math.max(periodDuration + 2, cycleDays - 14);
    const ovulationStartDay = Math.max(periodDuration + 1, ovuCenter - 2);
    const ovulationEndDay = Math.min(cycleDays - 2, ovuCenter + 2);

    if (periodSummary?.kind === 'ongoing_actual') {
      return {
        mode,
        kind: 'period_actual',
        phaseLabel: '生理中',
        isPms: false,
        cycleDay,
        cycleDays,
        periodDurationDays: periodDuration,
        pmsLeadDays: pmsLead,
        ovulationStartDay,
        ovulationEndDay,
      };
    }

    if (periodSummary?.kind === 'ongoing_predicted') {
      return {
        mode,
        kind: 'period_predicted',
        phaseLabel: '生理予定',
        isPms: false,
        cycleDay,
        cycleDays,
        periodDurationDays: periodDuration,
        pmsLeadDays: pmsLead,
        ovulationStartDay,
        ovulationEndDay,
      };
    }

    if (cycleDay === 0) {
      return {
        mode,
        kind: 'before_start',
        phaseLabel: '開始前',
        isPms: false,
        cycleDay: 0,
        cycleDays,
        periodDurationDays: periodDuration,
        pmsLeadDays: pmsLead,
        ovulationStartDay,
        ovulationEndDay,
      };
    }

    if (pmsToday) {
      return {
        mode,
        kind: 'pms',
        phaseLabel: '黄体期',
        isPms: true,
        cycleDay,
        cycleDays,
        periodDurationDays: periodDuration,
        pmsLeadDays: pmsLead,
        ovulationStartDay,
        ovulationEndDay,
      };
    }

    if (cycleDay >= ovulationStartDay && cycleDay <= ovulationEndDay) {
      return {
        mode,
        kind: 'ovulation',
        phaseLabel: '排卵期目安',
        isPms: false,
        cycleDay,
        cycleDays,
        periodDurationDays: periodDuration,
        pmsLeadDays: pmsLead,
        ovulationStartDay,
        ovulationEndDay,
      };
    }

    if (cycleDay < ovulationStartDay) {
      return {
        mode,
        kind: 'follicular',
        phaseLabel: '卵胞期',
        isPms: false,
        cycleDay,
        cycleDays,
        periodDurationDays: periodDuration,
        pmsLeadDays: pmsLead,
        ovulationStartDay,
        ovulationEndDay,
      };
    }

    return {
      mode,
      kind: 'luteal',
      phaseLabel: '黄体期',
      isPms: false,
      cycleDay,
      cycleDays,
      periodDurationDays: periodDuration,
      pmsLeadDays: pmsLead,
      ovulationStartDay,
      ovulationEndDay,
    };
  }

  // ピルモード
  const sheet = getSheetStatus(tracker, todayStr);
  if (!sheet) return null;

  const kind: CyclePhaseKind =
    sheet.dayInSheet === 0
      ? 'before_start'
      : periodSummary?.kind === 'ongoing_actual'
        ? 'period_actual'
        : periodSummary?.kind === 'ongoing_predicted'
          ? 'period_predicted'
          : sheet.phase;

  return {
    mode,
    kind,
    phaseLabel: sheet.phaseLabel,
    isPms: pmsToday,
    cycleDay: sheet.dayInSheet,
    cycleDays: sheet.cycleDays,
    periodDurationDays: periodDuration,
    pmsLeadDays: pmsLead,
  };
}

export type RefillStatus = {
  remainingSheets: number;
  currentSheetRemainingDays: number;
  totalDaysLeft: number;
  needsRefillSoon: boolean;
  expectedEmptyDate: string;
};

/**
 * 手持ちの予備シート数から残り日数と処方目安を計算する
 */
export function getRefillStatus(
  tracker: PillTrackerData,
  todayStr: string = getTodayDateString()
): RefillStatus | null {
  const cfg = tracker.config;
  if (!cfg || resolveTrackingMode(cfg) === 'natural') return null;
  if (typeof cfg.remainingSheets !== 'number' || cfg.remainingSheets < 0) {
    return null;
  }

  const sheet = getSheetStatus(tracker, todayStr);
  if (!sheet) return null;

  const currentSheetRemainingDays =
    sheet.dayInSheet === 0
      ? sheet.cycleDays
      : Math.max(0, sheet.cycleDays - sheet.dayInSheet + (sheet.takenAt ? 0 : 1));
  const totalDaysLeft =
    currentSheetRemainingDays + cfg.remainingSheets * sheet.cycleDays;

  return {
    remainingSheets: cfg.remainingSheets,
    currentSheetRemainingDays,
    totalDaysLeft,
    needsRefillSoon: totalDaysLeft <= 14,
    expectedEmptyDate: addDays(todayStr, totalDaysLeft),
  };
}

/**
 * 服用目安時刻を過ぎていて未服用かどうかを判定する
 */
export function isReminderOverdue(
  config: PillConfig | null,
  needsPillToday: boolean,
  takenAt: string | null,
  currentTimeStr: string = getCurrentTimeString()
): boolean {
  if (!config?.reminderTime || !needsPillToday || takenAt) return false;
  if (!/^\d{2}:\d{2}$/.test(config.reminderTime)) return false;
  return currentTimeStr >= config.reminderTime;
}

/**
 * 日別体調ログに意味のある入力があるかどうか
 */
export function hasDailyHealthContent(
  log: DailyHealthLog | undefined | null
): boolean {
  if (!log) return false;
  return Boolean(
    log.condition ||
      log.symptoms.length > 0 ||
      log.careRequest ||
      log.note.trim()
  );
}
