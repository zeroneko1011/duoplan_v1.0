import { ScanFace, Unlock } from 'lucide-react';
import type { LockFeedback } from '../hooks/useBiometricLock';

type LockScreenProps = {
  busy: boolean;
  feedback: LockFeedback | null;
  onUnlock: () => void;
  onSkip: () => void;
  onDisableLock: () => void;
};

export function LockScreen({
  busy,
  feedback,
  onUnlock,
  onSkip,
  onDisableLock,
}: LockScreenProps) {
  return (
    <div className="min-h-[82dvh] flex flex-col items-center justify-center">
      <div className="liquid-glass rounded-[32px] p-8 w-full text-center">
        <div className="liquid-surface w-16 h-16 mx-auto rounded-[20px] flex items-center justify-center mb-5 text-[#4AA3C2]">
          <ScanFace className="w-7 h-7" strokeWidth={1.75} />
        </div>

        <h1 className="text-lg font-semibold text-[#1E3A4C] mb-1">ロック中</h1>
        <p className="text-xs text-[#5C7A8C] mb-6">
          Face ID または Touch ID で解除してください
        </p>

        {feedback && (
          <div
            className={`mb-4 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-left border ${
              feedback.type === 'error'
                ? 'bg-rose-50/85 border-rose-200/80 text-rose-800'
                : 'bg-white/65 border-white/80 text-[#3B6B80]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <button
          type="button"
          onClick={onUnlock}
          disabled={busy}
          className="liquid-btn-primary w-full py-3.5 rounded-2xl text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
        >
          <Unlock className="w-4 h-4" strokeWidth={1.75} />
          <span>{busy ? '認証中...' : 'ロックを解除'}</span>
        </button>

        <div className="mt-4 flex flex-col gap-1">
          <button
            type="button"
            onClick={onSkip}
            disabled={busy}
            className="w-full py-2 rounded-2xl text-xs font-medium text-[#5C7A8C] hover:text-[#1E3A4C] hover:bg-white/55 transition cursor-pointer"
          >
            スキップして開く
          </button>
          <button
            type="button"
            onClick={onDisableLock}
            disabled={busy}
            className="w-full py-1.5 rounded-2xl text-[11px] text-[#7D99AA] hover:text-[#5C7A8C] transition cursor-pointer"
          >
            ロックをオフにする
          </button>
        </div>
      </div>
    </div>
  );
}
