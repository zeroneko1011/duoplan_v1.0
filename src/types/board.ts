export type Category = 'eat' | 'go' | 'watch' | 'buy';

export type AppConfig = {
  targetTitle: string;
  targetDate: string; // "YYYY-MM-DD"
  memo: string;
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
