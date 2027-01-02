import type { MemoryEntry } from '../types/board';

export type MemorySpotlightItem = {
  entry: MemoryEntry;
  isSameDayAnniversary: boolean;
  yearsAgo: number;
  badgeLabel: string;
};

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let state = hashSeed(seedStr) || 1;
  const nextRand = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function parseYear(dateStr: string): number | null {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return null;
  const y = Number(parts[0]);
  return Number.isInteger(y) && y > 0 ? y : null;
}

/**
 * 思い出ピックアップの表示順リストを生成する。
 * 1. 「同じ月日の過去の記録」があれば最優先で先頭に配置（例: 1年前の今日）
 * 2. 残りの記録は日付シードで日替わりに決定的シャッフルして続ける
 */
export function buildMemorySpotlightPool(
  memories: MemoryEntry[],
  todayStr: string = getTodayDateString()
): MemorySpotlightItem[] {
  if (memories.length === 0) return [];

  const todayYear = parseYear(todayStr);
  const todayMonthDay = todayStr.length >= 10 ? todayStr.slice(5, 10) : '';

  const sameDayPast: MemorySpotlightItem[] = [];
  const others: MemoryEntry[] = [];

  for (const entry of memories) {
    const entryYear = parseYear(entry.date);
    const entryMonthDay = entry.date.length >= 10 ? entry.date.slice(5, 10) : '';
    if (
      todayYear !== null &&
      entryYear !== null &&
      todayMonthDay &&
      entryMonthDay === todayMonthDay &&
      entryYear < todayYear
    ) {
      const yearsAgo = todayYear - entryYear;
      sameDayPast.push({
        entry,
        isSameDayAnniversary: true,
        yearsAgo,
        badgeLabel: `${yearsAgo}年前の今日`,
      });
    } else {
      others.push(entry);
    }
  }

  // 同日過去記録は近い年から順に並べる（1年前 -> 2年前 ...）
  sameDayPast.sort((a, b) => a.yearsAgo - b.yearsAgo);

  // 残りの記録は ID 昇順で安定化してから日付シードでシャッフル
  const stableOthers = [...others].sort((a, b) => a.id.localeCompare(b.id));
  const shuffledOthers: MemorySpotlightItem[] = deterministicShuffle(
    stableOthers,
    `duoplan-memory-${todayStr}`
  ).map((entry) => ({
    entry,
    isSameDayAnniversary: false,
    yearsAgo: 0,
    badgeLabel: '思い出ピックアップ',
  }));

  return [...sameDayPast, ...shuffledOthers];
}
