import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Plus,
  RotateCcw,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  calculateExpenseSettlement,
  formatYen,
} from '../lib/expenseSplit';
import type {
  ExpenseRecord,
  ExpenseSplitMode,
  UserProfile,
} from '../types/board';
import type { ExpenseInput } from '../hooks/useFirestoreBoard';

type ExpenseSplitSectionProps = {
  records: ExpenseRecord[];
  myProfile: UserProfile;
  partnerProfile: UserProfile | null;
  onAdd: (input: ExpenseInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSettleAll: () => Promise<void>;
};

const FALLBACK_PARTNER_UID = '__partner__';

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

export function ExpenseSplitSection({
  records,
  myProfile,
  partnerProfile,
  onAdd,
  onDelete,
  onSettleAll,
}: ExpenseSplitSectionProps) {
  const myUid = myProfile.uid || '__me__';
  const partnerUid = partnerProfile?.uid || FALLBACK_PARTNER_UID;
  const myName = myProfile.displayName || '自分';
  const partnerName = partnerProfile?.displayName || 'パートナー';

  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [payerUid, setPayerUid] = useState(myUid);
  const [splitMode, setSplitMode] = useState<ExpenseSplitMode>('half');
  const [date, setDate] = useState(() => getTodayDateString());
  const [submitting, setSubmitting] = useState(false);

  const [confirmingSettle, setConfirmingSettle] = useState(false);
  const [settling, setSettling] = useState(false);

  const summary = useMemo(
    () => calculateExpenseSettlement(records, myUid),
    [records, myUid]
  );

  const handleOpenAdd = () => {
    setPayerUid(myUid);
    setDate(getTodayDateString());
    setIsAdding((prev) => !prev);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Math.round(Number(amountInput));
    if (!title.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0 || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      await onAdd({
        title,
        amount: numericAmount,
        payerUid,
        splitMode,
        date,
      });
      setTitle('');
      setAmountInput('');
      setSplitMode('half');
      setIsAdding(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSettle = async () => {
    if (settling) return;
    setSettling(true);
    try {
      await onSettleAll();
      setConfirmingSettle(false);
    } finally {
      setSettling(false);
    }
  };

  const resolvePayerName = (uid: string): string => {
    if (uid === myUid) return myName;
    return partnerName;
  };

  return (
    <section className="liquid-glass rounded-[28px] p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-[#4AA3C2]" strokeWidth={1.75} />
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
            立て替え精算
          </h2>
          <span className="text-[11px] font-medium text-[#5C7A8C] tabular-nums">
            {records.length}
          </span>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="liquid-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-[#1E3A4C] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
          <span>{isAdding ? '閉じる' : '記録'}</span>
        </button>
      </div>

      {/* 相殺精算サマリー */}
      <div className="liquid-surface rounded-3xl p-4 space-y-3">
        <div className="text-center space-y-1">
          {summary.direction === 'settled' ? (
            <>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#CFEBF8]/70 text-[#2B7894] text-[11px] font-medium">
                <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
                <span>精算済み</span>
              </span>
              <p className="text-[36px] font-light tracking-[-0.03em] text-[#1E3A4C] tabular-nums leading-tight pt-1">
                ¥0
              </p>
            </>
          ) : (
            <>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#CFEBF8]/65 text-[#1E3A4C] text-[11px] font-medium">
                <span>
                  {summary.direction === 'partner_owes_me'
                    ? partnerName
                    : myName}
                </span>
                <ArrowRight className="w-3 h-3 text-[#4AA3C2]" strokeWidth={1.75} />
                <span>
                  {summary.direction === 'partner_owes_me'
                    ? myName
                    : partnerName}
                </span>
              </div>
              <p className="text-[12px] text-[#5C7A8C] pt-0.5">
                {summary.direction === 'partner_owes_me'
                  ? `${myName} へ`
                  : `${partnerName} へ`}
              </p>
              <p className="text-[40px] font-light tracking-[-0.03em] text-[#1E3A4C] tabular-nums leading-none">
                {formatYen(summary.settlementAmount)}
              </p>
            </>
          )}
        </div>

        {/* 2人の立替合計 */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/70 text-center">
          <div className="rounded-xl bg-white/55 border border-white/80 py-2 px-2.5">
            <p className="text-[10.5px] text-[#5C7A8C] truncate">
              {myName} 立替
            </p>
            <p className="text-xs font-semibold text-[#1E3A4C] tabular-nums mt-0.5">
              {formatYen(summary.myPaidTotal)}
            </p>
          </div>
          <div className="rounded-xl bg-white/55 border border-white/80 py-2 px-2.5">
            <p className="text-[10.5px] text-[#5C7A8C] truncate">
              {partnerName} 立替
            </p>
            <p className="text-xs font-semibold text-[#1E3A4C] tabular-nums mt-0.5">
              {formatYen(summary.partnerPaidTotal)}
            </p>
          </div>
        </div>

        {/* 精算完了リセット（誤操作防止の2段階確認） */}
        {records.length > 0 && (
          <div className="pt-1">
            {!confirmingSettle ? (
              <button
                type="button"
                onClick={() => setConfirmingSettle(true)}
                className="w-full py-2 rounded-2xl bg-white/65 border border-white/85 text-xs font-medium text-[#476B80] hover:bg-white/90 hover:text-[#1E3A4C] transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
                <span>精算完了（すべてリセット）</span>
              </button>
            ) : (
              <div className="rounded-2xl bg-white/85 border border-[#4AA3C2]/35 p-3 space-y-2.5">
                <p className="text-[11.5px] text-[#1E3A4C] text-center leading-relaxed">
                  記録中の {records.length} 件をすべて消去して ¥0 に戻しますか？
                </p>
                <div className="flex gap-2 justify-center">
                  <button
                    type="button"
                    disabled={settling}
                    onClick={() => setConfirmingSettle(false)}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-[#5C7A8C] hover:bg-[#1E3A4C]/5 transition cursor-pointer"
                  >
                    キャンセル
                  </button>
                  <button
                    type="button"
                    disabled={settling}
                    onClick={() => void handleConfirmSettle()}
                    className="liquid-btn-primary px-4 py-1.5 rounded-xl text-xs font-medium cursor-pointer"
                  >
                    {settling ? '処理中...' : '精算完了にする'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 追加フォーム */}
      {isAdding && (
        <form
          onSubmit={handleSubmit}
          className="liquid-surface rounded-2xl p-4 space-y-3 overflow-hidden"
        >
          <div>
            <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
              項目名
            </label>
            <input
              type="text"
              required
              maxLength={40}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例：ランチ代、スーパー買い出し"
              className="liquid-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label className="block text-[11px] font-medium text-[#5C7A8C] mb-1">
                金額（円）
              </label>
              <input
                type="number"
                inputMode="numeric"
                required
                min={1}
                max={9999999}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="3000"
                className="liquid-input w-full min-w-0 px-3.5 py-2 rounded-2xl text-sm tabular-nums"
              />
            </div>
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
          </div>

          <div>
            <span className="block text-[11px] font-medium text-[#5C7A8C] mb-1.5">
              立て替えた人
            </span>
            <div className="liquid-segment p-1 rounded-full grid grid-cols-2 gap-0.5">
              <button
                type="button"
                onClick={() => setPayerUid(myUid)}
                className={`py-1.5 px-2 rounded-full text-xs font-medium transition truncate cursor-pointer ${
                  payerUid === myUid ? 'liquid-segment-active' : 'text-[#5C7A8C]'
                }`}
              >
                {myName}
              </button>
              <button
                type="button"
                onClick={() => setPayerUid(partnerUid)}
                className={`py-1.5 px-2 rounded-full text-xs font-medium transition truncate cursor-pointer ${
                  payerUid === partnerUid
                    ? 'liquid-segment-active'
                    : 'text-[#5C7A8C]'
                }`}
              >
                {partnerName}
              </button>
            </div>
          </div>

          <div>
            <span className="block text-[11px] font-medium text-[#5C7A8C] mb-1.5">
              割り勘比率
            </span>
            <div className="liquid-segment p-1 rounded-full grid grid-cols-2 gap-0.5">
              <button
                type="button"
                onClick={() => setSplitMode('half')}
                className={`py-1.5 px-2 rounded-full text-xs font-medium transition cursor-pointer ${
                  splitMode === 'half' ? 'liquid-segment-active' : 'text-[#5C7A8C]'
                }`}
              >
                半額（割り勘）
              </button>
              <button
                type="button"
                onClick={() => setSplitMode('full')}
                className={`py-1.5 px-2 rounded-full text-xs font-medium transition cursor-pointer ${
                  splitMode === 'full' ? 'liquid-segment-active' : 'text-[#5C7A8C]'
                }`}
              >
                全額相手負担
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-4 py-2 rounded-2xl text-xs font-medium text-[#5C7A8C] hover:bg-white/60 transition cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={!title.trim() || !amountInput || Number(amountInput) <= 0 || submitting}
              className="liquid-btn-primary px-5 py-2 rounded-2xl text-xs font-medium cursor-pointer"
            >
              {submitting ? '保存中...' : '追加'}
            </button>
          </div>
        </form>
      )}

      {/* 履歴一覧 */}
      {records.length === 0 && !isAdding ? (
        <p className="text-center text-xs text-[#7D99AA] py-6">
          未精算の立て替えはまだありません
        </p>
      ) : (
        <ul className="space-y-2">
          {records.map((rec) => (
            <li
              key={rec.id}
              className="liquid-surface rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2.5"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-[13px] font-medium text-[#1E3A4C] truncate">
                  {rec.title}
                </p>
                <div className="flex items-center gap-1.5 flex-wrap text-[10.5px] text-[#5C7A8C]">
                  {rec.date && (
                    <span className="tabular-nums">{formatDotDate(rec.date)}</span>
                  )}
                  <span>·</span>
                  <span className="truncate max-w-[100px]">
                    {resolvePayerName(rec.payerUid)} 立替
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#CFEBF8]/65 text-[#2B7894] text-[10px] font-medium">
                    {rec.splitMode === 'full' ? '全額' : '半額'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[13.5px] font-semibold text-[#1E3A4C] tabular-nums">
                  {formatYen(rec.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => void onDelete(rec.id)}
                  title="削除"
                  aria-label={`${rec.title}を削除`}
                  className="p-1.5 rounded-lg text-[#7D99AA] hover:text-rose-600 hover:bg-rose-50/70 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
