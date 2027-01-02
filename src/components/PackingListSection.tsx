import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Luggage,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { PackingTemplate } from '../types/board';

type PackingListSectionProps = {
  templates: PackingTemplate[];
  onCreateTemplate: (
    title: string,
    initialLabels?: string[]
  ) => Promise<string | null>;
  onRenameTemplate: (templateId: string, title: string) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
  onAddItem: (templateId: string, label: string) => Promise<void>;
  onToggleItem: (templateId: string, itemId: string) => Promise<void>;
  onDeleteItem: (templateId: string, itemId: string) => Promise<void>;
  onResetChecks: (templateId: string) => Promise<void>;
};

const STARTER_PRESETS: { title: string; items: string[] }[] = [
  {
    title: '1泊お泊まり',
    items: [
      '充電器・ケーブル',
      '着替え・下着',
      'スキンケア・メイク道具',
      '歯ブラシ・コンタクト用品',
      'パジャマ',
      '常備薬・ピル',
    ],
  },
  {
    title: '温泉旅行',
    items: [
      '充電器・モバイルバッテリー',
      '着替え・下着',
      'スキンケア・ヘアゴム',
      '予約確認・身分証',
      '現金・小銭',
      '常備薬・ピル',
      'エコバッグ',
    ],
  },
];

export function PackingListSection({
  templates,
  onCreateTemplate,
  onRenameTemplate,
  onDeleteTemplate,
  onAddItem,
  onToggleItem,
  onDeleteItem,
  onResetChecks,
}: PackingListSectionProps) {
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id ?? '');
  const [isCreating, setIsCreating] = useState(false);
  const [newTemplateTitle, setNewTemplateTitle] = useState('');
  const [creatingBusy, setCreatingBusy] = useState(false);

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameTitle, setRenameTitle] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [newItemLabel, setNewItemLabel] = useState('');
  const [addingItem, setAddingItem] = useState(false);

  useEffect(() => {
    if (templates.length === 0) {
      setSelectedId('');
      return;
    }
    if (!templates.some((t) => t.id === selectedId)) {
      setSelectedId(templates[0].id);
    }
  }, [templates, selectedId]);

  const activeTemplate =
    templates.find((t) => t.id === selectedId) ?? templates[0] ?? null;

  const checkedCount = activeTemplate
    ? activeTemplate.items.filter((i) => i.checked).length
    : 0;
  const totalCount = activeTemplate ? activeTemplate.items.length : 0;
  const progressPct =
    totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;

  const handleCreateCustom = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTemplateTitle.trim() || creatingBusy) return;
    setCreatingBusy(true);
    try {
      const id = await onCreateTemplate(newTemplateTitle);
      if (id) setSelectedId(id);
      setNewTemplateTitle('');
      setIsCreating(false);
    } finally {
      setCreatingBusy(false);
    }
  };

  const handleCreatePreset = async (preset: { title: string; items: string[] }) => {
    if (creatingBusy) return;
    setCreatingBusy(true);
    try {
      const id = await onCreateTemplate(preset.title, preset.items);
      if (id) setSelectedId(id);
      setIsCreating(false);
    } finally {
      setCreatingBusy(false);
    }
  };

  const handleStartRename = () => {
    if (!activeTemplate) return;
    setRenameTitle(activeTemplate.title);
    setConfirmDelete(false);
    setIsRenaming(true);
  };

  const handleSaveRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTemplate || !renameTitle.trim()) return;
    await onRenameTemplate(activeTemplate.id, renameTitle);
    setIsRenaming(false);
  };

  const handleDeleteTemplate = async () => {
    if (!activeTemplate) return;
    await onDeleteTemplate(activeTemplate.id);
    setConfirmDelete(false);
  };

  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTemplate || !newItemLabel.trim() || addingItem) return;
    setAddingItem(true);
    try {
      await onAddItem(activeTemplate.id, newItemLabel);
      setNewItemLabel('');
    } finally {
      setAddingItem(false);
    }
  };

  return (
    <section className="liquid-glass rounded-[28px] p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Luggage className="w-4 h-4 text-[#4AA3C2]" strokeWidth={1.75} />
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
            持ち物リスト
          </h2>
          <span className="text-[11px] font-medium text-[#5C7A8C] tabular-nums">
            {templates.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsCreating((prev) => !prev)}
          className="liquid-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-[#1E3A4C] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
          <span>{isCreating ? '閉じる' : '新規'}</span>
        </button>
      </div>

      {/* テンプレート新規作成フォーム */}
      {isCreating && (
        <div className="liquid-surface rounded-2xl p-4 space-y-3">
          <form onSubmit={handleCreateCustom} className="space-y-2.5">
            <label className="block text-[11px] font-medium text-[#5C7A8C]">
              新しいテンプレート名
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                maxLength={30}
                value={newTemplateTitle}
                onChange={(e) => setNewTemplateTitle(e.target.value)}
                placeholder="例：2泊3日旅行、海・プール"
                className="liquid-input flex-1 min-w-0 px-3.5 py-2 rounded-2xl text-xs"
              />
              <button
                type="submit"
                disabled={!newTemplateTitle.trim() || creatingBusy}
                className="liquid-btn-primary px-4 py-2 rounded-2xl text-xs font-medium shrink-0 cursor-pointer"
              >
                作成
              </button>
            </div>
          </form>

          <div className="pt-2 border-t border-white/70 space-y-1.5">
            <p className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#5C7A8C]">
              <Sparkles className="w-3 h-3 text-[#4AA3C2]" strokeWidth={1.75} />
              <span>ひな形から作成</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STARTER_PRESETS.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  disabled={creatingBusy}
                  onClick={() => void handleCreatePreset(preset)}
                  className="liquid-pill px-3 py-1.5 rounded-full text-[11px] font-medium text-[#1E3A4C] cursor-pointer disabled:opacity-50"
                >
                  ＋ {preset.title}（{preset.items.length}項目）
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 0件時の空状態 */}
      {templates.length === 0 && !isCreating && (
        <div className="liquid-surface rounded-3xl p-5 text-center space-y-3">
          <p className="text-xs text-[#5C7A8C] leading-relaxed">
            お泊まりや旅行の持ち物テンプレートを作っておくと、チェックをリセットして何度でも使い回せます
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {STARTER_PRESETS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                disabled={creatingBusy}
                onClick={() => void handleCreatePreset(preset)}
                className="liquid-pill inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-medium text-[#1E3A4C] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
                <span>{preset.title}を作成</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* テンプレート切替ピル */}
      {templates.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {templates.map((tpl) => {
            const active = activeTemplate?.id === tpl.id;
            const done = tpl.items.filter((i) => i.checked).length;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setSelectedId(tpl.id);
                  setIsRenaming(false);
                  setConfirmDelete(false);
                }}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-[#4AA3C2] text-white shadow-xs'
                    : 'bg-white/65 border border-white/85 text-[#476B80] hover:bg-white/90'
                }`}
              >
                <span>{tpl.title}</span>
                <span
                  className={`text-[10.5px] tabular-nums ${
                    active ? 'text-white/85' : 'text-[#7D99AA]'
                  }`}
                >
                  {done}/{tpl.items.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* 選択中テンプレート本体 */}
      {activeTemplate && (
        <div className="liquid-surface rounded-3xl p-4 space-y-3.5">
          {/* テンプレートヘッダー */}
          {isRenaming ? (
            <form onSubmit={handleSaveRename} className="flex items-center gap-2">
              <input
                type="text"
                required
                maxLength={30}
                value={renameTitle}
                onChange={(e) => setRenameTitle(e.target.value)}
                autoFocus
                className="liquid-input flex-1 min-w-0 px-3 py-1.5 rounded-xl text-xs"
              />
              <button
                type="button"
                onClick={() => setIsRenaming(false)}
                className="px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-[#5C7A8C] hover:bg-white/60 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!renameTitle.trim()}
                className="liquid-btn-primary px-3 py-1.5 rounded-xl text-[11px] font-medium cursor-pointer"
              >
                保存
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-[14px] font-semibold text-[#1E3A4C] truncate">
                  {activeTemplate.title}
                </h3>
                <p className="text-[11px] text-[#5C7A8C] tabular-nums mt-0.5">
                  完了 {checkedCount} / {totalCount}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={checkedCount === 0}
                  onClick={() => void onResetChecks(activeTemplate.id)}
                  className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium text-[#1E3A4C] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCcw
                    className="w-3 h-3 text-[#4AA3C2]"
                    strokeWidth={1.75}
                  />
                  <span>チェックをリセット</span>
                </button>
                <button
                  type="button"
                  onClick={handleStartRename}
                  title="テンプレート名を編集"
                  aria-label="テンプレート名を編集"
                  className="p-1.5 rounded-full text-[#7D99AA] hover:text-[#1E3A4C] hover:bg-white/70 transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete((prev) => !prev)}
                  title="テンプレートを削除"
                  aria-label="テンプレートを削除"
                  className="p-1.5 rounded-full text-[#7D99AA] hover:text-rose-600 hover:bg-rose-50/70 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          )}

          {confirmDelete && (
            <div className="rounded-2xl bg-rose-50/80 border border-rose-200/80 p-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-rose-800">
                このテンプレートを削除しますか？
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-medium text-[#5C7A8C] hover:bg-white/60 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteTemplate()}
                  className="px-3 py-1 rounded-xl bg-rose-600 text-white text-[11px] font-medium hover:bg-rose-700 transition cursor-pointer"
                >
                  削除
                </button>
              </div>
            </div>
          )}

          {/* 進捗バー */}
          {totalCount > 0 && (
            <div className="h-1.5 rounded-full bg-white/75 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#4AA3C2] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {/* 項目一覧 */}
          {activeTemplate.items.length === 0 ? (
            <p className="text-center text-xs text-[#7D99AA] py-4">
              下の入力欄から持ち物を追加してください
            </p>
          ) : (
            <ul className="space-y-1.5">
              {activeTemplate.items.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl bg-white/65 border border-white/85 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() =>
                      void onToggleItem(activeTemplate.id, item.id)
                    }
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className={`w-4.5 h-4.5 rounded-md flex items-center justify-center shrink-0 transition ${
                        item.checked
                          ? 'bg-[#4AA3C2] text-white'
                          : 'bg-white/70 border border-[#4AA3C2]/45'
                      }`}
                    >
                      {item.checked && (
                        <Check className="w-3 h-3" strokeWidth={2.4} />
                      )}
                    </span>
                    <span
                      className={`text-xs break-words transition ${
                        item.checked
                          ? 'line-through text-[#8AA5B6]'
                          : 'text-[#1E3A4C]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void onDeleteItem(activeTemplate.id, item.id)
                    }
                    title="削除"
                    aria-label={`${item.label}を削除`}
                    className="p-1 rounded-lg text-[#8AA5B6] hover:text-rose-600 hover:bg-rose-50/70 transition shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* 項目追加インラインフォーム */}
          <form onSubmit={handleAddItem} className="flex gap-2 pt-1">
            <input
              type="text"
              maxLength={40}
              value={newItemLabel}
              onChange={(e) => setNewItemLabel(e.target.value)}
              placeholder="持ち物を追加（例：日焼け止め）"
              className="liquid-input flex-1 min-w-0 px-3.5 py-2 rounded-2xl text-xs"
            />
            <button
              type="submit"
              disabled={!newItemLabel.trim() || addingItem}
              className="liquid-btn-primary px-3.5 py-2 rounded-2xl text-xs font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>追加</span>
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
