import type { TabKey } from '../types/board';

const ACTIVE_TAB_STORAGE_KEY = 'duoplan:active-tab';

const VALID_TABS: readonly TabKey[] = [
  'home',
  'calendar',
  'list',
  'memories',
  'notes',
];

export function parseTabKey(raw: string | null | undefined): TabKey | null {
  if (!raw) return null;
  const normalized = raw.replace(/^#/, '').trim().toLowerCase();
  if ((VALID_TABS as readonly string[]).includes(normalized)) {
    return normalized as TabKey;
  }
  return null;
}

/**
 * 初期アクティブタブを URL ハッシュ → sessionStorage → 'home' の優先順で復元する
 */
export function resolveInitialTab(): TabKey {
  if (typeof window === 'undefined') return 'home';

  const fromHash = parseTabKey(window.location.hash);
  if (fromHash) return fromHash;

  try {
    const fromSession = parseTabKey(
      window.sessionStorage.getItem(ACTIVE_TAB_STORAGE_KEY)
    );
    if (fromSession) return fromSession;
  } catch {
    // sessionStorage 利用不可時はフォールバック
  }

  return 'home';
}

/**
 * タブ切り替え時に URL ハッシュ（replaceState）と sessionStorage を同期保存する
 */
export function persistActiveTab(tab: TabKey): void {
  if (typeof window === 'undefined') return;

  try {
    window.sessionStorage.setItem(ACTIVE_TAB_STORAGE_KEY, tab);
  } catch {
    // ignore storage errors
  }

  try {
    const nextHash = `#${tab}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}${nextHash}`
      );
    }
  } catch {
    // ignore history API errors
  }
}
