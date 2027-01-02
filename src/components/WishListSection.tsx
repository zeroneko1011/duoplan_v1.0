import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  ListChecks,
  Plus,
  X,
} from 'lucide-react';
import {
  CATEGORY_LIST,
  CATEGORY_META,
  type Category,
  type WishItem,
} from '../types/board';
import { CategoryIcon } from './BoardIcons';

type WishListSectionProps = {
  items: WishItem[];
  onAdd: (title: string, category: Category) => void;
  onUpdate: (id: string, title: string, category: Category) => Promise<void>;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
};

export function WishListSection({
  items,
  onAdd,
  onUpdate,
  onToggle,
  onDelete,
}: WishListSectionProps) {
  const [title, setTitle] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category>('eat');
  const [showCompleted, setShowCompleted] = useState(false);

  // タップ編集用の状態
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<Category>('eat');
  const [savingEdit, setSavingEdit] = useState(false);

  const { activeItems, completedItems } = useMemo(() => {
    const active: WishItem[] = [];
    const completed: WishItem[] = [];
    for (const item of items) {
      if (item.done) {
        completed.push(item);
      } else {
        active.push(item);
      }
    }
    active.sort((a, b) => b.createdAt - a.createdAt);
    completed.sort((a, b) => b.createdAt - a.createdAt);
    return { activeItems: active, completedItems: completed };
  }, [items]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd(title, selectedCategory);
    setTitle('');
  };

  const startEdit = (item: WishItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditCategory(item.category);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle('');
  };

  const submitEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingId || !editTitle.trim() || savingEdit) return;
    setSavingEdit(true);
    try {
      await onUpdate(editingId, editTitle, editCategory);
      setEditingId(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const renderItemRow = (item: WishItem) => {
    if (editingId === item.id) {
      return (
        <li key={item.id}>
          <form
            onSubmit={submitEdit}
            className="liquid-surface rounded-2xl p-3 space-y-2.5"
          >
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="タイトル"
              autoFocus
              className="liquid-input w-full px-3 py-2 rounded-xl text-[13.5px]"
            />

            <div className="liquid-segment p-1 rounded-full grid grid-cols-4 gap-0.5">
              {CATEGORY_LIST.map((cat) => {
                const active = editCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setEditCategory(cat.id)}
                    className={`py-1.5 px-1 rounded-full text-[11px] font-medium flex items-center justify-center gap-1 transition cursor-pointer ${
                      active ? 'liquid-segment-active' : 'text-[#5C7A8C]'
                    }`}
                  >
                    <CategoryIcon category={cat.id} className="w-3 h-3 shrink-0" />
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={cancelEdit}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-[#5C7A8C] hover:bg-white/60 transition cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={!editTitle.trim() || savingEdit}
                className="liquid-btn-primary px-4 py-1.5 rounded-xl text-xs font-medium cursor-pointer"
              >
                {savingEdit ? '保存中...' : '保存'}
              </button>
            </div>
          </form>
        </li>
      );
    }

    const meta = CATEGORY_META[item.category];
    return (
      <li
        key={item.id}
        className={`liquid-surface rounded-2xl px-3 py-2.5 flex items-center gap-3 transition ${
          item.done ? 'opacity-60' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => onToggle(item.id)}
          aria-label={
            item.done ? `${item.title}を未完了に戻す` : `${item.title}を完了にする`
          }
          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition cursor-pointer ${
            item.done
              ? 'bg-[#4AA3C2] border-[#4AA3C2] text-white'
              : 'border-[#4AA3C2]/45 bg-white/70 hover:border-[#4AA3C2]'
          }`}
        >
          {item.done && <Check className="w-3 h-3" strokeWidth={2.5} />}
        </button>

        <button
          type="button"
          onClick={() => startEdit(item)}
          className="flex-1 min-w-0 text-left group cursor-pointer"
          title="タップして編集"
        >
          <p
            className={`text-[13.5px] font-medium truncate transition ${
              item.done
                ? 'line-through text-[#6D899B]'
                : 'text-[#1E3A4C] group-hover:text-[#4AA3C2]'
            }`}
          >
            {item.title}
          </p>
          <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#5C7A8C] mt-0.5">
            <CategoryIcon
              category={item.category}
              className="w-3 h-3 text-[#4AA3C2]"
            />
            <span>{meta.label}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onDelete(item.id)}
          aria-label={`${item.title}を削除`}
          title="削除"
          className="text-[#8AA5B6] hover:text-rose-600 p-1.5 rounded-xl hover:bg-rose-50/70 transition cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </li>
    );
  };

  return (
    <section className="liquid-glass rounded-[28px] p-5 space-y-4">
      {/* ヘッダー */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListChecks className="w-4 h-4 text-[#4AA3C2]" strokeWidth={1.75} />
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
            リスト
          </h2>
        </div>
        <span className="text-[11px] font-medium text-[#5C7A8C] tabular-nums">
          残り {activeItems.length}件
        </span>
      </div>

      {/* 追加フォーム */}
      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div className="flex gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="項目を追加"
            className="liquid-input flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl text-sm"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            aria-label="追加"
            className="liquid-btn-primary px-4 py-2.5 rounded-2xl text-xs font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            <span>追加</span>
          </button>
        </div>

        {/* iOS Segmented Control カテゴリ選択 */}
        <div className="liquid-segment p-1 rounded-full grid grid-cols-4 gap-0.5">
          {CATEGORY_LIST.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`py-1.5 px-1 rounded-full text-[11px] font-medium flex items-center justify-center gap-1 transition cursor-pointer ${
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
                <span className="truncate">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </form>

      {/* 未完了リスト */}
      {activeItems.length === 0 ? (
        <p className="text-center text-xs text-[#7D99AA] py-5">
          未完了の項目はありません
        </p>
      ) : (
        <ul className="space-y-2">{activeItems.map(renderItemRow)}</ul>
      )}

      {/* 完了済み（デフォルト折りたたみ） */}
      {completedItems.length > 0 && (
        <div className="pt-1 border-t border-white/60">
          <button
            type="button"
            onClick={() => setShowCompleted((prev) => !prev)}
            className="w-full flex items-center justify-between py-2 px-1 text-xs font-medium text-[#5C7A8C] hover:text-[#1E3A4C] transition cursor-pointer"
          >
            <span className="tabular-nums">
              完了済み（{completedItems.length}件）
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#7D99AA] transition-transform duration-200 ${
                showCompleted ? 'rotate-180' : ''
              }`}
              strokeWidth={1.75}
            />
          </button>

          {showCompleted && (
            <ul className="space-y-2 mt-1.5">
              {completedItems.map(renderItemRow)}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
