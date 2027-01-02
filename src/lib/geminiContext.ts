import {
  CARE_REQUEST_META,
  HEALTH_SYMPTOM_META,
  PERIOD_CONDITION_META,
  type AnniversaryConfig,
  type BoardEvent,
  type MemoryEntry,
  type PillTrackerData,
  type SharedNote,
  type WishItem,
} from '../types/board';
import {
  addDays,
  diffDays,
  getActualPeriodDatesInRange,
  getCyclePhaseSummary,
  getNextPeriodSummary,
  getPmsDatesInRange,
  getPredictedPeriodDatesInRange,
  getTodayDateString,
  hasDailyHealthContent,
  parseDateStr,
} from './pillCalc';

export type GeminiContextParams = {
  todayStr?: string;
  anniversary: AnniversaryConfig | null;
  events: BoardEvent[];
  items: WishItem[];
  notes: SharedNote[];
  memories: MemoryEntry[];
  pillTracker: PillTrackerData;
};

const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'] as const;

function formatWithWeekday(dateStr: string): string {
  const dt = parseDateStr(dateStr);
  if (!dt) return dateStr;
  return `${dateStr}（${WEEKDAYS_JA[dt.getDay()]}）`;
}

function getNextWeekendDates(todayStr: string): { sat: string; sun: string } | null {
  const dt = parseDateStr(todayStr);
  if (!dt) return null;
  const dow = dt.getDay(); // 0=日..6=土
  if (dow === 6) {
    return { sat: todayStr, sun: addDays(todayStr, 1) };
  }
  if (dow === 0) {
    return { sat: addDays(todayStr, 6), sun: addDays(todayStr, 7) };
  }
  const daysToSat = 6 - dow;
  return {
    sat: addDays(todayStr, daysToSat),
    sun: addDays(todayStr, daysToSat + 1),
  };
}

function buildHealthContextSection(
  pillTracker: PillTrackerData,
  todayStr: string
): string | null {
  const lines: string[] = [];
  const cyclePhase = getCyclePhaseSummary(pillTracker, todayStr);
  const periodSummary = getNextPeriodSummary(pillTracker, todayStr);

  if (cyclePhase) {
    const phaseNote = cyclePhase.isPms
      ? `${cyclePhase.phaseLabel}（PMS目安期間中）`
      : cyclePhase.phaseLabel;
    lines.push(
      `- 現在の周期フェーズ: ${phaseNote}${
        cyclePhase.cycleDay > 0
          ? `（${cyclePhase.cycleDay}日目 / ${cyclePhase.cycleDays}日）`
          : ''
      }`
    );
  }

  if (periodSummary) {
    if (periodSummary.kind === 'ongoing_actual') {
      lines.push(`- 生理状況: 生理記録中（${periodSummary.dayCount}日目）`);
    } else if (periodSummary.kind === 'ongoing_predicted') {
      lines.push(
        `- 生理予定: 生理予定期間中（${periodSummary.dayCount}日目 / ${periodSummary.startDate}〜${periodSummary.endDate}）`
      );
    } else {
      lines.push(
        `- 次の生理予定: ${periodSummary.startDate}〜${periodSummary.endDate}（あと${periodSummary.daysUntil}日）`
      );
    }
  }

  // 直近の週末（土日）と周期・PMS・生理予定の重なりを要約
  const weekend = getNextWeekendDates(todayStr);
  if (weekend && pillTracker.config) {
    const actualSet = getActualPeriodDatesInRange(
      pillTracker.periodRecords,
      pillTracker.config.periodDurationDays,
      weekend.sat,
      weekend.sun
    );
    const predictedSet = getPredictedPeriodDatesInRange(
      pillTracker.config,
      weekend.sat,
      weekend.sun,
      pillTracker.periodRecords
    );
    const pmsSet = getPmsDatesInRange(
      pillTracker,
      weekend.sat,
      weekend.sun,
      todayStr
    );

    const weekendNotes: string[] = [];
    for (const d of [weekend.sat, weekend.sun]) {
      if (actualSet.has(d)) weekendNotes.push(`${formatWithWeekday(d)}: 生理記録期間`);
      else if (predictedSet.has(d))
        weekendNotes.push(`${formatWithWeekday(d)}: 生理予定期間`);
      else if (pmsSet.has(d)) weekendNotes.push(`${formatWithWeekday(d)}: PMS目安期間`);
    }
    if (weekendNotes.length > 0) {
      lines.push(`- 直近の週末の目安: ${weekendNotes.join(' / ')}`);
    } else {
      lines.push(
        `- 直近の週末（${formatWithWeekday(weekend.sat)}・${formatWithWeekday(weekend.sun)}）: 生理予定・PMS目安の重なりなし`
      );
    }
  }

  // 直近3日間の体調ログ（登録がある日のみ）
  const recentHealthLines: string[] = [];
  for (let offset = 0; offset < 3; offset += 1) {
    const d = addDays(todayStr, -offset);
    const log = pillTracker.dailyLogs[d];
    if (!hasDailyHealthContent(log) || !log) continue;
    const parts: string[] = [];
    if (log.condition) {
      parts.push(`体調:${PERIOD_CONDITION_META[log.condition].label}`);
    }
    if (log.symptoms.length > 0) {
      parts.push(
        `症状:${log.symptoms.map((s) => HEALTH_SYMPTOM_META[s].label).join('・')}`
      );
    }
    if (log.careRequest) {
      parts.push(`希望:${CARE_REQUEST_META[log.careRequest].label}`);
    }
    if (log.note) {
      parts.push(`メモ:${log.note.slice(0, 40)}`);
    }
    recentHealthLines.push(`  - ${d}: ${parts.join(' / ')}`);
  }
  if (recentHealthLines.length > 0) {
    lines.push(`- 最近の体調記録:\n${recentHealthLines.join('\n')}`);
  }

  if (lines.length === 0) return null;
  return `体調・周期の目安（デート負荷の配慮用・医療診断不可）:\n${lines.join('\n')}`;
}

function buildMonthlyReviewSection(
  memories: MemoryEntry[],
  items: WishItem[],
  todayStr: string
): string | null {
  const monthPrefix = todayStr.slice(0, 7); // "YYYY-MM"
  const todayDt = parseDateStr(todayStr);
  const monthStartMs = todayDt
    ? new Date(todayDt.getFullYear(), todayDt.getMonth(), 1).getTime()
    : 0;
  const monthLabel = todayDt
    ? `${todayDt.getFullYear()}年${todayDt.getMonth() + 1}月`
    : monthPrefix;

  const thisMonthMemories = memories
    .filter((m) => m.date.startsWith(monthPrefix))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 15);

  const recentFallbackMemories =
    thisMonthMemories.length === 0
      ? memories
          .filter((m) => m.date && diffDays(m.date, todayStr) >= 0 && diffDays(m.date, todayStr) <= 35)
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(0, 8)
      : [];

  const doneThisMonth = items
    .filter((i) => i.done && i.createdAt >= monthStartMs)
    .slice(0, 15);
  const doneOther = items
    .filter((i) => i.done && i.createdAt < monthStartMs)
    .slice(0, 10);

  const lines: string[] = [];

  if (thisMonthMemories.length > 0) {
    lines.push(
      `- ${monthLabel}のデート記録（${thisMonthMemories.length}件）:\n${thisMonthMemories
        .map(
          (m) =>
            `  - ${m.date} ${m.title}${m.place ? ` @${m.place}` : ''}${
              m.note ? `（${m.note.replace(/\s+/g, ' ').slice(0, 80)}）` : ''
            }`
        )
        .join('\n')}`
    );
  } else {
    lines.push(`- ${monthLabel}のデート記録: まだ登録なし`);
    if (recentFallbackMemories.length > 0) {
      lines.push(
        `- 参考・直近1か月以内の記録:\n${recentFallbackMemories
          .map(
            (m) =>
              `  - ${m.date} ${m.title}${m.place ? ` @${m.place}` : ''}${
                m.note ? `（${m.note.replace(/\s+/g, ' ').slice(0, 60)}）` : ''
              }`
          )
          .join('\n')}`
      );
    }
  }

  if (doneThisMonth.length > 0) {
    lines.push(
      `- ${monthLabel}に完了したリスト項目:\n${doneThisMonth
        .map((i) => `  - [${i.category}] ${i.title}`)
        .join('\n')}`
    );
  } else if (doneOther.length > 0) {
    lines.push(
      `- 完了済みのリスト項目（直近）:\n${doneOther
        .map((i) => `  - [${i.category}] ${i.title}`)
        .join('\n')}`
    );
  }

  if (lines.length === 0) return null;
  return `今月の振り返り用データ（${monthLabel}）:\n${lines.join('\n')}`;
}

/**
 * Gemini へ渡す安全な要約コンテキストを組み立てる
 */
export function buildGeminiBoardContext(params: GeminiContextParams): string {
  const todayStr = params.todayStr ?? getTodayDateString();
  const weekend = getNextWeekendDates(todayStr);

  const sections: string[] = [
    `今日の日付: ${formatWithWeekday(todayStr)}${
      weekend
        ? ` / 直近の週末: ${formatWithWeekday(weekend.sat)}・${formatWithWeekday(weekend.sun)}`
        : ''
    }`,
  ];

  if (params.anniversary?.date) {
    sections.push(`記念日（${params.anniversary.label}）: ${params.anniversary.date}`);
  }

  const upcoming = params.events
    .filter((ev) => !ev.date || diffDays(todayStr, ev.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 8);
  if (upcoming.length > 0) {
    sections.push(
      `これからの予定:\n${upcoming
        .map(
          (e) =>
            `- ${formatWithWeekday(e.date)} ${e.title}${e.memo ? `（${e.memo}）` : ''}`
        )
        .join('\n')}`
    );
  }

  const healthSection = buildHealthContextSection(params.pillTracker, todayStr);
  if (healthSection) {
    sections.push(healthSection);
  }

  const openItems = params.items.filter((i) => !i.done).slice(0, 20);
  if (openItems.length > 0) {
    sections.push(
      `未完了のやりたいこと・欲しいものリスト:\n${openItems
        .map((i) => `- [${i.category}/優先度:${i.priority}] ${i.title}`)
        .join('\n')}`
    );
  }

  const reviewSection = buildMonthlyReviewSection(
    params.memories,
    params.items,
    todayStr
  );
  if (reviewSection) {
    sections.push(reviewSection);
  }

  if (params.notes.length > 0) {
    sections.push(
      `共有ノートタイトル:\n${params.notes
        .slice(0, 8)
        .map((n) => `- ${n.title}`)
        .join('\n')}`
    );
  }

  return sections.join('\n\n').slice(0, 4400);
}
