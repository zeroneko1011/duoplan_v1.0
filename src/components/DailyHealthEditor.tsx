import { useEffect, useState, type FormEvent } from 'react';
import { Activity, HeartHandshake, X } from 'lucide-react';
import {
  CARE_REQUEST_LIST,
  HEALTH_SYMPTOM_LIST,
  PERIOD_CONDITION_LIST,
  type CareRequestTag,
  type DailyHealthLog,
  type HealthSymptom,
  type PeriodCondition,
} from '../types/board';
import type { DailyHealthLogInput } from '../hooks/useFirestoreBoard';

type DailyHealthEditorProps = {
  dateStr: string;
  heading?: string;
  initialLog?: DailyHealthLog | null;
  onSave: (dateStr: string, input: DailyHealthLogInput) => Promise<void>;
  onClose?: () => void;
};

export function DailyHealthEditor({
  dateStr,
  heading = '体調・症状を記録',
  initialLog,
  onSave,
  onClose,
}: DailyHealthEditorProps) {
  const [condition, setCondition] = useState<PeriodCondition | undefined>(
    initialLog?.condition
  );
  const [symptoms, setSymptoms] = useState<HealthSymptom[]>(
    initialLog?.symptoms ?? []
  );
  const [careRequest, setCareRequest] = useState<CareRequestTag | ''>(
    initialLog?.careRequest ?? ''
  );
  const [note, setNote] = useState(initialLog?.note ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCondition(initialLog?.condition);
    setSymptoms(initialLog?.symptoms ?? []);
    setCareRequest(initialLog?.careRequest ?? '');
    setNote(initialLog?.note ?? '');
  }, [dateStr, initialLog]);

  const toggleSymptom = (id: HealthSymptom) => {
    setSymptoms((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const hasExisting = Boolean(
    initialLog &&
      (initialLog.condition ||
        initialLog.symptoms.length > 0 ||
        initialLog.careRequest ||
        initialLog.note)
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSave(dateStr, {
        condition,
        symptoms,
        careRequest,
        note,
      });
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave(dateStr, {
        condition: undefined,
        symptoms: [],
        careRequest: '',
        note: '',
      });
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="liquid-surface-rose rounded-2xl p-3.5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#1E3A4C]">
          <Activity className="w-3.5 h-3.5 text-[#D47292]" strokeWidth={1.75} />
          <span>{heading}</span>
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="p-1 rounded-full text-[#9E6E7F] hover:text-[#1E3A4C] hover:bg-white/60 transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* 体調4段階（再タップで解除可） */}
      <div>
        <span className="block text-[10.5px] font-medium text-[#8F5368] mb-1.5">
          体調
        </span>
        <div className="liquid-segment p-1 rounded-full grid grid-cols-4 gap-0.5">
          {PERIOD_CONDITION_LIST.map((cond) => {
            const active = condition === cond.id;
            return (
              <button
                key={cond.id}
                type="button"
                onClick={() =>
                  setCondition((prev) => (prev === cond.id ? undefined : cond.id))
                }
                className={`py-1.5 rounded-full text-[11px] font-medium transition cursor-pointer ${
                  active
                    ? 'liquid-segment-active text-[#9E4463]'
                    : 'text-[#8F5368]'
                }`}
              >
                {cond.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 症状タグ（複数選択） */}
      <div>
        <span className="block text-[10.5px] font-medium text-[#8F5368] mb-1.5">
          気になる症状（複数選択可）
        </span>
        <div className="flex flex-wrap gap-1.5">
          {HEALTH_SYMPTOM_LIST.map((sym) => {
            const active = symptoms.includes(sym.id);
            return (
              <button
                key={sym.id}
                type="button"
                onClick={() => toggleSymptom(sym.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[#D47292] text-white shadow-xs'
                    : 'bg-white/75 text-[#8F5368] border border-white/90 hover:bg-white'
                }`}
              >
                {sym.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* パートナーへのさりげない希望（任意・単一選択） */}
      <div>
        <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#8F5368] mb-1.5">
          <HeartHandshake
            className="w-3 h-3 text-[#D47292]"
            strokeWidth={1.75}
          />
          <span>パートナーへそっと伝える（任意）</span>
        </span>
        <div className="flex flex-wrap gap-1.5">
          {CARE_REQUEST_LIST.map((req) => {
            const active = careRequest === req.id;
            return (
              <button
                key={req.id}
                type="button"
                onClick={() =>
                  setCareRequest((prev) => (prev === req.id ? '' : req.id))
                }
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[#F7DDE6] text-[#9E4463] ring-1 ring-[#D47292]/50'
                    : 'bg-white/70 text-[#8F5368] border border-white/85 hover:bg-white'
                }`}
              >
                {req.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ひとことメモ */}
      <input
        type="text"
        maxLength={60}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="ひとことメモ（任意・60文字まで）"
        className="liquid-input-rose w-full px-3 py-2 rounded-xl text-xs"
      />

      <div className="flex items-center justify-between gap-2 pt-0.5">
        {hasExisting ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleClear()}
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-[#9E6E7F] hover:text-rose-600 hover:bg-rose-50/70 transition cursor-pointer"
          >
            記録を消す
          </button>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-1.5">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl text-xs font-medium text-[#8F5368] hover:bg-white/60 transition cursor-pointer"
            >
              キャンセル
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="liquid-btn-rose px-4 py-1.5 rounded-xl text-xs font-medium cursor-pointer"
          >
            {saving ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
    </form>
  );
}
