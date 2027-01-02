import {
  BookOpen,
  CalendarDays,
  FileText,
  Home,
  ListChecks,
} from 'lucide-react';
import type { TabKey } from '../types/board';

type BottomTabBarProps = {
  activeTab: TabKey;
  onChange: (tab: TabKey) => void;
};

const TAB_ITEMS: {
  key: TabKey;
  label: string;
  Icon: typeof Home;
}[] = [
  { key: 'home', label: 'ホーム', Icon: Home },
  { key: 'calendar', label: '予定', Icon: CalendarDays },
  { key: 'list', label: 'リスト', Icon: ListChecks },
  { key: 'memories', label: '記録', Icon: BookOpen },
  { key: 'notes', label: 'ノート', Icon: FileText },
];

export function BottomTabBar({ activeTab, onChange }: BottomTabBarProps) {
  return (
    <nav
      aria-label="メインナビゲーション"
      className="fixed left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[408px]"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
    >
      <div className="liquid-tabbar rounded-full p-1.5 grid grid-cols-5 gap-1">
        {TAB_ITEMS.map(({ key, label, Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              aria-current={active ? 'page' : undefined}
              className={`rounded-full py-2 flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                active ? 'tab-item-active' : 'hover:bg-white/35'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] transition ${
                  active ? 'text-[#4AA3C2]' : 'text-[#5C7A8C]'
                }`}
                strokeWidth={1.75}
              />
              <span
                className={`text-[10px] transition ${
                  active
                    ? 'font-semibold text-[#1E3A4C]'
                    : 'font-medium text-[#5C7A8C]'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
