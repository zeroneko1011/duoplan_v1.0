export type TabKey = 'home' | 'calendar' | 'list' | 'memories' | 'notes';

export type Category = 'eat' | 'go' | 'watch' | 'buy';

export type Priority = 'high' | 'medium' | 'low';

export const PRIORITY_LIST: {
  id: Priority;
  label: string;
  weight: number;
  badgeClass: string;
}[] = [
  {
    id: 'high',
    label: '高',
    weight: 3,
    badgeClass: 'bg-[#4AA3C2]/18 text-[#2B7894]',
  },
  {
    id: 'medium',
    label: '中',
    weight: 2,
    badgeClass: 'bg-[#1E3A4C]/7 text-[#5C7A8C]',
  },
  {
    id: 'low',
    label: '低',
    weight: 1,
    badgeClass: 'bg-white/70 text-[#7D99AA]',
  },
];

export const PRIORITY_META: Record<
  Priority,
  { id: Priority; label: string; weight: number; badgeClass: string }
> = {
  high: PRIORITY_LIST[0],
  medium: PRIORITY_LIST[1],
  low: PRIORITY_LIST[2],
};

export type AppConfig = {
  targetTitle: string;
  targetDate: string; // "YYYY-MM-DD"
  memo: string;
  updatedAt: number;
};

export type AnniversaryConfig = {
  date: string; // "YYYY-MM-DD"
  label: string;
  updatedAt: number;
};

export type EventIconKey =
  | 'calendar'
  | 'heart'
  | 'cake'
  | 'plane'
  | 'utensils'
  | 'film'
  | 'compass'
  | 'snowflake';

export const EVENT_ICON_OPTIONS: { key: EventIconKey; label: string }[] = [
  { key: 'calendar', label: '予定' },
  { key: 'heart', label: '記念日' },
  { key: 'cake', label: '誕生日' },
  { key: 'plane', label: '旅行' },
  { key: 'utensils', label: '食事' },
  { key: 'film', label: '鑑賞' },
  { key: 'compass', label: 'おでかけ' },
  { key: 'snowflake', label: '季節' },
];

export type BoardEvent = {
  id: string;
  title: string;
  date: string; // "YYYY-MM-DD"
  memo: string;
  emoji: string; // EventIconKey（旧絵文字データとも後方互換）
  createdAt: number;
  updatedAt: number;
};

export type AvatarBgKey = 'ice' | 'mint' | 'lavender' | 'peach' | 'lemon';

export type AvatarBgOption = {
  key: AvatarBgKey;
  label: string;
  bgClass: string;
};

export const AVATAR_BG_OPTIONS: AvatarBgOption[] = [
  { key: 'ice', label: 'アイス', bgClass: 'bg-[#CFEBF8]' },
  { key: 'mint', label: 'ミスト', bgClass: 'bg-[#D5EFEA]' },
  { key: 'lavender', label: 'フロスト', bgClass: 'bg-[#DFEAFA]' },
  { key: 'peach', label: 'シェル', bgClass: 'bg-[#F3E2E8]' },
  { key: 'lemon', label: 'パール', bgClass: 'bg-[#EEF1E2]' },
];

export const AVATAR_BG_MAP: Record<AvatarBgKey, string> = {
  ice: 'bg-[#CFEBF8]',
  mint: 'bg-[#D5EFEA]',
  lavender: 'bg-[#DFEAFA]',
  peach: 'bg-[#F3E2E8]',
  lemon: 'bg-[#EEF1E2]',
};

export type AvatarSymbolKey =
  | 'snowflake'
  | 'sparkles'
  | 'moon'
  | 'sun'
  | 'cloud'
  | 'heart'
  | 'star'
  | 'coffee'
  | 'music'
  | 'feather';

export const AVATAR_SYMBOL_OPTIONS: { key: AvatarSymbolKey; label: string }[] = [
  { key: 'snowflake', label: '結晶' },
  { key: 'sparkles', label: '輝き' },
  { key: 'moon', label: '月' },
  { key: 'sun', label: '太陽' },
  { key: 'cloud', label: '雲' },
  { key: 'heart', label: 'ハート' },
  { key: 'star', label: '星' },
  { key: 'coffee', label: 'カフェ' },
  { key: 'music', label: '音楽' },
  { key: 'feather', label: '羽' },
];

export const STATUS_PRESETS = [
  '仕事中',
  '休憩中',
  '移動中',
  'おなかすいた',
  '帰宅',
  'おやすみ',
] as const;

export type UserProfile = {
  uid: string;
  displayName: string;
  statusMessage: string;
  avatarType: 'emoji' | 'image';
  avatarEmoji: string; // AvatarSymbolKey（旧絵文字データとも後方互換）
  avatarBg: AvatarBgKey;
  avatarImage: string;
  updatedAt: number;
};

export type WishItem = {
  id: string;
  title: string;
  category: Category;
  priority: Priority;
  done: boolean;
  createdAt: number;
};

export type CategoryMeta = {
  id: Category;
  label: string;
};

export const CATEGORY_LIST: CategoryMeta[] = [
  { id: 'eat', label: 'ごはん' },
  { id: 'go', label: 'おでかけ' },
  { id: 'watch', label: '映画・動画' },
  { id: 'buy', label: '欲しいもの' },
];

export const CATEGORY_META: Record<Category, CategoryMeta> = {
  eat: CATEGORY_LIST[0],
  go: CATEGORY_LIST[1],
  watch: CATEGORY_LIST[2],
  buy: CATEGORY_LIST[3],
};

export type MemoryEntry = {
  id: string;
  title: string;
  date: string; // "YYYY-MM-DD"
  place: string;
  note: string;
  photoDataUrl: string;
  authorUid: string;
  createdAt: number;
  updatedAt: number;
};

export type NoteTag = 'trip' | 'place' | 'preference' | 'memo';

export const NOTE_TAG_LIST: { id: NoteTag; label: string }[] = [
  { id: 'trip', label: '旅行しおり' },
  { id: 'place', label: 'お店・URL' },
  { id: 'preference', label: '好み・メモ' },
  { id: 'memo', label: 'その他' },
];

export const NOTE_TAG_META: Record<NoteTag, { id: NoteTag; label: string }> = {
  trip: NOTE_TAG_LIST[0],
  place: NOTE_TAG_LIST[1],
  preference: NOTE_TAG_LIST[2],
  memo: NOTE_TAG_LIST[3],
};

export type SharedNote = {
  id: string;
  title: string;
  body: string;
  tag: NoteTag;
  url: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
};

export type PillType = '28_21_7' | '21_21_7' | '28_24_4' | 'custom';

export const PILL_TYPE_OPTIONS: {
  id: PillType;
  label: string;
  shortLabel: string;
  activeDays: number;
  breakDays: number;
  isPlacebo: boolean;
}[] = [
  {
    id: '28_21_7',
    label: '28日（実薬21＋偽薬7）',
    shortLabel: '21+7偽薬',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: true,
  },
  {
    id: '21_21_7',
    label: '21日（実薬21＋休薬7）',
    shortLabel: '21+7休薬',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: false,
  },
  {
    id: '28_24_4',
    label: '28日（実薬24＋偽薬4）',
    shortLabel: '24+4偽薬',
    activeDays: 24,
    breakDays: 4,
    isPlacebo: true,
  },
  {
    id: 'custom',
    label: 'カスタム',
    shortLabel: 'カスタム',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: true,
  },
];

export type PeriodCondition = 'good' | 'normal' | 'tired' | 'heavy';

export const PERIOD_CONDITION_LIST: {
  id: PeriodCondition;
  label: string;
}[] = [
  { id: 'good', label: '良好' },
  { id: 'normal', label: '普通' },
  { id: 'tired', label: 'だるい' },
  { id: 'heavy', label: 'つらい' },
];

export const PERIOD_CONDITION_META: Record<
  PeriodCondition,
  { id: PeriodCondition; label: string }
> = {
  good: PERIOD_CONDITION_LIST[0],
  normal: PERIOD_CONDITION_LIST[1],
  tired: PERIOD_CONDITION_LIST[2],
  heavy: PERIOD_CONDITION_LIST[3],
};

export type PillConfig = {
  pillType: PillType;
  sheetStartDate: string; // "YYYY-MM-DD"
  activeDays: number;
  breakDays: number;
  isPlacebo: boolean;
  periodOffsetDays: number; // 休薬/偽薬開始から何日後に生理が始まる目安か（例: 2）
  periodDurationDays: number; // 生理予定日数（例: 5）
  updatedAt: number;
};

export type PillLogEntry = {
  takenAt: string; // "HH:MM"
};

export type PeriodRecord = {
  id: string;
  startDate: string; // "YYYY-MM-DD"
  endDate: string; // "YYYY-MM-DD"（任意・空文字可）
  condition: PeriodCondition;
  note: string;
  updatedAt: number;
};

export type PillTrackerData = {
  config: PillConfig | null;
  pillLogs: Record<string, PillLogEntry>; // key: "YYYY-MM-DD"
  periodRecords: PeriodRecord[];
};
