import { useMemo, useState, type FormEvent } from 'react';
import { Calendar, MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { EVENT_EMOJI_OPTIONS, type BoardEvent } from '../types/board';
import type { EventInput } from '../hooks/useFirestoreBoard';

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
  const [emoji, setEmoji] = useState(initialValue.emoji);
  const [title, setTitle] = useState(initialValue.title);
  const [date, setDate] = useState(initialValue.date);
  const [memo, setMemo] = useState(initialValue.memo);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ title, date, memo, emoji });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-[#F5FBFF] border border-[#D4ECFA] p-4 space-y-3"
    >
      <div>
        <span className="block text-[11px] font-bold text-[#6B8AA6] mb-1.5">
          アイコン
        </span>
        <div className="flex flex-wrap gap-1.5">
          {EVENT_EMOJI_OPTIONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setEmoji(item)}
              className={`w-8 h-8 rounded-xl text-base flex items-center justify-center transition cursor-pointer ${
                emoji === item
                  ? 'bg-[#7CC9E8] shadow-sm scale-105'
                  : 'bg-white border border-[#DCEFF9] hover:bg-[#EAF6FF]'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-bold text-[#6B8AA6] mb-1">
          予定のタイトル
        </label>
        <input
          type="text"
          required
          maxLength={40}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="例: 次のデート、記念日、箱根旅行"
          className="w-full px-3.5 py-2 rounded-2xl border border-[#CBEAF8] bg-white text-sm font-medium text-[#2C4966] focus:outline-none focus:ring-2 focus:ring-[#7CC9E8]"
        />
      </div>

      <div>
        <label className="block text-[11px] font-bold text-[#6B8AA6] mb-1">
          日付
        </label>
        <input
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full px-3.5 py-2 rounded-2xl border border-[#CBEAF8] bg-white text-sm font-medium text-[#2C4966] focus:outline-none focus:ring-2 focus:ring-[#7CC9E8]"
        />
      </div>

      <div>
        <label className="block text-[11px] font-bold text-[#6B8AA6] mb-1">
          ひとことメモ（任意）
        </label>
        <textarea
          rows={2}
          maxLength={120}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="楽しみなことや持ち物など"
          className="w-full px-3.5 py-2 rounded-2xl border border-[#CBEAF8] bg-white text-sm font-medium text-[#2C4966] focus:outline-none focus:ring-2 focus:ring-[#7CC9E8] resize-none"
        />
      </div>

      <div className="flex gap-2 justify-end pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-2xl text-xs font-bold text-[#6B8AA6] hover:bg-white transition cursor-pointer"
        >
          キャンセル
        </button>
        <button
          type="submit"
          disabled={!title.trim() || !date || submitting}
          className="ice-btn px-5 py-2 rounded-2xl text-xs font-bold cursor-pointer"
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

  const { primaryEvent, secondaryUpcoming, pastEvents } = useMemo(() => {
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
      pastEvents: past,
    };
  }, [events]);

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
            }}
            submitLabel="更新する"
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
          ? `あと ${diffDays} 日`
          : diffDays === 0
            ? '今日！'
            : `${Math.abs(diffDays)}日前`;

    return (
      <li
        key={event.id}
        className={`rounded-2xl border p-3 transition flex items-start justify-between gap-3 ${
          isPast
            ? 'bg-[#F6FAFD] border-[#E6F1F7] opacity-65'
            : 'bg-white border-[#DDF0FA] shadow-sm'
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <span className="w-8 h-8 rounded-xl bg-[#EAF6FF] flex items-center justify-center text-base shrink-0 mt-0.5">
            {event.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#2C4966] truncate">
              {event.title}
            </p>
            <p className="text-[11px] font-medium text-[#6B8AA6]">
              {formatJapaneseDate(event.date)}
            </p>
            {event.memo && (
              <p className="text-[11px] font-medium text-[#5A7A96] mt-1 line-clamp-2 break-words">
                {event.memo}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {badgeText && (
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                isPast
                  ? 'bg-[#E9F2F8] text-[#7A96AC]'
                  : diffDays === 0
                    ? 'bg-[#7CC9E8] text-white'
                    : 'bg-[#EAF6FF] text-[#3F82AC]'
              }`}
            >
              {badgeText}
            </span>
          )}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => handleOpenEdit(event.id)}
              title="予定を編集"
              aria-label={`${event.title}を編集`}
              className="p-1.5 rounded-lg text-[#8DA8BC] hover:text-[#2C4966] hover:bg-[#F0F8FF] transition cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void onDelete(event.id)}
              title="予定を削除"
              aria-label={`${event.title}を削除`}
              className="p-1.5 rounded-lg text-[#9DB6C8] hover:text-[#E57B91] hover:bg-[#FFF3F6] transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </li>
    );
  };

  return (
    <section className="ice-card rounded-[28px] p-5 relative overflow-hidden">
      <div className="absolute -top-8 -right-8 w-28 h-28 rounded-full bg-[#E3F4FC] opacity-70 pointer-events-none" />

      <div className="relative space-y-4">
        {/* セクションヘッダー */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#2C4966] flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-[#EAF6FF] flex items-center justify-center text-[#5AA8D4]">
              <Calendar className="w-4 h-4" />
            </span>
            <span>ふたりの予定</span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#EAF6FF] text-[#4C87B0]">
              {events.length}件
            </span>
          </h2>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EAF6FF] hover:bg-[#DCF1FC] text-xs font-bold text-[#3F82AC] transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAdding ? '閉じる' : '追加'}</span>
          </button>
        </div>

        {/* 新規追加フォーム */}
        {isAdding && (
          <EventForm
            initialValue={{
              title: '',
              date: getDateAfterDays(7),
              memo: '',
              emoji: '📅',
            }}
            submitLabel="追加する"
            onSubmit={async (input) => {
              await onAdd(input);
              setIsAdding(false);
            }}
            onCancel={() => setIsAdding(false)}
          />
        )}

        {/* 予定0件 */}
        {events.length === 0 && !isAdding && (
          <p className="text-center text-xs font-medium text-[#8DA8BC] py-6">
            まだ予定がないよ。「＋ 追加」から登録してみてね ❄️
          </p>
        )}

        {/* 一番近い予定（ハイライト表示） */}
        {primaryEvent && (
          <div>
            {editingId === primaryEvent.event.id ? (
              <EventForm
                initialValue={{
                  title: primaryEvent.event.title,
                  date: primaryEvent.event.date,
                  memo: primaryEvent.event.memo,
                  emoji: primaryEvent.event.emoji,
                }}
                submitLabel="更新する"
                onSubmit={async (input) => {
                  await onUpdate(primaryEvent.event.id, input);
                  setEditingId(null);
                }}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <div className="rounded-3xl bg-gradient-to-br from-[#F7FCFF] to-[#EDF7FD] border border-[#DCEFF9] p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#3F7CA3] text-xs font-bold shadow-xs">
                    <span>{primaryEvent.event.emoji}</span>
                    <span>{primaryEvent.event.title}</span>
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(primaryEvent.event.id)}
                      title="予定を編集"
                      aria-label={`${primaryEvent.event.title}を編集`}
                      className="p-1.5 rounded-full text-[#6B8AA6] hover:text-[#2C4966] hover:bg-white transition cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDelete(primaryEvent.event.id)}
                      title="予定を削除"
                      aria-label={`${primaryEvent.event.title}を削除`}
                      className="p-1.5 rounded-full text-[#9DB6C8] hover:text-[#E57B91] hover:bg-white transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="text-center py-1.5">
                  {primaryEvent.diffDays === 0 ? (
                    <div className="flex flex-col items-center gap-1">
                      <span className="inline-block px-3 py-0.5 rounded-full bg-[#7CC9E8] text-white text-xs font-bold">
                        ✨ とうじつ！
                      </span>
                      <div className="flex items-baseline justify-center gap-2">
                        <span className="text-sm font-bold text-[#6B8AA6]">
                          あと
                        </span>
                        <span className="text-6xl font-extrabold text-[#2C4966] tracking-tight tabular-nums leading-none">
                          0
                        </span>
                        <span className="text-base font-bold text-[#6B8AA6]">
                          日
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-baseline justify-center gap-2">
                      <span className="text-sm font-bold text-[#6B8AA6]">
                        あと
                      </span>
                      <span className="text-6xl font-extrabold text-[#2C4966] tracking-tight tabular-nums leading-none">
                        {primaryEvent.diffDays ?? 0}
                      </span>
                      <span className="text-base font-bold text-[#6B8AA6]">
                        日
                      </span>
                    </div>
                  )}

                  <p className="text-xs font-medium text-[#6B8AA6] mt-2">
                    {formatJapaneseDate(primaryEvent.event.date)}
                  </p>

                  {primaryEvent.event.memo && (
                    <div className="mt-3.5 bg-white/90 border border-[#DCEFF9] rounded-2xl px-3.5 py-2.5 text-left flex items-start gap-2">
                      <MessageCircle className="w-4 h-4 text-[#7CC9E8] shrink-0 mt-0.5" />
                      <p className="text-sm font-medium text-[#2C4966] leading-relaxed whitespace-pre-wrap break-words">
                        {primaryEvent.event.memo}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2件目以降のこれからの予定 */}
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
            <p className="text-[11px] font-bold text-[#8DA8BC] px-1">
              過去の予定
            </p>
            <ul className="space-y-2">
              {pastEvents.map(({ event, diffDays }) =>
                renderCompactRow(event, diffDays, true)
              )}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
