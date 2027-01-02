import { useMemo, useState, type FormEvent } from 'react';
import { Heart, Pencil } from 'lucide-react';
import type { AnniversaryConfig } from '../types/board';

type AnniversaryCardProps = {
  anniversary: AnniversaryConfig | null;
  onSave: (date: string, label: string) => Promise<void>;
};

function parseLocalDate(dateStr: string): Date | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatJaDate(date: Date): string {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function calculateYearsMonths(start: Date, today: Date): string {
  let years = today.getFullYear() - start.getFullYear();
  let months = today.getMonth() - start.getMonth();
  if (today.getDate() < start.getDate()) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years <= 0 && months <= 0) return '1ヶ月未満';
  if (years <= 0) return `${months}ヶ月`;
  if (months === 0) return `${years}年`;
  return `${years}年${months}ヶ月`;
}

type Milestone = {
  title: string;
  date: Date;
  daysLeft: number;
};

function getNextMilestones(start: Date, today: Date): Milestone[] {
  const diffDays = Math.round(
    (today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays < 0) return [];

  const currentDayCount = diffDays + 1;
  const candidates: Milestone[] = [];

  // 次の100日区切りマイルストーン（100, 200, ..., 1000, 1500, 2000...）
  const nextHundred =
    currentDayCount < 1000
      ? Math.ceil((currentDayCount + 1) / 100) * 100
      : Math.ceil((currentDayCount + 1) / 500) * 500;
  const hundredDate = new Date(start);
  hundredDate.setDate(start.getDate() + (nextHundred - 1));
  const hundredLeft = Math.round(
    (hundredDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (hundredLeft > 0) {
    candidates.push({
      title: `${nextHundred}日記念`,
      date: hundredDate,
      daysLeft: hundredLeft,
    });
  }

  // 次の周年マイルストーン
  let nextYear = today.getFullYear() - start.getFullYear();
  if (nextYear < 1) nextYear = 1;
  let annivDate = new Date(
    start.getFullYear() + nextYear,
    start.getMonth(),
    start.getDate()
  );
  if (annivDate.getTime() <= today.getTime()) {
    nextYear += 1;
    annivDate = new Date(
      start.getFullYear() + nextYear,
      start.getMonth(),
      start.getDate()
    );
  }
  const yearLeft = Math.round(
    (annivDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  candidates.push({
    title: `${nextYear}周年`,
    date: annivDate,
    daysLeft: yearLeft,
  });

  return candidates.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 2);
}

export function AnniversaryCard({ anniversary, onSave }: AnniversaryCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [dateInput, setDateInput] = useState(
    anniversary?.date ?? getTodayDateString()
  );
  const [labelInput, setLabelInput] = useState(anniversary?.label ?? '記念日');
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => {
    if (!anniversary?.date) return null;
    const start = parseLocalDate(anniversary.date);
    if (!start) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round(
      (today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
    );
    return {
      start,
      diffDays,
      dayNumber: diffDays + 1,
      yearsMonths: diffDays >= 0 ? calculateYearsMonths(start, today) : null,
      milestones: getNextMilestones(start, today),
    };
  }, [anniversary]);

  const openEdit = () => {
    setDateInput(anniversary?.date ?? getTodayDateString());
    setLabelInput(anniversary?.label ?? '記念日');
    setIsEditing(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dateInput || saving) return;
    setSaving(true);
    try {
      await onSave(dateInput, labelInput);
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="liquid-glass rounded-[28px] p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Heart className="w-4 h-4 text-[#4AA3C2]" strokeWidth={1.75} />
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
            {anniversary?.label || '記念日'}
          </h2>
        </div>
        {!isEditing && (
          <button
            type="button"
            onClick={openEdit}
            className="liquid-pill px-2.5 py-1 rounded-full text-[11px] font-medium text-[#5C7A8C] hover:text-[#1E3A4C] inline-flex items-center gap-1 cursor-pointer"
          >
            <Pencil className="w-3 h-3" strokeWidth={1.75} />
            <span>{anniversary ? '編集' : '設定'}</span>
          </button>
        )}
      </div>

      {isEditing ? (
        <form
          onSubmit={handleSubmit}
          className="liquid-surface rounded-2xl p-4 space-y-3"
        >
          <div>
            <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
              ラベル
            </label>
            <input
              type="text"
              maxLength={24}
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              placeholder="記念日"
              className="liquid-input w-full px-3.5 py-2 rounded-2xl text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
              開始日
            </label>
            <input
              type="date"
              required
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="liquid-input w-full px-3.5 py-2 rounded-2xl text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 rounded-2xl text-xs font-medium text-[#5C7A8C] hover:bg-white/60 transition cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={!dateInput || saving}
              className="liquid-btn-primary px-5 py-2 rounded-2xl text-xs font-medium cursor-pointer"
            >
              {saving ? '保存中...' : '保存'}
            </button>
          </div>
        </form>
      ) : !stats ? (
        <div className="liquid-surface rounded-3xl p-5 text-center space-y-3">
          <p className="text-xs text-[#5C7A8C]">
            記念日を設定すると、経過日数と次のマイルストーンを自動で表示します
          </p>
          <button
            type="button"
            onClick={openEdit}
            className="liquid-btn-primary px-4 py-2 rounded-full text-xs font-medium cursor-pointer"
          >
            記念日を設定
          </button>
        </div>
      ) : (
        <>
          <div className="liquid-surface rounded-3xl p-4 text-center">
            <p className="text-[11px] text-[#5C7A8C] tabular-nums">
              {formatJaDate(stats.start)} から
            </p>
            {stats.diffDays >= 0 ? (
              <>
                <div className="flex items-baseline justify-center gap-1.5 mt-1.5">
                  <span className="text-[56px] font-light tracking-[-0.04em] text-[#1E3A4C] tabular-nums leading-none">
                    {stats.dayNumber}
                  </span>
                  <span className="text-sm font-medium text-[#5C7A8C]">
                    日目
                  </span>
                </div>
                {stats.yearsMonths && (
                  <p className="text-xs font-medium text-[#4AA3C2] mt-1.5">
                    {stats.yearsMonths}
                  </p>
                )}
              </>
            ) : (
              <div className="flex items-baseline justify-center gap-1.5 mt-1.5">
                <span className="text-xs font-medium text-[#5C7A8C]">あと</span>
                <span className="text-[56px] font-light tracking-[-0.04em] text-[#1E3A4C] tabular-nums leading-none">
                  {Math.abs(stats.diffDays)}
                </span>
                <span className="text-sm font-medium text-[#5C7A8C]">日</span>
              </div>
            )}
          </div>

          {stats.milestones.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {stats.milestones.map((m) => (
                <div key={m.title} className="liquid-surface rounded-2xl p-3">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-medium text-[#5C7A8C] truncate">
                      {m.title}
                    </span>
                    <span className="text-[11px] font-medium text-[#4AA3C2] tabular-nums shrink-0">
                      あと {m.daysLeft}日
                    </span>
                  </div>
                  <p className="text-[11px] text-[#7D99AA] mt-1 tabular-nums">
                    {formatJaDate(m.date)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
