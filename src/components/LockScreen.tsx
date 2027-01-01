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
    <div className="min-h-[85vh] flex flex-col items-center justify-center">
      <div className="ice-card rounded-[32px] p-8 w-full text-center">
        <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-[#B8E3F5] to-[#7CC9E8] flex items-center justify-center shadow-md border-2 border-white mb-5">
          <ScanFace className="w-8 h-8 text-white" />
        </div>

        <h1 className="text-xl font-extrabold text-[#2C4966] mb-1">ロック中</h1>
        <p className="text-xs font-medium text-[#6B8AA6] mb-6">
          Face ID / Touch ID でロックを解除してね
        </p>

        {feedback && (
          <div
            className={`mb-4 rounded-2xl px-3.5 py-2.5 text-xs font-bold text-left border ${
              feedback.type === 'error'
                ? 'bg-[#FFF3F6] border-[#FAD4DE] text-[#B84A66]'
                : 'bg-[#F2FAFF] border-[#D8EEF9] text-[#4C87B0]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <button
          type="button"
          onClick={onUnlock}
          disabled={busy}
          className="ice-btn w-full py-3.5 rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Unlock className="w-4 h-4" />
          <span>{busy ? '認証中...' : 'Face ID / Touch ID で解除する'}</span>
        </button>

        <div className="mt-4 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={onSkip}
            disabled={busy}
            className="w-full py-2 rounded-2xl text-xs font-bold text-[#6B8AA6] hover:text-[#2C4966] hover:bg-[#F0F8FF] transition cursor-pointer"
          >
            スキップして開く
          </button>
          <button
            type="button"
            onClick={onDisableLock}
            disabled={busy}
            className="w-full py-1.5 rounded-2xl text-[11px] font-medium text-[#8DA8BC] hover:text-[#5A85A8] transition cursor-pointer"
          >
            ロック設定をOFFにする
          </button>
        </div>
      </div>
    </div>
  );
}
