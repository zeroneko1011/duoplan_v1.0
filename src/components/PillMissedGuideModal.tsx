import { useEffect, useState } from 'react';
import { AlertCircle, Clock, HelpCircle, X } from 'lucide-react';
import type { PillGuideCategory } from '../types/board';

type PillMissedGuideModalProps = {
  open: boolean;
  initialCategory: PillGuideCategory;
  drugLabel?: string;
  reminderTime?: string;
  onClose: () => void;
};

type GuideTab = 'combined' | 'minipill';

export function PillMissedGuideModal({
  open,
  initialCategory,
  drugLabel,
  reminderTime,
  onClose,
}: PillMissedGuideModalProps) {
  const [tab, setTab] = useState<GuideTab>(
    initialCategory === 'minipill' ? 'minipill' : 'combined'
  );

  useEffect(() => {
    if (!open) return;
    setTab(initialCategory === 'minipill' ? 'minipill' : 'combined');
  }, [open, initialCategory]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="飲み忘れたときの確認ガイド"
    >
      {/* 背景オーバーレイ */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#1E3A4C]/25 backdrop-blur-xs"
      />

      {/* Liquid Glass ローズシート */}
      <div
        className="liquid-glass-rose relative z-10 w-full max-w-md max-h-[82dvh] overflow-y-auto rounded-[28px] p-5 space-y-4"
        style={{ background: 'rgba(255, 247, 250, 0.92)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5">
              <HelpCircle
                className="w-4 h-4 text-[#D47292] shrink-0"
                strokeWidth={1.75}
              />
              <h3 className="text-[15px] font-semibold text-[#1E3A4C]">
                飲み忘れたときの確認
              </h3>
            </div>
            {(drugLabel || reminderTime) && (
              <p className="text-[11px] text-[#8F5368] flex items-center gap-2 flex-wrap tabular-nums">
                {drugLabel && <span>設定中：{drugLabel}</span>}
                {reminderTime && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#D47292]" strokeWidth={1.75} />
                    <span>目安 {reminderTime}</span>
                  </span>
                )}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="liquid-pill p-1.5 rounded-full text-[#8F5368] hover:text-[#1E3A4C] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* 薬カテゴリ切替 */}
        <div className="liquid-segment p-1 rounded-full grid grid-cols-2 gap-0.5">
          <button
            type="button"
            onClick={() => setTab('combined')}
            className={`py-1.5 rounded-full text-[11px] font-medium transition cursor-pointer ${
              tab === 'combined'
                ? 'liquid-segment-active text-[#9E4463]'
                : 'text-[#8F5368]'
            }`}
          >
            低用量・超低用量ピル
          </button>
          <button
            type="button"
            onClick={() => setTab('minipill')}
            className={`py-1.5 rounded-full text-[11px] font-medium transition cursor-pointer ${
              tab === 'minipill'
                ? 'liquid-segment-active text-[#9E4463]'
                : 'text-[#8F5368]'
            }`}
          >
            ミニピル
          </button>
        </div>

        {tab === 'combined' ? (
          <div className="space-y-2.5 text-xs text-[#1E3A4C] leading-relaxed">
            <div className="liquid-surface-rose rounded-2xl p-3.5 space-y-1">
              <p className="font-semibold text-[#9E4463]">
                1錠の飲み忘れ（予定時刻から24時間以内）
              </p>
              <p className="text-[11.5px] text-[#5E404D]">
                気づいた時点で忘れた1錠をすぐ服用し、当日分もいつもの時刻に服用します（同じ日に2錠になる場合があります）。
              </p>
            </div>

            <div className="liquid-surface-rose rounded-2xl p-3.5 space-y-1">
              <p className="font-semibold text-[#9E4463]">
                1錠の飲み忘れ（24時間以上経過）
              </p>
              <p className="text-[11.5px] text-[#5E404D]">
                気づいた時点で前日分と当日分の2錠を服用し、翌日以降は通常通り続けます。休薬明け1週目の飲み忘れは避妊効果が下がることがあるため、7日間は他の避妊法を併用します。
              </p>
            </div>

            <div className="liquid-surface-rose rounded-2xl p-3.5 space-y-1">
              <p className="font-semibold text-[#9E4463]">
                2錠以上の飲み忘れ
              </p>
              <p className="text-[11.5px] text-[#5E404D]">
                薬の種類やシートの週数によって対応が異なります。自己判断せず、処方された医療機関へ相談するか、添付文書の指示に従ってください。
              </p>
            </div>

            <div className="liquid-surface-rose rounded-2xl p-3.5 space-y-1">
              <p className="font-semibold text-[#9E4463]">
                偽薬（プラセボ）の飲み忘れ
              </p>
              <p className="text-[11.5px] text-[#5E404D]">
                有効成分を含まないため、飲み忘れた分は服用せずに破棄し、翌日分から通常通り続けて問題ありません。
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 text-xs text-[#1E3A4C] leading-relaxed">
            <div className="liquid-surface-rose rounded-2xl p-3.5 space-y-1">
              <p className="font-semibold text-[#9E4463]">
                まずは許容時間を確認
              </p>
              <p className="text-[11.5px] text-[#5E404D]">
                ミニピルは成分によって飲み忘れの許容時間が異なります（例：3時間以内／12時間以内／24時間以内）。処方時の案内を確認してください。
              </p>
            </div>

            <div className="liquid-surface-rose rounded-2xl p-3.5 space-y-1">
              <p className="font-semibold text-[#9E4463]">
                許容時間内の場合
              </p>
              <p className="text-[11.5px] text-[#5E404D]">
                気づいた時点で忘れた1錠を服用し、翌日からはいつもの時刻通りに続けます。
              </p>
            </div>

            <div className="liquid-surface-rose rounded-2xl p-3.5 space-y-1">
              <p className="font-semibold text-[#9E4463]">
                許容時間を過ぎた場合
              </p>
              <p className="text-[11.5px] text-[#5E404D]">
                気づいた時点で1錠服用し、その後は通常の時刻に続けます。避妊効果が安定するまで（薬剤により48時間〜7日間など）は他の避妊法を併用し、不安な場合は医療機関へ相談してください。
              </p>
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-white/70 border border-white/85 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-[#7E4C5E]">
          <AlertCircle
            className="w-3.5 h-3.5 text-[#D47292] shrink-0 mt-0.5"
            strokeWidth={1.75}
          />
          <p className="leading-relaxed">
            一般的な目安です。正確な対応は必ず処方元の産婦人科、またはお薬の添付文書の指示を優先してください。
          </p>
        </div>
      </div>
    </div>
  );
}
