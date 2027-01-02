export type TabKey = 'home' | 'calendar' | 'list' | 'memories' | 'notes';

export type Category = 'eat' | 'go' | 'watch' | 'buy';

export type Priority = 'high' | 'medium' | 'low';

export const PRIORITY_LIST: {
  id: Priority;
  label: string;
  weight: number;
  badgeClass: string;
}[] = [
  {
    id: 'high',
    label: '高',
    weight: 3,
    badgeClass: 'bg-[#4AA3C2]/18 text-[#2B7894]',
  },
  {
    id: 'medium',
    label: '中',
    weight: 2,
    badgeClass: 'bg-[#1E3A4C]/7 text-[#5C7A8C]',
  },
  {
    id: 'low',
    label: '低',
    weight: 1,
    badgeClass: 'bg-white/70 text-[#7D99AA]',
  },
];

export const PRIORITY_META: Record<
  Priority,
  { id: Priority; label: string; weight: number; badgeClass: string }
> = {
  high: PRIORITY_LIST[0],
  medium: PRIORITY_LIST[1],
  low: PRIORITY_LIST[2],
};

export type AppConfig = {
  targetTitle: string;
  targetDate: string; // "YYYY-MM-DD"
  memo: string;
  updatedAt: number;
};

export type AnniversaryConfig = {
  date: string; // "YYYY-MM-DD"
  label: string;
  updatedAt: number;
};

export type EventIconKey =
  | 'calendar'
  | 'heart'
  | 'cake'
  | 'plane'
  | 'utensils'
  | 'film'
  | 'compass'
  | 'snowflake';

export const EVENT_ICON_OPTIONS: { key: EventIconKey; label: string }[] = [
  { key: 'calendar', label: '予定' },
  { key: 'heart', label: '記念日' },
  { key: 'cake', label: '誕生日' },
  { key: 'plane', label: '旅行' },
  { key: 'utensils', label: '食事' },
  { key: 'film', label: '鑑賞' },
  { key: 'compass', label: 'おでかけ' },
  { key: 'snowflake', label: '季節' },
];

export type EventReminderMode = 'day_before' | 'same_day' | 'custom_datetime';

export type EventReminder = {
  enabled: boolean;
  mode: EventReminderMode;
  time: string; // "HH:MM"（day_before / same_day 用）
  customDateTime?: string; // "YYYY-MM-DDTHH:MM"（custom_datetime 用）
  notifiedAt?: number | null;
  notifiedTarget?: string;
};

export type BoardEvent = {
  id: string;
  title: string;
  date: string; // "YYYY-MM-DD"
  memo: string;
  emoji: string; // EventIconKey（旧絵文字データとも後方互換）
  reminder?: EventReminder | null;
  createdAt: number;
  updatedAt: number;
};

export type AvatarBgKey = 'ice' | 'mint' | 'lavender' | 'peach' | 'lemon';

export type AvatarBgOption = {
  key: AvatarBgKey;
  label: string;
  bgClass: string;
};

export const AVATAR_BG_OPTIONS: AvatarBgOption[] = [
  { key: 'ice', label: 'アイス', bgClass: 'bg-[#CFEBF8]' },
  { key: 'mint', label: 'ミスト', bgClass: 'bg-[#D5EFEA]' },
  { key: 'lavender', label: 'フロスト', bgClass: 'bg-[#DFEAFA]' },
  { key: 'peach', label: 'シェル', bgClass: 'bg-[#F3E2E8]' },
  { key: 'lemon', label: 'パール', bgClass: 'bg-[#EEF1E2]' },
];

export const AVATAR_BG_MAP: Record<AvatarBgKey, string> = {
  ice: 'bg-[#CFEBF8]',
  mint: 'bg-[#D5EFEA]',
  lavender: 'bg-[#DFEAFA]',
  peach: 'bg-[#F3E2E8]',
  lemon: 'bg-[#EEF1E2]',
};

export type AvatarSymbolKey =
  | 'snowflake'
  | 'sparkles'
  | 'moon'
  | 'sun'
  | 'cloud'
  | 'heart'
  | 'star'
  | 'coffee'
  | 'music'
  | 'feather';

export const AVATAR_SYMBOL_OPTIONS: { key: AvatarSymbolKey; label: string }[] = [
  { key: 'snowflake', label: '結晶' },
  { key: 'sparkles', label: '輝き' },
  { key: 'moon', label: '月' },
  { key: 'sun', label: '太陽' },
  { key: 'cloud', label: '雲' },
  { key: 'heart', label: 'ハート' },
  { key: 'star', label: '星' },
  { key: 'coffee', label: 'カフェ' },
  { key: 'music', label: '音楽' },
  { key: 'feather', label: '羽' },
];

export const STATUS_PRESETS = [
  '仕事中',
  '仕事おわった',
  '休憩中',
  'ごはん中',
  'ねむい',
  '甘えたい',
  'おうち時間',
  '移動中',
  '帰宅',
  'おやすみ',
] as const;

export type ProfileReactionKey = 'heart' | 'coffee' | 'sparkles' | 'thumbsUp';

export const PROFILE_REACTION_OPTIONS: {
  key: ProfileReactionKey;
  label: string;
}[] = [
  { key: 'heart', label: 'いいね' },
  { key: 'coffee', label: 'おつかれさま' },
  { key: 'sparkles', label: 'うれしい' },
  { key: 'thumbsUp', label: 'りょうかい' },
];

export const PROFILE_REACTION_META: Record<
  ProfileReactionKey,
  { key: ProfileReactionKey; label: string }
> = {
  heart: PROFILE_REACTION_OPTIONS[0],
  coffee: PROFILE_REACTION_OPTIONS[1],
  sparkles: PROFILE_REACTION_OPTIONS[2],
  thumbsUp: PROFILE_REACTION_OPTIONS[3],
};

export type PartnerReaction = {
  key: ProfileReactionKey;
  targetStatusUpdatedAt: number;
  updatedAt: number;
};

export type PushSubscriptionRecord = {
  endpoint: string;
  expirationTime: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  updatedAt: number;
};

export type UserProfile = {
  uid: string;
  displayName: string;
  statusMessage: string;
  statusUpdatedAt?: number;
  partnerReaction?: PartnerReaction | null;
  pushSubscriptions?: PushSubscriptionRecord[];
  avatarType: 'emoji' | 'image';
  avatarEmoji: string; // AvatarSymbolKey（旧絵文字データとも後方互換）
  avatarBg: AvatarBgKey;
  avatarImage: string;
  updatedAt: number;
};

export type WishItem = {
  id: string;
  title: string;
  category: Category;
  priority: Priority;
  done: boolean;
  createdAt: number;
};

export type CategoryMeta = {
  id: Category;
  label: string;
};

export const CATEGORY_LIST: CategoryMeta[] = [
  { id: 'eat', label: 'ごはん' },
  { id: 'go', label: 'おでかけ' },
  { id: 'watch', label: '映画・動画' },
  { id: 'buy', label: '欲しいもの' },
];

export const CATEGORY_META: Record<Category, CategoryMeta> = {
  eat: CATEGORY_LIST[0],
  go: CATEGORY_LIST[1],
  watch: CATEGORY_LIST[2],
  buy: CATEGORY_LIST[3],
};

export type MemoryEntry = {
  id: string;
  title: string;
  date: string; // "YYYY-MM-DD"
  place: string;
  note: string;
  photoDataUrl: string;
  authorUid: string;
  createdAt: number;
  updatedAt: number;
};

export type NoteTag = 'trip' | 'place' | 'preference' | 'memo';

export const NOTE_TAG_LIST: { id: NoteTag; label: string }[] = [
  { id: 'trip', label: '旅行しおり' },
  { id: 'place', label: 'お店・URL' },
  { id: 'preference', label: '好み・メモ' },
  { id: 'memo', label: 'その他' },
];

export const NOTE_TAG_META: Record<NoteTag, { id: NoteTag; label: string }> = {
  trip: NOTE_TAG_LIST[0],
  place: NOTE_TAG_LIST[1],
  preference: NOTE_TAG_LIST[2],
  memo: NOTE_TAG_LIST[3],
};

export type SharedNote = {
  id: string;
  title: string;
  body: string;
  tag: NoteTag;
  url: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
};

export type PillType = '28_21_7' | '21_21_7' | '28_24_4' | 'custom';

export type TrackingMode = 'pill' | 'natural';

export type PillPresetId =
  | 'triquilar_28'
  | 'marvelon_28'
  | 'favoir_28'
  | 'ange_labelle_28'
  | 'droeth_yaz_28'
  | 'yazflex'
  | 'pill_21'
  | 'minipill'
  | 'natural'
  | 'custom';

export type PillGuideCategory = 'combined' | 'minipill' | 'none';

export type PillPresetMeta = {
  id: PillPresetId;
  label: string;
  shortLabel: string;
  category:
    | '28日タイプ'
    | '超低用量・連続投与'
    | '21日タイプ'
    | 'ミニピル'
    | '自然周期'
    | 'その他';
  description: string;
  trackingMode: TrackingMode;
  legacyPillType: PillType;
  activeDays: number;
  breakDays: number;
  isPlacebo: boolean;
  periodOffsetDays: number;
  periodDurationDays: number;
  supportsPeriodPrediction: boolean;
  guideCategory: PillGuideCategory;
};

export const PILL_PRESET_OPTIONS: PillPresetMeta[] = [
  {
    id: 'triquilar_28',
    label: 'トリキュラー28',
    shortLabel: 'トリキュラー28',
    category: '28日タイプ',
    description: '実薬21日＋偽薬7日（28日周期）',
    trackingMode: 'pill',
    legacyPillType: '28_21_7',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: true,
    periodOffsetDays: 2,
    periodDurationDays: 5,
    supportsPeriodPrediction: true,
    guideCategory: 'combined',
  },
  {
    id: 'marvelon_28',
    label: 'マーベロン28',
    shortLabel: 'マーベロン28',
    category: '28日タイプ',
    description: '実薬21日＋偽薬7日（28日周期）',
    trackingMode: 'pill',
    legacyPillType: '28_21_7',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: true,
    periodOffsetDays: 2,
    periodDurationDays: 5,
    supportsPeriodPrediction: true,
    guideCategory: 'combined',
  },
  {
    id: 'favoir_28',
    label: 'ファボワール28',
    shortLabel: 'ファボワール28',
    category: '28日タイプ',
    description: '実薬21日＋偽薬7日（28日周期）',
    trackingMode: 'pill',
    legacyPillType: '28_21_7',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: true,
    periodOffsetDays: 2,
    periodDurationDays: 5,
    supportsPeriodPrediction: true,
    guideCategory: 'combined',
  },
  {
    id: 'ange_labelle_28',
    label: 'アンジュ28 / ラベルフィーユ28',
    shortLabel: 'アンジュ・ラベル28',
    category: '28日タイプ',
    description: '実薬21日＋偽薬7日（28日周期）',
    trackingMode: 'pill',
    legacyPillType: '28_21_7',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: true,
    periodOffsetDays: 2,
    periodDurationDays: 5,
    supportsPeriodPrediction: true,
    guideCategory: 'combined',
  },
  {
    id: 'droeth_yaz_28',
    label: 'ドロエチ / ヤーズ（24+4）',
    shortLabel: 'ドロエチ・ヤーズ',
    category: '超低用量・連続投与',
    description: '実薬24日＋偽薬4日（28日周期）',
    trackingMode: 'pill',
    legacyPillType: '28_24_4',
    activeDays: 24,
    breakDays: 4,
    isPlacebo: true,
    periodOffsetDays: 2,
    periodDurationDays: 4,
    supportsPeriodPrediction: true,
    guideCategory: 'combined',
  },
  {
    id: 'yazflex',
    label: 'ヤーズフレックス',
    shortLabel: 'ヤーズフレックス',
    category: '超低用量・連続投与',
    description: '連続実薬（最大120日）＋休薬4日',
    trackingMode: 'pill',
    legacyPillType: 'custom',
    activeDays: 120,
    breakDays: 4,
    isPlacebo: false,
    periodOffsetDays: 1,
    periodDurationDays: 4,
    supportsPeriodPrediction: true,
    guideCategory: 'combined',
  },
  {
    id: 'pill_21',
    label: '21日タイプ（フリウェル・ルナベル等）',
    shortLabel: '21日タイプ',
    category: '21日タイプ',
    description: '実薬21日＋休薬7日（偽薬なし）',
    trackingMode: 'pill',
    legacyPillType: '21_21_7',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: false,
    periodOffsetDays: 2,
    periodDurationDays: 5,
    supportsPeriodPrediction: true,
    guideCategory: 'combined',
  },
  {
    id: 'minipill',
    label: 'ミニピル（連続服用）',
    shortLabel: 'ミニピル',
    category: 'ミニピル',
    description: '休薬なし・毎日連続服用（28日単位）',
    trackingMode: 'pill',
    legacyPillType: 'custom',
    activeDays: 28,
    breakDays: 0,
    isPlacebo: false,
    periodOffsetDays: 0,
    periodDurationDays: 5,
    supportsPeriodPrediction: false,
    guideCategory: 'minipill',
  },
  {
    id: 'natural',
    label: 'ピル未服用（自然周期）',
    shortLabel: '自然周期',
    category: '自然周期',
    description: '平均周期と生理記録から予定とPMSを算出',
    trackingMode: 'natural',
    legacyPillType: 'custom',
    activeDays: 28,
    breakDays: 0,
    isPlacebo: false,
    periodOffsetDays: 0,
    periodDurationDays: 5,
    supportsPeriodPrediction: true,
    guideCategory: 'none',
  },
  {
    id: 'custom',
    label: 'カスタム',
    shortLabel: 'カスタム',
    category: 'その他',
    description: '実薬・休薬日数や薬名を自由に設定',
    trackingMode: 'pill',
    legacyPillType: 'custom',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: true,
    periodOffsetDays: 2,
    periodDurationDays: 5,
    supportsPeriodPrediction: true,
    guideCategory: 'combined',
  },
];

export const PILL_PRESET_META: Record<PillPresetId, PillPresetMeta> =
  PILL_PRESET_OPTIONS.reduce(
    (acc, preset) => {
      acc[preset.id] = preset;
      return acc;
    },
    {} as Record<PillPresetId, PillPresetMeta>
  );

export const PILL_TYPE_OPTIONS: {
  id: PillType;
  label: string;
  shortLabel: string;
  activeDays: number;
  breakDays: number;
  isPlacebo: boolean;
}[] = [
  {
    id: '28_21_7',
    label: '28日（実薬21＋偽薬7）',
    shortLabel: '21+7偽薬',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: true,
  },
  {
    id: '21_21_7',
    label: '21日（実薬21＋休薬7）',
    shortLabel: '21+7休薬',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: false,
  },
  {
    id: '28_24_4',
    label: '28日（実薬24＋偽薬4）',
    shortLabel: '24+4偽薬',
    activeDays: 24,
    breakDays: 4,
    isPlacebo: true,
  },
  {
    id: 'custom',
    label: 'カスタム',
    shortLabel: 'カスタム',
    activeDays: 21,
    breakDays: 7,
    isPlacebo: true,
  },
];

export type PeriodCondition = 'good' | 'normal' | 'tired' | 'heavy';

export const PERIOD_CONDITION_LIST: {
  id: PeriodCondition;
  label: string;
}[] = [
  { id: 'good', label: '良好' },
  { id: 'normal', label: '普通' },
  { id: 'tired', label: 'だるい' },
  { id: 'heavy', label: 'つらい' },
];

export const PERIOD_CONDITION_META: Record<
  PeriodCondition,
  { id: PeriodCondition; label: string }
> = {
  good: PERIOD_CONDITION_LIST[0],
  normal: PERIOD_CONDITION_LIST[1],
  tired: PERIOD_CONDITION_LIST[2],
  heavy: PERIOD_CONDITION_LIST[3],
};

export type HealthSymptom =
  | 'cramps'
  | 'headache'
  | 'sleepy'
  | 'fatigue'
  | 'mood'
  | 'swelling'
  | 'nausea'
  | 'skin';

export const HEALTH_SYMPTOM_LIST: { id: HealthSymptom; label: string }[] = [
  { id: 'cramps', label: '腹痛' },
  { id: 'headache', label: '頭痛' },
  { id: 'sleepy', label: '眠気' },
  { id: 'fatigue', label: 'だるさ' },
  { id: 'mood', label: '気分の波' },
  { id: 'swelling', label: 'むくみ' },
  { id: 'nausea', label: '吐き気' },
  { id: 'skin', label: '肌荒れ' },
];

export const HEALTH_SYMPTOM_META: Record<
  HealthSymptom,
  { id: HealthSymptom; label: string }
> = HEALTH_SYMPTOM_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<HealthSymptom, { id: HealthSymptom; label: string }>
);

export type CareRequestTag =
  | 'rest'
  | 'quiet'
  | 'warm_drink'
  | 'sweet'
  | 'cuddle';

export const CARE_REQUEST_LIST: { id: CareRequestTag; label: string }[] = [
  { id: 'rest', label: 'ゆっくり過ごしたい' },
  { id: 'quiet', label: 'そっとしておいて' },
  { id: 'warm_drink', label: '温かいものがほしい' },
  { id: 'sweet', label: '甘いものが食べたい' },
  { id: 'cuddle', label: 'そばにいてほしい' },
];

export const CARE_REQUEST_META: Record<
  CareRequestTag,
  { id: CareRequestTag; label: string }
> = CARE_REQUEST_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CareRequestTag, { id: CareRequestTag; label: string }>
);

export type DailyHealthLog = {
  condition?: PeriodCondition;
  symptoms: HealthSymptom[];
  careRequest?: CareRequestTag | '';
  note: string;
  updatedAt: number;
};

export type PillConfig = {
  pillType: PillType;
  presetId?: PillPresetId;
  customName?: string;
  trackingMode?: TrackingMode;
  sheetStartDate: string; // ピル: シート開始日 / 自然周期: 基準となる前回生理開始日
  activeDays: number; // ピル: 実薬日数 (1..120) / 自然周期: 平均周期日数 (21..45)
  breakDays: number; // ピル: 休薬/偽薬日数 (0..14) / 自然周期: 0
  isPlacebo: boolean;
  periodOffsetDays: number; // 休薬/偽薬開始から何日後に生理が始まる目安か（例: 2）
  periodDurationDays: number; // 生理予定日数（例: 5）
  pmsLeadDays?: number; // 生理予定開始の何日前からPMS目安を表示するか（デフォルト: 7、0でオフ）
  reminderTime?: string; // 服用目安時刻 "HH:MM"（任意）
  remainingSheets?: number | null; // 手持ちの予備シート数（null/undefinedで未管理）
  updatedAt: number;
};

export type PillLogEntry = {
  takenAt: string; // "HH:MM"
};

export type PeriodRecord = {
  id: string;
  startDate: string; // "YYYY-MM-DD"
  endDate: string; // "YYYY-MM-DD"（任意・空文字可）
  condition: PeriodCondition;
  note: string;
  updatedAt: number;
};

export type PillReminderConfig = {
  enabled: boolean;
  time: string; // "HH:MM"（例: "22:00"）
  lastNotifiedDate?: string; // "YYYY-MM-DD"（JST）
  updatedAt?: number;
};

export type PillTrackerData = {
  config: PillConfig | null;
  reminder?: PillReminderConfig | null;
  pillLogs: Record<string, PillLogEntry>; // key: "YYYY-MM-DD"
  periodRecords: PeriodRecord[];
  dailyLogs: Record<string, DailyHealthLog>; // key: "YYYY-MM-DD"
};

export type ExpenseSplitMode = 'half' | 'full';

export type ExpenseRecord = {
  id: string;
  title: string;
  amount: number; // 円（正の整数）
  payerUid: string;
  splitMode: ExpenseSplitMode;
  date: string; // "YYYY-MM-DD"
  createdAt: number;
};

export type PackingItem = {
  id: string;
  label: string;
  checked: boolean;
};

export type PackingTemplate = {
  id: string;
  title: string;
  items: PackingItem[];
  updatedAt: number;
};
