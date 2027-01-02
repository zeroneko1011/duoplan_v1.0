import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  Pencil,
  RotateCcw,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { resizeImageToDataUrl } from '../lib/imageResize';
import {
  AVATAR_BG_MAP,
  AVATAR_BG_OPTIONS,
  AVATAR_SYMBOL_OPTIONS,
  STATUS_PRESETS,
  type AvatarBgKey,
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
};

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
        showImage ? 'bg-white/60' : `${AVATAR_BG_MAP[avatarBg]} text-[#1E3A4C]`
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

            <button
              type="button"
              onClick={openEdit}
              className="w-full text-left rounded-xl bg-white/55 border border-white/75 px-2.5 py-2 text-[11px] leading-snug hover:bg-white/80 transition cursor-pointer"
            >
              {myProfile.statusMessage ? (
                <span className="text-[#1E3A4C] break-words">
                  {myProfile.statusMessage}
                </span>
              ) : (
                <span className="text-[#7D99AA]">ステータスを入力</span>
              )}
            </button>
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

                <div className="w-full rounded-xl bg-white/55 border border-white/75 px-2.5 py-2 text-[11px] leading-snug">
                  {partnerProfile.statusMessage ? (
                    <span className="text-[#1E3A4C] break-words">
                      {partnerProfile.statusMessage}
                    </span>
                  ) : (
                    <span className="text-[#7D99AA]">未設定</span>
                  )}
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
                    <Camera className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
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
                  onClick={() => setStatusMessage(preset)}
                  className="px-2.5 py-1 rounded-full bg-white/60 border border-white/80 hover:bg-white/90 text-[11px] font-medium text-[#476B80] transition cursor-pointer"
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
