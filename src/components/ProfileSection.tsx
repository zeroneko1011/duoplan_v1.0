import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Pencil, RotateCcw, Smile, UserRound } from 'lucide-react';
import { resizeImageToDataUrl } from '../lib/imageResize';
import {
  AVATAR_BG_MAP,
  AVATAR_BG_OPTIONS,
  AVATAR_EMOJI_OPTIONS,
  STATUS_PRESETS,
  type AvatarBgKey,
  type UserProfile,
} from '../types/board';
import type { ProfileInput } from '../hooks/useFirestoreBoard';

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
  const sizeClass = size === 'lg' ? 'w-14 h-14 text-2xl' : 'w-11 h-11 text-xl';
  const showImage = avatarType === 'image' && Boolean(avatarImage) && !imgError;

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden border-2 border-white shadow-sm flex items-center justify-center shrink-0 ${
        showImage ? 'bg-[#EAF6FF]' : AVATAR_BG_MAP[avatarBg]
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
        <span aria-hidden="true">{avatarEmoji}</span>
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
  const [avatarEmoji, setAvatarEmoji] = useState(myProfile.avatarEmoji);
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
    setAvatarEmoji(myProfile.avatarEmoji);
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
        avatarEmoji,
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
    <section className="ice-card rounded-[28px] p-4">
      {!isEditing ? (
        <div className="grid grid-cols-2 gap-3">
          {/* 自分のプロフィール */}
          <div className="rounded-2xl bg-[#F5FBFF] border border-[#DCEFF9] p-3 flex flex-col justify-between gap-2.5">
            <div className="flex items-start justify-between gap-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <AvatarCircle
                  key={`${myProfile.avatarType}-${myProfile.avatarImage}`}
                  avatarType={myProfile.avatarType}
                  avatarEmoji={myProfile.avatarEmoji}
                  avatarBg={myProfile.avatarBg}
                  avatarImage={myProfile.avatarImage}
                />
                <div className="min-w-0">
                  <span className="inline-block text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-[#EAF6FF] text-[#4C87B0] mb-0.5">
                    あなた
                  </span>
                  <p className="text-xs font-extrabold text-[#2C4966] truncate">
                    {myProfile.displayName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openEdit}
                title="プロフィールを編集"
                aria-label="プロフィールを編集"
                className="p-1.5 rounded-full text-[#6B8AA6] hover:text-[#2C4966] hover:bg-white transition shrink-0 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={openEdit}
              className="w-full text-left rounded-xl bg-white/90 border border-[#E2F2FB] px-2.5 py-2 text-[11px] font-medium leading-snug hover:border-[#B8E3F5] transition cursor-pointer"
            >
              {myProfile.statusMessage ? (
                <span className="text-[#2C4966] break-words">
                  {myProfile.statusMessage}
                </span>
              ) : (
                <span className="text-[#96B2C7]">ひとことを設定...</span>
              )}
            </button>
          </div>

          {/* パートナーのプロフィール */}
          <div className="rounded-2xl bg-[#F8FCFF] border border-[#E4F2FA] p-3 flex flex-col justify-between gap-2.5">
            {partnerProfile ? (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <AvatarCircle
                    key={`${partnerProfile.avatarType}-${partnerProfile.avatarImage}`}
                    avatarType={partnerProfile.avatarType}
                    avatarEmoji={partnerProfile.avatarEmoji}
                    avatarBg={partnerProfile.avatarBg}
                    avatarImage={partnerProfile.avatarImage}
                  />
                  <div className="min-w-0">
                    <span className="inline-block text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-[#EEF3FF] text-[#5C73A8] mb-0.5">
                      パートナー
                    </span>
                    <p className="text-xs font-extrabold text-[#2C4966] truncate">
                      {partnerProfile.displayName}
                    </p>
                  </div>
                </div>

                <div className="w-full rounded-xl bg-white/90 border border-[#E6F3FB] px-2.5 py-2 text-[11px] font-medium leading-snug">
                  {partnerProfile.statusMessage ? (
                    <span className="text-[#2C4966] break-words">
                      {partnerProfile.statusMessage}
                    </span>
                  ) : (
                    <span className="text-[#96B2C7]">まだひとことなし ❄️</span>
                  )}
                </div>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-2 gap-1.5">
                <div className="w-10 h-10 rounded-full bg-[#EAF6FF] border-2 border-white flex items-center justify-center text-[#8DB9D6]">
                  <UserRound className="w-5 h-5" />
                </div>
                <p className="text-[11px] font-bold text-[#8DA8BC]">
                  パートナー待機中 ❄️
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#2C4966]">
              プロフィールを編集
            </h2>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="text-xs font-bold text-[#6B8AA6] hover:text-[#2C4966] px-2 py-1 rounded-full hover:bg-[#F0F8FF] transition cursor-pointer"
            >
              閉じる
            </button>
          </div>

          {/* プレビュー */}
          <div className="flex items-center gap-3 rounded-2xl bg-[#F2FAFF] border border-[#DCEFF9] p-3">
            <AvatarCircle
              key={`${avatarType}-${avatarImage}`}
              avatarType={avatarType}
              avatarEmoji={avatarEmoji}
              avatarBg={avatarBg}
              avatarImage={avatarImage}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#2C4966] truncate">
                {displayName.trim() || 'じぶん'}
              </p>
              <p className="text-xs font-medium text-[#6B8AA6] truncate mt-0.5">
                {statusMessage.trim() || 'ひとことメッセージ未設定'}
              </p>
            </div>
          </div>

          {/* アイコン設定タブ */}
          <div className="space-y-2.5">
            <div className="flex gap-1.5 bg-[#EAF6FF] p-1 rounded-full">
              <button
                type="button"
                onClick={() => setAvatarType('emoji')}
                className={`flex-1 py-1.5 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  avatarType === 'emoji'
                    ? 'bg-white text-[#2C4966] shadow-sm'
                    : 'text-[#6B8AA6]'
                }`}
              >
                <Smile className="w-3.5 h-3.5" />
                <span>絵文字アイコン</span>
              </button>
              <button
                type="button"
                onClick={() => setAvatarType('image')}
                className={`flex-1 py-1.5 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  avatarType === 'image'
                    ? 'bg-white text-[#2C4966] shadow-sm'
                    : 'text-[#6B8AA6]'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>写真アイコン</span>
              </button>
            </div>

            {avatarType === 'emoji' ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_EMOJI_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setAvatarEmoji(emoji)}
                      className={`w-9 h-9 rounded-2xl text-lg flex items-center justify-center transition cursor-pointer ${
                        avatarEmoji === emoji
                          ? 'bg-[#7CC9E8] shadow-sm scale-105'
                          : 'bg-[#F0F8FF] hover:bg-[#E1F3FC]'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-[#6B8AA6]">
                    背景色:
                  </span>
                  {AVATAR_BG_OPTIONS.map((bg) => (
                    <button
                      key={bg.key}
                      type="button"
                      onClick={() => setAvatarBg(bg.key)}
                      title={bg.label}
                      aria-label={bg.label}
                      className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${bg.bgClass} ${
                        avatarBg === bg.key
                          ? 'border-[#2C4966] scale-110'
                          : 'border-white shadow-sm'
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#EAF6FF] hover:bg-[#DCF1FC] text-xs font-bold text-[#3D7CA3] transition cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{resizing ? '変換中...' : '端末から写真を選ぶ'}</span>
                  </button>
                  {googlePhotoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarImage(googlePhotoUrl);
                        setImageError(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white border border-[#CBEAF8] hover:bg-[#F5FBFF] text-xs font-bold text-[#6B8AA6] transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Googleアイコン</span>
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-[#8DA8BC]">
                  ※ 選んだ写真は自動で正方形に軽量リサイズして保存されます
                </p>
                {imageError && (
                  <p className="text-[11px] font-bold text-[#B84A66]">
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
              className="block text-[11px] font-bold text-[#6B8AA6] mb-1"
            >
              ニックネーム
            </label>
            <input
              id="profile-name"
              type="text"
              maxLength={20}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="ニックネームを入力"
              className="w-full px-3.5 py-2 rounded-2xl border border-[#CBEAF8] bg-[#F8FCFF] text-sm font-medium text-[#2C4966] focus:outline-none focus:ring-2 focus:ring-[#7CC9E8]"
            />
          </div>

          {/* ステータスメッセージ */}
          <div>
            <label
              htmlFor="profile-status"
              className="block text-[11px] font-bold text-[#6B8AA6] mb-1"
            >
              ステータスメッセージ
            </label>
            <input
              id="profile-status"
              type="text"
              maxLength={50}
              value={statusMessage}
              onChange={(e) => setStatusMessage(e.target.value)}
              placeholder="いまの気分やひとことを書こう"
              className="w-full px-3.5 py-2 rounded-2xl border border-[#CBEAF8] bg-[#F8FCFF] text-sm font-medium text-[#2C4966] focus:outline-none focus:ring-2 focus:ring-[#7CC9E8]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {STATUS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setStatusMessage(preset)}
                  className="px-2.5 py-1 rounded-full bg-[#EAF6FF] hover:bg-[#DCF1FC] text-[11px] font-bold text-[#5A85A8] transition cursor-pointer"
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
              className="px-4 py-2 rounded-2xl text-xs font-bold text-[#6B8AA6] hover:bg-[#F0F8FF] transition cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={saving || resizing}
              className="ice-btn px-5 py-2 rounded-2xl text-xs font-bold cursor-pointer"
            >
              {saving ? '保存中...' : '保存する'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
