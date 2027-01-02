import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BookOpen,
  ImagePlus,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { resizePhotoToDataUrl } from '../lib/imageResize';
import type { MemoryEntry } from '../types/board';
import type { MemoryInput } from '../hooks/useFirestoreBoard';

type MemoriesPageProps = {
  memories: MemoryEntry[];
  onAdd: (input: MemoryInput) => Promise<void>;
  onUpdate: (id: string, input: MemoryInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDotDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[0]}.${parts[1]}.${parts[2]}`;
}

type MemoryFormProps = {
  initialValue: MemoryInput;
  submitLabel: string;
  onSubmit: (input: MemoryInput) => Promise<void>;
  onCancel: () => void;
};

function MemoryForm({
  initialValue,
  submitLabel,
  onSubmit,
  onCancel,
}: MemoryFormProps) {
  const [title, setTitle] = useState(initialValue.title);
  const [date, setDate] = useState(initialValue.date);
  const [place, setPlace] = useState(initialValue.place);
  const [note, setNote] = useState(initialValue.note);
  const [photoDataUrl, setPhotoDataUrl] = useState(initialValue.photoDataUrl);
  const [resizing, setResizing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError(null);
    setResizing(true);
    try {
      const resized = await resizePhotoToDataUrl(file, 720, 0.76);
      setPhotoDataUrl(resized);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : '写真の読み込みに失敗しました。'
      );
    } finally {
      setResizing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date || submitting || resizing) return;
    setSubmitting(true);
    try {
      await onSubmit({ title, date, place, note, photoDataUrl });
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
        <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
          タイトル
        </label>
        <input
          type="text"
          required
          maxLength={40}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="タイトルを入力"
          className="liquid-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="min-w-0">
          <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
            日付
          </label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="liquid-input w-full max-w-full min-w-0 px-3 py-2 rounded-2xl text-xs"
          />
        </div>
        <div className="min-w-0">
          <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
            場所（任意）
          </label>
          <input
            type="text"
            maxLength={30}
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="場所を入力"
            className="liquid-input w-full min-w-0 px-3 py-2 rounded-2xl text-xs"
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
          メモ（任意）
        </label>
        <textarea
          rows={3}
          maxLength={400}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="感想や思い出を残す"
          className="liquid-input w-full px-3.5 py-2.5 rounded-2xl text-sm resize-none"
        />
      </div>

      {/* 写真アップロード */}
      <div className="space-y-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        {photoDataUrl ? (
          <div className="relative rounded-2xl overflow-hidden border border-white/80">
            <img
              src={photoDataUrl}
              alt="プレビュー"
              className="w-full max-h-48 object-cover"
            />
            <button
              type="button"
              onClick={() => setPhotoDataUrl('')}
              aria-label="写真を外す"
              className="absolute top-2 right-2 p-1.5 rounded-full bg-[#1E3A4C]/65 text-white hover:bg-[#1E3A4C]/85 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={resizing}
            className="liquid-pill inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-medium text-[#1E3A4C] cursor-pointer"
          >
            <ImagePlus
              className="w-3.5 h-3.5 text-[#4AA3C2]"
              strokeWidth={1.75}
            />
            <span>{resizing ? '写真を圧縮中...' : '写真を追加（1枚）'}</span>
          </button>
        )}
        {photoError && (
          <p className="text-[11px] font-medium text-rose-700">{photoError}</p>
        )}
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
          disabled={!title.trim() || !date || submitting || resizing}
          className="liquid-btn-primary px-5 py-2 rounded-2xl text-xs font-medium cursor-pointer"
        >
          {submitting ? '保存中...' : submitLabel}
        </button>
      </div>
    </form>
  );
}

export function MemoriesPage({
  memories,
  onAdd,
  onUpdate,
  onDelete,
}: MemoriesPageProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [lightboxEntry, setLightboxEntry] = useState<MemoryEntry | null>(null);

  return (
    <div className="space-y-5">
      <section className="liquid-glass rounded-[28px] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#4AA3C2]" strokeWidth={1.75} />
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
              記録
            </h2>
            <span className="text-[11px] font-medium text-[#5C7A8C] tabular-nums">
              {memories.length}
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
            <span>{isAdding ? '閉じる' : '記録する'}</span>
          </button>
        </div>

        {isAdding && (
          <MemoryForm
            initialValue={{
              title: '',
              date: getTodayDateString(),
              place: '',
              note: '',
              photoDataUrl: '',
            }}
            submitLabel="保存"
            onSubmit={async (input) => {
              await onAdd(input);
              setIsAdding(false);
            }}
            onCancel={() => setIsAdding(false)}
          />
        )}

        {memories.length === 0 && !isAdding ? (
          <p className="text-center text-xs text-[#7D99AA] py-8">
            記録はまだありません
          </p>
        ) : (
          <div className="space-y-3.5">
            {memories.map((entry) => {
              if (editingId === entry.id) {
                return (
                  <MemoryForm
                    key={entry.id}
                    initialValue={{
                      title: entry.title,
                      date: entry.date,
                      place: entry.place,
                      note: entry.note,
                      photoDataUrl: entry.photoDataUrl,
                    }}
                    submitLabel="更新"
                    onSubmit={async (input) => {
                      await onUpdate(entry.id, input);
                      setEditingId(null);
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                );
              }

              return (
                <article
                  key={entry.id}
                  className="liquid-surface rounded-3xl overflow-hidden"
                >
                  {entry.photoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setLightboxEntry(entry)}
                      className="w-full block relative cursor-pointer group"
                    >
                      <img
                        src={entry.photoDataUrl}
                        alt={entry.title}
                        className="w-full max-h-60 object-cover transition duration-300 group-hover:scale-[1.01]"
                      />
                      <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/80 backdrop-blur-md text-[10.5px] font-medium text-[#1E3A4C] tabular-nums">
                        {formatDotDate(entry.date)}
                      </span>
                    </button>
                  )}

                  <div className="p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {!entry.photoDataUrl && (
                          <p className="text-[11px] font-medium text-[#5C7A8C] tabular-nums mb-0.5">
                            {formatDotDate(entry.date)}
                          </p>
                        )}
                        <h3 className="text-[14.5px] font-semibold text-[#1E3A4C] break-words">
                          {entry.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAdding(false);
                            setEditingId(entry.id);
                          }}
                          title="編集"
                          aria-label={`${entry.title}を編集`}
                          className="p-1.5 rounded-full text-[#7D99AA] hover:text-[#1E3A4C] hover:bg-white/70 transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDelete(entry.id)}
                          title="削除"
                          aria-label={`${entry.title}を削除`}
                          className="p-1.5 rounded-full text-[#7D99AA] hover:text-rose-600 hover:bg-rose-50/70 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>

                    {entry.place && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4AA3C2]">
                        <MapPin className="w-3 h-3" strokeWidth={1.75} />
                        <span>{entry.place}</span>
                      </p>
                    )}

                    {entry.note && (
                      <p className="text-[13px] text-[#3E5E72] leading-relaxed whitespace-pre-wrap break-words pt-0.5">
                        {entry.note}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 写真拡大モーダル */}
      {lightboxEntry && (
        <div
          onClick={() => setLightboxEntry(null)}
          className="fixed inset-0 z-50 bg-[#1E3A4C]/55 backdrop-blur-xl flex items-center justify-center p-5"
        >
          <div
            className="liquid-glass rounded-3xl p-3.5 max-w-sm w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxEntry.photoDataUrl}
              alt={lightboxEntry.title}
              className="w-full max-h-[65dvh] object-contain rounded-2xl bg-white/40"
            />
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1E3A4C] truncate">
                  {lightboxEntry.title}
                </p>
                <p className="text-[11px] text-[#5C7A8C] tabular-nums">
                  {formatDotDate(lightboxEntry.date)}
                  {lightboxEntry.place ? ` · ${lightboxEntry.place}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxEntry(null)}
                aria-label="閉じる"
                className="liquid-pill p-2 rounded-full text-[#1E3A4C] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
