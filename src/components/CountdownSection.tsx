import { useState, type FormEvent } from 'react';
import { Calendar, MessageCircle, Pencil } from 'lucide-react';
import type { AppConfig } from '../types/board';

type CountdownSectionProps = {
  config: AppConfig;
  onSave: (next: Omit<AppConfig, 'updatedAt'>) => void;
};

function parseLocalDate(dateStr: string): Date | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  return new Date(year, month - 1, day);
}

function getDaysDiff(targetDateStr: string): number | null {
  const target = parseLocalDate(targetDateStr);
  if (!target) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

function formatJapaneseDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  if (!date) return dateStr;
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

export function CountdownSection({ config, onSave }: CountdownSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [titleInput, setTitleInput] = useState(config.targetTitle);
  const [dateInput, setDateInput] = useState(config.targetDate);
  const [memoInput, setMemoInput] = useState(config.memo);

  const diffDays = getDaysDiff(config.targetDate);

  const openEdit = () => {
    setTitleInput(config.targetTitle);
    setDateInput(config.targetDate);
    setMemoInput(config.memo);
    setIsEditing(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      targetTitle: titleInput,
      targetDate: dateInput,
      memo: memoInput,
    });
    setIsEditing(false);
  };

  return (
    <section className="ice-card rounded-[28px] p-5 relative overflow-hidden">
      <div className="absolute -top-8 -right-8 w-28 h-28 rounded-full bg-[#E3F4FC] opacity-70 pointer-events-none" />
      <div className="relative">
        <div className="flex items-center justify-between mb-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF6FF] text-[#4C87B0] text-xs font-bold">
            <Calendar className="w-3.5 h-3.5 text-[#5AA8D4]" />
            <span>{config.targetTitle}</span>
          </span>
          {!isEditing && (
            <button
              type="button"
              onClick={openEdit}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#6B8AA6] hover:text-[#2C4966] px-2.5 py-1 rounded-full hover:bg-[#F0F8FF] transition cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>編集</span>
            </button>
          )}
        </div>

        {!isEditing ? (
          <div className="text-center py-2">
            {diffDays !== null && diffDays > 0 && (
              <div className="flex items-baseline justify-center gap-2">
                <span className="text-sm font-bold text-[#6B8AA6]">あと</span>
                <span className="text-6xl font-extrabold text-[#2C4966] tracking-tight tabular-nums leading-none">
                  {diffDays}
                </span>
                <span className="text-base font-bold text-[#6B8AA6]">日</span>
              </div>
            )}
            {diffDays === 0 && (
              <div className="flex flex-col items-center gap-1">
                <span className="inline-block px-3 py-0.5 rounded-full bg-[#7CC9E8] text-white text-xs font-bold">
                  ✨ とうじつ！
                </span>
                <div className="flex items-baseline justify-center gap-2">
                  <span className="text-sm font-bold text-[#6B8AA6]">あと</span>
                  <span className="text-6xl font-extrabold text-[#2C4966] tracking-tight tabular-nums leading-none">
                    0
                  </span>
                  <span className="text-base font-bold text-[#6B8AA6]">日</span>
                </div>
              </div>
            )}
            {diffDays !== null && diffDays < 0 && (
              <div className="flex items-baseline justify-center gap-2">
                <span className="text-sm font-bold text-[#6B8AA6]">予定日から</span>
                <span className="text-5xl font-extrabold text-[#2C4966] tracking-tight tabular-nums leading-none">
                  {Math.abs(diffDays)}
                </span>
                <span className="text-base font-bold text-[#6B8AA6]">日経過</span>
              </div>
            )}

            <p className="text-xs font-medium text-[#6B8AA6] mt-2">
              {formatJapaneseDate(config.targetDate)}
            </p>

            {config.memo && (
              <div className="mt-4 bg-[#F2FAFF] border border-[#DCEFF9] rounded-2xl px-4 py-3 text-left flex items-start gap-2.5">
                <MessageCircle className="w-4 h-4 text-[#7CC9E8] shrink-0 mt-0.5" />
                <p className="text-sm font-medium text-[#2C4966] leading-relaxed whitespace-pre-wrap break-words">
                  {config.memo}
                </p>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 pt-1">
            <div>
              <label
                htmlFor="countdown-title"
                className="block text-[11px] font-bold text-[#6B8AA6] mb-1"
              >
                タイトル
              </label>
              <input
                id="countdown-title"
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="次のデート"
                className="w-full px-3.5 py-2 rounded-2xl border border-[#CBEAF8] bg-[#F8FCFF] text-sm font-medium text-[#2C4966] focus:outline-none focus:ring-2 focus:ring-[#7CC9E8]"
              />
            </div>
            <div>
              <label
                htmlFor="countdown-date"
                className="block text-[11px] font-bold text-[#6B8AA6] mb-1"
              >
                日付
              </label>
              <input
                id="countdown-date"
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-2xl border border-[#CBEAF8] bg-[#F8FCFF] text-sm font-medium text-[#2C4966] focus:outline-none focus:ring-2 focus:ring-[#7CC9E8]"
              />
            </div>
            <div>
              <label
                htmlFor="countdown-memo"
                className="block text-[11px] font-bold text-[#6B8AA6] mb-1"
              >
                ひとことメモ
              </label>
              <textarea
                id="countdown-memo"
                rows={2}
                value={memoInput}
                onChange={(e) => setMemoInput(e.target.value)}
                placeholder="楽しみなことやメモを書こう"
                className="w-full px-3.5 py-2 rounded-2xl border border-[#CBEAF8] bg-[#F8FCFF] text-sm font-medium text-[#2C4966] focus:outline-none focus:ring-2 focus:ring-[#7CC9E8] resize-none"
              />
            </div>
            <div className="flex gap-2 justify-end pt-1">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 rounded-2xl text-xs font-bold text-[#6B8AA6] hover:bg-[#F0F8FF] transition cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="ice-btn px-5 py-2 rounded-2xl text-xs font-bold cursor-pointer"
              >
                保存する
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
