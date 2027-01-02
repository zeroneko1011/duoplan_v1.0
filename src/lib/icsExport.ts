export type IcsEventInput = {
  id?: string;
  title: string;
  date: string; // "YYYY-MM-DD"
  startTime?: string; // 任意 "HH:MM"（未指定時は終日イベント）
  endTime?: string; // 任意 "HH:MM"
  durationMinutes?: number; // startTime 指定かつ endTime 未指定時の分数（デフォルト 60）
  memo?: string;
  location?: string;
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseDateParts(
  dateStr: string
): { year: number; month: number; day: number } | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) {
    return null;
  }
  const [year, month, day] = parts;
  if (year < 1970 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return { year, month, day };
}

function parseTimeParts(
  timeStr?: string
): { hour: number; minute: number } | null {
  if (!timeStr) return null;
  const match = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}${pad2(month)}${pad2(day)}`;
}

function formatUtcTimestamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(
    date.getUTCDate()
  )}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(
    date.getUTCSeconds()
  )}Z`;
}

/**
 * RFC 5545 TEXT 値のエスケープ
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * RFC 5545 の 75 オクテット行折り畳み（UTF-8 マルチバイト文字境界を保持）
 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > 75 && current.length > 0) {
      chunks.push(current);
      current = ` ${ch}`;
      currentBytes = 1 + chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks.join('\r\n');
}

function buildVEventLines(
  input: IcsEventInput,
  dtstamp: string,
  indexSuffix = 0
): { lines: string[]; usesTimezone: boolean } | null {
  const dateParts = parseDateParts(input.date);
  if (!dateParts) return null;

  const startTime = parseTimeParts(input.startTime);
  const endTime = parseTimeParts(input.endTime);

  const safeUidBase = (input.id || `${input.date}-${Date.now()}-${indexSuffix}`)
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 64);
  const uid = `${safeUidBase || `${Date.now()}-${indexSuffix}`}@duoplan.app`;
  const summary = escapeIcsText(input.title.trim() || 'DuoPlanの予定');

  const lines: string[] = ['BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${dtstamp}`];

  if (startTime) {
    const startDt = new Date(
      dateParts.year,
      dateParts.month - 1,
      dateParts.day,
      startTime.hour,
      startTime.minute,
      0
    );
    let endDt: Date;
    if (endTime) {
      endDt = new Date(
        dateParts.year,
        dateParts.month - 1,
        dateParts.day,
        endTime.hour,
        endTime.minute,
        0
      );
      if (endDt.getTime() <= startDt.getTime()) {
        endDt.setDate(endDt.getDate() + 1);
      }
    } else {
      const minutes = Math.max(15, input.durationMinutes ?? 60);
      endDt = new Date(startDt.getTime() + minutes * 60 * 1000);
    }

    const dtStartStr = `${formatYmd(
      startDt.getFullYear(),
      startDt.getMonth() + 1,
      startDt.getDate()
    )}T${pad2(startDt.getHours())}${pad2(startDt.getMinutes())}00`;
    const dtEndStr = `${formatYmd(
      endDt.getFullYear(),
      endDt.getMonth() + 1,
      endDt.getDate()
    )}T${pad2(endDt.getHours())}${pad2(endDt.getMinutes())}00`;

    lines.push(
      `DTSTART;TZID=Asia/Tokyo:${dtStartStr}`,
      `DTEND;TZID=Asia/Tokyo:${dtEndStr}`
    );
  } else {
    // 終日イベント: RFC 5545 に従い DTEND は翌日（排他的）
    const startYmd = formatYmd(dateParts.year, dateParts.month, dateParts.day);
    const nextDay = new Date(
      dateParts.year,
      dateParts.month - 1,
      dateParts.day + 1
    );
    const endYmd = formatYmd(
      nextDay.getFullYear(),
      nextDay.getMonth() + 1,
      nextDay.getDate()
    );
    lines.push(`DTSTART;VALUE=DATE:${startYmd}`, `DTEND;VALUE=DATE:${endYmd}`);
  }

  lines.push(`SUMMARY:${summary}`);

  if (input.memo && input.memo.trim()) {
    lines.push(`DESCRIPTION:${escapeIcsText(input.memo.trim())}`);
  }
  if (input.location && input.location.trim()) {
    lines.push(`LOCATION:${escapeIcsText(input.location.trim())}`);
  }

  lines.push('END:VEVENT');
  return { lines, usesTimezone: Boolean(startTime) };
}

/**
 * 複数イベントをまとめた RFC 5545 準拠の .ics コンテンツ（UTF-8 / CRLF 改行）を生成する
 */
export function buildMultipleEventsIcsContent(
  inputs: IcsEventInput[],
  now: Date = new Date()
): string {
  const dtstamp = formatUtcTimestamp(now);
  const eventBlocks: string[][] = [];
  let usesTimezone = false;

  inputs.forEach((item, idx) => {
    const built = buildVEventLines(item, dtstamp, idx);
    if (!built) return;
    eventBlocks.push(built.lines);
    if (built.usesTimezone) usesTimezone = true;
  });

  if (eventBlocks.length === 0) {
    throw new Error('書き出し可能な予定（有効な日付）がありません。');
  }

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DuoPlan//Calendar//JA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  if (usesTimezone) {
    lines.push(
      'BEGIN:VTIMEZONE',
      'TZID:Asia/Tokyo',
      'BEGIN:STANDARD',
      'DTSTART:19700101T000000',
      'TZOFFSETFROM:+0900',
      'TZOFFSETTO:+0900',
      'TZNAME:JST',
      'END:STANDARD',
      'END:VTIMEZONE'
    );
  }

  for (const block of eventBlocks) {
    lines.push(...block);
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

/**
 * 単一イベント用の RFC 5545 準拠 .ics コンテンツを生成する
 */
export function buildIcsContent(
  input: IcsEventInput,
  now: Date = new Date()
): string {
  return buildMultipleEventsIcsContent([input], now);
}

function triggerIcsDownload(ics: string, filename: string): void {
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  // iOS Safari でのダウンロード完了前に revoke されないよう遅延解放
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

/**
 * 単一イベントの .ics ファイルをダウンロードする
 */
export function downloadEventIcs(input: IcsEventInput): void {
  const ics = buildIcsContent(input);
  const safeTitle = (input.title.trim() || 'duoplan-event')
    .replace(/[\\/:*?"<>|\s]+/g, '_')
    .slice(0, 32);
  triggerIcsDownload(ics, `${input.date}_${safeTitle}.ics`);
}

/**
 * 複数イベントを 1 つの .ics ファイルとして一括ダウンロードする
 */
export function downloadEventsIcs(
  inputs: IcsEventInput[],
  filenameLabel = 'duoplan_events'
): void {
  if (inputs.length === 0) return;
  const ics = buildMultipleEventsIcsContent(inputs);
  const safeLabel = filenameLabel
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '_')
    .slice(0, 40);
  triggerIcsDownload(ics, `${safeLabel || 'duoplan_events'}.ics`);
}
