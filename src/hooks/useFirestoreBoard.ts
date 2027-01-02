import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type {
  AnniversaryConfig,
  AvatarBgKey,
  BoardEvent,
  Category,
  MemoryEntry,
  NoteTag,
  Priority,
  SharedNote,
  UserProfile,
  WishItem,
} from '../types/board';

export type EventInput = {
  title: string;
  date: string;
  memo: string;
  emoji: string;
};

export type ProfileInput = Omit<UserProfile, 'uid' | 'updatedAt'>;

export type MemoryInput = {
  title: string;
  date: string;
  place: string;
  note: string;
  photoDataUrl: string;
};

export type NoteInput = {
  title: string;
  body: string;
  tag: NoteTag;
  url: string;
};

function isValidCategory(value: unknown): value is Category {
  return value === 'eat' || value === 'go' || value === 'watch' || value === 'buy';
}

function isValidPriority(value: unknown): value is Priority {
  return value === 'high' || value === 'medium' || value === 'low';
}

function isValidNoteTag(value: unknown): value is NoteTag {
  return (
    value === 'trip' ||
    value === 'place' ||
    value === 'preference' ||
    value === 'memo'
  );
}

function isValidAvatarBg(value: unknown): value is AvatarBgKey {
  return (
    value === 'ice' ||
    value === 'mint' ||
    value === 'lavender' ||
    value === 'peach' ||
    value === 'lemon'
  );
}

function createFallbackProfile(user: User | null): UserProfile {
  const defaultName = user?.displayName?.trim().split(/\s+/)[0] || '自分';
  const photo = user?.photoURL ?? '';
  return {
    uid: user?.uid ?? '',
    displayName: defaultName,
    statusMessage: '',
    avatarType: photo ? 'image' : 'emoji',
    avatarEmoji: 'snowflake',
    avatarBg: 'ice',
    avatarImage: photo,
    updatedAt: 0,
  };
}

function formatFirestoreError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String(error.code);
    if (code === 'permission-denied') {
      return 'Firestore のアクセス権限がありません。最新の firestore.rules（events / profiles / memories / notes を含むルール）が Firebase コンソールに公開されているか確認してください。';
    }
    if (code === 'unavailable') {
      return 'Firestore に接続できませんでした。ネットワーク状況を確認してください。';
    }
    return `データの同期中にエラーが発生しました（${code}）。`;
  }
  return 'データの同期中にエラーが発生しました。';
}

export function useFirestoreBoard(enabled: boolean, currentUser: User | null) {
  const [anniversary, setAnniversary] = useState<AnniversaryConfig | null>(null);
  const [events, setEvents] = useState<BoardEvent[]>([]);
  const [items, setItems] = useState<WishItem[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [notes, setNotes] = useState<SharedNote[]>([]);

  const [configLoaded, setConfigLoaded] = useState(false);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  const [itemsLoaded, setItemsLoaded] = useState(false);
  const [profilesLoaded, setProfilesLoaded] = useState(false);
  const [memoriesLoaded, setMemoriesLoaded] = useState(false);
  const [notesLoaded, setNotesLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const migrationCheckedRef = useRef(false);

  useEffect(() => {
    if (!enabled || !db) {
      setConfigLoaded(false);
      setEventsLoaded(false);
      setItemsLoaded(false);
      setProfilesLoaded(false);
      setMemoriesLoaded(false);
      setNotesLoaded(false);
      setError(null);
      return;
    }

    const firestore = db;

    // 記念日設定（app/config）
    const unsubscribeConfig = onSnapshot(
      doc(firestore, 'app', 'config'),
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          if (typeof data.anniversaryDate === 'string' && data.anniversaryDate) {
            setAnniversary({
              date: data.anniversaryDate,
              label:
                typeof data.anniversaryLabel === 'string' &&
                data.anniversaryLabel.trim()
                  ? data.anniversaryLabel.trim()
                  : '記念日',
              updatedAt:
                typeof data.anniversaryUpdatedAt === 'number'
                  ? data.anniversaryUpdatedAt
                  : 0,
            });
          } else {
            setAnniversary(null);
          }
        } else {
          setAnniversary(null);
        }
        setConfigLoaded(true);
      },
      (err) => {
        setError(formatFirestoreError(err));
        setConfigLoaded(true);
      }
    );

    // 予定一覧（events）
    const eventsQuery = query(
      collection(firestore, 'events'),
      orderBy('date', 'asc')
    );
    const unsubscribeEvents = onSnapshot(
      eventsQuery,
      (snapshot) => {
        const nextEvents: BoardEvent[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            title:
              typeof data.title === 'string' && data.title.trim()
                ? data.title
                : '予定',
            date: typeof data.date === 'string' ? data.date : '',
            memo: typeof data.memo === 'string' ? data.memo : '',
            emoji:
              typeof data.emoji === 'string' && data.emoji.trim()
                ? data.emoji
                : 'calendar',
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
            updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
          };
        });
        setEvents(nextEvents);
        setEventsLoaded(true);

        // 旧 app/config の予定を1回だけ events コレクションへ自動引き継ぎ
        if (snapshot.empty && !migrationCheckedRef.current) {
          migrationCheckedRef.current = true;
          void (async () => {
            try {
              const configRef = doc(firestore, 'app', 'config');
              const configSnap = await getDoc(configRef);
              if (!configSnap.exists()) return;
              const data = configSnap.data();
              if (data.migratedToEvents === true) return;
              if (typeof data.targetDate !== 'string' || !data.targetDate) return;

              const now = Date.now();
              await addDoc(collection(firestore, 'events'), {
                title:
                  typeof data.targetTitle === 'string' && data.targetTitle.trim()
                    ? data.targetTitle.trim()
                    : '次のデート',
                date: data.targetDate,
                memo: typeof data.memo === 'string' ? data.memo.trim() : '',
                emoji: 'calendar',
                createdAt: now,
                updatedAt: now,
              });
              await setDoc(
                configRef,
                { migratedToEvents: true },
                { merge: true }
              );
            } catch {
              // 引き継ぎ失敗時はスキップ
            }
          })();
        }
      },
      (err) => {
        setError(formatFirestoreError(err));
        setEventsLoaded(true);
      }
    );

    // リスト（items）
    const itemsQuery = query(
      collection(firestore, 'items'),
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
            priority: isValidPriority(data.priority) ? data.priority : 'medium',
            done: Boolean(data.done),
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
          };
        });
        setItems(nextItems);
        setItemsLoaded(true);
      },
      (err) => {
        setError(formatFirestoreError(err));
        setItemsLoaded(true);
      }
    );

    // プロフィール（profiles）
    const unsubscribeProfiles = onSnapshot(
      collection(firestore, 'profiles'),
      (snapshot) => {
        const nextProfiles: UserProfile[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            uid: docSnap.id,
            displayName:
              typeof data.displayName === 'string' && data.displayName.trim()
                ? data.displayName
                : 'ユーザー',
            statusMessage:
              typeof data.statusMessage === 'string' ? data.statusMessage : '',
            avatarType: data.avatarType === 'image' ? 'image' : 'emoji',
            avatarEmoji:
              typeof data.avatarEmoji === 'string' && data.avatarEmoji.trim()
                ? data.avatarEmoji
                : 'snowflake',
            avatarBg: isValidAvatarBg(data.avatarBg) ? data.avatarBg : 'ice',
            avatarImage:
              typeof data.avatarImage === 'string' ? data.avatarImage : '',
            updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
          };
        });
        setProfiles(nextProfiles);
        setProfilesLoaded(true);
      },
      (err) => {
        setError(formatFirestoreError(err));
        setProfilesLoaded(true);
      }
    );

    // デート記録（memories）
    const memoriesQuery = query(
      collection(firestore, 'memories'),
      orderBy('date', 'desc')
    );
    const unsubscribeMemories = onSnapshot(
      memoriesQuery,
      (snapshot) => {
        const nextMemories: MemoryEntry[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            title: typeof data.title === 'string' ? data.title : '',
            date: typeof data.date === 'string' ? data.date : '',
            place: typeof data.place === 'string' ? data.place : '',
            note: typeof data.note === 'string' ? data.note : '',
            photoDataUrl:
              typeof data.photoDataUrl === 'string' ? data.photoDataUrl : '',
            authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
            updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
          };
        });
        setMemories(nextMemories);
        setMemoriesLoaded(true);
      },
      (err) => {
        setError(formatFirestoreError(err));
        setMemoriesLoaded(true);
      }
    );

    // 共有ノート（notes）
    const notesQuery = query(
      collection(firestore, 'notes'),
      orderBy('updatedAt', 'desc')
    );
    const unsubscribeNotes = onSnapshot(
      notesQuery,
      (snapshot) => {
        const nextNotes: SharedNote[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            title: typeof data.title === 'string' ? data.title : '',
            body: typeof data.body === 'string' ? data.body : '',
            tag: isValidNoteTag(data.tag) ? data.tag : 'memo',
            url: typeof data.url === 'string' ? data.url : '',
            pinned: Boolean(data.pinned),
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
            updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
          };
        });
        setNotes(nextNotes);
        setNotesLoaded(true);
      },
      (err) => {
        setError(formatFirestoreError(err));
        setNotesLoaded(true);
      }
    );

    return () => {
      unsubscribeConfig();
      unsubscribeEvents();
      unsubscribeItems();
      unsubscribeProfiles();
      unsubscribeMemories();
      unsubscribeNotes();
    };
  }, [enabled]);

  const myProfile = useMemo(() => {
    if (!currentUser) return createFallbackProfile(null);
    const stored = profiles.find((p) => p.uid === currentUser.uid);
    return stored ?? createFallbackProfile(currentUser);
  }, [currentUser, profiles]);

  const partnerProfile = useMemo(() => {
    if (!currentUser) return null;
    return profiles.find((p) => p.uid !== currentUser.uid) ?? null;
  }, [currentUser, profiles]);

  const saveAnniversary = useCallback(async (date: string, label: string) => {
    if (!db || !date) return;
    setError(null);
    try {
      await setDoc(
        doc(db, 'app', 'config'),
        {
          anniversaryDate: date,
          anniversaryLabel: label.trim() || '記念日',
          anniversaryUpdatedAt: Date.now(),
        },
        { merge: true }
      );
    } catch (err) {
      setError(formatFirestoreError(err));
      throw err;
    }
  }, []);

  const addEvent = useCallback(async (input: EventInput) => {
    if (!db) return;
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle || !input.date) return;
    setError(null);
    const now = Date.now();
    try {
      await addDoc(collection(db, 'events'), {
        title: trimmedTitle,
        date: input.date,
        memo: input.memo.trim(),
        emoji: input.emoji || 'calendar',
        createdAt: now,
        updatedAt: now,
      });
    } catch (err) {
      setError(formatFirestoreError(err));
    }
  }, []);

  const updateEvent = useCallback(async (id: string, input: EventInput) => {
    if (!db) return;
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle || !input.date) return;
    setError(null);
    try {
      await updateDoc(doc(db, 'events', id), {
        title: trimmedTitle,
        date: input.date,
        memo: input.memo.trim(),
        emoji: input.emoji || 'calendar',
        updatedAt: Date.now(),
      });
    } catch (err) {
      setError(formatFirestoreError(err));
    }
  }, []);

  const deleteEvent = useCallback(async (id: string) => {
    if (!db) return;
    setError(null);
    try {
      await deleteDoc(doc(db, 'events', id));
    } catch (err) {
      setError(formatFirestoreError(err));
    }
  }, []);

  const saveMyProfile = useCallback(
    async (input: ProfileInput) => {
      if (!db || !currentUser) return;
      setError(null);
      try {
        await setDoc(
          doc(db, 'profiles', currentUser.uid),
          {
            uid: currentUser.uid,
            displayName: input.displayName.trim() || '自分',
            statusMessage: input.statusMessage.trim(),
            avatarType: input.avatarType,
            avatarEmoji: input.avatarEmoji || 'snowflake',
            avatarBg: input.avatarBg,
            avatarImage: input.avatarImage,
            updatedAt: Date.now(),
          },
          { merge: true }
        );
      } catch (err) {
        setError(formatFirestoreError(err));
        throw err;
      }
    },
    [currentUser]
  );

  const addItem = useCallback(
    async (title: string, category: Category, priority: Priority = 'medium') => {
      if (!db) return;
      const trimmed = title.trim();
      if (!trimmed) return;
      setError(null);
      try {
        await addDoc(collection(db, 'items'), {
          title: trimmed,
          category,
          priority,
          done: false,
          createdAt: Date.now(),
        });
      } catch (err) {
        setError(formatFirestoreError(err));
      }
    },
    []
  );

  const updateItem = useCallback(
    async (
      id: string,
      title: string,
      category: Category,
      priority: Priority = 'medium'
    ) => {
      if (!db) return;
      const trimmed = title.trim();
      if (!trimmed) return;
      setError(null);
      try {
        await updateDoc(doc(db, 'items', id), {
          title: trimmed,
          category,
          priority,
        });
      } catch (err) {
        setError(formatFirestoreError(err));
      }
    },
    []
  );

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

  const addMemory = useCallback(
    async (input: MemoryInput) => {
      if (!db || !currentUser) return;
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle || !input.date) return;
      setError(null);
      const now = Date.now();
      try {
        await addDoc(collection(db, 'memories'), {
          title: trimmedTitle,
          date: input.date,
          place: input.place.trim(),
          note: input.note.trim(),
          photoDataUrl: input.photoDataUrl,
          authorUid: currentUser.uid,
          createdAt: now,
          updatedAt: now,
        });
      } catch (err) {
        setError(formatFirestoreError(err));
        throw err;
      }
    },
    [currentUser]
  );

  const updateMemory = useCallback(async (id: string, input: MemoryInput) => {
    if (!db) return;
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle || !input.date) return;
    setError(null);
    try {
      await updateDoc(doc(db, 'memories', id), {
        title: trimmedTitle,
        date: input.date,
        place: input.place.trim(),
        note: input.note.trim(),
        photoDataUrl: input.photoDataUrl,
        updatedAt: Date.now(),
      });
    } catch (err) {
      setError(formatFirestoreError(err));
      throw err;
    }
  }, []);

  const deleteMemory = useCallback(async (id: string) => {
    if (!db) return;
    setError(null);
    try {
      await deleteDoc(doc(db, 'memories', id));
    } catch (err) {
      setError(formatFirestoreError(err));
    }
  }, []);

  const addNote = useCallback(async (input: NoteInput) => {
    if (!db) return;
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) return;
    setError(null);
    const now = Date.now();
    try {
      await addDoc(collection(db, 'notes'), {
        title: trimmedTitle,
        body: input.body.trim(),
        tag: input.tag,
        url: input.url.trim(),
        pinned: false,
        createdAt: now,
        updatedAt: now,
      });
    } catch (err) {
      setError(formatFirestoreError(err));
      throw err;
    }
  }, []);

  const updateNote = useCallback(async (id: string, input: NoteInput) => {
    if (!db) return;
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) return;
    setError(null);
    try {
      await updateDoc(doc(db, 'notes', id), {
        title: trimmedTitle,
        body: input.body.trim(),
        tag: input.tag,
        url: input.url.trim(),
        updatedAt: Date.now(),
      });
    } catch (err) {
      setError(formatFirestoreError(err));
      throw err;
    }
  }, []);

  const toggleNotePin = useCallback(
    async (id: string) => {
      if (!db) return;
      const target = notes.find((n) => n.id === id);
      if (!target) return;
      setError(null);
      try {
        await updateDoc(doc(db, 'notes', id), {
          pinned: !target.pinned,
        });
      } catch (err) {
        setError(formatFirestoreError(err));
      }
    },
    [notes]
  );

  const deleteNote = useCallback(async (id: string) => {
    if (!db) return;
    setError(null);
    try {
      await deleteDoc(doc(db, 'notes', id));
    } catch (err) {
      setError(formatFirestoreError(err));
    }
  }, []);

  const loading =
    enabled &&
    (!configLoaded ||
      !eventsLoaded ||
      !itemsLoaded ||
      !profilesLoaded ||
      !memoriesLoaded ||
      !notesLoaded);

  return {
    anniversary,
    events,
    items,
    memories,
    notes,
    myProfile,
    partnerProfile,
    loading,
    error,
    saveAnniversary,
    addEvent,
    updateEvent,
    deleteEvent,
    saveMyProfile,
    addItem,
    updateItem,
    toggleItem,
    deleteItem,
    addMemory,
    updateMemory,
    deleteMemory,
    addNote,
    updateNote,
    toggleNotePin,
    deleteNote,
  };
}
