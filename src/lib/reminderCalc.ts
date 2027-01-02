import type { EventReminder } from '../types/board';
import { addDays } from './pillCalc';

const TIME_RE = /^\d{2}:\d{2}$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/**
 * 予定リマインドの通知予定日時（JST "YYYY-MM-DDTHH:MM"）を返す
 */
export function resolveEventReminderTarget(
  eventDate: string,
  reminder?: EventReminder | null
): string | null {
  if (!reminder?.enabled) return null;

  if (reminder.mode === 'custom_datetime') {
    const dt = reminder.customDateTime?.trim() ?? '';
    return DATETIME_RE.test(dt) ? dt : null;
  }

  if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return null;
  const time = TIME_RE.test(reminder.time) ? reminder.time : '08:00';

  if (reminder.mode === 'day_before') {
    return `${addDays(eventDate, -1)}T${time}`;
  }
  return `${eventDate}T${time}`;
}

/**
 * 予定カード上に表示する簡潔なリマインドラベル（例: "前日 20:00", "当日 08:00", "2/13 19:30"）
 */
export function formatEventReminderLabel(
  eventDate: string,
  reminder?: EventReminder | null
): string {
  if (!reminder?.enabled) return '';

  if (reminder.mode === 'day_before') {
    return `前日 ${TIME_RE.test(reminder.time) ? reminder.time : '20:00'}`;
  }
  if (reminder.mode === 'same_day') {
    return `当日 ${TIME_RE.test(reminder.time) ? reminder.time : '08:00'}`;
  }

  const dt = reminder.customDateTime?.trim() ?? '';
  if (DATETIME_RE.test(dt)) {
    const [dPart, tPart] = dt.split('T');
    const [, m, d] = dPart.split('-');
    return `${Number(m)}/${Number(d)} ${tPart}`;
  }

  const target = resolveEventReminderTarget(eventDate, reminder);
  return target ? target.replace('T', ' ') : '通知ON';
}
