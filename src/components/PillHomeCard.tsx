import { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  ChevronRight,
  Clock,
  Cloud,
  Droplets,
  HeartHandshake,
  Package,
  Pill,
} from 'lucide-react';
import {
  CARE_REQUEST_META,
  HEALTH_SYMPTOM_META,
  PERIOD_CONDITION_META,
  type PillTrackerData,
} from '../types/board';
import {
  formatShortJaDate,
  getConfigDisplayName,
  getCyclePhaseSummary,
  getNextPeriodSummary,
  getRefillStatus,
  getSheetStatus,
  getTodayDateString,
  hasDailyHealthContent,
  isReminderOverdue,
  resolveTrackingMode,
} from '../lib/pillCalc';

type PillHomeCardProps = {
  tracker: PillTrackerData;
  onToggleToday: (dateStr: string) => Promise<void>;
  onOpenCalendar: () => void;
};

export function PillHomeCard({
  tracker,
  onToggleToday,
  onOpenCalendar,
}: PillHomeCardProps) {
  const [toggling, setToggling] = useState(false);
  const todayStr = getTodayDateString();

  const mode = resolveTrackingMode(tracker.config);
  const configDisplayName = useMemo(
    () => getConfigDisplayName(tracker.config),
    [tracker.config]
  );
  const sheetStatus = useMemo(
    () => getSheetStatus(tracker, todayStr),
    [tracker, todayStr]
  );
  const cyclePhase = useMemo(
    () => getCyclePhaseSummary(tracker, todayStr),
    [tracker, todayStr]
  );
  const periodSummary = useMemo(
    () => getNextPeriodSummary(tracker, todayStr),
    [tracker, todayStr]
  );
  const refillStatus = useMemo(
    () => getRefillStatus(tracker, todayStr),
    [tracker, todayStr]
  );

  const todayHealth = tracker.dailyLogs[todayStr] ?? null;
  const hasTodayHealth = hasDailyHealthContent(todayHealth);

  const reminderOverdue = sheetStatus
    ? isReminderOverdue(
        tracker.config,
        sheetStatus.needsPillToday,
        sheetStatus.takenAt
      )
    : false;

  const handleToggleToday = async () => {
    if (toggling) return;
    setToggling(true);
    try {
      await onToggleToday(todayStr);
    } finally {
      setToggling(false);
    }
  };

  if (!tracker.config) {
    return (
      <section className="liquid-glass-rose rounded-[28px] p-4">
        <button
          type="button"
          onClick={onOpenCalendar}
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="liquid-surface-rose w-9 h-9 rounded-2xl flex items-center justify-center text-[#D47292] shrink-0">
              <Pill className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-[#1E3A4C]">
                ピル・生理予定
              </p>
              <p className="text-[11px] text-[#9E4463]/80">
                薬のタイプや周期を設定して管理を始める
              </p>
            </div>
          </div>
          <ChevronRight
            className="w-4 h-4 text-[#D47292] shrink-0 transition group-hover:translate-x-0.5"
            strokeWidth={1.75}
          />
        </button>
      </section>
    );
  }

  return (
    <section className="liquid-glass-rose rounded-[28px] p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {mode === 'natural' ? (
            <Droplets
              className="w-4 h-4 text-[#D47292] shrink-0"
              strokeWidth={1.75}
            />
          ) : (
            <Pill
              className="w-4 h-4 text-[#D47292] shrink-0"
              strokeWidth={1.75}
            />
          )}
          <h2 className="text-[14.5px] font-semibold tracking-[-0.01em] text-[#1E3A4C] shrink-0">
            {mode === 'natural' ? '生理予定・周期' : 'ピル・生理予定'}
          </h2>
          {configDisplayName && (
            <span className="text-[10.5px] text-[#9E6E7F] truncate">
              {configDisplayName}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenCalendar}
          className="text-xs font-medium text-[#C46182] inline-flex items-center gap-0.5 hover:opacity-80 cursor-pointer shrink-0"
        >
          <span>詳しく</span>
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>

      <div className="liquid-surface-rose rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            {cyclePhase && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F7DDE6]/85 text-[#9E4463] tabular-nums">
                  {cyclePhase.cycleDay > 0
                    ? `${mode === 'natural' ? '周期 ' : ''}${cyclePhase.cycleDay}日目 / ${cyclePhase.cycleDays}日`
                    : '開始前'}
                </span>
                <span className="text-[11px] font-medium text-[#8F5368]">
                  {cyclePhase.phaseLabel}
                </span>
                {cyclePhase.isPms && (
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-[#FBF0F6] border border-dashed border-[#D47292]/45 text-[#9E4463]">
                    <Cloud className="w-3 h-3 text-[#D47292]" strokeWidth={1.75} />
                    <span>PMS目安</span>
                  </span>
                )}
              </div>
            )}

            {periodSummary ? (
              <p className="inline-flex items-center gap-1.5 text-xs text-[#1E3A4C] tabular-nums">
                <Droplets
                  className="w-3.5 h-3.5 text-[#D47292] shrink-0"
                  strokeWidth={1.75}
                />
                {periodSummary.kind === 'ongoing_actual' ? (
                  <span>生理記録中（{periodSummary.dayCount}日目）</span>
                ) : periodSummary.kind === 'ongoing_predicted' ? (
                  <span>生理予定期間（{periodSummary.dayCount}日目）</span>
                ) : (
                  <span>
                    次の生理予定 あと{' '}
                    <span className="font-semibold text-[#B85275]">
                      {periodSummary.daysUntil}日
                    </span>
                    <span className="text-[#8F5368] ml-1">
                      （{formatShortJaDate(periodSummary.startDate)}〜）
                    </span>
                  </span>
                )}
              </p>
            ) : (
              mode === 'pill' && (
                <p className="text-[11px] text-[#8F5368]">
                  連続服用タイプ（生理記録はカレンダーで管理）
                </p>
              )
            )}

            {refillStatus?.needsRefillSoon && (
              <p className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#B85275] tabular-nums">
                <Package className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                <span>
                  処方の目安（残り約 {refillStatus.totalDaysLeft}日分）
                </span>
              </p>
            )}
          </div>

          {/* 今日の服用ワンタップボタン（ピルモード） / 詳細ボタン（自然周期） */}
          {mode === 'pill' && sheetStatus ? (
            <div className="shrink-0 flex flex-col items-end gap-1">
              {!sheetStatus.needsPillToday ? (
                <span className="inline-block px-3 py-2 rounded-2xl bg-white/70 border border-white/85 text-[11px] font-medium text-[#9E4463]">
                  {sheetStatus.dayInSheet === 0 ? '開始前' : '休薬中'}
                </span>
              ) : sheetStatus.takenAt ? (
                <button
                  type="button"
                  disabled={toggling}
                  onClick={handleToggleToday}
                  title="タップで記録を取り消し"
                  className="px-3 py-2 rounded-2xl bg-[#F7DDE6]/85 border border-white/85 text-[#9E4463] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#F7DDE6] transition cursor-pointer tabular-nums"
                >
                  <Check
                    className="w-3.5 h-3.5 text-[#D47292]"
                    strokeWidth={2.2}
                  />
                  <span>{sheetStatus.takenAt}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={toggling}
                  onClick={handleToggleToday}
                  className="liquid-btn-rose px-3.5 py-2 rounded-2xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pill className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{toggling ? '記録中' : '服用を記録'}</span>
                </button>
              )}

              {reminderOverdue && tracker.config.reminderTime && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#B85275] tabular-nums">
                  <Clock className="w-2.5 h-2.5" strokeWidth={1.75} />
                  <span>目安 {tracker.config.reminderTime}</span>
                </span>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenCalendar}
              className="shrink-0 px-3 py-2 rounded-2xl bg-white/75 border border-white/90 text-[#9E4463] text-[11.5px] font-medium inline-flex items-center gap-1 hover:bg-white transition cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 text-[#D47292]" strokeWidth={1.75} />
              <span>体調を記録</span>
            </button>
          )}
        </div>

        {/* パートナーへのさりげない共有帯（今日の体調・ケア希望が記録されている日だけ表示） */}
        {hasTodayHealth && todayHealth && (
          <button
            type="button"
            onClick={onOpenCalendar}
            className="w-full pt-2.5 border-t border-[#D47292]/15 flex items-center justify-between gap-2 text-left cursor-pointer group"
          >
            <div className="min-w-0 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#8F5368]">
                <Activity
                  className="w-3 h-3 text-[#D47292] shrink-0"
                  strokeWidth={1.75}
                />
                <span>今日</span>
              </span>

              {todayHealth.condition && (
                <span className="px-2 py-0.5 rounded-full bg-[#F7DDE6]/85 text-[#9E4463] text-[10.5px] font-medium">
                  {PERIOD_CONDITION_META[todayHealth.condition].label}
                </span>
              )}

              {todayHealth.symptoms.slice(0, 3).map((sym) => (
                <span
                  key={sym}
                  className="px-2 py-0.5 rounded-full bg-white/80 text-[#7E4C5E] text-[10.5px] border border-white/90"
                >
                  {HEALTH_SYMPTOM_META[sym].label}
                </span>
              ))}
              {todayHealth.symptoms.length > 3 && (
                <span className="text-[10px] text-[#9E6E7F] tabular-nums">
                  +{todayHealth.symptoms.length - 3}
                </span>
              )}

              {todayHealth.careRequest && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FBF0F6] border border-[#D47292]/30 text-[#9E4463] text-[10.5px] font-medium">
                  <HeartHandshake
                    className="w-2.5 h-2.5 text-[#D47292] shrink-0"
                    strokeWidth={1.75}
                  />
                  <span>{CARE_REQUEST_META[todayHealth.careRequest].label}</span>
                </span>
              )}

              {todayHealth.note && (
                <span className="text-[11px] text-[#7E4C5E] truncate max-w-[180px]">
                  {todayHealth.note}
                </span>
              )}
            </div>
            <ChevronRight
              className="w-3.5 h-3.5 text-[#C46182]/70 shrink-0 transition group-hover:translate-x-0.5"
              strokeWidth={1.75}
            />
          </button>
        )}
      </div>
    </section>
  );
}
