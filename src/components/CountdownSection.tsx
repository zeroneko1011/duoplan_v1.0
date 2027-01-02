import { useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  Calendar,
  CalendarPlus,
  MessageSquare,
  Pencil,
  Plus,
} from 'lucide-react';
import { EVENT_ICON_OPTIONS, type BoardEvent } from '../types/board';
import type { EventInput } from '../hooks/useFirestoreBoard';
import { downloadEventIcs, downloadEventsIcs } from '../lib/icsExport';
import { formatEventReminderLabel } from '../lib/reminderCalc';
import { EventIcon, normalizeEventIconKey } from './BoardIcons';
import {
  EventReminderFields,
  createInitialEventReminder,
} from './EventReminderFields';
import { GlassDeleteButton } from './GlassActionButtons';

type CountdownSectionProps = {
  events: BoardEvent[];
  onAdd: (input: EventInput) => Promise<void>;
  onUpdate: (id: string, input: EventInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

function getDateAfterDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalDate(dateStr: string): Date | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  return new Date(year, month - 1, day);
}

function getDaysDiff(targetDateStr: string): number | null {
  const target = parseLocalDate(targetDateStr);
  if (!target) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

function formatJapaneseDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  if (!date) return dateStr;
  const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
  const dow = weekdays[date.getDay()];
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日（${dow}）`;
}

type EventFormProps = {
  initialValue: EventInput;
  submitLabel: string;
  onSubmit: (input: EventInput) => Promise<void>;
  onCancel: () => void;
};

function EventForm({
  initialValue,
  submitLabel,
  onSubmit,
  onCancel,
}: EventFormProps) {
  const [iconKey, setIconKey] = useState(
    normalizeEventIconKey(initialValue.emoji)
  );
  const [title, setTitle] = useState(initialValue.title);
  const [date, setDate] = useState(initialValue.date);
  const [memo, setMemo] = useState(initialValue.memo);
  const [reminder, setReminder] = useState(() =>
    createInitialEventReminder(initialValue.date, initialValue.reminder)
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({
        title,
        date,
        memo,
        emoji: iconKey,
        reminder: reminder.enabled ? reminder : null,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="liquid-surface rounded-2xl p-4 space-y-3"
    >
      <div>
        <span className="block text-[11px] font-medium text-[#5C7A8C] mb-1.5">
          アイコン
        </span>
        <div className="flex flex-wrap gap-1.5">
          {EVENT_ICON_OPTIONS.map((item) => (
            <button
              key={item.key}
              type="button"
              title={item.label}
              aria-label={item.label}
              onClick={() => setIconKey(item.key)}
              className={`w-8 h-8 rounded-xl flex items-center justify-center transition cursor-pointer ${
                iconKey === item.key
                  ? 'bg-[#4AA3C2] text-white shadow-sm'
                  : 'bg-white/65 border border-white/80 text-[#476B80] hover:bg-white/90'
              }`}
            >
              <EventIcon iconKey={item.key} className="w-4 h-4" />
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
          タイトル
        </label>
        <input
          type="text"
          required
          maxLength={40}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="予定のタイトル"
          className="liquid-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
        />
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
          日付
        </label>
        <input
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="liquid-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
        />
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
          メモ（任意）
        </label>
        <textarea
          rows={2}
          maxLength={120}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="メモを入力"
          className="liquid-input w-full px-3.5 py-2.5 rounded-2xl text-sm resize-none"
        />
      </div>

      <EventReminderFields
        eventDate={date}
        value={reminder}
        onChange={setReminder}
      />

      <div className="flex gap-2 justify-end pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-2xl text-xs font-medium text-[#5C7A8C] hover:bg-white/60 transition cursor-pointer"
        >
          キャンセル
        </button>
        <button
          type="submit"
          disabled={!title.trim() || !date || submitting}
          className="liquid-btn-primary px-5 py-2 rounded-2xl text-xs font-medium cursor-pointer"
        >
          {submitting ? '保存中...' : submitLabel}
        </button>
      </div>
    </form>
  );
}

export function CountdownSection({
  events,
  onAdd,
  onUpdate,
  onDelete,
}: CountdownSectionProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showBulkExport, setShowBulkExport] = useState(false);

  const { primaryEvent, secondaryUpcoming, upcomingAll, pastEvents } = useMemo(() => {
    const withDiff = events.map((ev) => ({
      event: ev,
      diffDays: getDaysDiff(ev.date),
    }));

    const upcoming = withDiff
      .filter((item) => item.diffDays === null || item.diffDays >= 0)
      .sort((a, b) => a.event.date.localeCompare(b.event.date));

    const past = withDiff
      .filter((item) => item.diffDays !== null && item.diffDays < 0)
      .sort((a, b) => b.event.date.localeCompare(a.event.date));

    return {
      primaryEvent: upcoming[0] ?? null,
      secondaryUpcoming: upcoming.slice(1),
      upcomingAll: upcoming.map((item) => item.event),
      pastEvents: past,
    };
  }, [events]);

  const handleBulkExport = (targetEvents: BoardEvent[], label: string) => {
    if (targetEvents.length === 0) return;
    downloadEventsIcs(
      targetEvents.map((ev) => ({
        id: ev.id,
        title: ev.title,
        date: ev.date,
        memo: ev.memo,
      })),
      label
    );
    setShowBulkExport(false);
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setIsAdding((prev) => !prev);
  };

  const handleOpenEdit = (id: string) => {
    setIsAdding(false);
    setEditingId(id);
  };

  const renderCompactRow = (
    event: BoardEvent,
    diffDays: number | null,
    isPast: boolean
  ) => {
    if (editingId === event.id) {
      return (
        <li key={event.id}>
          <EventForm
            initialValue={{
              title: event.title,
              date: event.date,
              memo: event.memo,
              emoji: event.emoji,
              reminder: event.reminder,
            }}
            submitLabel="保存"
            onSubmit={async (input) => {
              await onUpdate(event.id, input);
              setEditingId(null);
            }}
            onCancel={() => setEditingId(null)}
          />
        </li>
      );
    }

    const badgeText =
      diffDays === null
        ? ''
        : diffDays > 0
          ? `あと ${diffDays}日`
          : diffDays === 0
            ? '当日'
            : `${Math.abs(diffDays)}日前`;

    return (
      <li
        key={event.id}
        className={`liquid-surface rounded-2xl px-3.5 py-3 transition flex items-start justify-between gap-3 ${
          isPast ? 'opacity-60' : ''
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <span className="w-8 h-8 rounded-xl bg-[#CFEBF8]/55 text-[#377B96] flex items-center justify-center shrink-0 mt-0.5">
            <EventIcon iconKey={event.emoji} className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium text-[#1E3A4C] truncate">
              {event.title}
            </p>
            <p className="text-[11px] text-[#5C7A8C] mt-0.5 tabular-nums">
              {formatJapaneseDate(event.date)}
            </p>
            {event.reminder?.enabled && (
              <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#CFEBF8]/65 text-[#2B7894] text-[10px] font-medium tabular-nums">
                <Bell className="w-2.5 h-2.5" strokeWidth={1.75} />
                <span>
                  {formatEventReminderLabel(event.date, event.reminder)}
                </span>
              </span>
            )}
            {event.memo && (
              <p className="text-[11px] text-[#5C7A8C] mt-1 line-clamp-2 break-words">
                {event.memo}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {badgeText && (
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums ${
                isPast
                  ? 'bg-[#1E3A4C]/8 text-[#5C7A8C]'
                  : diffDays === 0
                    ? 'bg-[#4AA3C2] text-white'
                    : 'bg-[#CFEBF8]/70 text-[#1E3A4C]'
              }`}
            >
              {badgeText}
            </span>
          )}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() =>
                downloadEventIcs({
                  id: event.id,
                  title: event.title,
                  date: event.date,
                  memo: event.memo,
                })
              }
              title="カレンダーに追加"
              aria-label={`${event.title}をカレンダーに追加`}
              className="p-1.5 rounded-lg text-[#7D99AA] hover:text-[#4AA3C2] hover:bg-white/70 transition cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => handleOpenEdit(event.id)}
              title="編集"
              aria-label={`${event.title}を編集`}
              className="p-1.5 rounded-lg text-[#7D99AA] hover:text-[#1E3A4C] hover:bg-white/70 transition cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <GlassDeleteButton
              size="sm"
              onDelete={() => onDelete(event.id)}
              ariaLabel={`${event.title}を削除`}
            />
          </div>
        </div>
      </li>
    );
  };

  return (
    <section className="liquid-glass rounded-[28px] p-5 space-y-4">
      {/* ヘッダー */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#4AA3C2]" strokeWidth={1.75} />
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
            予定
          </h2>
          <span className="text-[11px] font-medium text-[#5C7A8C] tabular-nums">
            {events.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {events.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setShowBulkExport((prev) => !prev);
              }}
              className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium text-[#2B7894] cursor-pointer"
            >
              <CalendarPlus
                className="w-3.5 h-3.5 text-[#4AA3C2]"
                strokeWidth={1.75}
              />
              <span>一括書出</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setShowBulkExport(false);
              handleOpenAdd();
            }}
            className="liquid-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-[#1E3A4C] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
            <span>{isAdding ? '閉じる' : '追加'}</span>
          </button>
        </div>
      </div>

      {/* 一括カレンダー書き出し選択バー */}
      {showBulkExport && events.length > 0 && (
        <div className="liquid-surface rounded-2xl p-3.5 space-y-2.5">
          <p className="text-[11px] font-medium text-[#5C7A8C]">
            標準カレンダーへまとめて追加（.ics）
          </p>
          <div className="flex flex-wrap gap-2">
            {upcomingAll.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  handleBulkExport(upcomingAll, 'duoplan_upcoming')
                }
                className="liquid-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-medium cursor-pointer tabular-nums"
              >
                <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>今後の予定（{upcomingAll.length}件）</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleBulkExport(events, 'duoplan_all_events')}
              className="liquid-pill inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-medium text-[#1E3A4C] cursor-pointer tabular-nums"
            >
              <CalendarPlus
                className="w-3.5 h-3.5 text-[#4AA3C2]"
                strokeWidth={1.75}
              />
              <span>すべての予定（{events.length}件）</span>
            </button>
          </div>
        </div>
      )}

      {/* 追加フォーム */}
      {isAdding && (
        <EventForm
          initialValue={{
            title: '',
            date: getDateAfterDays(7),
            memo: '',
            emoji: 'calendar',
          }}
          submitLabel="追加"
          onSubmit={async (input) => {
            await onAdd(input);
            setIsAdding(false);
          }}
          onCancel={() => setIsAdding(false)}
        />
      )}

      {/* 空状態 */}
      {events.length === 0 && !isAdding && (
        <p className="text-center text-xs text-[#7D99AA] py-6">
          予定はまだありません
        </p>
      )}

      {/* 最短予定のハイライト */}
      {primaryEvent && (
        <div>
          {editingId === primaryEvent.event.id ? (
            <EventForm
              initialValue={{
                title: primaryEvent.event.title,
                date: primaryEvent.event.date,
                memo: primaryEvent.event.memo,
                emoji: primaryEvent.event.emoji,
                reminder: primaryEvent.event.reminder,
              }}
              submitLabel="保存"
              onSubmit={async (input) => {
                await onUpdate(primaryEvent.event.id, input);
                setEditingId(null);
              }}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <div className="liquid-surface rounded-3xl p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#CFEBF8]/65 text-[#1E3A4C] text-xs font-medium">
                  <EventIcon
                    iconKey={primaryEvent.event.emoji}
                    className="w-3.5 h-3.5 text-[#377B96]"
                  />
                  <span>{primaryEvent.event.title}</span>
                </span>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      downloadEventIcs({
                        id: primaryEvent.event.id,
                        title: primaryEvent.event.title,
                        date: primaryEvent.event.date,
                        memo: primaryEvent.event.memo,
                      })
                    }
                    title="カレンダーに追加"
                    aria-label={`${primaryEvent.event.title}をカレンダーに追加`}
                    className="p-1.5 rounded-full text-[#7D99AA] hover:text-[#4AA3C2] hover:bg-white/75 transition cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(primaryEvent.event.id)}
                    title="編集"
                    aria-label={`${primaryEvent.event.title}を編集`}
                    className="p-1.5 rounded-full text-[#7D99AA] hover:text-[#1E3A4C] hover:bg-white/75 transition cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                  <GlassDeleteButton
                    size="md"
                    onDelete={() => onDelete(primaryEvent.event.id)}
                    ariaLabel={`${primaryEvent.event.title}を削除`}
                  />
                </div>
              </div>

              <div className="text-center py-2">
                {primaryEvent.diffDays === 0 ? (
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="px-3 py-0.5 rounded-full bg-[#4AA3C2] text-white text-[11px] font-medium tracking-wide">
                      当日
                    </span>
                    <div className="flex items-baseline justify-center gap-1.5">
                      <span className="text-xs font-medium text-[#5C7A8C]">
                        あと
                      </span>
                      <span className="text-[64px] font-light text-[#1E3A4C] tracking-[-0.04em] tabular-nums leading-none">
                        0
                      </span>
                      <span className="text-sm font-medium text-[#5C7A8C]">
                        日
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-baseline justify-center gap-1.5">
                    <span className="text-xs font-medium text-[#5C7A8C]">
                      あと
                    </span>
                    <span className="text-[64px] font-light text-[#1E3A4C] tracking-[-0.04em] tabular-nums leading-none">
                      {primaryEvent.diffDays ?? 0}
                    </span>
                    <span className="text-sm font-medium text-[#5C7A8C]">
                      日
                    </span>
                  </div>
                )}

                <p className="text-xs text-[#5C7A8C] mt-2.5 tabular-nums">
                  {formatJapaneseDate(primaryEvent.event.date)}
                </p>

                {primaryEvent.event.reminder?.enabled && (
                  <div className="mt-1.5 flex justify-center">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#CFEBF8]/65 text-[#2B7894] text-[10.5px] font-medium tabular-nums">
                      <Bell className="w-3 h-3" strokeWidth={1.75} />
                      <span>
                        {formatEventReminderLabel(
                          primaryEvent.event.date,
                          primaryEvent.event.reminder
                        )}
                      </span>
                    </span>
                  </div>
                )}

                {primaryEvent.event.memo && (
                  <div className="mt-4 bg-white/60 border border-white/80 rounded-2xl px-3.5 py-2.5 text-left flex items-start gap-2">
                    <MessageSquare
                      className="w-3.5 h-3.5 text-[#4AA3C2] shrink-0 mt-0.5"
                      strokeWidth={1.75}
                    />
                    <p className="text-[13px] text-[#1E3A4C] leading-relaxed whitespace-pre-wrap break-words">
                      {primaryEvent.event.memo}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2件目以降の予定 */}
      {secondaryUpcoming.length > 0 && (
        <ul className="space-y-2">
          {secondaryUpcoming.map(({ event, diffDays }) =>
            renderCompactRow(event, diffDays, false)
          )}
        </ul>
      )}

      {/* 過去の予定 */}
      {pastEvents.length > 0 && (
        <div className="space-y-2 pt-1">
          <p className="text-[11px] font-medium text-[#7D99AA] px-1">
            過去の予定
          </p>
          <ul className="space-y-2">
            {pastEvents.map(({ event, diffDays }) =>
              renderCompactRow(event, diffDays, true)
            )}
          </ul>
        </div>
      )}
    </section>
  );
}
