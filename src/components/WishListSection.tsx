import { useMemo, useState, type FormEvent } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import {
  CATEGORY_LIST,
  CATEGORY_META,
  type Category,
  type WishItem,
} from '../types/board';

type WishListSectionProps = {
  items: WishItem[];
  onAdd: (title: string, category: Category) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
};

export function WishListSection({
  items,
  onAdd,
  onToggle,
  onDelete,
}: WishListSectionProps) {
  const [title, setTitle] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category>('eat');

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      if (a.done !== b.done) return Number(a.done) - Number(b.done);
      return b.createdAt - a.createdAt;
    });
  }, [items]);

  const remainingCount = useMemo(
    () => items.filter((item) => !item.done).length,
    [items]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd(title, selectedCategory);
    setTitle('');
  };

  return (
    <section className="ice-card rounded-[28px] p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-extrabold text-[#2C4966] flex items-center gap-2">
          <span className="w-7 h-7 rounded-xl bg-[#EAF6FF] flex items-center justify-center text-[#5AA8D4]">
            <Sparkles className="w-4 h-4" />
          </span>
          <span>ふたりのリスト</span>
        </h2>
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#EAF6FF] text-[#4C87B0]">
          残り {remainingCount} 件
        </span>
      </div>

      {/* 追加フォーム */}
      <form onSubmit={handleSubmit} className="space-y-2.5 mb-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="やりたいこと・食べたいもの..."
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl border border-[#CBEAF8] bg-[#F8FCFF] text-sm font-medium text-[#2C4966] placeholder:text-[#98B4C9] focus:outline-none focus:ring-2 focus:ring-[#7CC9E8]"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="ice-btn px-4 py-2.5 rounded-2xl text-sm font-bold shrink-0 cursor-pointer"
          >
            追加
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {CATEGORY_LIST.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#7CC9E8] text-white shadow-sm'
                    : 'bg-[#EAF6FF] text-[#5A85A8] hover:bg-[#DCF1FC]'
                }`}
              >
                {cat.emoji} {cat.label}
              </button>
            );
          })}
        </div>
      </form>

      {/* リスト本体 */}
      {sortedItems.length === 0 ? (
        <p className="text-center text-xs font-medium text-[#8DA8BC] py-6">
          まだアイテムがないよ。追加してみてね ❄️
        </p>
      ) : (
        <ul className="space-y-2">
          {sortedItems.map((item) => {
            const meta = CATEGORY_META[item.category];
            return (
              <li
                key={item.id}
                className={`flex items-center gap-3 p-3 rounded-2xl border transition ${
                  item.done
                    ? 'bg-[#F6FAFD] border-[#E6F1F7] opacity-60'
                    : 'bg-white border-[#DDF0FA] shadow-sm'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggle(item.id)}
                  aria-label={item.done ? `${item.title}を未完了に戻す` : `${item.title}を完了にする`}
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition cursor-pointer ${
                    item.done
                      ? 'bg-[#7CC9E8] border-[#7CC9E8] text-white'
                      : 'border-[#B8E3F5] hover:border-[#7CC9E8]'
                  }`}
                >
                  {item.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </button>

                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm font-bold truncate ${
                      item.done ? 'line-through text-[#7B97AC]' : 'text-[#2C4966]'
                    }`}
                  >
                    {item.title}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 ${meta.bgClass} ${meta.textClass}`}
                  >
                    <span>{meta.emoji}</span>
                    <span>{meta.label}</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  aria-label={`${item.title}を削除`}
                  title="削除"
                  className="text-[#9DB6C8] hover:text-[#E57B91] p-1.5 rounded-xl transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
