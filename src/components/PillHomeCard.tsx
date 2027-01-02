import { useMemo, useState } from 'react';
import { Check, ChevronRight, Droplets, Pill } from 'lucide-react';
import type { PillTrackerData } from '../types/board';
import {
  formatShortJaDate,
  getNextPeriodSummary,
  getSheetStatus,
  getTodayDateString,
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

  const sheetStatus = useMemo(
    () => getSheetStatus(tracker, todayStr),
    [tracker, todayStr]
  );
  const periodSummary = useMemo(
    () => getNextPeriodSummary(tracker, todayStr),
    [tracker, todayStr]
  );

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
                シート開始日を設定して管理を始める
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
    <section className="liquid-glass-rose rounded-[28px] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Pill className="w-4 h-4 text-[#D47292]" strokeWidth={1.75} />
          <h2 className="text-[14.5px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
            ピル・生理予定
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenCalendar}
          className="text-xs font-medium text-[#C46182] inline-flex items-center gap-0.5 hover:opacity-80 cursor-pointer"
        >
          <span>詳しく</span>
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>

      <div className="liquid-surface-rose rounded-2xl p-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {sheetStatus && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F7DDE6]/85 text-[#9E4463] tabular-nums">
                {sheetStatus.dayInSheet > 0
                  ? `${sheetStatus.dayInSheet}日目 / ${sheetStatus.cycleDays}日`
                  : '開始前'}
              </span>
              <span className="text-[11px] font-medium text-[#8F5368]">
                {sheetStatus.phaseLabel}
              </span>
            </div>
          )}

          {periodSummary && (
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
          )}
        </div>

        {/* 今日の服用ワンタップボタン */}
        {sheetStatus && (
          <div className="shrink-0">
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
                <Check className="w-3.5 h-3.5 text-[#D47292]" strokeWidth={2.2} />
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
          </div>
        )}
      </div>
    </section>
  );
}
