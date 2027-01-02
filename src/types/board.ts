export type Category = 'eat' | 'go' | 'watch' | 'buy';

export type AppConfig = {
  targetTitle: string;
  targetDate: string; // "YYYY-MM-DD"
  memo: string;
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
