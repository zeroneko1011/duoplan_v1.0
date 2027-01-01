import { useCallback, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { AppConfig, Category, WishItem } from '../types/board';

function getDateAfterDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createDefaultConfig(): AppConfig {
  return {
    targetTitle: '次のデート',
    targetDate: getDateAfterDays(12),
    memo: '',
    updatedAt: 0,
  };
}

function isValidCategory(value: unknown): value is Category {
  return value === 'eat' || value === 'go' || value === 'watch' || value === 'buy';
}

function formatFirestoreError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String(error.code);
    if (code === 'permission-denied') {
      return 'Firestore のアクセス権限がありません。セキュリティルールに2人のUIDが設定・公開されているか確認してください。';
    }
    if (code === 'unavailable') {
      return 'Firestore に接続できませんでした。ネットワーク状況を確認してください。';
    }
    return `データの同期中にエラーが発生しました（${code}）。`;
  }
  return 'データの同期中にエラーが発生しました。';
}

export function useFirestoreBoard(enabled: boolean) {
  const [config, setConfig] = useState<AppConfig>(createDefaultConfig);
  const [items, setItems] = useState<WishItem[]>([]);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [itemsLoaded, setItemsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !db) {
      setConfigLoaded(false);
      setItemsLoaded(false);
      setError(null);
      return;
    }

    const configRef = doc(db, 'app', 'config');
    const unsubscribeConfig = onSnapshot(
      configRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setConfig({
            targetTitle:
              typeof data.targetTitle === 'string' && data.targetTitle.trim()
                ? data.targetTitle
                : '次のデート',
            targetDate:
              typeof data.targetDate === 'string' && data.targetDate
                ? data.targetDate
                : getDateAfterDays(12),
            memo: typeof data.memo === 'string' ? data.memo : '',
            updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
          });
        } else {
          setConfig(createDefaultConfig());
        }
        setConfigLoaded(true);
        setError(null);
      },
      (err) => {
        setError(formatFirestoreError(err));
        setConfigLoaded(true);
      }
    );

    const itemsQuery = query(
      collection(db, 'items'),
      orderBy('createdAt', 'desc')
    );
    const unsubscribeItems = onSnapshot(
      itemsQuery,
      (snapshot) => {
        const nextItems: WishItem[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            title: typeof data.title === 'string' ? data.title : '',
            category: isValidCategory(data.category) ? data.category : 'eat',
            done: Boolean(data.done),
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
          };
        });
        setItems(nextItems);
        setItemsLoaded(true);
        setError(null);
      },
      (err) => {
        setError(formatFirestoreError(err));
        setItemsLoaded(true);
      }
    );

    return () => {
      unsubscribeConfig();
      unsubscribeItems();
    };
  }, [enabled]);

  const updateConfig = useCallback(
    async (next: Omit<AppConfig, 'updatedAt'>) => {
      if (!db) return;
      setError(null);
      try {
        await setDoc(
          doc(db, 'app', 'config'),
          {
            targetTitle: next.targetTitle.trim() || '次のイベント',
            targetDate: next.targetDate || config.targetDate,
            memo: next.memo.trim(),
            updatedAt: Date.now(),
          },
          { merge: true }
        );
      } catch (err) {
        setError(formatFirestoreError(err));
      }
    },
    [config.targetDate]
  );

  const addItem = useCallback(async (title: string, category: Category) => {
    if (!db) return;
    const trimmed = title.trim();
    if (!trimmed) return;
    setError(null);
    try {
      await addDoc(collection(db, 'items'), {
        title: trimmed,
        category,
        done: false,
        createdAt: Date.now(),
      });
    } catch (err) {
      setError(formatFirestoreError(err));
    }
  }, []);

  const toggleItem = useCallback(
    async (id: string) => {
      if (!db) return;
      const target = items.find((item) => item.id === id);
      if (!target) return;
      setError(null);
      try {
        await updateDoc(doc(db, 'items', id), {
          done: !target.done,
        });
      } catch (err) {
        setError(formatFirestoreError(err));
      }
    },
    [items]
  );

  const deleteItem = useCallback(async (id: string) => {
    if (!db) return;
    setError(null);
    try {
      await deleteDoc(doc(db, 'items', id));
    } catch (err) {
      setError(formatFirestoreError(err));
    }
  }, []);

  const loading = enabled && (!configLoaded || !itemsLoaded);

  return {
    config,
    items,
    loading,
    error,
    updateConfig,
    addItem,
    toggleItem,
    deleteItem,
  };
}
