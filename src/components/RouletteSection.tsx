import { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Snowflake } from 'lucide-react';
import {
  CATEGORY_LIST,
  CATEGORY_META,
  type Category,
  type WishItem,
} from '../types/board';

type FilterOption = 'all' | Category;

type RouletteSectionProps = {
  items: WishItem[];
};

export function RouletteSection({ items }: RouletteSectionProps) {
  const [filter, setFilter] = useState<FilterOption>('all');
  const [isSpinning, setIsSpinning] = useState(false);
  const [subText, setSubText] = useState('今日なににする？');
  const [displayText, setDisplayText] = useState('ボタンを押して決定！ ❄️');
  const [popKey, setPopKey] = useState(0);
  const [hasResult, setHasResult] = useState(false);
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
      setHasResult(false);
      setSubText('おっと！');
      setDisplayText('該当する未完了アイテムがないよ');
      return;
    }

    setIsSpinning(true);
    setHasResult(false);
    setSubText('抽選中...');

    let count = 0;
    let lastIndex = -1;

    intervalRef.current = window.setInterval(() => {
      let idx = Math.floor(Math.random() * candidates.length);
      if (candidates.length > 1 && idx === lastIndex) {
        idx = (idx + 1) % candidates.length;
      }
      lastIndex = idx;
      const temp = candidates[idx];
      setDisplayText(`${CATEGORY_META[temp.category].emoji} ${temp.title}`);
      count += 1;

      if (count >= 12) {
        if (intervalRef.current !== null) {
          window.clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        const winner = candidates[Math.floor(Math.random() * candidates.length)];
        setSubText('🎉 けってい！');
        setDisplayText(`${CATEGORY_META[winner.category].emoji} ${winner.title}`);
        setHasResult(true);
        setPopKey((k) => k + 1);
        setIsSpinning(false);
      }
    }, 70);
  };

  return (
    <section className="ice-card rounded-[28px] p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-extrabold text-[#2C4966] flex items-center gap-2">
          <span className="w-7 h-7 rounded-xl bg-[#EAF6FF] flex items-center justify-center text-[#5AA8D4]">
            <Dices className="w-4 h-4" />
          </span>
          <span>即決ルーレット</span>
        </h2>
        <span className="text-[11px] font-bold text-[#6B8AA6]">
          未完了から抽選（{candidates.length}件）
        </span>
      </div>

      {/* 絞り込みチップ */}
      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3">
        <button
          type="button"
          onClick={() => setFilter('all')}
          disabled={isSpinning}
          className={`px-3 py-1 rounded-full text-xs font-bold transition shrink-0 cursor-pointer ${
            filter === 'all'
              ? 'bg-[#2C4966] text-white shadow-sm'
              : 'bg-[#EAF6FF] text-[#5A85A8] hover:bg-[#DCF1FC]'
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
              onClick={() => setFilter(cat.id)}
              disabled={isSpinning}
              className={`px-3 py-1 rounded-full text-xs font-bold transition shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#2C4966] text-white shadow-sm'
                  : 'bg-[#EAF6FF] text-[#5A85A8] hover:bg-[#DCF1FC]'
              }`}
            >
              {cat.emoji} {cat.label}
            </button>
          );
        })}
      </div>

      {/* 結果表示ボックス */}
      <div className="rounded-3xl bg-gradient-to-br from-[#F2FAFF] to-[#E5F4FC] border-2 border-dashed border-[#A6D8F0] p-6 text-center min-h-[120px] flex flex-col items-center justify-center mb-4">
        <p className="text-[11px] font-bold text-[#6B8AA6] mb-1">{subText}</p>
        <div
          key={popKey}
          className={`text-xl font-extrabold text-[#2C4966] break-words max-w-full ${
            hasResult ? 'pop-in' : ''
          }`}
        >
          {displayText}
        </div>
      </div>

      <button
        type="button"
        onClick={spin}
        disabled={isSpinning}
        className="ice-btn w-full py-3.5 rounded-2xl text-base font-extrabold tracking-wide flex items-center justify-center gap-2 cursor-pointer"
      >
        <Snowflake className={`w-5 h-5 ${isSpinning ? 'animate-spin' : ''}`} />
        <span>{isSpinning ? '抽選中...' : 'ルーレットを回す！'}</span>
      </button>
    </section>
  );
}
