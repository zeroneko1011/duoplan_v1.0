import { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Shuffle } from 'lucide-react';
import {
  CATEGORY_LIST,
  CATEGORY_META,
  type Category,
  type WishItem,
} from '../types/board';
import { CategoryIcon } from './BoardIcons';

type FilterOption = 'all' | Category;

type RouletteSectionProps = {
  items: WishItem[];
};

export function RouletteSection({ items }: RouletteSectionProps) {
  const [filter, setFilter] = useState<FilterOption>('all');
  const [isSpinning, setIsSpinning] = useState(false);
  const [selectedItem, setSelectedItem] = useState<WishItem | null>(null);
  const [statusLabel, setStatusLabel] = useState<string | null>(null);
  const [emptyNotice, setEmptyNotice] = useState(false);
  const [settleKey, setSettleKey] = useState(0);
  const [hasSettled, setHasSettled] = useState(false);
  const intervalRef = useRef<number | null>(null);

  const candidates = useMemo(
    () =>
      items.filter(
        (item) => !item.done && (filter === 'all' || item.category === filter)
      ),
    [items, filter]
  );

  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
      }
    };
  }, []);

  const spin = () => {
    if (isSpinning) return;

    if (candidates.length === 0) {
      setSelectedItem(null);
      setHasSettled(false);
      setEmptyNotice(true);
      setStatusLabel(null);
      return;
    }

    setEmptyNotice(false);
    setIsSpinning(true);
    setHasSettled(false);
    setStatusLabel('抽選中');

    let count = 0;
    let lastIndex = -1;

    intervalRef.current = window.setInterval(() => {
      let idx = Math.floor(Math.random() * candidates.length);
      if (candidates.length > 1 && idx === lastIndex) {
        idx = (idx + 1) % candidates.length;
      }
      lastIndex = idx;
      setSelectedItem(candidates[idx]);
      count += 1;

      if (count >= 12) {
        if (intervalRef.current !== null) {
          window.clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        const winner = candidates[Math.floor(Math.random() * candidates.length)];
        setSelectedItem(winner);
        setStatusLabel('決定');
        setHasSettled(true);
        setSettleKey((k) => k + 1);
        setIsSpinning(false);
      }
    }, 70);
  };

  return (
    <section className="liquid-glass rounded-[28px] p-5 space-y-4">
      {/* ヘッダー */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Dices className="w-4 h-4 text-[#4AA3C2]" strokeWidth={1.75} />
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
            ルーレット
          </h2>
        </div>
        <span className="text-[11px] font-medium text-[#5C7A8C] tabular-nums">
          対象 {candidates.length}件
        </span>
      </div>

      {/* iOS Segmented Control 絞り込み */}
      <div className="liquid-segment p-1 rounded-full flex gap-0.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => {
            setFilter('all');
            setEmptyNotice(false);
          }}
          disabled={isSpinning}
          className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition shrink-0 cursor-pointer ${
            filter === 'all'
              ? 'liquid-segment-active'
              : 'text-[#5C7A8C] hover:text-[#1E3A4C]'
          }`}
        >
          すべて
        </button>
        {CATEGORY_LIST.map((cat) => {
          const active = filter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setFilter(cat.id);
                setEmptyNotice(false);
              }}
              disabled={isSpinning}
              className={`px-2.5 py-1.5 rounded-full text-[11px] font-medium flex items-center gap-1 transition shrink-0 cursor-pointer ${
                active
                  ? 'liquid-segment-active'
                  : 'text-[#5C7A8C] hover:text-[#1E3A4C]'
              }`}
            >
              <CategoryIcon
                category={cat.id}
                className={`w-3 h-3 shrink-0 ${
                  active ? 'text-[#4AA3C2]' : 'text-[#7D99AA]'
                }`}
              />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* 結果表示ステージ */}
      <div className="liquid-surface rounded-3xl px-5 py-6 text-center min-h-[112px] flex flex-col items-center justify-center">
        {selectedItem ? (
          <div
            key={settleKey}
            className={`space-y-1.5 max-w-full ${hasSettled ? 'settle-in' : ''}`}
          >
            {statusLabel && (
              <p className="text-[11px] font-medium tracking-wider text-[#4AA3C2]">
                {statusLabel}
              </p>
            )}
            <p className="text-[19px] font-medium text-[#1E3A4C] break-words">
              {selectedItem.title}
            </p>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#5C7A8C]">
              <CategoryIcon
                category={selectedItem.category}
                className="w-3 h-3 text-[#4AA3C2]"
              />
              <span>{CATEGORY_META[selectedItem.category].label}</span>
            </span>
          </div>
        ) : emptyNotice ? (
          <p className="text-xs text-[#5C7A8C]">
            該当する未完了の項目がありません
          </p>
        ) : (
          <p className="text-xs text-[#7D99AA]">
            未完了のリストからランダムに選びます
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={spin}
        disabled={isSpinning}
        className="liquid-btn-dark w-full py-3.5 rounded-2xl text-sm font-medium tracking-wide flex items-center justify-center gap-2 cursor-pointer"
      >
        <Shuffle
          className={`w-4 h-4 ${isSpinning ? 'animate-pulse' : ''}`}
          strokeWidth={1.75}
        />
        <span>{isSpinning ? '抽選中...' : '回す'}</span>
      </button>
    </section>
  );
}
