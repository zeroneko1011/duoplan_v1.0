import { useMemo, useState, type FormEvent } from 'react';
import {
  ExternalLink,
  FileText,
  Luggage,
  Pencil,
  Pin,
  Plus,
  Search,
  Wallet,
} from 'lucide-react';
import {
  NOTE_TAG_LIST,
  NOTE_TAG_META,
  type ExpenseRecord,
  type NoteTag,
  type PackingTemplate,
  type SharedNote,
  type UserProfile,
} from '../types/board';
import type { ExpenseInput, NoteInput } from '../hooks/useFirestoreBoard';
import { ExpenseSplitSection } from './ExpenseSplitSection';
import { GlassCloseButton, GlassDeleteButton } from './GlassActionButtons';
import { PackingListSection } from './PackingListSection';

type NotesSubTab = 'notes' | 'expenses' | 'packing';

type NotesPageProps = {
  notes: SharedNote[];
  expenseRecords: ExpenseRecord[];
  packingTemplates: PackingTemplate[];
  myProfile: UserProfile;
  partnerProfile: UserProfile | null;
  onAdd: (input: NoteInput) => Promise<void>;
  onUpdate: (id: string, input: NoteInput) => Promise<void>;
  onTogglePin: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onAddExpense: (input: ExpenseInput) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
  onSettleAllExpenses: () => Promise<void>;
  onCreatePackingTemplate: (
    title: string,
    initialLabels?: string[]
  ) => Promise<string | null>;
  onRenamePackingTemplate: (templateId: string, title: string) => Promise<void>;
  onDeletePackingTemplate: (templateId: string) => Promise<void>;
  onAddPackingItem: (templateId: string, label: string) => Promise<void>;
  onTogglePackingItem: (templateId: string, itemId: string) => Promise<void>;
  onDeletePackingItem: (templateId: string, itemId: string) => Promise<void>;
  onResetPackingChecks: (templateId: string) => Promise<void>;
};

function getSafeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

type NoteFormProps = {
  initialValue: NoteInput;
  submitLabel: string;
  onSubmit: (input: NoteInput) => Promise<void>;
  onCancel: () => void;
};

function NoteForm({
  initialValue,
  submitLabel,
  onSubmit,
  onCancel,
}: NoteFormProps) {
  const [title, setTitle] = useState(initialValue.title);
  const [body, setBody] = useState(initialValue.body);
  const [tag, setTag] = useState<NoteTag>(initialValue.tag);
  const [url, setUrl] = useState(initialValue.url);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ title, body, tag, url });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="liquid-surface rounded-2xl p-4 space-y-3"
    >
      <div>
        <span className="block text-[11px] font-medium text-[#5C7A8C] mb-1.5">
          カテゴリ
        </span>
        <div className="liquid-segment p-1 rounded-full grid grid-cols-4 gap-0.5">
          {NOTE_TAG_LIST.map((item) => {
            const active = tag === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTag(item.id)}
                className={`py-1.5 px-1 rounded-full text-[10.5px] font-medium transition truncate cursor-pointer ${
                  active ? 'liquid-segment-active' : 'text-[#5C7A8C]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
          タイトル
        </label>
        <input
          type="text"
          required
          maxLength={50}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="タイトルを入力"
          className="liquid-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
        />
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
          内容
        </label>
        <textarea
          rows={4}
          maxLength={1000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="持ち物・メモ・お店の感想など"
          className="liquid-input w-full px-3.5 py-2.5 rounded-2xl text-sm resize-none"
        />
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
          関連URL（任意）
        </label>
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://..."
          className="liquid-input w-full px-3.5 py-2 rounded-2xl text-xs"
        />
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-2xl text-xs font-medium text-[#5C7A8C] hover:bg-white/60 transition cursor-pointer"
        >
          キャンセル
        </button>
        <button
          type="submit"
          disabled={!title.trim() || submitting}
          className="liquid-btn-primary px-5 py-2 rounded-2xl text-xs font-medium cursor-pointer"
        >
          {submitting ? '保存中...' : submitLabel}
        </button>
      </div>
    </form>
  );
}

export function NotesPage({
  notes,
  expenseRecords,
  packingTemplates,
  myProfile,
  partnerProfile,
  onAdd,
  onUpdate,
  onTogglePin,
  onDelete,
  onAddExpense,
  onDeleteExpense,
  onSettleAllExpenses,
  onCreatePackingTemplate,
  onRenamePackingTemplate,
  onDeletePackingTemplate,
  onAddPackingItem,
  onTogglePackingItem,
  onDeletePackingItem,
  onResetPackingChecks,
}: NotesPageProps) {
  const [subTab, setSubTab] = useState<NotesSubTab>('notes');
  const [filter, setFilter] = useState<'all' | NoteTag>('all');
  const [queryText, setQueryText] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const visibleNotes = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return notes
      .filter((note) => {
        const tagOk = filter === 'all' || note.tag === filter;
        const textOk =
          !q ||
          note.title.toLowerCase().includes(q) ||
          note.body.toLowerCase().includes(q);
        return tagOk && textOk;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return Number(b.pinned) - Number(a.pinned);
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, filter, queryText]);

  return (
    <div className="space-y-4">
      {/* ノートタブ内 3機能切替 Segmented Control */}
      <div className="liquid-glass rounded-full p-1.5">
        <div className="liquid-segment p-1 rounded-full grid grid-cols-3 gap-0.5">
          <button
            type="button"
            onClick={() => setSubTab('notes')}
            className={`py-2 px-2 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              subTab === 'notes'
                ? 'liquid-segment-active'
                : 'text-[#5C7A8C] hover:text-[#1E3A4C]'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
            <span>ノート</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('expenses')}
            className={`py-2 px-2 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              subTab === 'expenses'
                ? 'liquid-segment-active'
                : 'text-[#5C7A8C] hover:text-[#1E3A4C]'
            }`}
          >
            <Wallet className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
            <span>立て替え</span>
            {expenseRecords.length > 0 && (
              <span className="text-[10px] text-[#5C7A8C] tabular-nums">
                {expenseRecords.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('packing')}
            className={`py-2 px-2 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              subTab === 'packing'
                ? 'liquid-segment-active'
                : 'text-[#5C7A8C] hover:text-[#1E3A4C]'
            }`}
          >
            <Luggage className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
            <span>持ち物</span>
          </button>
        </div>
      </div>

      {subTab === 'expenses' && (
        <ExpenseSplitSection
          records={expenseRecords}
          myProfile={myProfile}
          partnerProfile={partnerProfile}
          onAdd={onAddExpense}
          onDelete={onDeleteExpense}
          onSettleAll={onSettleAllExpenses}
        />
      )}

      {subTab === 'packing' && (
        <PackingListSection
          templates={packingTemplates}
          onCreateTemplate={onCreatePackingTemplate}
          onRenameTemplate={onRenamePackingTemplate}
          onDeleteTemplate={onDeletePackingTemplate}
          onAddItem={onAddPackingItem}
          onToggleItem={onTogglePackingItem}
          onDeleteItem={onDeletePackingItem}
          onResetChecks={onResetPackingChecks}
        />
      )}

      {subTab === 'notes' && (
      <section className="liquid-glass rounded-[28px] p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#4AA3C2]" strokeWidth={1.75} />
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
            ノート
          </h2>
          <span className="text-[11px] font-medium text-[#5C7A8C] tabular-nums">
            {notes.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setIsAdding((prev) => !prev);
          }}
          className="liquid-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-[#1E3A4C] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
          <span>{isAdding ? '閉じる' : '新規'}</span>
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
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="ノートを検索"
          className={`liquid-input w-full pl-9 py-2 rounded-2xl text-xs ${
            queryText ? 'pr-12' : 'pr-3.5'
          }`}
        />
        {queryText && (
          <GlassCloseButton
            size="sm"
            onClick={() => setQueryText('')}
            ariaLabel="検索をクリア"
            title="クリア"
            className="absolute right-1.5"
          />
        )}
      </div>

      {/* タグ絞り込み Segmented Control */}
      <div className="liquid-segment p-1 rounded-full flex gap-0.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition shrink-0 cursor-pointer ${
            filter === 'all'
              ? 'liquid-segment-active'
              : 'text-[#5C7A8C] hover:text-[#1E3A4C]'
          }`}
        >
          すべて
        </button>
        {NOTE_TAG_LIST.map((item) => {
          const active = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-2.5 py-1.5 rounded-full text-[11px] font-medium transition shrink-0 cursor-pointer ${
                active
                  ? 'liquid-segment-active'
                  : 'text-[#5C7A8C] hover:text-[#1E3A4C]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {isAdding && (
        <NoteForm
          initialValue={{
            title: '',
            body: '',
            tag: filter === 'all' ? 'trip' : filter,
            url: '',
          }}
          submitLabel="保存"
          onSubmit={async (input) => {
            await onAdd(input);
            setIsAdding(false);
          }}
          onCancel={() => setIsAdding(false)}
        />
      )}

      {visibleNotes.length === 0 && !isAdding ? (
        <p className="text-center text-xs text-[#7D99AA] py-8">
          ノートはまだありません
        </p>
      ) : (
        <div className="space-y-2.5">
          {visibleNotes.map((note) => {
            if (editingId === note.id) {
              return (
                <NoteForm
                  key={note.id}
                  initialValue={{
                    title: note.title,
                    body: note.body,
                    tag: note.tag,
                    url: note.url,
                  }}
                  submitLabel="更新"
                  onSubmit={async (input) => {
                    await onUpdate(note.id, input);
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                />
              );
            }

            const safeUrl = getSafeExternalUrl(note.url);

            return (
              <article
                key={note.id}
                className="liquid-surface rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#CFEBF8]/65 text-[#377B96] mb-1">
                      {NOTE_TAG_META[note.tag].label}
                    </span>
                    <h3 className="text-[14px] font-semibold text-[#1E3A4C] break-words">
                      {note.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onTogglePin(note.id)}
                      title={note.pinned ? 'ピン留め解除' : 'ピン留め'}
                      aria-label={note.pinned ? 'ピン留め解除' : 'ピン留め'}
                      className={`p-1.5 rounded-full transition cursor-pointer ${
                        note.pinned
                          ? 'text-[#4AA3C2] bg-[#CFEBF8]/50'
                          : 'text-[#8AA5B6] hover:text-[#1E3A4C] hover:bg-white/60'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAdding(false);
                        setEditingId(note.id);
                      }}
                      title="編集"
                      aria-label={`${note.title}を編集`}
                      className="p-1.5 rounded-full text-[#7D99AA] hover:text-[#1E3A4C] hover:bg-white/70 transition cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <GlassDeleteButton
                      size="sm"
                      onDelete={() => onDelete(note.id)}
                      ariaLabel={`${note.title}を削除`}
                    />
                  </div>
                </div>

                {note.body && (
                  <p className="text-[12.5px] text-[#3E5E72] leading-relaxed whitespace-pre-wrap break-words">
                    {note.body}
                  </p>
                )}

                {safeUrl && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/70 border border-white/85 text-[11px] font-medium text-[#4AA3C2] hover:bg-white transition"
                  >
                    <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                    <span>リンクを開く</span>
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
      )}
    </div>
  );
}
