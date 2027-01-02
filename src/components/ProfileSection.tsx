import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  Coffee,
  Heart,
  Pencil,
  RotateCcw,
  Sparkles,
  ThumbsUp,
  UserRound,
  X,
} from 'lucide-react';
import { resizeImageToDataUrl } from '../lib/imageResize';
import {
  AVATAR_BG_MAP,
  AVATAR_BG_OPTIONS,
  AVATAR_SYMBOL_OPTIONS,
  PROFILE_REACTION_META,
  PROFILE_REACTION_OPTIONS,
  STATUS_PRESETS,
  type AvatarBgKey,
  type PartnerReaction,
  type ProfileReactionKey,
  type UserProfile,
} from '../types/board';
import type { ProfileInput } from '../hooks/useFirestoreBoard';
import {
  AvatarSymbolIcon,
  normalizeAvatarSymbolKey,
} from './BoardIcons';

type ProfileSectionProps = {
  myProfile: UserProfile;
  partnerProfile: UserProfile | null;
  googlePhotoUrl: string;
  onSave: (input: ProfileInput) => Promise<void>;
  onQuickStatus: (statusMessage: string) => Promise<void>;
  onReactPartner: (
    key: ProfileReactionKey | null,
    targetStatusUpdatedAt: number
  ) => Promise<void>;
};

function formatStatusTimestamp(ts?: number): string {
  if (!ts || ts <= 0) return '';
  const dt = new Date(ts);
  if (Number.isNaN(dt.getTime())) return '';
  const now = new Date();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const isSameDay =
    dt.getFullYear() === now.getFullYear() &&
    dt.getMonth() === now.getMonth() &&
    dt.getDate() === now.getDate();
  if (isSameDay) {
    return `${hh}:${mm}`;
  }
  return `${dt.getMonth() + 1}/${dt.getDate()} ${hh}:${mm}`;
}

function isReactionActiveForStatus(
  reaction: PartnerReaction | null | undefined,
  targetStatusTime: number
): reaction is PartnerReaction {
  if (!reaction) return false;
  if (reaction.targetStatusUpdatedAt === 0 || targetStatusTime === 0) {
    return true;
  }
  return reaction.targetStatusUpdatedAt === targetStatusTime;
}

function ReactionIcon({
  reactionKey,
  className = 'w-3.5 h-3.5',
}: {
  reactionKey: ProfileReactionKey;
  className?: string;
}) {
  switch (reactionKey) {
    case 'heart':
      return <Heart className={className} strokeWidth={1.75} />;
    case 'coffee':
      return <Coffee className={className} strokeWidth={1.75} />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={1.75} />;
    case 'thumbsUp':
      return <ThumbsUp className={className} strokeWidth={1.75} />;
  }
}

function AvatarCircle({
  avatarType,
  avatarEmoji,
  avatarBg,
  avatarImage,
  size = 'md',
}: {
  avatarType: 'emoji' | 'image';
  avatarEmoji: string;
  avatarBg: AvatarBgKey;
  avatarImage: string;
  size?: 'md' | 'lg';
}) {
  const [imgError, setImgError] = useState(false);
  const sizeClass = size === 'lg' ? 'w-13 h-13' : 'w-10 h-10';
  const iconSize = size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';
  const showImage = avatarType === 'image' && Boolean(avatarImage) && !imgError;

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden ring-1 ring-white/85 shadow-[0_2px_8px_-2px_rgba(30,58,76,0.14)] flex items-center justify-center shrink-0 ${
        showImage
          ? 'bg-white/60'
          : `${AVATAR_BG_MAP[avatarBg]} avatar-symbol-circle text-[#1E3A4C]`
      }`}
    >
      {showImage ? (
        <img
          src={avatarImage}
          alt="プロフィールアイコン"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <AvatarSymbolIcon symbolKey={avatarEmoji} className={iconSize} />
      )}
    </div>
  );
}

export function ProfileSection({
  myProfile,
  partnerProfile,
  googlePhotoUrl,
  onSave,
  onQuickStatus,
  onReactPartner,
}: ProfileSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(myProfile.displayName);
  const [statusMessage, setStatusMessage] = useState(myProfile.statusMessage);
  const [avatarType, setAvatarType] = useState<'emoji' | 'image'>(
    myProfile.avatarType
  );
  const [avatarSymbol, setAvatarSymbol] = useState(
    normalizeAvatarSymbolKey(myProfile.avatarEmoji)
  );
  const [avatarBg, setAvatarBg] = useState<AvatarBgKey>(myProfile.avatarBg);
  const [avatarImage, setAvatarImage] = useState(myProfile.avatarImage);
  const [imageError, setImageError] = useState<string | null>(null);
  const [resizing, setResizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [updatingReaction, setUpdatingReaction] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const myStatusTime = myProfile.statusMessage
    ? (myProfile.statusUpdatedAt ?? myProfile.updatedAt)
    : 0;
  const partnerStatusTime = partnerProfile?.statusMessage
    ? (partnerProfile.statusUpdatedAt ?? partnerProfile.updatedAt)
    : 0;

  const myStatusTimeLabel = formatStatusTimestamp(myStatusTime);
  const partnerStatusTimeLabel = formatStatusTimestamp(partnerStatusTime);

  // パートナーから自分への有効なリアクション
  const receivedReaction = isReactionActiveForStatus(
    partnerProfile?.partnerReaction,
    myStatusTime
  )
    ? partnerProfile?.partnerReaction ?? null
    : null;

  // 自分からパートナーへの有効なリアクション
  const sentReaction = isReactionActiveForStatus(
    myProfile.partnerReaction,
    partnerStatusTime
  )
    ? myProfile.partnerReaction ?? null
    : null;

  const isCustomStatusActive =
    Boolean(myProfile.statusMessage) &&
    !(STATUS_PRESETS as readonly string[]).includes(myProfile.statusMessage);

  const openEdit = () => {
    setDisplayName(myProfile.displayName);
    setStatusMessage(myProfile.statusMessage);
    setAvatarType(myProfile.avatarType);
    setAvatarSymbol(normalizeAvatarSymbolKey(myProfile.avatarEmoji));
    setAvatarBg(myProfile.avatarBg);
    setAvatarImage(myProfile.avatarImage);
    setImageError(null);
    setIsEditing(true);
  };

  const handleQuickPresetTap = async (preset: string) => {
    if (updatingStatus) return;
    setUpdatingStatus(true);
    try {
      const nextStatus = myProfile.statusMessage === preset ? '' : preset;
      await onQuickStatus(nextStatus);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleClearStatus = async () => {
    if (updatingStatus || !myProfile.statusMessage) return;
    setUpdatingStatus(true);
    try {
      await onQuickStatus('');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleReactionTap = async (key: ProfileReactionKey) => {
    if (updatingReaction || !partnerProfile) return;
    setUpdatingReaction(true);
    try {
      const nextKey = sentReaction?.key === key ? null : key;
      await onReactPartner(nextKey, partnerStatusTime);
    } finally {
      setUpdatingReaction(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImageError(null);
    setResizing(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 160, 0.82);
      setAvatarImage(dataUrl);
      setAvatarType('image');
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : '画像の読み込みに失敗しました。'
      );
    } finally {
      setResizing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || resizing) return;
    setSaving(true);
    try {
      await onSave({
        displayName,
        statusMessage,
        avatarType: avatarType === 'image' && avatarImage ? 'image' : 'emoji',
        avatarEmoji: avatarSymbol,
        avatarBg,
        avatarImage,
      });
      setIsEditing(false);
    } catch {
      // エラーは上部の共通バナーに表示される
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="liquid-glass rounded-[28px] p-4">
      {!isEditing ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            {/* 自分 */}
            <div className="liquid-surface rounded-2xl p-3 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarCircle
                    key={`${myProfile.avatarType}-${myProfile.avatarImage}`}
                    avatarType={myProfile.avatarType}
                    avatarEmoji={myProfile.avatarEmoji}
                    avatarBg={myProfile.avatarBg}
                    avatarImage={myProfile.avatarImage}
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-medium text-[#5C7A8C]">
                      あなた
                    </p>
                    <p className="text-[13px] font-semibold text-[#1E3A4C] truncate">
                      {myProfile.displayName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openEdit}
                  title="プロフィールを編集"
                  aria-label="プロフィールを編集"
                  className="p-1.5 rounded-full text-[#5C7A8C] hover:text-[#1E3A4C] hover:bg-white/70 transition shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={openEdit}
                  className="w-full text-left rounded-xl bg-white/55 border border-white/75 px-2.5 py-2 text-[11px] leading-snug hover:bg-white/80 transition cursor-pointer"
                >
                  {myProfile.statusMessage ? (
                    <div className="space-y-0.5">
                      <p className="text-[#1E3A4C] break-words">
                        {myProfile.statusMessage}
                      </p>
                      {myStatusTimeLabel && (
                        <p className="text-[9.5px] text-[#7D99AA] tabular-nums">
                          {myStatusTimeLabel}
                        </p>
                      )}
                    </div>
                  ) : (
                    <span className="text-[#7D99AA]">ステータスを入力</span>
                  )}
                </button>

                {/* パートナーから届いたリアクション（さりげないピル表示） */}
                {receivedReaction && partnerProfile && (
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#CFEBF8]/65 border border-white/80 text-[10px] font-medium text-[#2B6E88] max-w-full">
                    <ReactionIcon
                      reactionKey={receivedReaction.key}
                      className="w-3 h-3 text-[#4AA3C2] shrink-0"
                    />
                    <span className="truncate">
                      {PROFILE_REACTION_META[receivedReaction.key].label}
                    </span>
                    {receivedReaction.updatedAt > 0 && (
                      <span className="text-[9.5px] text-[#5C7A8C] tabular-nums shrink-0">
                        {formatStatusTimestamp(receivedReaction.updatedAt)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* パートナー */}
            <div className="liquid-surface rounded-2xl p-3 flex flex-col justify-between gap-2.5">
              {partnerProfile ? (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarCircle
                      key={`${partnerProfile.avatarType}-${partnerProfile.avatarImage}`}
                      avatarType={partnerProfile.avatarType}
                      avatarEmoji={partnerProfile.avatarEmoji}
                      avatarBg={partnerProfile.avatarBg}
                      avatarImage={partnerProfile.avatarImage}
                    />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium text-[#4AA3C2]">
                        パートナー
                      </p>
                      <p className="text-[13px] font-semibold text-[#1E3A4C] truncate">
                        {partnerProfile.displayName}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="w-full rounded-xl bg-white/55 border border-white/75 px-2.5 py-2 text-[11px] leading-snug">
                      {partnerProfile.statusMessage ? (
                        <div className="space-y-0.5">
                          <p className="text-[#1E3A4C] break-words">
                            {partnerProfile.statusMessage}
                          </p>
                          {partnerStatusTimeLabel && (
                            <p className="text-[9.5px] text-[#7D99AA] tabular-nums">
                              {partnerStatusTimeLabel}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#7D99AA]">未設定</span>
                      )}
                    </div>

                    {/* パートナーへのワンタップリアクション（自分の profiles/{myUid} に保存） */}
                    <div
                      className="flex items-center justify-between gap-1"
                      role="group"
                      aria-label="パートナーへのリアクション"
                    >
                      {PROFILE_REACTION_OPTIONS.map((opt) => {
                        const active = sentReaction?.key === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={updatingReaction}
                            onClick={() => void handleReactionTap(opt.key)}
                            title={opt.label}
                            aria-label={`${opt.label}を送る`}
                            aria-pressed={active}
                            className={`flex-1 h-7 rounded-full flex items-center justify-center transition cursor-pointer disabled:opacity-50 ${
                              active
                                ? 'bg-[#4AA3C2] text-white shadow-xs'
                                : 'bg-white/60 border border-white/80 text-[#5C7A8C] hover:bg-white/90 hover:text-[#1E3A4C]'
                            }`}
                          >
                            <ReactionIcon
                              reactionKey={opt.key}
                              className="w-3.5 h-3.5"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center py-2 gap-1.5">
                  <div className="w-9 h-9 rounded-full bg-white/60 border border-white/80 flex items-center justify-center text-[#7D99AA]">
                    <UserRound className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <p className="text-[11px] font-medium text-[#7D99AA]">
                    パートナー未登録
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* ワンタップ気分・ステータスバー */}
          <div className="pt-2.5 border-t border-white/60">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {isCustomStatusActive && (
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => void handleClearStatus()}
                  aria-label="ステータスを解除"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/75 border border-white/90 text-[11px] font-medium text-[#5C7A8C] hover:text-[#1E3A4C] transition cursor-pointer disabled:opacity-50"
                >
                  <X className="w-3 h-3" strokeWidth={1.75} />
                  <span>解除</span>
                </button>
              )}
              {STATUS_PRESETS.map((preset) => {
                const active = myProfile.statusMessage === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => void handleQuickPresetTap(preset)}
                    aria-pressed={active}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-[#4AA3C2] text-white shadow-xs'
                        : 'bg-white/60 border border-white/80 text-[#476B80] hover:bg-white/90'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold text-[#1E3A4C]">
              プロフィール編集
            </h2>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="text-xs font-medium text-[#5C7A8C] hover:text-[#1E3A4C] px-2 py-1 rounded-full hover:bg-white/60 transition cursor-pointer"
            >
              閉じる
            </button>
          </div>

          {/* プレビュー */}
          <div className="liquid-surface rounded-2xl p-3 flex items-center gap-3">
            <AvatarCircle
              key={`${avatarType}-${avatarImage}`}
              avatarType={avatarType}
              avatarEmoji={avatarSymbol}
              avatarBg={avatarBg}
              avatarImage={avatarImage}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-[#1E3A4C] truncate">
                {displayName.trim() || '自分'}
              </p>
              <p className="text-xs text-[#5C7A8C] truncate mt-0.5">
                {statusMessage.trim() || 'ステータス未設定'}
              </p>
            </div>
          </div>

          {/* アイコン切替 Segmented Control */}
          <div className="space-y-3">
            <div className="liquid-segment p-1 rounded-full flex gap-1">
              <button
                type="button"
                onClick={() => setAvatarType('emoji')}
                className={`flex-1 py-1.5 rounded-full text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  avatarType === 'emoji'
                    ? 'liquid-segment-active'
                    : 'text-[#5C7A8C]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>シンボル</span>
              </button>
              <button
                type="button"
                onClick={() => setAvatarType('image')}
                className={`flex-1 py-1.5 rounded-full text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  avatarType === 'image'
                    ? 'liquid-segment-active'
                    : 'text-[#5C7A8C]'
                }`}
              >
                <Camera className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>写真</span>
              </button>
            </div>

            {avatarType === 'emoji' ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_SYMBOL_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      title={opt.label}
                      aria-label={opt.label}
                      onClick={() => setAvatarSymbol(opt.key)}
                      className={`w-9 h-9 rounded-2xl flex items-center justify-center transition cursor-pointer ${
                        avatarSymbol === opt.key
                          ? 'bg-[#4AA3C2] text-white shadow-sm'
                          : 'bg-white/60 border border-white/80 text-[#3F6378] hover:bg-white/85'
                      }`}
                    >
                      <AvatarSymbolIcon symbolKey={opt.key} className="w-4 h-4" />
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[11px] font-medium text-[#5C7A8C]">
                    背景色
                  </span>
                  {AVATAR_BG_OPTIONS.map((bg) => (
                    <button
                      key={bg.key}
                      type="button"
                      onClick={() => setAvatarBg(bg.key)}
                      title={bg.label}
                      aria-label={bg.label}
                      className={`w-6 h-6 rounded-full transition cursor-pointer ${bg.bgClass} ${
                        avatarBg === bg.key
                          ? 'ring-2 ring-[#4AA3C2] ring-offset-2 ring-offset-white/60'
                          : 'ring-1 ring-white/90'
                      }`}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={resizing}
                    className="liquid-pill inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-medium text-[#1E3A4C] cursor-pointer"
                  >
                    <Camera
                      className="w-3.5 h-3.5 text-[#4AA3C2]"
                      strokeWidth={1.75}
                    />
                    <span>{resizing ? '処理中...' : '写真を選択'}</span>
                  </button>
                  {googlePhotoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarImage(googlePhotoUrl);
                        setImageError(null);
                      }}
                      className="liquid-pill inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-medium text-[#5C7A8C] hover:text-[#1E3A4C] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Googleアイコン</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#7D99AA]">
                  選択した写真は正方形にリサイズして保存されます
                </p>
                {imageError && (
                  <p className="text-[11px] font-medium text-rose-700">
                    {imageError}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ニックネーム */}
          <div>
            <label
              htmlFor="profile-name"
              className="block text-[11px] font-medium text-[#5C7A8C] mb-1.5"
            >
              名前
            </label>
            <input
              id="profile-name"
              type="text"
              maxLength={20}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="名前を入力"
              className="liquid-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
            />
          </div>

          {/* ステータスメッセージ */}
          <div>
            <label
              htmlFor="profile-status"
              className="block text-[11px] font-medium text-[#5C7A8C] mb-1.5"
            >
              ステータス
            </label>
            <input
              id="profile-status"
              type="text"
              maxLength={50}
              value={statusMessage}
              onChange={(e) => setStatusMessage(e.target.value)}
              placeholder="ステータスメッセージを入力"
              className="liquid-input w-full px-3.5 py-2.5 rounded-2xl text-sm"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {STATUS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setStatusMessage((prev) => (prev === preset ? '' : preset))
                  }
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                    statusMessage === preset
                      ? 'bg-[#4AA3C2] text-white shadow-xs'
                      : 'bg-white/60 border border-white/80 hover:bg-white/90 text-[#476B80]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 justify-end pt-1">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 rounded-2xl text-xs font-medium text-[#5C7A8C] hover:bg-white/60 transition cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={saving || resizing}
              className="liquid-btn-primary px-5 py-2 rounded-2xl text-xs font-medium cursor-pointer"
            >
              {saving ? '保存中...' : '保存'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
