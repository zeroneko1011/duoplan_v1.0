import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ListChecks,
  Plus,
  Search,
} from 'lucide-react';
import {
  CATEGORY_LIST,
  CATEGORY_META,
  PRIORITY_LIST,
  PRIORITY_META,
  type Category,
  type Priority,
  type WishItem,
} from '../types/board';
import { CategoryIcon } from './BoardIcons';
import { GlassCloseButton, GlassDeleteButton } from './GlassActionButtons';

type WishListSectionProps = {
  items: WishItem[];
  onAdd: (title: string, category: Category, priority: Priority) => Promise<void>;
  onUpdate: (
    id: string,
    title: string,
    category: Category,
    priority: Priority
  ) => Promise<void>;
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
  const [selectedPriority, setSelectedPriority] = useState<Priority>('medium');
  const [filterCategory, setFilterCategory] = useState<'all' | Category>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortByPriority, setSortByPriority] = useState(true);
  const [showCompleted, setShowCompleted] = useState(false);
  const [adding, setAdding] = useState(false);

  // タップ編集用の状態
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<Category>('eat');
  const [editPriority, setEditPriority] = useState<Priority>('medium');
  const [savingEdit, setSavingEdit] = useState(false);

  const { activeItems, completedItems, totalActiveCount } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const active: WishItem[] = [];
    const completed: WishItem[] = [];
    let totalActive = 0;

    for (const item of items) {
      if (!item.done) totalActive += 1;

      const catMatch =
        filterCategory === 'all' || item.category === filterCategory;
      const textMatch = !q || item.title.toLowerCase().includes(q);
      if (!catMatch || !textMatch) continue;

      if (item.done) {
        completed.push(item);
      } else {
        active.push(item);
      }
    }

    active.sort((a, b) => {
      if (sortByPriority) {
        const diff =
          PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight;
        if (diff !== 0) return diff;
      }
      return b.createdAt - a.createdAt;
    });
    completed.sort((a, b) => b.createdAt - a.createdAt);

    return {
      activeItems: active,
      completedItems: completed,
      totalActiveCount: totalActive,
    };
  }, [items, filterCategory, searchQuery, sortByPriority]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || adding) return;
    setAdding(true);
    try {
      await onAdd(title, selectedCategory, selectedPriority);
      setTitle('');
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (item: WishItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditCategory(item.category);
    setEditPriority(item.priority);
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
      await onUpdate(editingId, editTitle, editCategory, editPriority);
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
                    <CategoryIcon
                      category={cat.id}
                      className="w-3 h-3 shrink-0"
                    />
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#5C7A8C]">
                優先度
              </span>
              <div className="liquid-segment p-0.5 rounded-full flex gap-0.5">
                {PRIORITY_LIST.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => setEditPriority(pr.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                      editPriority === pr.id
                        ? 'liquid-segment-active'
                        : 'text-[#5C7A8C]'
                    }`}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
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
    const pr = PRIORITY_META[item.priority];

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
          <div className="flex items-center gap-2 mt-0.5">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#5C7A8C]">
              <CategoryIcon
                category={item.category}
                className="w-3 h-3 text-[#4AA3C2]"
              />
              <span>{meta.label}</span>
            </span>
            {!item.done && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-medium ${pr.badgeClass}`}
              >
                優先度 {pr.label}
              </span>
            )}
          </div>
        </button>

        <GlassDeleteButton
          size="sm"
          onDelete={() => onDelete(item.id)}
          ariaLabel={`${item.title}を削除`}
        />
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
          <span className="text-[11px] font-medium text-[#5C7A8C] tabular-nums">
            残り {totalActiveCount}件
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSortByPriority((prev) => !prev)}
          className="liquid-pill px-2.5 py-1 rounded-full text-[11px] font-medium text-[#5C7A8C] hover:text-[#1E3A4C] inline-flex items-center gap-1 cursor-pointer"
        >
          <ArrowUpDown className="w-3 h-3 text-[#4AA3C2]" strokeWidth={1.75} />
          <span>{sortByPriority ? '優先度順' : '新着順'}</span>
        </button>
      </div>

      {/* 検索バー */}
      <div className="relative flex items-center">
        <Search
          className="w-3.5 h-3.5 text-[#7D99AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          strokeWidth={1.75}
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="キーワードで検索"
          className={`liquid-input w-full pl-9 py-2 rounded-2xl text-xs ${
            searchQuery ? 'pr-12' : 'pr-3.5'
          }`}
        />
        {searchQuery && (
          <GlassCloseButton
            size="sm"
            onClick={() => setSearchQuery('')}
            ariaLabel="検索をクリア"
            title="クリア"
            className="absolute right-1.5"
          />
        )}
      </div>

      {/* 表示絞り込み Segmented Control */}
      <div className="liquid-segment p-1 rounded-full flex gap-0.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setFilterCategory('all')}
          className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition shrink-0 cursor-pointer ${
            filterCategory === 'all'
              ? 'liquid-segment-active'
              : 'text-[#5C7A8C] hover:text-[#1E3A4C]'
          }`}
        >
          すべて
        </button>
        {CATEGORY_LIST.map((cat) => {
          const active = filterCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setFilterCategory(cat.id);
                setSelectedCategory(cat.id);
              }}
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

      {/* 追加フォーム */}
      <form
        onSubmit={handleSubmit}
        className="space-y-2.5 pt-2 border-t border-white/60"
      >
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
            disabled={!title.trim() || adding}
            aria-label="追加"
            className="liquid-btn-primary px-4 py-2.5 rounded-2xl text-xs font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            <span>{adding ? '追加中' : '追加'}</span>
          </button>
        </div>

        {/* 追加カテゴリ＆優先度 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="liquid-segment p-0.5 rounded-full flex gap-0.5">
            {CATEGORY_LIST.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  title={cat.label}
                  aria-label={cat.label}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`p-1.5 rounded-full transition cursor-pointer ${
                    active
                      ? 'liquid-segment-active text-[#4AA3C2]'
                      : 'text-[#7D99AA] hover:text-[#1E3A4C]'
                  }`}
                >
                  <CategoryIcon category={cat.id} className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-[#5C7A8C]">
              優先度
            </span>
            <div className="liquid-segment p-0.5 rounded-full flex gap-0.5">
              {PRIORITY_LIST.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => setSelectedPriority(pr.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                    selectedPriority === pr.id
                      ? 'liquid-segment-active'
                      : 'text-[#5C7A8C]'
                  }`}
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </form>

      {/* 未完了リスト */}
      {activeItems.length === 0 ? (
        <p className="text-center text-xs text-[#7D99AA] py-5">
          {searchQuery.trim() || filterCategory !== 'all'
            ? '条件に一致する項目はありません'
            : '未完了の項目はありません'}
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
