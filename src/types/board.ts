export type Category = 'eat' | 'go' | 'watch' | 'buy';

export type AppConfig = {
  targetTitle: string;
  targetDate: string; // "YYYY-MM-DD"
  memo: string;
  updatedAt: number;
};

export type BoardEvent = {
  id: string;
  title: string;
  date: string; // "YYYY-MM-DD"
  memo: string;
  emoji: string;
  createdAt: number;
  updatedAt: number;
};

export const EVENT_EMOJI_OPTIONS = [
  '📅',
  '💕',
  '🎂',
  '✈️',
  '🍽️',
  '🎬',
  '🎡',
  '❄️',
] as const;

export type AvatarBgKey = 'ice' | 'mint' | 'lavender' | 'peach' | 'lemon';

export type AvatarBgOption = {
  key: AvatarBgKey;
  label: string;
  bgClass: string;
};

export const AVATAR_BG_OPTIONS: AvatarBgOption[] = [
  { key: 'ice', label: 'アイスブルー', bgClass: 'bg-[#D6F0FC]' },
  { key: 'mint', label: 'ミント', bgClass: 'bg-[#D7F5EC]' },
  { key: 'lavender', label: 'ラベンダー', bgClass: 'bg-[#E9E4FC]' },
  { key: 'peach', label: 'ピーチ', bgClass: 'bg-[#FCE4EC]' },
  { key: 'lemon', label: 'レモン', bgClass: 'bg-[#FDF4D7]' },
];

export const AVATAR_BG_MAP: Record<AvatarBgKey, string> = {
  ice: 'bg-[#D6F0FC]',
  mint: 'bg-[#D7F5EC]',
  lavender: 'bg-[#E9E4FC]',
  peach: 'bg-[#FCE4EC]',
  lemon: 'bg-[#FDF4D7]',
};

export const AVATAR_EMOJI_OPTIONS = [
  '❄️',
  '🦊',
  '🐱',
  '🐶',
  '🐰',
  '🐻',
  '🐧',
  '🌸',
  '🫧',
  '⭐',
] as const;

export const STATUS_PRESETS = [
  'お仕事中💻',
  'おつかれさま☕',
  'おなかすいた🍽️',
  'ひま〜🫧',
  'ねむい💤',
  'るんるん🎵',
] as const;

export type UserProfile = {
  uid: string;
  displayName: string;
  statusMessage: string;
  avatarType: 'emoji' | 'image';
  avatarEmoji: string;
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
  emoji: string;
  bgClass: string;
  textClass: string;
};

export const CATEGORY_LIST: CategoryMeta[] = [
  {
    id: 'eat',
    label: 'ごはん',
    emoji: '🍽',
    bgClass: 'bg-[#E6F6FD]',
    textClass: 'text-[#2F7BA3]',
  },
  {
    id: 'go',
    label: 'おでかけ',
    emoji: '🎡',
    bgClass: 'bg-[#E9F5FF]',
    textClass: 'text-[#3E76A8]',
  },
  {
    id: 'watch',
    label: '映画・動画',
    emoji: '🎬',
    bgClass: 'bg-[#EEF3FF]',
    textClass: 'text-[#526BA3]',
  },
  {
    id: 'buy',
    label: '欲しいもの',
    emoji: '🛍',
    bgClass: 'bg-[#F0F7FA]',
    textClass: 'text-[#457285]',
  },
];

export const CATEGORY_META: Record<Category, CategoryMeta> = {
  eat: CATEGORY_LIST[0],
  go: CATEGORY_LIST[1],
  watch: CATEGORY_LIST[2],
  buy: CATEGORY_LIST[3],
};
