import { useMemo, useState, type FormEvent } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import {
  EVENT_ICON_OPTIONS,
  type AnniversaryConfig,
  type BoardEvent,
  type EventIconKey,
} from '../types/board';
import type { EventInput } from '../hooks/useFirestoreBoard';
import { EventIcon } from './BoardIcons';
import { CountdownSection } from './CountdownSection';

type CalendarPageProps = {
  events: BoardEvent[];
  anniversary: AnniversaryConfig | null;
  onAdd: (input: EventInput) => Promise<void>;
  onUpdate: (id: string, input: EventInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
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
  onAdd,
  onUpdate,
  onDelete,
}: CalendarPageProps) {
  const todayStr = useMemo(() => getTodayDateString(), []);
  const initialDate = useMemo(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, []);

  const [calYear, setCalYear] = useState(initialDate.year);
  const [calMonth, setCalMonth] = useState(initialDate.month);
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // 選択日クイック追加フォーム
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickMemo, setQuickMemo] = useState('');
  const [quickIcon, setQuickIcon] = useState<EventIconKey>('calendar');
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

  const selectedDayEvents = useMemo(
    () => events.filter((ev) => ev.date === selectedDate),
    [events, selectedDate]
  );

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < firstDay; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(`${calYear}-${pad(calMonth + 1)}-${pad(d)}`);
    }
    return cells;
  }, [calYear, calMonth]);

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
  };

  const resetToday = () => {
    const now = new Date();
    setCalYear(now.getFullYear());
    setCalMonth(now.getMonth());
    setSelectedDate(todayStr);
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
      });
      setQuickTitle('');
      setQuickMemo('');
      setQuickIcon('calendar');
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
          <div className="flex items-center gap-2">
            <CalendarDays
              className="w-4 h-4 text-[#4AA3C2]"
              strokeWidth={1.75}
            />
            <h2 className="text-[15px] font-semibold text-[#1E3A4C] tabular-nums">
              {calYear}年{calMonth + 1}月
            </h2>
          </div>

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
        <div className="grid grid-cols-7 gap-y-1.5 text-center">
          {calendarCells.map((dateStr, idx) => {
            if (!dateStr) {
              return <div key={`empty-${idx}`} />;
            }
            const dayNum = Number(dateStr.slice(8, 10));
            const count = eventCountByDate.get(dateStr) ?? 0;
            const isSelected = dateStr === selectedDate;
            const isToday = dateStr === todayStr;
            const isAnniversaryDay =
              anniversaryMonthDay !== null &&
              dateStr.slice(5) === anniversaryMonthDay;

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => {
                  setSelectedDate(dateStr);
                  setShowQuickAdd(false);
                }}
                className={`py-1.5 rounded-2xl flex flex-col items-center justify-center transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#4AA3C2] text-white shadow-sm'
                    : isToday
                      ? 'bg-white/80 text-[#4AA3C2] ring-1 ring-[#4AA3C2]/45 font-semibold'
                      : isAnniversaryDay
                        ? 'bg-[#CFEBF8]/55 text-[#1E3A4C] ring-1 ring-[#4AA3C2]/30'
                        : 'text-[#1E3A4C] hover:bg-white/60'
                }`}
              >
                <span className="text-xs tabular-nums leading-none">
                  {dayNum}
                </span>
                <span className="flex gap-0.5 justify-center items-center h-1.5 mt-1">
                  {count > 0 &&
                    Array.from({ length: Math.min(count, 3) }).map((_, i) => (
                      <span
                        key={i}
                        className={`w-1 h-1 rounded-full ${
                          isSelected ? 'bg-white' : 'bg-[#4AA3C2]'
                        }`}
                      />
                    ))}
                </span>
              </button>
            );
          })}
        </div>

        {/* 選択日の詳細＆クイック追加 */}
        <div className="liquid-surface rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#1E3A4C] tabular-nums">
              {formatJapaneseDate(selectedDate)}
            </p>
            <button
              type="button"
              onClick={() => setShowQuickAdd((prev) => !prev)}
              className="liquid-btn-primary px-3 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" strokeWidth={1.75} />
              <span>{showQuickAdd ? '閉じる' : 'この日に追加'}</span>
            </button>
          </div>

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
                  className="rounded-xl bg-white/70 border border-white/85 px-3 py-2 flex items-start gap-2.5"
                >
                  <span className="mt-0.5 text-[#4AA3C2] shrink-0">
                    <EventIcon iconKey={ev.emoji} className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#1E3A4C]">
                      {ev.title}
                    </p>
                    {ev.memo && (
                      <p className="text-[11px] text-[#5C7A8C] mt-0.5 break-words">
                        {ev.memo}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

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
