import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Droplets,
  HeartHandshake,
  HelpCircle,
  Minus,
  Package,
  Pencil,
  Pill,
  Plus,
  Settings2,
} from 'lucide-react';
import {
  CARE_REQUEST_META,
  HEALTH_SYMPTOM_META,
  PERIOD_CONDITION_LIST,
  PERIOD_CONDITION_META,
  PILL_PRESET_META,
  PILL_PRESET_OPTIONS,
  type PeriodCondition,
  type PeriodRecord,
  type PillPresetId,
  type PillPresetMeta,
  type PillTrackerData,
  type PillType,
} from '../types/board';
import type {
  DailyHealthLogInput,
  PeriodRecordInput,
  PillConfigInput,
} from '../hooks/useFirestoreBoard';
import {
  formatShortJaDate,
  getConfigDisplayName,
  getCyclePhaseSummary,
  getNextPeriodSummary,
  getRefillStatus,
  getSheetStatus,
  getTodayDateString,
  hasDailyHealthContent,
  isPeriodPredictionEnabled,
  isReminderOverdue,
  resolveGuideCategory,
  resolveTrackingMode,
} from '../lib/pillCalc';
import { DailyHealthEditor } from './DailyHealthEditor';
import { GlassDeleteButton } from './GlassActionButtons';
import { PillMissedGuideModal } from './PillMissedGuideModal';

type PillPeriodSectionProps = {
  tracker: PillTrackerData;
  onSaveConfig: (input: PillConfigInput) => Promise<void>;
  onSaveReminder: (enabled: boolean, time: string) => Promise<void>;
  onTogglePillLog: (dateStr: string) => Promise<void>;
  onSavePeriodRecord: (
    input: PeriodRecordInput,
    editId?: string
  ) => Promise<void>;
  onDeletePeriodRecord: (id: string) => Promise<void>;
  onSaveDailyHealthLog: (
    dateStr: string,
    input: DailyHealthLogInput
  ) => Promise<void>;
  onUpdateRemainingSheets: (delta: number) => Promise<void>;
};

const PMS_LEAD_OPTIONS = [
  { value: 0, label: 'オフ' },
  { value: 5, label: '5日前〜' },
  { value: 7, label: '7日前〜' },
  { value: 10, label: '10日前〜' },
] as const;

const PRESET_CATEGORIES: PillPresetMeta['category'][] = [
  '28日タイプ',
  '超低用量・連続投与',
  '21日タイプ',
  'ミニピル',
  '自然周期',
  'その他',
];

function formatDotDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[0]}.${parts[1]}.${parts[2]}`;
}

function inferPresetId(tracker: PillTrackerData): PillPresetId {
  const c = tracker.config;
  if (!c) return 'triquilar_28';
  if (c.presetId && PILL_PRESET_META[c.presetId]) return c.presetId;
  if (c.trackingMode === 'natural') return 'natural';
  switch (c.pillType) {
    case '28_21_7':
      return 'triquilar_28';
    case '21_21_7':
      return 'pill_21';
    case '28_24_4':
      return 'droeth_yaz_28';
    default:
      return 'custom';
  }
}

export function PillPeriodSection({
  tracker,
  onSaveConfig,
  onSaveReminder,
  onTogglePillLog,
  onSavePeriodRecord,
  onDeletePeriodRecord,
  onSaveDailyHealthLog,
  onUpdateRemainingSheets,
}: PillPeriodSectionProps) {
  const todayStr = getTodayDateString();
  const [showSettings, setShowSettings] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showTodayHealthForm, setShowTodayHealthForm] = useState(false);

  // 設定フォーム状態
  const [presetId, setPresetId] = useState<PillPresetId>(() =>
    inferPresetId(tracker)
  );
  const [customName, setCustomName] = useState(
    tracker.config?.customName ?? ''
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
  const [pmsLeadDays, setPmsLeadDays] = useState(
    tracker.config?.pmsLeadDays ?? 7
  );
  const [reminderTime, setReminderTime] = useState(
    tracker.config?.reminderTime ?? ''
  );
  const [remainingSheetsInput, setRemainingSheetsInput] = useState<string>(
    typeof tracker.config?.remainingSheets === 'number'
      ? String(tracker.config.remainingSheets)
      : ''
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
  const [updatingSheets, setUpdatingSheets] = useState(false);

  // ピル定時通知 UI 状態
  const storedPushReminderEnabled = Boolean(tracker.reminder?.enabled);
  const storedPushReminderTime =
    tracker.reminder?.time || tracker.config?.reminderTime || '22:00';
  const [pushReminderTime, setPushReminderTime] = useState(
    storedPushReminderTime
  );
  const [savingPushReminder, setSavingPushReminder] = useState(false);

  useEffect(() => {
    setPushReminderTime(storedPushReminderTime);
  }, [storedPushReminderTime]);

  const handleTogglePushReminder = async () => {
    if (savingPushReminder) return;
    setSavingPushReminder(true);
    try {
      await onSaveReminder(!storedPushReminderEnabled, pushReminderTime);
    } finally {
      setSavingPushReminder(false);
    }
  };

  const handleSavePushReminderTime = async () => {
    if (savingPushReminder || !pushReminderTime) return;
    setSavingPushReminder(true);
    try {
      await onSaveReminder(true, pushReminderTime);
    } finally {
      setSavingPushReminder(false);
    }
  };

  const mode = resolveTrackingMode(tracker.config);
  const configDisplayName = useMemo(
    () => getConfigDisplayName(tracker.config),
    [tracker.config]
  );
  const guideCategory = useMemo(
    () => resolveGuideCategory(tracker.config),
    [tracker.config]
  );
  const sheetStatus = useMemo(
    () => getSheetStatus(tracker, todayStr),
    [tracker, todayStr]
  );
  const cyclePhase = useMemo(
    () => getCyclePhaseSummary(tracker, todayStr),
    [tracker, todayStr]
  );
  const periodSummary = useMemo(
    () => getNextPeriodSummary(tracker, todayStr),
    [tracker, todayStr]
  );
  const refillStatus = useMemo(
    () => getRefillStatus(tracker, todayStr),
    [tracker, todayStr]
  );

  // 長期シート（29日以上）用の28日ページ切替
  const totalSheetPages = sheetStatus
    ? Math.max(1, Math.ceil(sheetStatus.cycleDays / 28))
    : 1;
  const currentDayPage =
    sheetStatus && sheetStatus.dayInSheet > 0
      ? Math.floor((sheetStatus.dayInSheet - 1) / 28)
      : 0;
  const [sheetPage, setSheetPage] = useState(currentDayPage);

  useEffect(() => {
    setSheetPage(currentDayPage);
  }, [currentDayPage, sheetStatus?.sheetStartDate, sheetStatus?.cycleDays]);

  const visibleSheetDays = useMemo(() => {
    if (!sheetStatus) return [];
    if (totalSheetPages <= 1) return sheetStatus.days;
    const safePage = Math.min(sheetPage, totalSheetPages - 1);
    return sheetStatus.days.slice(safePage * 28, (safePage + 1) * 28);
  }, [sheetStatus, sheetPage, totalSheetPages]);

  const todayHealthLog = tracker.dailyLogs[todayStr] ?? null;
  const hasTodayHealth = hasDailyHealthContent(todayHealthLog);

  const reminderOverdue = sheetStatus
    ? isReminderOverdue(
        tracker.config,
        sheetStatus.needsPillToday,
        sheetStatus.takenAt
      )
    : false;

  const selectedPresetMeta = PILL_PRESET_META[presetId];
  const isFormNatural = selectedPresetMeta.trackingMode === 'natural';
  const isFormMinipill = presetId === 'minipill';
  const isFormYazflex = presetId === 'yazflex';
  const isFormCustom = presetId === 'custom';
  const showFormPeriodFields =
    isFormNatural || (!isFormMinipill && breakDays > 0);

  const openSettings = () => {
    const c = tracker.config;
    const nextPreset = inferPresetId(tracker);
    setPresetId(nextPreset);
    setCustomName(c?.customName ?? '');
    setSheetStartDate(c?.sheetStartDate ?? todayStr);
    setActiveDays(c?.activeDays ?? PILL_PRESET_META[nextPreset].activeDays);
    setBreakDays(c?.breakDays ?? PILL_PRESET_META[nextPreset].breakDays);
    setIsPlacebo(c?.isPlacebo ?? PILL_PRESET_META[nextPreset].isPlacebo);
    setPeriodOffsetDays(
      c?.periodOffsetDays ?? PILL_PRESET_META[nextPreset].periodOffsetDays
    );
    setPeriodDurationDays(
      c?.periodDurationDays ?? PILL_PRESET_META[nextPreset].periodDurationDays
    );
    setPmsLeadDays(c?.pmsLeadDays ?? 7);
    setReminderTime(c?.reminderTime ?? '');
    setRemainingSheetsInput(
      typeof c?.remainingSheets === 'number' ? String(c.remainingSheets) : ''
    );
    setShowSettings(true);
  };

  const handleSelectPreset = (nextPresetId: PillPresetId) => {
    setPresetId(nextPresetId);
    const meta = PILL_PRESET_META[nextPresetId];
    setActiveDays(meta.activeDays);
    setBreakDays(meta.breakDays);
    setIsPlacebo(meta.isPlacebo);
    setPeriodOffsetDays(meta.periodOffsetDays);
    setPeriodDurationDays(meta.periodDurationDays);
    if (nextPresetId !== 'custom') {
      setCustomName('');
    }
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!sheetStartDate || savingConfig) return;
    setSavingConfig(true);
    try {
      const meta = PILL_PRESET_META[presetId];
      const nextTrackingMode = meta.trackingMode;
      const nextActiveDays =
        nextTrackingMode === 'natural'
          ? Math.max(21, Math.min(45, Number(activeDays) || 28))
          : Math.max(1, Math.min(120, Number(activeDays) || 21));
      const nextBreakDays =
        nextTrackingMode === 'natural' || presetId === 'minipill'
          ? 0
          : Math.max(0, Math.min(14, Number(breakDays) || 0));
      const legacyPillType: PillType = meta.legacyPillType;
      const parsedRemaining =
        remainingSheetsInput.trim() === ''
          ? null
          : Math.max(0, Math.min(24, Math.floor(Number(remainingSheetsInput))));

      await onSaveConfig({
        pillType: legacyPillType,
        presetId,
        customName: presetId === 'custom' ? customName.trim() : undefined,
        trackingMode: nextTrackingMode,
        sheetStartDate,
        activeDays: nextActiveDays,
        breakDays: nextBreakDays,
        isPlacebo:
          nextTrackingMode === 'natural' || nextBreakDays === 0
            ? false
            : isPlacebo,
        periodOffsetDays:
          nextTrackingMode === 'natural' || nextBreakDays === 0
            ? 0
            : Math.max(0, Math.min(7, Number(periodOffsetDays) || 0)),
        periodDurationDays: Math.max(
          1,
          Math.min(12, Number(periodDurationDays) || 5)
        ),
        pmsLeadDays: Math.max(0, Math.min(14, Number(pmsLeadDays) || 0)),
        reminderTime:
          nextTrackingMode === 'pill' && reminderTime ? reminderTime : undefined,
        remainingSheets:
          nextTrackingMode === 'pill' &&
          parsedRemaining !== null &&
          !Number.isNaN(parsedRemaining)
            ? parsedRemaining
            : null,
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

  const handleAdjustSheets = async (delta: number) => {
    if (updatingSheets) return;
    setUpdatingSheets(true);
    try {
      await onUpdateRemainingSheets(delta);
    } finally {
      setUpdatingSheets(false);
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
        <div className="flex items-center gap-2 min-w-0">
          {mode === 'natural' ? (
            <Droplets
              className="w-4 h-4 text-[#D47292] shrink-0"
              strokeWidth={1.75}
            />
          ) : (
            <Pill
              className="w-4 h-4 text-[#D47292] shrink-0"
              strokeWidth={1.75}
            />
          )}
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1E3A4C]">
              {mode === 'natural' ? '生理・周期管理' : 'ピル・生理管理'}
            </h2>
            {tracker.config && configDisplayName && (
              <p className="text-[10.5px] text-[#9E6E7F] truncate">
                {configDisplayName}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {tracker.config && mode === 'pill' && (
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium text-[#9E4463] cursor-pointer"
              title="飲み忘れたときの確認ガイド"
            >
              <HelpCircle
                className="w-3.5 h-3.5 text-[#D47292]"
                strokeWidth={1.75}
              />
              <span>飲み忘れ</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              showSettings ? setShowSettings(false) : openSettings()
            }
            className="liquid-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-[#9E4463] cursor-pointer"
          >
            <Settings2
              className="w-3.5 h-3.5 text-[#D47292]"
              strokeWidth={1.75}
            />
            <span>{showSettings ? '閉じる' : '設定'}</span>
          </button>
        </div>
      </div>

      {/* ピル・周期設定フォーム */}
      {showSettings && (
        <form
          onSubmit={handleSaveConfig}
          className="liquid-surface-rose rounded-2xl p-4 space-y-3.5 overflow-hidden"
        >
          <div className="space-y-1">
            <label
              htmlFor="pill-preset-select"
              className="block text-[11px] font-medium text-[#8F5368]"
            >
              薬の種類・管理方法
            </label>
            <select
              id="pill-preset-select"
              value={presetId}
              onChange={(e) =>
                handleSelectPreset(e.target.value as PillPresetId)
              }
              className="liquid-input-rose w-full max-w-full min-w-0 px-3.5 py-2.5 rounded-2xl text-xs font-medium"
            >
              {PRESET_CATEGORIES.map((category) => (
                <optgroup key={category} label={category}>
                  {PILL_PRESET_OPTIONS.filter(
                    (opt) => opt.category === category
                  ).map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="text-[10.5px] text-[#9E6E7F] px-1">
              {selectedPresetMeta.description}
            </p>
          </div>

          {isFormCustom && (
            <div>
              <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                薬の名前（任意）
              </label>
              <input
                type="text"
                maxLength={24}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="例：シンフェーズ28、ジェミーナ等"
                className="liquid-input-rose w-full px-3 py-2 rounded-xl text-xs"
              />
            </div>
          )}

          <div className="min-w-0">
            <label className="block text-[11px] font-medium text-[#8F5368] mb-1">
              {isFormNatural
                ? '基準となる前回の生理開始日'
                : 'シート開始日（1錠目を飲んだ日）'}
            </label>
            <input
              type="date"
              required
              value={sheetStartDate}
              onChange={(e) => setSheetStartDate(e.target.value)}
              className="liquid-input-rose w-full max-w-full min-w-0 px-3.5 py-2 rounded-2xl text-sm"
            />
            {isFormNatural && (
              <p className="text-[10.5px] text-[#9E6E7F] mt-1 px-1">
                生理記録を追加すると、最新の開始日を基準に予定とPMSが自動調整されます
              </p>
            )}
          </div>

          {/* ヤーズフレックス / カスタム / 自然周期 の日数設定 */}
          {isFormNatural && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                  平均周期（日）
                </label>
                <input
                  type="number"
                  min={21}
                  max={45}
                  value={activeDays}
                  onChange={(e) => setActiveDays(Number(e.target.value))}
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
                  onChange={(e) =>
                    setPeriodDurationDays(Number(e.target.value))
                  }
                  className="liquid-input-rose w-full min-w-0 px-3 py-2 rounded-xl text-xs tabular-nums"
                />
              </div>
            </div>
          )}

          {isFormYazflex && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                  連続実薬日数（24〜120日）
                </label>
                <input
                  type="number"
                  min={24}
                  max={120}
                  value={activeDays}
                  onChange={(e) => setActiveDays(Number(e.target.value))}
                  className="liquid-input-rose w-full min-w-0 px-3 py-2 rounded-xl text-xs tabular-nums"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                  休薬日数（日）
                </label>
                <input
                  type="number"
                  min={0}
                  max={7}
                  value={breakDays}
                  onChange={(e) => setBreakDays(Number(e.target.value))}
                  className="liquid-input-rose w-full min-w-0 px-3 py-2 rounded-xl text-xs tabular-nums"
                />
              </div>
            </div>
          )}

          {isFormCustom && (
            <div className="grid grid-cols-3 gap-2">
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                  実薬（日）
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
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

          {!isFormNatural && showFormPeriodFields && (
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
                  onChange={(e) =>
                    setPeriodDurationDays(Number(e.target.value))
                  }
                  className="liquid-input-rose w-full min-w-0 px-3 py-2 rounded-xl text-xs tabular-nums"
                />
              </div>
            </div>
          )}

          {/* PMS目安期間 */}
          {showFormPeriodFields && (
            <div>
              <span className="block text-[10.5px] font-medium text-[#8F5368] mb-1.5">
                PMS目安の表示（生理予定前）
              </span>
              <div className="liquid-segment p-1 rounded-full grid grid-cols-4 gap-0.5">
                {PMS_LEAD_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPmsLeadDays(opt.value)}
                    className={`py-1.5 rounded-full text-[11px] font-medium transition cursor-pointer tabular-nums ${
                      pmsLeadDays === opt.value
                        ? 'liquid-segment-active text-[#9E4463]'
                        : 'text-[#8F5368]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 服用目安時刻・予備シート数（ピルモードのみ） */}
          {!isFormNatural && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                  服用目安時刻（任意）
                </label>
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="liquid-input-rose w-full max-w-full min-w-0 px-3 py-2 rounded-xl text-xs tabular-nums"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[10.5px] font-medium text-[#8F5368] mb-1">
                  手持ち予備シート数（任意）
                </label>
                <input
                  type="number"
                  min={0}
                  max={24}
                  placeholder="未設定"
                  value={remainingSheetsInput}
                  onChange={(e) => setRemainingSheetsInput(e.target.value)}
                  className="liquid-input-rose w-full min-w-0 px-3 py-2 rounded-xl text-xs tabular-nums"
                />
              </div>
            </div>
          )}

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
            服用しているピルの種類（または自然周期）と開始日を設定すると、日々の服用チェックや生理予定・PMS目安のカレンダー表示が使えます
          </p>
          <button
            type="button"
            onClick={openSettings}
            className="liquid-btn-rose px-4 py-2 rounded-full text-xs font-medium cursor-pointer"
          >
            管理を設定する
          </button>
        </div>
      )}

      {/* ピルモード：本日のステータス＆シート進捗 */}
      {mode === 'pill' && sheetStatus && cyclePhase && (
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
                {cyclePhase.isPms && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FBF0F6] border border-dashed border-[#D47292]/45 text-[#9E4463] text-[10.5px] font-medium">
                    <Cloud
                      className="w-3 h-3 text-[#D47292]"
                      strokeWidth={1.75}
                    />
                    <span>PMS目安</span>
                  </span>
                )}
              </div>

              {periodSummary ? (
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
              ) : (
                !isPeriodPredictionEnabled(tracker.config) && (
                  <p className="text-[11px] text-[#8F5368] pt-0.5">
                    連続服用タイプ（出血があった日は下の「生理の記録」に残せます）
                  </p>
                )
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
              <div className="space-y-1.5">
                <button
                  type="button"
                  disabled={togglingDate === todayStr}
                  onClick={() => void handleToggleDate(todayStr)}
                  className="liquid-btn-rose w-full py-3 rounded-2xl text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Pill className="w-4 h-4" strokeWidth={1.75} />
                  <span>
                    {togglingDate === todayStr
                      ? '記録中...'
                      : '今日の服用を記録'}
                  </span>
                </button>
                {tracker.config?.reminderTime && (
                  <p
                    className={`text-center text-[10.5px] tabular-nums ${
                      reminderOverdue
                        ? 'text-[#B85275] font-medium'
                        : 'text-[#9E6E7F]'
                    }`}
                  >
                    {reminderOverdue
                      ? `服用目安時刻（${tracker.config.reminderTime}）を過ぎています`
                      : `服用目安時刻：${tracker.config.reminderTime}`}
                  </p>
                )}
              </div>
            )
          ) : (
            <div className="rounded-2xl bg-white/60 border border-white/80 py-2.5 px-4 text-center text-xs text-[#8F5368]">
              {sheetStatus.dayInSheet === 0
                ? `${formatShortJaDate(sheetStatus.sheetStartDate)} から開始予定です`
                : '現在は休薬期間です（服用不要）'}
            </div>
          )}

          {/* シート進捗グリッド（29日以上の長期シートは28日単位でページ切替） */}
          <div className="pt-1 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#8F5368]">
              <span>シート進捗（タップで記録・取消）</span>
              <span className="tabular-nums">
                {sheetStatus.days.filter((d) => Boolean(d.takenAt)).length} /{' '}
                {sheetStatus.days.filter((d) => d.phase !== 'break').length} 錠
              </span>
            </div>

            {totalSheetPages > 1 && (
              <div className="flex items-center justify-between gap-2 px-1">
                <button
                  type="button"
                  disabled={sheetPage <= 0}
                  onClick={() => setSheetPage((p) => Math.max(0, p - 1))}
                  className="liquid-pill p-1 rounded-full text-[#8F5368] disabled:opacity-35 cursor-pointer"
                  aria-label="前の28日間"
                >
                  <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <span className="text-[11px] font-medium text-[#8F5368] tabular-nums">
                  {sheetPage * 28 + 1}〜
                  {Math.min((sheetPage + 1) * 28, sheetStatus.cycleDays)}日目
                  （{sheetPage + 1} / {totalSheetPages}）
                </span>
                <button
                  type="button"
                  disabled={sheetPage >= totalSheetPages - 1}
                  onClick={() =>
                    setSheetPage((p) => Math.min(totalSheetPages - 1, p + 1))
                  }
                  className="liquid-pill p-1 rounded-full text-[#8F5368] disabled:opacity-35 cursor-pointer"
                  aria-label="次の28日間"
                >
                  <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            )}

            <div className="grid grid-cols-7 gap-1.5">
              {visibleSheetDays.map((day) => {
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
                    }${day.isPms ? ' PMS目安' : ''}`}
                    className={`aspect-square rounded-xl flex flex-col items-center justify-center text-[10.5px] tabular-nums transition relative ${
                      isBreakOnly
                        ? 'bg-white/35 text-[#B58F9E] border border-dashed border-[#D47292]/30 cursor-default'
                        : taken
                          ? 'bg-[#D47292] text-white shadow-xs cursor-pointer hover:brightness-95'
                          : isPlaceboDay
                            ? 'bg-[#F7DDE6]/65 text-[#9E4463] border border-white/80 cursor-pointer hover:bg-[#F7DDE6]'
                            : day.isPms
                              ? 'bg-[#FBF0F6]/90 text-[#8F5368] border border-dashed border-[#D47292]/40 cursor-pointer hover:bg-white'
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

          {/* 予備シート残数・処方タイミングの目安（設定時のみ表示） */}
          {refillStatus && (
            <div className="pt-2.5 border-t border-[#D47292]/15 flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-1.5 flex-wrap text-[11px] tabular-nums">
                <Package
                  className="w-3.5 h-3.5 text-[#D47292] shrink-0"
                  strokeWidth={1.75}
                />
                <span className="text-[#1E3A4C] font-medium">
                  予備 {refillStatus.remainingSheets}シート
                </span>
                <span className="text-[#8F5368]">
                  （残り約 {refillStatus.totalDaysLeft}日分）
                </span>
                {refillStatus.needsRefillSoon && (
                  <span className="px-2 py-0.5 rounded-full bg-[#F7DDE6] text-[#9E4463] text-[10px] font-medium">
                    処方の目安
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={updatingSheets || refillStatus.remainingSheets <= 0}
                  onClick={() => void handleAdjustSheets(-1)}
                  aria-label="予備シートを1減らす"
                  className="liquid-pill p-1 rounded-full text-[#8F5368] disabled:opacity-35 cursor-pointer"
                >
                  <Minus className="w-3 h-3" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  disabled={updatingSheets || refillStatus.remainingSheets >= 24}
                  onClick={() => void handleAdjustSheets(1)}
                  aria-label="予備シートを1増やす"
                  className="liquid-pill px-2 py-1 rounded-full text-[10.5px] font-medium text-[#9E4463] inline-flex items-center gap-0.5 disabled:opacity-35 cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[#D47292]" strokeWidth={1.75} />
                  <span>1シート</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 自然周期モード：周期ステータス＆サイクルバー */}
      {mode === 'natural' && cyclePhase && (
        <div className="liquid-surface-rose rounded-3xl p-4 space-y-3">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-[#F7DDE6]/90 text-[#9E4463] text-[11px] font-medium tabular-nums">
                {cyclePhase.cycleDay > 0
                  ? `周期 ${cyclePhase.cycleDay}日目 / ${cyclePhase.cycleDays}日`
                  : '開始前'}
              </span>
              <span className="text-[11px] font-medium text-[#8F5368]">
                {cyclePhase.phaseLabel}
              </span>
              {cyclePhase.isPms && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FBF0F6] border border-dashed border-[#D47292]/45 text-[#9E4463] text-[10.5px] font-medium">
                  <Cloud
                    className="w-3 h-3 text-[#D47292]"
                    strokeWidth={1.75}
                  />
                  <span>PMS目安</span>
                </span>
              )}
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

          {/* 周期サイクルバー */}
          <div className="space-y-1.5">
            <div className="relative h-2.5 rounded-full bg-white/75 border border-white/90 overflow-hidden">
              {/* 生理区間 */}
              <div
                className="absolute inset-y-0 left-0 bg-[#D47292]/55 rounded-l-full"
                style={{
                  width: `${Math.min(100, (cyclePhase.periodDurationDays / cyclePhase.cycleDays) * 100)}%`,
                }}
              />
              {/* 排卵期目安区間 */}
              {cyclePhase.ovulationStartDay && cyclePhase.ovulationEndDay && (
                <div
                  className="absolute inset-y-0 bg-[#CFEBF8]/90"
                  style={{
                    left: `${((cyclePhase.ovulationStartDay - 1) / cyclePhase.cycleDays) * 100}%`,
                    width: `${((cyclePhase.ovulationEndDay - cyclePhase.ovulationStartDay + 1) / cyclePhase.cycleDays) * 100}%`,
                  }}
                />
              )}
              {/* PMS目安区間 */}
              {cyclePhase.pmsLeadDays > 0 && (
                <div
                  className="absolute inset-y-0 right-0 bg-[#E8B2C6]/60 rounded-r-full"
                  style={{
                    width: `${Math.min(50, (cyclePhase.pmsLeadDays / cyclePhase.cycleDays) * 100)}%`,
                  }}
                />
              )}
              {/* 今日の位置インジケータ */}
              {cyclePhase.cycleDay > 0 && (
                <span
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#9E4463] ring-2 ring-white shadow-xs"
                  style={{
                    left: `${Math.min(97, Math.max(3, ((cyclePhase.cycleDay - 0.5) / cyclePhase.cycleDays) * 100))}%`,
                  }}
                />
              )}
            </div>

            <div className="flex items-center justify-between text-[10px] text-[#8F5368] px-0.5">
              <span>生理</span>
              <span>排卵目安</span>
              <span>PMS目安</span>
            </div>
          </div>
        </div>
      )}

      {/* 毎日の定時通知（ローズガラス・ピルモード時） */}
      {tracker.config && mode === 'pill' && (
        <div className="liquid-surface-rose rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Bell
                className="w-3.5 h-3.5 text-[#D47292] shrink-0"
                strokeWidth={1.75}
              />
              <span className="text-xs font-semibold text-[#1E3A4C]">
                毎日の定時通知
              </span>
              {storedPushReminderEnabled && (
                <span className="px-2 py-0.5 rounded-full bg-[#F7DDE6]/90 text-[#9E4463] text-[10px] font-medium tabular-nums">
                  {storedPushReminderTime}
                </span>
              )}
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={storedPushReminderEnabled}
              aria-label="ピルの毎日の定時通知"
              disabled={savingPushReminder}
              onClick={() => void handleTogglePushReminder()}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer disabled:opacity-50 ${
                storedPushReminderEnabled
                  ? 'bg-[#D47292]'
                  : 'bg-[#9E4463]/20'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition ${
                  storedPushReminderEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {storedPushReminderEnabled && (
            <div className="flex items-center gap-2 pt-0.5">
              <input
                type="time"
                aria-label="ピル定時通知時刻"
                value={pushReminderTime}
                onChange={(e) => setPushReminderTime(e.target.value)}
                className="liquid-input-rose flex-1 min-w-0 px-3 py-1.5 rounded-xl text-xs tabular-nums"
              />
              {pushReminderTime !== storedPushReminderTime && (
                <button
                  type="button"
                  disabled={savingPushReminder}
                  onClick={() => void handleSavePushReminderTime()}
                  className="liquid-btn-rose px-3.5 py-2 rounded-xl text-xs font-medium shrink-0 cursor-pointer"
                >
                  {savingPushReminder ? '保存中...' : '時刻を保存'}
                </button>
              )}
            </div>
          )}

          <p className="text-[10.5px] text-[#8F5368] leading-relaxed">
            設定時刻に当日まだ服用記録がない場合のみ通知します（服用済み・休薬日はスキップ）
          </p>
        </div>
      )}

      {/* 今日の体調・症状ワンタップ記録 */}
      <div className="space-y-2.5 pt-1 border-t border-white/65">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Activity
              className="w-3.5 h-3.5 text-[#D47292]"
              strokeWidth={1.75}
            />
            <h3 className="text-xs font-semibold text-[#1E3A4C]">
              今日の体調・症状
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowTodayHealthForm((prev) => !prev)}
            className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium text-[#9E4463] cursor-pointer"
          >
            {showTodayHealthForm ? (
              <span>閉じる</span>
            ) : hasTodayHealth ? (
              <>
                <Pencil className="w-3 h-3 text-[#D47292]" strokeWidth={1.75} />
                <span>編集</span>
              </>
            ) : (
              <>
                <Plus className="w-3 h-3 text-[#D47292]" strokeWidth={1.75} />
                <span>記録する</span>
              </>
            )}
          </button>
        </div>

        {showTodayHealthForm ? (
          <DailyHealthEditor
            dateStr={todayStr}
            heading="今日の体調・症状"
            initialLog={todayHealthLog}
            onSave={onSaveDailyHealthLog}
            onClose={() => setShowTodayHealthForm(false)}
          />
        ) : hasTodayHealth && todayHealthLog ? (
          <div className="liquid-surface-rose rounded-2xl px-3.5 py-2.5 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {todayHealthLog.condition && (
                <span className="px-2 py-0.5 rounded-full bg-[#F7DDE6]/90 text-[#9E4463] text-[10.5px] font-medium">
                  {PERIOD_CONDITION_META[todayHealthLog.condition].label}
                </span>
              )}
              {todayHealthLog.symptoms.map((sym) => (
                <span
                  key={sym}
                  className="px-2 py-0.5 rounded-full bg-white/80 text-[#7E4C5E] text-[10.5px] border border-white/90"
                >
                  {HEALTH_SYMPTOM_META[sym].label}
                </span>
              ))}
              {todayHealthLog.careRequest && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FBF0F6] border border-[#D47292]/30 text-[#9E4463] text-[10.5px] font-medium">
                  <HeartHandshake
                    className="w-3 h-3 text-[#D47292]"
                    strokeWidth={1.75}
                  />
                  <span>
                    {CARE_REQUEST_META[todayHealthLog.careRequest].label}
                  </span>
                </span>
              )}
            </div>
            {todayHealthLog.note && (
              <p className="text-[11.5px] text-[#6E4958] break-words">
                {todayHealthLog.note}
              </p>
            )}
          </div>
        ) : (
          <p className="text-[11px] text-[#9E6E7F] px-0.5">
            腹痛・頭痛・眠気などの体調や、パートナーへのひとことを残せます
          </p>
        )}
      </div>

      {/* 実際の生理記録＆体調メモ */}
      <div className="space-y-2.5 pt-1 border-t border-white/65">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Droplets
              className="w-3.5 h-3.5 text-[#D47292]"
              strokeWidth={1.75}
            />
            <h3 className="text-xs font-semibold text-[#1E3A4C]">
              生理の記録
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
            実際の生理記録はまだありません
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
                  <GlassDeleteButton
                    size="sm"
                    onDelete={() => onDeletePeriodRecord(rec.id)}
                    ariaLabel="生理記録を削除"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 飲み忘れ簡易確認ガイドモーダル */}
      <PillMissedGuideModal
        open={showGuide}
        initialCategory={guideCategory}
        drugLabel={configDisplayName}
        reminderTime={tracker.config?.reminderTime}
        onClose={() => setShowGuide(false)}
      />
    </section>
  );
}
