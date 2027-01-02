import { useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  Bell,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Droplets,
  HeartHandshake,
  Pill,
  Plus,
} from 'lucide-react';
import {
  CARE_REQUEST_META,
  EVENT_ICON_OPTIONS,
  HEALTH_SYMPTOM_META,
  PERIOD_CONDITION_META,
  type AnniversaryConfig,
  type BoardEvent,
  type EventIconKey,
  type PillTrackerData,
} from '../types/board';
import type {
  DailyHealthLogInput,
  EventInput,
  PeriodRecordInput,
  PillConfigInput,
} from '../hooks/useFirestoreBoard';
import {
  getActualPeriodDatesInRange,
  getPmsDatesInRange,
  getPredictedPeriodDatesInRange,
  hasDailyHealthContent,
} from '../lib/pillCalc';
import { downloadEventIcs, downloadEventsIcs } from '../lib/icsExport';
import { formatEventReminderLabel } from '../lib/reminderCalc';
import { EventIcon } from './BoardIcons';
import { CountdownSection } from './CountdownSection';
import { DailyHealthEditor } from './DailyHealthEditor';
import {
  EventReminderFields,
  createInitialEventReminder,
} from './EventReminderFields';
import { PillPeriodSection } from './PillPeriodSection';

type CalendarPageProps = {
  events: BoardEvent[];
  anniversary: AnniversaryConfig | null;
  pillTracker: PillTrackerData;
  onAdd: (input: EventInput) => Promise<void>;
  onUpdate: (id: string, input: EventInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSavePillConfig: (input: PillConfigInput) => Promise<void>;
  onSavePillReminder: (enabled: boolean, time: string) => Promise<void>;
  onTogglePillLog: (dateStr: string) => Promise<void>;
  onSavePeriodRecord: (
    input: PeriodRecordInput,
    editId?: string
  ) => Promise<void>;
  onDeletePeriodRecord: (id: string) => Promise<void>;
  onSaveDailyHealthLog: (
    dateStr: string,
    input: DailyHealthLogInput
  ) => Promise<void>;
  onUpdateRemainingSheets: (delta: number) => Promise<void>;
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function getTodayDateString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function formatJapaneseDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  const dow = ['日', '月', '火', '水', '木', '金', '土'][dt.getDay()];
  return `${dt.getFullYear()}年${dt.getMonth() + 1}月${dt.getDate()}日（${dow}）`;
}

export function CalendarPage({
  events,
  anniversary,
  pillTracker,
  onAdd,
  onUpdate,
  onDelete,
  onSavePillConfig,
  onSavePillReminder,
  onTogglePillLog,
  onSavePeriodRecord,
  onDeletePeriodRecord,
  onSaveDailyHealthLog,
  onUpdateRemainingSheets,
}: CalendarPageProps) {
  const todayStr = useMemo(() => getTodayDateString(), []);
  const initialDate = useMemo(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, []);

  const [calYear, setCalYear] = useState(initialDate.year);
  const [calMonth, setCalMonth] = useState(initialDate.month);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(initialDate.year);

  // 選択日クイック追加フォーム・体調編集フォーム
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [showHealthEditor, setShowHealthEditor] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickMemo, setQuickMemo] = useState('');
  const [quickIcon, setQuickIcon] = useState<EventIconKey>('calendar');
  const [quickReminder, setQuickReminder] = useState(() =>
    createInitialEventReminder(todayStr)
  );
  const [savingQuick, setSavingQuick] = useState(false);

  const eventCountByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of events) {
      if (!ev.date) continue;
      map.set(ev.date, (map.get(ev.date) ?? 0) + 1);
    }
    return map;
  }, [events]);

  const anniversaryMonthDay = useMemo(() => {
    if (!anniversary?.date) return null;
    const parts = anniversary.date.split('-');
    if (parts.length !== 3) return null;
    return `${parts[1]}-${parts[2]}`;
  }, [anniversary]);

  const monthRange = useMemo(() => {
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    return {
      start: `${calYear}-${pad(calMonth + 1)}-01`,
      end: `${calYear}-${pad(calMonth + 1)}-${pad(daysInMonth)}`,
      daysInMonth,
    };
  }, [calYear, calMonth]);

  const predictedPeriodDates = useMemo(
    () =>
      getPredictedPeriodDatesInRange(
        pillTracker.config,
        monthRange.start,
        monthRange.end,
        pillTracker.periodRecords
      ),
    [
      pillTracker.config,
      pillTracker.periodRecords,
      monthRange.start,
      monthRange.end,
    ]
  );

  const actualPeriodDates = useMemo(
    () =>
      getActualPeriodDatesInRange(
        pillTracker.periodRecords,
        pillTracker.config?.periodDurationDays ?? 5,
        monthRange.start,
        monthRange.end
      ),
    [
      pillTracker.periodRecords,
      pillTracker.config?.periodDurationDays,
      monthRange.start,
      monthRange.end,
    ]
  );

  const pmsDates = useMemo(
    () =>
      getPmsDatesInRange(
        pillTracker,
        monthRange.start,
        monthRange.end,
        todayStr
      ),
    [pillTracker, monthRange.start, monthRange.end, todayStr]
  );

  const selectedDayEvents = useMemo(
    () => events.filter((ev) => ev.date === selectedDate),
    [events, selectedDate]
  );

  const monthEvents = useMemo(
    () =>
      events
        .filter(
          (ev) => ev.date >= monthRange.start && ev.date <= monthRange.end
        )
        .sort((a, b) => a.date.localeCompare(b.date)),
    [events, monthRange.start, monthRange.end]
  );

  const pickerYearOptions = useMemo(() => {
    const base = initialDate.year;
    const minY = Math.min(base - 10, pickerYear - 2);
    const maxY = Math.max(base + 10, pickerYear + 2);
    const list: number[] = [];
    for (let y = minY; y <= maxY; y += 1) {
      list.push(y);
    }
    return list;
  }, [initialDate.year, pickerYear]);

  const selectedDayPillLog = pillTracker.pillLogs[selectedDate] ?? null;
  const selectedDayHealthLog = pillTracker.dailyLogs[selectedDate] ?? null;
  const selectedDayHasHealth = hasDailyHealthContent(selectedDayHealthLog);
  const selectedDayIsActualPeriod = actualPeriodDates.has(selectedDate);
  const selectedDayIsPredictedPeriod = predictedPeriodDates.has(selectedDate);
  const selectedDayIsPms =
    !selectedDayIsActualPeriod &&
    !selectedDayIsPredictedPeriod &&
    pmsDates.has(selectedDate);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const cells: (string | null)[] = [];
    for (let i = 0; i < firstDay; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= monthRange.daysInMonth; d += 1) {
      cells.push(`${calYear}-${pad(calMonth + 1)}-${pad(d)}`);
    }
    return cells;
  }, [calYear, calMonth, monthRange.daysInMonth]);

  const moveMonth = (delta: number) => {
    let nextMonth = calMonth + delta;
    let nextYear = calYear;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    setCalYear(nextYear);
    setCalMonth(nextMonth);
    setPickerYear(nextYear);
    setShowMonthPicker(false);
  };

  const resetToday = () => {
    const now = new Date();
    setCalYear(now.getFullYear());
    setCalMonth(now.getMonth());
    setPickerYear(now.getFullYear());
    setSelectedDate(todayStr);
    setShowMonthPicker(false);
  };

  const handleToggleMonthPicker = () => {
    if (!showMonthPicker) {
      setPickerYear(calYear);
    }
    setShowMonthPicker((prev) => !prev);
  };

  const handleSelectYearMonth = (year: number, monthIndex: number) => {
    setCalYear(year);
    setCalMonth(monthIndex);
    setPickerYear(year);
    setShowMonthPicker(false);
  };

  const handleQuickAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim() || savingQuick) return;
    setSavingQuick(true);
    try {
      await onAdd({
        title: quickTitle,
        date: selectedDate,
        memo: quickMemo,
        emoji: quickIcon,
        reminder: quickReminder.enabled ? quickReminder : null,
      });
      setQuickTitle('');
      setQuickMemo('');
      setQuickIcon('calendar');
      setQuickReminder(createInitialEventReminder(selectedDate));
      setShowQuickAdd(false);
    } finally {
      setSavingQuick(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 月間カレンダー */}
      <section className="liquid-glass rounded-[28px] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleToggleMonthPicker}
            aria-expanded={showMonthPicker}
            aria-label="年月を指定"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 -ml-1.5 rounded-full hover:bg-white/60 transition cursor-pointer"
          >
            <CalendarDays
              className="w-4 h-4 text-[#4AA3C2]"
              strokeWidth={1.75}
            />
            <span className="text-[15px] font-semibold text-[#1E3A4C] tabular-nums">
              {calYear}年{calMonth + 1}月
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#5C7A8C] transition-transform ${
                showMonthPicker ? 'rotate-180' : ''
              }`}
              strokeWidth={1.75}
            />
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => moveMonth(-1)}
              aria-label="前月"
              className="liquid-pill p-1.5 rounded-full text-[#5C7A8C] hover:text-[#1E3A4C] cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={resetToday}
              className="liquid-pill px-2.5 py-1 rounded-full text-[11px] font-medium text-[#1E3A4C] cursor-pointer"
            >
              今日
            </button>
            <button
              type="button"
              onClick={() => moveMonth(1)}
              aria-label="翌月"
              className="liquid-pill p-1.5 rounded-full text-[#5C7A8C] hover:text-[#1E3A4C] cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* 年月ジャンプピッカー */}
        {showMonthPicker && (
          <div className="liquid-surface rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPickerYear((y) => Math.max(1970, y - 1))}
                aria-label="前年"
                className="liquid-pill p-1.5 rounded-full text-[#5C7A8C] hover:text-[#1E3A4C] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>

              <select
                aria-label="年を選択"
                value={pickerYear}
                onChange={(e) => setPickerYear(Number(e.target.value))}
                className="liquid-input px-3.5 py-1.5 rounded-full text-xs font-semibold text-[#1E3A4C] tabular-nums cursor-pointer"
              >
                {pickerYearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}年
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setPickerYear((y) => Math.min(2100, y + 1))}
                aria-label="翌年"
                className="liquid-pill p-1.5 rounded-full text-[#5C7A8C] hover:text-[#1E3A4C] cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {Array.from({ length: 12 }, (_, mIdx) => {
                const isCurrent = pickerYear === calYear && mIdx === calMonth;
                return (
                  <button
                    key={mIdx}
                    type="button"
                    onClick={() => handleSelectYearMonth(pickerYear, mIdx)}
                    className={`py-2 rounded-xl text-xs font-medium tabular-nums transition cursor-pointer ${
                      isCurrent
                        ? 'bg-[#4AA3C2] text-white shadow-xs'
                        : 'bg-white/65 border border-white/85 text-[#1E3A4C] hover:bg-white'
                    }`}
                  >
                    {mIdx + 1}月
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 曜日ヘッダー */}
        <div className="grid grid-cols-7 text-center text-[10.5px] font-medium text-[#7D99AA]">
          <span>日</span>
          <span>月</span>
          <span>火</span>
          <span>水</span>
          <span>木</span>
          <span>金</span>
          <span>土</span>
        </div>

        {/* 日付グリッド */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {calendarCells.map((dateStr, idx) => {
            if (!dateStr) {
              return <div key={`empty-${idx}`} />;
            }
            const dayNum = Number(dateStr.slice(8, 10));
            const eventCount = eventCountByDate.get(dateStr) ?? 0;
            const isSelected = dateStr === selectedDate;
            const isToday = dateStr === todayStr;
            const isAnniversaryDay =
              anniversaryMonthDay !== null &&
              dateStr.slice(5) === anniversaryMonthDay;
            const isActualPeriod = actualPeriodDates.has(dateStr);
            const isPredictedPeriod =
              !isActualPeriod && predictedPeriodDates.has(dateStr);
            const isPmsDay =
              !isActualPeriod && !isPredictedPeriod && pmsDates.has(dateStr);
            const hasPillLog = Boolean(pillTracker.pillLogs[dateStr]);
            const hasHealthLog = hasDailyHealthContent(
              pillTracker.dailyLogs[dateStr]
            );

            let cellStyle = 'text-[#1E3A4C] hover:bg-white/60';
            if (isSelected) {
              cellStyle =
                isActualPeriod || isPredictedPeriod
                  ? 'bg-[#D47292] text-white shadow-sm'
                  : isPmsDay
                    ? 'bg-[#C67A99] text-white shadow-sm'
                    : 'bg-[#4AA3C2] text-white shadow-sm';
            } else if (isActualPeriod) {
              cellStyle =
                'bg-[#D47292]/22 text-[#8F3A58] ring-1 ring-[#D47292]/45 font-medium';
            } else if (isPredictedPeriod) {
              cellStyle = 'bg-[#F7DDE6]/75 text-[#8F3A58]';
            } else if (isPmsDay) {
              cellStyle =
                'bg-[#FBF0F6]/85 text-[#8F5368] border border-dashed border-[#D47292]/35';
            } else if (isToday) {
              cellStyle =
                'bg-white/80 text-[#4AA3C2] ring-1 ring-[#4AA3C2]/45 font-semibold';
            } else if (isAnniversaryDay) {
              cellStyle =
                'bg-[#CFEBF8]/55 text-[#1E3A4C] ring-1 ring-[#4AA3C2]/30';
            }

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => {
                  setSelectedDate(dateStr);
                  setShowQuickAdd(false);
                  setShowHealthEditor(false);
                }}
                className={`py-1.5 rounded-2xl flex flex-col items-center justify-center transition cursor-pointer ${cellStyle}`}
              >
                <span className="text-xs tabular-nums leading-none">
                  {dayNum}
                </span>
                <span className="flex gap-0.5 justify-center items-center h-1.5 mt-1">
                  {eventCount > 0 && (
                    <span
                      className={`w-1 h-1 rounded-full ${
                        isSelected ? 'bg-white' : 'bg-[#4AA3C2]'
                      }`}
                    />
                  )}
                  {(isActualPeriod ||
                    isPredictedPeriod ||
                    hasPillLog ||
                    hasHealthLog) && (
                    <span
                      className={`w-1 h-1 rounded-full ${
                        isSelected
                          ? 'bg-white/90'
                          : isActualPeriod || isPredictedPeriod
                            ? 'bg-[#D47292]'
                            : 'bg-[#DF84A2]/80'
                      }`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* 凡例＋表示月の予定一括書き出し */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[10.5px] text-[#5C7A8C]">
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4AA3C2]" />
              <span>予定</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-md bg-[#F7DDE6] border border-[#D47292]/30" />
              <span>生理予定</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-md bg-[#D47292]/25 border border-[#D47292]/55" />
              <span>生理記録</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-md bg-[#FBF0F6] border border-dashed border-[#D47292]/45" />
              <span>PMS目安</span>
            </span>
          </div>

          {monthEvents.length > 0 && (
            <button
              type="button"
              onClick={() =>
                downloadEventsIcs(
                  monthEvents.map((ev) => ({
                    id: ev.id,
                    title: ev.title,
                    date: ev.date,
                    memo: ev.memo,
                  })),
                  `duoplan_${calYear}-${pad(calMonth + 1)}`
                )
              }
              className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-medium text-[#2B7894] cursor-pointer tabular-nums"
            >
              <CalendarPlus className="w-3 h-3 text-[#4AA3C2]" strokeWidth={1.75} />
              <span>{calMonth + 1}月分を一括書出（{monthEvents.length}件）</span>
            </button>
          )}
        </div>

        {/* 選択日の詳細＆クイック追加 */}
        <div className="liquid-surface rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#1E3A4C] tabular-nums">
              {formatJapaneseDate(selectedDate)}
            </p>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowHealthEditor((prev) => !prev);
                  setShowQuickAdd(false);
                }}
                className="liquid-pill px-2.5 py-1 rounded-full text-[11px] font-medium text-[#9E4463] inline-flex items-center gap-1 cursor-pointer"
              >
                <Activity
                  className="w-3 h-3 text-[#D47292]"
                  strokeWidth={1.75}
                />
                <span>{showHealthEditor ? '閉じる' : '体調'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowQuickAdd((prev) => {
                    const next = !prev;
                    if (next) {
                      setQuickReminder(createInitialEventReminder(selectedDate));
                    }
                    return next;
                  });
                  setShowHealthEditor(false);
                }}
                className="liquid-btn-primary px-3 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" strokeWidth={1.75} />
                <span>{showQuickAdd ? '閉じる' : '予定を追加'}</span>
              </button>
            </div>
          </div>

          {/* 選択日のピル・生理・PMSステータス */}
          {(selectedDayPillLog ||
            selectedDayIsActualPeriod ||
            selectedDayIsPredictedPeriod ||
            selectedDayIsPms) && (
            <div className="flex flex-wrap gap-1.5">
              {selectedDayIsActualPeriod && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7DDE6]/90 text-[#9E4463] text-[11px] font-medium">
                  <Droplets
                    className="w-3 h-3 text-[#D47292]"
                    strokeWidth={1.75}
                  />
                  <span>生理記録日</span>
                </span>
              )}
              {!selectedDayIsActualPeriod && selectedDayIsPredictedPeriod && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7DDE6]/75 text-[#9E4463] text-[11px] font-medium">
                  <Droplets
                    className="w-3 h-3 text-[#D47292]"
                    strokeWidth={1.75}
                  />
                  <span>生理予定日</span>
                </span>
              )}
              {selectedDayIsPms && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FBF0F6] border border-dashed border-[#D47292]/45 text-[#9E4463] text-[11px] font-medium">
                  <Cloud className="w-3 h-3 text-[#D47292]" strokeWidth={1.75} />
                  <span>PMS目安</span>
                </span>
              )}
              {selectedDayPillLog && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FCEBF1]/90 text-[#9E4463] text-[11px] font-medium tabular-nums">
                  <Pill className="w-3 h-3 text-[#D47292]" strokeWidth={1.75} />
                  <Check className="w-3 h-3 text-[#D47292]" strokeWidth={2.2} />
                  <span>服用済み {selectedDayPillLog.takenAt}</span>
                </span>
              )}
            </div>
          )}

          {/* 選択日の体調・症状サマリー */}
          {selectedDayHasHealth && selectedDayHealthLog && !showHealthEditor && (
            <div className="liquid-surface-rose rounded-2xl px-3 py-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedDayHealthLog.condition && (
                  <span className="px-2 py-0.5 rounded-full bg-[#F7DDE6]/90 text-[#9E4463] text-[10.5px] font-medium">
                    体調：{PERIOD_CONDITION_META[selectedDayHealthLog.condition].label}
                  </span>
                )}
                {selectedDayHealthLog.symptoms.map((sym) => (
                  <span
                    key={sym}
                    className="px-2 py-0.5 rounded-full bg-white/80 text-[#7E4C5E] text-[10.5px] border border-white/90"
                  >
                    {HEALTH_SYMPTOM_META[sym].label}
                  </span>
                ))}
                {selectedDayHealthLog.careRequest && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FBF0F6] border border-[#D47292]/30 text-[#9E4463] text-[10.5px] font-medium">
                    <HeartHandshake
                      className="w-3 h-3 text-[#D47292]"
                      strokeWidth={1.75}
                    />
                    <span>
                      {CARE_REQUEST_META[selectedDayHealthLog.careRequest].label}
                    </span>
                  </span>
                )}
              </div>
              {selectedDayHealthLog.note && (
                <p className="text-[11.5px] text-[#6E4958] break-words">
                  {selectedDayHealthLog.note}
                </p>
              )}
            </div>
          )}

          {showHealthEditor && (
            <DailyHealthEditor
              dateStr={selectedDate}
              heading="この日の体調・症状"
              initialLog={selectedDayHealthLog}
              onSave={onSaveDailyHealthLog}
              onClose={() => setShowHealthEditor(false)}
            />
          )}

          {showQuickAdd && (
            <form
              onSubmit={handleQuickAddSubmit}
              className="rounded-2xl bg-white/65 border border-white/85 p-3 space-y-2.5"
            >
              <div className="flex flex-wrap gap-1">
                {EVENT_ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    title={opt.label}
                    aria-label={opt.label}
                    onClick={() => setQuickIcon(opt.key)}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center transition cursor-pointer ${
                      quickIcon === opt.key
                        ? 'bg-[#4AA3C2] text-white'
                        : 'bg-white/75 text-[#5C7A8C] hover:bg-white'
                    }`}
                  >
                    <EventIcon iconKey={opt.key} className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                maxLength={40}
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="予定のタイトル"
                autoFocus
                className="liquid-input w-full px-3 py-2 rounded-xl text-xs"
              />
              <input
                type="text"
                maxLength={120}
                value={quickMemo}
                onChange={(e) => setQuickMemo(e.target.value)}
                placeholder="メモ（任意）"
                className="liquid-input w-full px-3 py-2 rounded-xl text-xs"
              />
              <EventReminderFields
                eventDate={selectedDate}
                value={quickReminder}
                onChange={setQuickReminder}
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(false)}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-medium text-[#5C7A8C] hover:bg-white/60 transition cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={!quickTitle.trim() || savingQuick}
                  className="liquid-btn-primary px-4 py-1.5 rounded-xl text-[11px] font-medium cursor-pointer"
                >
                  {savingQuick ? '保存中...' : '追加'}
                </button>
              </div>
            </form>
          )}

          {selectedDayEvents.length === 0 ? (
            <p className="text-[11px] text-[#7D99AA] py-0.5">
              この日の予定はありません
            </p>
          ) : (
            <div className="space-y-1.5">
              {selectedDayEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl bg-white/70 border border-white/85 px-3 py-2 flex items-start justify-between gap-2"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span className="mt-0.5 text-[#4AA3C2] shrink-0">
                      <EventIcon iconKey={ev.emoji} className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#1E3A4C] break-words">
                        {ev.title}
                      </p>
                      {ev.reminder?.enabled && (
                        <span className="mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#CFEBF8]/65 text-[#2B7894] text-[10px] font-medium tabular-nums">
                          <Bell className="w-2.5 h-2.5" strokeWidth={1.75} />
                          <span>
                            {formatEventReminderLabel(ev.date, ev.reminder)}
                          </span>
                        </span>
                      )}
                      {ev.memo && (
                        <p className="text-[11px] text-[#5C7A8C] mt-0.5 break-words">
                          {ev.memo}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadEventIcs({
                        id: ev.id,
                        title: ev.title,
                        date: ev.date,
                        memo: ev.memo,
                      })
                    }
                    title="カレンダーに追加"
                    aria-label={`${ev.title}をカレンダーに追加`}
                    className="p-1.5 rounded-lg text-[#5C7A8C] hover:text-[#4AA3C2] hover:bg-white/80 transition shrink-0 cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ピル・生理管理（Liquid Glass ピンク） */}
      <PillPeriodSection
        tracker={pillTracker}
        onSaveConfig={onSavePillConfig}
        onSaveReminder={onSavePillReminder}
        onTogglePillLog={onTogglePillLog}
        onSavePeriodRecord={onSavePeriodRecord}
        onDeletePeriodRecord={onDeletePeriodRecord}
        onSaveDailyHealthLog={onSaveDailyHealthLog}
        onUpdateRemainingSheets={onUpdateRemainingSheets}
      />

      {/* 予定一覧・カウントダウン */}
      <CountdownSection
        events={events}
        onAdd={onAdd}
        onUpdate={onUpdate}
        onDelete={onDelete}
      />
    </div>
  );
}
