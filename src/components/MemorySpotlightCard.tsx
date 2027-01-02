import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  MapPin,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { buildMemorySpotlightPool } from '../lib/memorySpotlight';
import type { MemoryEntry } from '../types/board';

type MemorySpotlightCardProps = {
  memories: MemoryEntry[];
  onOpenMemories: () => void;
};

function formatDotDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[0]}.${parts[1]}.${parts[2]}`;
}

export function MemorySpotlightCard({
  memories,
  onOpenMemories,
}: MemorySpotlightCardProps) {
  const pool = useMemo(() => buildMemorySpotlightPool(memories), [memories]);
  const [index, setIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (pool.length === 0) {
      setIndex(0);
      setLightboxOpen(false);
    } else if (index >= pool.length) {
      setIndex(0);
    }
  }, [pool.length, index]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen]);

  if (pool.length === 0) return null;

  const current = pool[index % pool.length];
  const { entry, isSameDayAnniversary, badgeLabel } = current;

  const handleNext = () => {
    if (pool.length <= 1) return;
    setIndex((prev) => (prev + 1) % pool.length);
  };

  return (
    <>
      <section className="liquid-glass rounded-[28px] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {isSameDayAnniversary ? (
              <Sparkles
                className="w-4 h-4 text-[#4AA3C2] shrink-0"
                strokeWidth={1.75}
              />
            ) : (
              <BookOpen
                className="w-4 h-4 text-[#4AA3C2] shrink-0"
                strokeWidth={1.75}
              />
            )}
            <h2 className="text-[14.5px] font-semibold tracking-[-0.01em] text-[#1E3A4C] truncate">
              {badgeLabel}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {pool.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium text-[#476B80] hover:text-[#1E3A4C] cursor-pointer"
              >
                <RefreshCw
                  className="w-3 h-3 text-[#4AA3C2]"
                  strokeWidth={1.75}
                />
                <span>別の思い出</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenMemories}
              className="text-xs font-medium text-[#4AA3C2] inline-flex items-center gap-0.5 hover:opacity-80 cursor-pointer"
            >
              <span>記録</span>
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="liquid-surface rounded-2xl p-3 flex items-center gap-3">
          {entry.photoDataUrl && (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={`${entry.title}の写真を拡大表示`}
              className="w-20 h-20 rounded-xl overflow-hidden border border-white/85 bg-white/50 shrink-0 cursor-pointer group"
            >
              <img
                src={entry.photoDataUrl}
                alt={entry.title}
                className="w-full h-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenMemories}
            className="min-w-0 flex-1 text-left space-y-1 cursor-pointer group"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-medium text-[#5C7A8C] tabular-nums">
                {formatDotDate(entry.date)}
              </span>
              {entry.place && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#4AA3C2] truncate max-w-[140px]">
                  <MapPin className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{entry.place}</span>
                </span>
              )}
            </div>

            <p className="text-[13.5px] font-semibold text-[#1E3A4C] truncate group-hover:text-[#2B7894] transition">
              {entry.title}
            </p>

            {entry.note && (
              <p className="text-[11.5px] text-[#4E6D80] leading-relaxed line-clamp-2 break-words">
                {entry.note}
              </p>
            )}
          </button>
        </div>
      </section>

      {/* 写真拡大モーダル */}
      {lightboxOpen && entry.photoDataUrl && (
        <div
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={entry.title}
          className="fixed inset-0 z-50 bg-[#1E3A4C]/55 backdrop-blur-xl flex items-center justify-center p-5"
        >
          <div
            className="liquid-glass rounded-3xl p-3.5 max-w-sm w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={entry.photoDataUrl}
              alt={entry.title}
              className="w-full max-h-[62dvh] object-contain rounded-2xl bg-white/40"
            />
            <div className="space-y-2 px-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1E3A4C] truncate">
                    {entry.title}
                  </p>
                  <p className="text-[11px] text-[#5C7A8C] tabular-nums">
                    {formatDotDate(entry.date)}
                    {entry.place ? ` · ${entry.place}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="閉じる"
                  className="liquid-pill p-2 rounded-full text-[#1E3A4C] shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>
              {entry.note && (
                <p className="text-xs text-[#3E5E72] leading-relaxed line-clamp-3 break-words">
                  {entry.note}
                </p>
              )}
              <div className="flex justify-end pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setLightboxOpen(false);
                    onOpenMemories();
                  }}
                  className="liquid-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-medium text-[#1E3A4C] cursor-pointer"
                >
                  <span>記録タブを開く</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#4AA3C2]" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
