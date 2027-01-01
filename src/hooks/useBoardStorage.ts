import { useEffect, useState } from 'react';
import type { AppConfig, Category, WishItem } from '../types/board';

const CONFIG_STORAGE_KEY = 'futari-board:config';
const ITEMS_STORAGE_KEY = 'futari-board:items';

function getDateAfterDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createDefaultConfig(): AppConfig {
  return {
    targetTitle: '次のデート',
    targetDate: getDateAfterDays(12),
    memo: '今度は水族館に行って、帰りにパフェ食べようね🍨',
    updatedAt: Date.now(),
  };
}

function createDefaultItems(): WishItem[] {
  const now = Date.now();
  return [
    { id: 'seed-1', title: '駅前のチーズ焼肉', category: 'eat', done: false, createdAt: now - 1000 },
    { id: 'seed-2', title: '水族館でペンギン見る', category: 'go', done: false, createdAt: now - 2000 },
    { id: 'seed-3', title: 'おそろいのマグカップ', category: 'buy', done: false, createdAt: now - 3000 },
    { id: 'seed-4', title: '気になってたアニメ映画', category: 'watch', done: false, createdAt: now - 4000 },
    { id: 'seed-5', title: '夜カフェでパンケーキ', category: 'eat', done: false, createdAt: now - 5000 },
    { id: 'seed-6', title: 'イルミネーション散歩', category: 'go', done: true, createdAt: now - 6000 },
  ];
}

function isValidCategory(value: unknown): value is Category {
  return value === 'eat' || value === 'go' || value === 'watch' || value === 'buy';
}

function loadConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return createDefaultConfig();
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'targetTitle' in parsed &&
      'targetDate' in parsed &&
      'memo' in parsed &&
      typeof parsed.targetTitle === 'string' &&
      typeof parsed.targetDate === 'string' &&
      typeof parsed.memo === 'string'
    ) {
      return {
        targetTitle: parsed.targetTitle,
        targetDate: parsed.targetDate,
        memo: parsed.memo,
        updatedAt:
          'updatedAt' in parsed && typeof parsed.updatedAt === 'number'
            ? parsed.updatedAt
            : Date.now(),
      };
    }
  } catch {
    // 読み込み失敗時は初期値にフォールバック
  }
  return createDefaultConfig();
}

function loadItems(): WishItem[] {
  try {
    const raw = localStorage.getItem(ITEMS_STORAGE_KEY);
    if (!raw) return createDefaultItems();
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed.filter(
        (item): item is WishItem =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          isValidCategory(item.category) &&
          typeof item.done === 'boolean' &&
          typeof item.createdAt === 'number'
      );
      return valid;
    }
  } catch {
    // 読み込み失敗時は初期値にフォールバック
  }
  return createDefaultItems();
}

export function useBoardStorage() {
  const [config, setConfig] = useState<AppConfig>(loadConfig);
  const [items, setItems] = useState<WishItem[]>(loadItems);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // 容量制限などで書き込めない場合は無視
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // 容量制限などで書き込めない場合は無視
    }
  }, [items]);

  const updateConfig = (next: Omit<AppConfig, 'updatedAt'>) => {
    setConfig({
      targetTitle: next.targetTitle.trim() || '次のイベント',
      targetDate: next.targetDate || config.targetDate,
      memo: next.memo.trim(),
      updatedAt: Date.now(),
    });
  };

  const addItem = (title: string, category: Category) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const newItem: WishItem = {
      id: generateId(),
      title: trimmed,
      category,
      done: false,
      createdAt: Date.now(),
    };
    setItems((prev) => [newItem, ...prev]);
  };

  const toggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  const deleteItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  return {
    config,
    items,
    updateConfig,
    addItem,
    toggleItem,
    deleteItem,
  };
}
