import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Clock,
  Droplets,
  Pencil,
  Pill,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import {
  PERIOD_CONDITION_LIST,
  PERIOD_CONDITION_META,
  PILL_TYPE_OPTIONS,
  type PeriodCondition,
  type PeriodRecord,
  type PillTrackerData,
  type PillType,
} from '../types/board';
import type {
  PeriodRecordInput,
  PillConfigInput,
} from '../hooks/useFirestoreBoard';
import {
  formatShortJaDate,
  getNextPeriodSummary,
  getSheetStatus,
  getTodayDateString,
} from '../lib/pillCalc';

type PillPeriodSectionProps = {
  tracker: PillTrackerData;
  onSaveConfig: (input: PillConfigInput) => Promise<void>;
  onTogglePillLog: (dateStr: string) => Promise<void>;
  onSavePeriodRecord: (
    input: PeriodRecordInput,
    editId?: string
  ) => Promise<void>;
  onDeletePeriodRecord: (id: string) => Promise<void>;
};

function formatDotDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[0]}.${parts[1]}.${parts[2]}`;
}

export function PillPeriodSection({
  tracker,
  onSaveConfig,
  onTogglePillLog,
  onSavePeriodRecord,
  onDeletePeriodRecord,
}: PillPeriodSectionProps) {
  const todayStr = getTodayDateString();
  const [showSettings, setShowSettings] = useState(false);

  // 設定フォーム状態
  const [pillType, setPillType] = useState<PillType>(
    tracker.config?.pillType ?? '28_21_7'
  );
  const [sheetStartDate, setSheetStartDate] = useState(
    tracker.config?.sheetStartDate ?? todayStr
  );
  const [activeDays, setActiveDays] = useState(
    tracker.config?.activeDays ?? 21
  );
  const [breakDays, setBreakDays] = useState(tracker.config?.breakDays ?? 7);
  const [isPlacebo, setIsPlacebo] = useState(tracker.config?.isPlacebo ?? true);
  const [periodOffsetDays, setPeriodOffsetDays] = useState(
    tracker.config?.periodOffsetDays ?? 2
  );
  const [periodDurationDays, setPeriodDurationDays] = useState(
    tracker.config?.periodDurationDays ?? 5
  );
  const [savingConfig, setSavingConfig] = useState(false);

  // 生理記録フォーム状態
  const [showPeriodForm, setShowPeriodForm] = useState(false);
  const [editingPeriodId, setEditingPeriodId] = useState<string | null>(null);
  const [pStartDate, setPStartDate] = useState(todayStr);
  const [pEndDate, setPEndDate] = useState('');
  const [pCondition, setPCondition] = useState<PeriodCondition>('normal');
  const [pNote, setPNote] = useState('');
  const [savingPeriod, setSavingPeriod] = useState(false);

  const [togglingDate, setTogglingDate] = useState<string | null>(null);

  const sheetStatus = useMemo(
    () => getSheetStatus(tracker, todayStr),
    [tracker, todayStr]
  );
  const periodSummary = useMemo(
    () => getNextPeriodSummary(tracker, todayStr),
    [tracker, todayStr]
  );

  const openSettings = () => {
    const c = tracker.config;
    setPillType(c?.pillType ?? '28_21_7');
    setSheetStartDate(c?.sheetStartDate ?? todayStr);
    setActiveDays(c?.activeDays ?? 21);
    setBreakDays(c?.breakDays ?? 7);
    setIsPlacebo(c?.isPlacebo ?? true);
    setPeriodOffsetDays(c?.periodOffsetDays ?? 2);
    setPeriodDurationDays(c?.periodDurationDays ?? 5);
    setShowSettings(true);
  };

  const handleSelectPillType = (nextType: PillType) => {
    setPillType(nextType);
    const preset = PILL_TYPE_OPTIONS.find((o) => o.id === nextType);
    if (preset && nextType !== 'custom') {
      setActiveDays(preset.activeDays);
      setBreakDays(preset.breakDays);
      setIsPlacebo(preset.isPlacebo);
    }
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!sheetStartDate || savingConfig) return;
    setSavingConfig(true);
    try {
      await onSaveConfig({
        pillType,
        sheetStartDate,
        activeDays: Math.max(1, Math.min(84, Number(activeDays) || 21)),
        breakDays: Math.max(0, Math.min(14, Number(breakDays) || 0)),
        isPlacebo,
        periodOffsetDays: Math.max(
          0,
          Math.min(7, Number(periodOffsetDays) || 0)
        ),
        periodDurationDays: Math.max(
          1,
          Math.min(12, Number(periodDurationDays) || 5)
        ),
      });
      setShowSettings(false);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleDate = async (dateStr: string) => {
    if (togglingDate) return;
    setTogglingDate(dateStr);
    try {
      await onTogglePillLog(dateStr);
    } finally {
      setTogglingDate(null);
    }
  };

  const openAddPeriod = () => {
    setEditingPeriodId(null);
    setPStartDate(todayStr);
    setPEndDate('');
    setPCondition('normal');
    setPNote('');
    setShowPeriodForm((prev) => !prev);
  };

  const openEditPeriod = (rec: PeriodRecord) => {
    setEditingPeriodId(rec.id);
    setPStartDate(rec.startDate);
    setPEndDate(rec.endDate);
    setPCondition(rec.condition);
    setPNote(rec.note);
    setShowPeriodForm(true);
  };

  const handleSavePeriod = async (e: FormEvent) => {
    e.preventDefault();
    if (!pStartDate || savingPeriod) return;
    setSavingPeriod(true);
    try {
      await onSavePeriodRecord(
        {
          startDate: pStartDate,
          endDate: pEndDate,
          condition: pCondition,
          note: pNote,
        },
        editingPeriodId ?? undefined
      );
      setShowPeriodForm(false);
      setEditingPeriodId(null);
    } finally {
      setSavingPeriod(false);
    }
  };

  return (
    <section className="liquid-glass-rose rounded-[28px] p-5 space-y-4">
      {/* ヘッダー */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Pill className="w-4 h-4 text-[#D47292]" strokeWidth={1.75} />
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
            ピル・生理管理
          </h2>
        </div>

        <button
          type="button"
          onClick={() => (showSettings ? setShowSettings(false) : openSettings())}
          className="liquid-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-[#9E4463] cursor-pointer"
        >
          <Settings2 className="w-3.5 h-3.5 text-[#D47292]" strokeWidth={1.75} />
          <span>{showSettings ? '閉じる' : '設定'}</span>
        </button>
      </div>

      {/* ピル設定フォーム */}
      {showSettings && (
        <form
          onSubmit={handleSaveConfig}
          className="liquid-surface-rose rounded-2xl p-4 space-y-3.5 overflow-hidden"
        >
          <div>
            <span className="block text-[11px] font-medium text-[#8F5368] mb-1.5">
              ピルのタイプ
            </span>
            <div className="liquid-segment p-1 rounded-full grid grid-cols-4 gap-0.5">
              {PILL_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectPillType(opt.id)}
                  className={`py-1.5 px-1 rounded-full text-[10.5px] font-medium transition truncate cursor-pointer ${
                    pillType === opt.id
                      ? 'liquid-segment-active text-[#9E4463]'
                      : 'text-[#8F5368]'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0">
            <label className="block text-[11px] font-medium text-[#8F5368] mb-1">
              シート開始日（1錠目を飲んだ日）
            </label>
            <input
              type="date"
              required
              value={sheetStartDate}
              onChange={(e) => setSheetStartDate(e.target.value)}
              className="liquid-input-rose w-full max-w-full min-w-0 px-3.5 py-2 rounded-2xl text-sm"
            />
          </div>

          {pillType === 'custom' && (
            <div className="grid grid-cols-3 gap-2">
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                  実薬（日）
                </label>
                <input
                  type="number"
                  min={1}
                  max={84}
                  value={activeDays}
                  onChange={(e) => setActiveDays(Number(e.target.value))}
                  className="liquid-input-rose w-full min-w-0 px-3 py-2 rounded-xl text-xs tabular-nums"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                  休薬/偽薬
                </label>
                <input
                  type="number"
                  min={0}
                  max={14}
                  value={breakDays}
                  onChange={(e) => setBreakDays(Number(e.target.value))}
                  className="liquid-input-rose w-full min-w-0 px-3 py-2 rounded-xl text-xs tabular-nums"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                  休薬中
                </label>
                <button
                  type="button"
                  onClick={() => setIsPlacebo((prev) => !prev)}
                  className="liquid-input-rose w-full min-w-0 px-2 py-2 rounded-xl text-xs font-medium cursor-pointer"
                >
                  {isPlacebo ? '偽薬あり' : '休薬のみ'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div className="min-w-0">
              <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                休薬開始〜生理目安（日）
              </label>
              <input
                type="number"
                min={0}
                max={7}
                value={periodOffsetDays}
                onChange={(e) => setPeriodOffsetDays(Number(e.target.value))}
                className="liquid-input-rose w-full min-w-0 px-3 py-2 rounded-xl text-xs tabular-nums"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                生理予定期間（日）
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={periodDurationDays}
                onChange={(e) => setPeriodDurationDays(Number(e.target.value))}
                className="liquid-input-rose w-full min-w-0 px-3 py-2 rounded-xl text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="px-4 py-2 rounded-2xl text-xs font-medium text-[#8F5368] hover:bg-white/60 transition cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={!sheetStartDate || savingConfig}
              className="liquid-btn-rose px-5 py-2 rounded-2xl text-xs font-medium cursor-pointer"
            >
              {savingConfig ? '保存中...' : '保存'}
            </button>
          </div>
        </form>
      )}

      {/* 未設定状態 */}
      {!tracker.config && !showSettings && (
        <div className="liquid-surface-rose rounded-3xl p-5 text-center space-y-3">
          <p className="text-xs text-[#8F5368] leading-relaxed">
            ピルのタイプとシート開始日を設定すると、毎日の服用チェックと生理予定のカレンダー表示が使えます
          </p>
          <button
            type="button"
            onClick={openSettings}
            className="liquid-btn-rose px-4 py-2 rounded-full text-xs font-medium cursor-pointer"
          >
            シートを設定する
          </button>
        </div>
      )}

      {/* 本日のステータス＆ワンタップ記録 */}
      {sheetStatus && (
        <div className="liquid-surface-rose rounded-3xl p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-[#F7DDE6]/90 text-[#9E4463] text-[11px] font-medium tabular-nums">
                  シート {sheetStatus.sheetNumber} ·{' '}
                  {sheetStatus.dayInSheet > 0
                    ? `${sheetStatus.dayInSheet}日目 / ${sheetStatus.cycleDays}日`
                    : '開始前'}
                </span>
                <span className="text-[11px] font-medium text-[#8F5368]">
                  {sheetStatus.phaseLabel}
                </span>
              </div>

              {periodSummary && (
                <p className="inline-flex items-center gap-1.5 text-xs text-[#1E3A4C] tabular-nums pt-0.5">
                  <Droplets
                    className="w-3.5 h-3.5 text-[#D47292] shrink-0"
                    strokeWidth={1.75}
                  />
                  {periodSummary.kind === 'ongoing_actual' ? (
                    <span>生理記録中（{periodSummary.dayCount}日目）</span>
                  ) : periodSummary.kind === 'ongoing_predicted' ? (
                    <span>
                      生理予定期間（{periodSummary.dayCount}日目 ·{' '}
                      {formatShortJaDate(periodSummary.startDate)}〜
                      {formatShortJaDate(periodSummary.endDate)}）
                    </span>
                  ) : (
                    <span>
                      次の生理予定 あと{' '}
                      <span className="font-semibold text-[#B85275]">
                        {periodSummary.daysUntil}日
                      </span>
                      <span className="text-[#8F5368] ml-1">
                        （{formatShortJaDate(periodSummary.startDate)}〜）
                      </span>
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>

          {sheetStatus.needsPillToday ? (
            sheetStatus.takenAt ? (
              <button
                type="button"
                disabled={togglingDate === todayStr}
                onClick={() => void handleToggleDate(todayStr)}
                className="w-full py-2.5 px-4 rounded-2xl bg-[#F7DDE6]/80 border border-white/90 text-[#9E4463] text-xs font-medium flex items-center justify-center gap-2 hover:bg-[#F7DDE6] transition cursor-pointer tabular-nums"
              >
                <Check className="w-4 h-4 text-[#D47292]" strokeWidth={2.2} />
                <span>今日の服用済み</span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#8F5368]">
                  <Clock className="w-3 h-3" strokeWidth={1.75} />
                  {sheetStatus.takenAt}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={togglingDate === todayStr}
                onClick={() => void handleToggleDate(todayStr)}
                className="liquid-btn-rose w-full py-3 rounded-2xl text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
              >
                <Pill className="w-4 h-4" strokeWidth={1.75} />
                <span>
                  {togglingDate === todayStr ? '記録中...' : '今日の服用を記録'}
                </span>
              </button>
            )
          ) : (
            <div className="rounded-2xl bg-white/60 border border-white/80 py-2.5 px-4 text-center text-xs text-[#8F5368]">
              {sheetStatus.dayInSheet === 0
                ? `${formatShortJaDate(sheetStatus.sheetStartDate)} から開始予定です`
                : '現在は休薬期間です（服用不要）'}
            </div>
          )}

          {/* シート進捗グリッド（タップで任意の日を服用切替） */}
          <div className="pt-1 space-y-2">
            <div className="flex items-center justify-between text-[10.5px] text-[#8F5368]">
              <span>シート進捗（タップで記録・取消）</span>
              <span className="tabular-nums">
                {sheetStatus.days.filter((d) => Boolean(d.takenAt)).length} /{' '}
                {sheetStatus.days.filter((d) => d.phase !== 'break').length} 錠
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {sheetStatus.days.map((day) => {
                const taken = Boolean(day.takenAt);
                const isBreakOnly = day.phase === 'break';
                const isPlaceboDay = day.phase === 'placebo';
                return (
                  <button
                    key={day.date}
                    type="button"
                    disabled={isBreakOnly || togglingDate === day.date}
                    onClick={() => void handleToggleDate(day.date)}
                    title={`${day.dayInSheet}日目（${formatShortJaDate(day.date)}）${
                      taken ? ` 服用済み ${day.takenAt}` : ''
                    }`}
                    className={`aspect-square rounded-xl flex flex-col items-center justify-center text-[10.5px] tabular-nums transition relative ${
                      isBreakOnly
                        ? 'bg-white/35 text-[#B58F9E] border border-dashed border-[#D47292]/30 cursor-default'
                        : taken
                          ? 'bg-[#D47292] text-white shadow-xs cursor-pointer hover:brightness-95'
                          : isPlaceboDay
                            ? 'bg-[#F7DDE6]/65 text-[#9E4463] border border-white/80 cursor-pointer hover:bg-[#F7DDE6]'
                            : 'bg-white/75 text-[#1E3A4C] border border-white/90 cursor-pointer hover:bg-white'
                    } ${
                      day.isToday
                        ? 'ring-2 ring-[#9E4463] ring-offset-1 ring-offset-white/60 font-semibold'
                        : ''
                    }`}
                  >
                    {taken ? (
                      <Check className="w-3.5 h-3.5" strokeWidth={2.4} />
                    ) : (
                      <span>{day.dayInSheet}</span>
                    )}
                    {day.isPredictedPeriod && !taken && (
                      <span className="w-1 h-1 rounded-full bg-[#D47292] absolute bottom-1" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 実際の生理記録＆体調メモ */}
      <div className="space-y-2.5 pt-1 border-t border-white/65">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5 text-[#D47292]" strokeWidth={1.75} />
            <h3 className="text-xs font-semibold text-[#1E3A4C]">
              生理・体調の記録
            </h3>
          </div>
          <button
            type="button"
            onClick={openAddPeriod}
            className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium text-[#9E4463] cursor-pointer"
          >
            <Plus className="w-3 h-3 text-[#D47292]" strokeWidth={1.75} />
            <span>{showPeriodForm ? '閉じる' : '記録する'}</span>
          </button>
        </div>

        {showPeriodForm && (
          <form
            onSubmit={handleSavePeriod}
            className="liquid-surface-rose rounded-2xl p-3.5 space-y-3 overflow-hidden"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                  開始日
                </label>
                <input
                  type="date"
                  required
                  value={pStartDate}
                  onChange={(e) => setPStartDate(e.target.value)}
                  className="liquid-input-rose w-full max-w-full min-w-0 px-3 py-2 rounded-xl text-xs"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                  終了日（任意）
                </label>
                <input
                  type="date"
                  min={pStartDate}
                  value={pEndDate}
                  onChange={(e) => setPEndDate(e.target.value)}
                  className="liquid-input-rose w-full max-w-full min-w-0 px-3 py-2 rounded-xl text-xs"
                />
              </div>
            </div>

            <div>
              <span className="block text-[10.5px] font-medium text-[#8F5368] mb-1.5">
                体調
              </span>
              <div className="liquid-segment p-1 rounded-full grid grid-cols-4 gap-0.5">
                {PERIOD_CONDITION_LIST.map((cond) => (
                  <button
                    key={cond.id}
                    type="button"
                    onClick={() => setPCondition(cond.id)}
                    className={`py-1.5 rounded-full text-[11px] font-medium transition cursor-pointer ${
                      pCondition === cond.id
                        ? 'liquid-segment-active text-[#9E4463]'
                        : 'text-[#8F5368]'
                    }`}
                  >
                    {cond.label}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              maxLength={100}
              value={pNote}
              onChange={(e) => setPNote(e.target.value)}
              placeholder="体調メモ（任意・例: 少し腹痛あり）"
              className="liquid-input-rose w-full px-3 py-2 rounded-xl text-xs"
            />

            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowPeriodForm(false);
                  setEditingPeriodId(null);
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-[#8F5368] hover:bg-white/60 transition cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={!pStartDate || savingPeriod}
                className="liquid-btn-rose px-4 py-1.5 rounded-xl text-xs font-medium cursor-pointer"
              >
                {savingPeriod ? '保存中...' : editingPeriodId ? '更新' : '保存'}
              </button>
            </div>
          </form>
        )}

        {tracker.periodRecords.length === 0 && !showPeriodForm ? (
          <p className="text-[11px] text-[#9E6E7F] text-center py-2">
            実際の生理・体調メモはまだありません
          </p>
        ) : (
          <ul className="space-y-2">
            {tracker.periodRecords.slice(0, 6).map((rec) => (
              <li
                key={rec.id}
                className="liquid-surface-rose rounded-2xl px-3.5 py-2.5 flex items-start justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-medium text-[#1E3A4C] tabular-nums">
                      {formatDotDate(rec.startDate)}
                      {rec.endDate ? ` 〜 ${formatDotDate(rec.endDate)}` : ' 〜'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F7DDE6]/85 text-[#9E4463] text-[10px] font-medium">
                      {PERIOD_CONDITION_META[rec.condition].label}
                    </span>
                  </div>
                  {rec.note && (
                    <p className="text-[11.5px] text-[#6E4958] mt-1 break-words">
                      {rec.note}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditPeriod(rec)}
                    title="編集"
                    aria-label="生理記録を編集"
                    className="p-1.5 rounded-lg text-[#9E6E7F] hover:text-[#1E3A4C] hover:bg-white/70 transition cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeletePeriodRecord(rec.id)}
                    title="削除"
                    aria-label="生理記録を削除"
                    className="p-1.5 rounded-lg text-[#9E6E7F] hover:text-rose-600 hover:bg-rose-50/70 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
