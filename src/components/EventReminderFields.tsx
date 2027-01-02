import { Bell } from 'lucide-react';
import type { EventReminder, EventReminderMode } from '../types/board';
import { addDays } from '../lib/pillCalc';

type EventReminderFieldsProps = {
  eventDate: string;
  value: EventReminder;
  onChange: (next: EventReminder) => void;
};

export function createInitialEventReminder(
  eventDate: string,
  existing?: EventReminder | null
): EventReminder {
  if (existing) {
    return {
      enabled: existing.enabled,
      mode: existing.mode,
      time: existing.time || (existing.mode === 'same_day' ? '08:00' : '20:00'),
      customDateTime:
        existing.customDateTime ||
        (eventDate ? `${addDays(eventDate, -1)}T20:00` : ''),
      notifiedAt: existing.notifiedAt ?? null,
      notifiedTarget: existing.notifiedTarget ?? '',
    };
  }
  return {
    enabled: false,
    mode: 'day_before',
    time: '20:00',
    customDateTime: eventDate ? `${addDays(eventDate, -1)}T20:00` : '',
  };
}

export function EventReminderFields({
  eventDate,
  value,
  onChange,
}: EventReminderFieldsProps) {
  const customParts = (value.customDateTime || '').split('T');
  const customDate =
    customParts[0] && /^\d{4}-\d{2}-\d{2}$/.test(customParts[0])
      ? customParts[0]
      : eventDate
        ? addDays(eventDate, -1)
        : '';
  const customTime =
    customParts[1] && /^\d{2}:\d{2}$/.test(customParts[1])
      ? customParts[1]
      : '20:00';

  const handleToggle = () => {
    const nextEnabled = !value.enabled;
    onChange({
      ...value,
      enabled: nextEnabled,
      customDateTime:
        value.customDateTime ||
        (eventDate ? `${addDays(eventDate, -1)}T20:00` : ''),
    });
  };

  const handleModeChange = (mode: EventReminderMode) => {
    const defaultTime =
      mode === 'same_day'
        ? value.mode === 'day_before' && value.time === '20:00'
          ? '08:00'
          : value.time || '08:00'
        : value.mode === 'same_day' && value.time === '08:00'
          ? '20:00'
          : value.time || '20:00';

    onChange({
      ...value,
      mode,
      time: defaultTime,
      customDateTime:
        mode === 'custom_datetime'
          ? `${customDate || eventDate}T${customTime}`
          : value.customDateTime,
    });
  };

  return (
    <div className="rounded-2xl bg-white/55 border border-white/80 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#1E3A4C]">
          <Bell className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
          <span>リマインド通知</span>
        </span>

        <button
          type="button"
          role="switch"
          aria-checked={value.enabled}
          aria-label="予定のリマインド通知"
          onClick={handleToggle}
          className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition cursor-pointer ${
            value.enabled ? 'bg-[#4AA3C2]' : 'bg-[#1E3A4C]/15'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition ${
              value.enabled ? 'translate-x-5' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {value.enabled && (
        <div className="space-y-2.5 pt-0.5">
          <div className="liquid-segment p-0.5 rounded-full grid grid-cols-3 gap-0.5">
            {(
              [
                { id: 'day_before', label: '前日' },
                { id: 'same_day', label: '当日' },
                { id: 'custom_datetime', label: '日時指定' },
              ] as { id: EventReminderMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeChange(opt.id)}
                className={`py-1.5 px-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                  value.mode === opt.id
                    ? 'liquid-segment-active'
                    : 'text-[#5C7A8C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {value.mode === 'custom_datetime' ? (
            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#5C7A8C] mb-1">
                  通知日
                </label>
                <input
                  type="date"
                  required
                  value={customDate}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      customDateTime: `${e.target.value}T${customTime}`,
                    })
                  }
                  className="liquid-input w-full max-w-full min-w-0 px-3 py-1.5 rounded-xl text-xs tabular-nums"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#5C7A8C] mb-1">
                  通知時刻
                </label>
                <input
                  type="time"
                  required
                  value={customTime}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      customDateTime: `${customDate || eventDate}T${e.target.value}`,
                    })
                  }
                  className="liquid-input w-full max-w-full min-w-0 px-3 py-1.5 rounded-xl text-xs tabular-nums"
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2.5">
              <span className="text-[11px] text-[#5C7A8C] shrink-0">
                {value.mode === 'day_before' ? '前日の通知時刻' : '当日の通知時刻'}
              </span>
              <input
                type="time"
                required
                value={value.time}
                onChange={(e) =>
                  onChange({
                    ...value,
                    time: e.target.value,
                  })
                }
                className="liquid-input w-32 max-w-full min-w-0 px-3 py-1.5 rounded-xl text-xs tabular-nums"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
