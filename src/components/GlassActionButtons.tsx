import { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';

type ButtonSize = 'sm' | 'md';

type GlassDeleteButtonProps = {
  onDelete: () => void | Promise<void>;
  ariaLabel?: string;
  title?: string;
  size?: ButtonSize;
  confirm?: boolean;
  confirmLabel?: string;
  disabled?: boolean;
  className?: string;
};

/**
 * 警告・削除用 ローズガラスボタン
 * - 通常時: 正円の淡いローズ Liquid Glass（一覧内では控えめな opacity-80）
 * - confirm=true 時: 1回目タップでローズガラスの [ 削除 ] ピルへ変形し、
 *   3秒経過または外側タップで自動的に元へ戻るインライン2段階確認
 */
export function GlassDeleteButton({
  onDelete,
  ariaLabel = '削除',
  title = '削除',
  size = 'sm',
  confirm = true,
  confirmLabel = '削除',
  disabled = false,
  className = '',
}: GlassDeleteButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!confirming) return;

    const timer = window.setTimeout(() => {
      setConfirming(false);
    }, 3000);

    const handleOutsidePointer = (event: PointerEvent) => {
      if (btnRef.current && !btnRef.current.contains(event.target as Node)) {
        setConfirming(false);
      }
    };

    document.addEventListener('pointerdown', handleOutsidePointer);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', handleOutsidePointer);
    };
  }, [confirming]);

  const handleClick = async () => {
    if (disabled || busy) return;
    if (confirm && !confirming) {
      setConfirming(true);
      return;
    }

    setBusy(true);
    try {
      await onDelete();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const circleSize = size === 'md' ? 'w-8 h-8' : 'w-7 h-7';
  const pillSize = size === 'md' ? 'h-8 px-3 text-[11px]' : 'h-7 px-2.5 text-[10.5px]';
  const iconSize = size === 'md' ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5';

  return (
    <button
      ref={btnRef}
      type="button"
      disabled={disabled || busy}
      onClick={() => void handleClick()}
      title={confirming ? `${confirmLabel}を確定` : title}
      aria-label={confirming ? `${ariaLabel}を確定` : ariaLabel}
      className={`rounded-full inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer font-medium whitespace-nowrap ${
        confirming
          ? `liquid-btn-delete-confirm ${pillSize} opacity-100`
          : `liquid-btn-delete ${circleSize} opacity-80 hover:opacity-100 active:opacity-100`
      } ${className}`}
    >
      <Trash2 className={iconSize} strokeWidth={1.75} />
      {confirming && <span>{busy ? '...' : confirmLabel}</span>}
    </button>
  );
}

type GlassCloseButtonProps = {
  onClick: () => void;
  ariaLabel?: string;
  title?: string;
  size?: ButtonSize;
  label?: string;
  disabled?: boolean;
  className?: string;
};

/**
 * 閉じる・クリア用 アイスガラスボタン（横長カプセル／ピル型）
 */
export function GlassCloseButton({
  onClick,
  ariaLabel = '閉じる',
  title = '閉じる',
  size = 'md',
  label,
  disabled = false,
  className = '',
}: GlassCloseButtonProps) {
  const sizeClass = label
    ? size === 'md'
      ? 'h-8 px-3.5 text-xs'
      : 'h-7 px-2.5 text-[11px]'
    : size === 'md'
      ? 'h-8 w-11'
      : 'h-7 w-9';
  const iconSize = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={title}
      aria-label={ariaLabel}
      className={`liquid-btn-close rounded-full inline-flex items-center justify-center gap-1 shrink-0 cursor-pointer font-medium whitespace-nowrap ${sizeClass} ${className}`}
    >
      <X className={iconSize} strokeWidth={1.75} />
      {label && <span>{label}</span>}
    </button>
  );
}
