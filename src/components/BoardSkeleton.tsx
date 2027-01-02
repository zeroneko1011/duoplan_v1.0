import type { TabKey } from '../types/board';

function SkeletonLine({ className = '' }: { className?: string }) {
  return <div className={`glass-skeleton rounded-full ${className}`} />;
}

export function BoardSkeleton({ activeTab }: { activeTab: TabKey }) {
  if (activeTab === 'home') {
    return (
      <div className="space-y-5" aria-busy="true" aria-label="読み込み中">
        {/* プロフィール骨格 */}
        <section className="liquid-glass rounded-[28px] p-4">
          <div className="grid grid-cols-2 gap-2.5">
            {[0, 1].map((idx) => (
              <div key={idx} className="liquid-surface rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="glass-skeleton w-10 h-10 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <SkeletonLine className="h-2.5 w-10" />
                    <SkeletonLine className="h-3.5 w-16" />
                  </div>
                </div>
                <div className="glass-skeleton h-8 w-full rounded-xl" />
              </div>
            ))}
          </div>
        </section>

        {/* 記念日骨格 */}
        <section className="liquid-glass rounded-[28px] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <SkeletonLine className="h-4 w-20" />
            <SkeletonLine className="h-6 w-14" />
          </div>
          <div className="liquid-surface rounded-3xl p-5 flex flex-col items-center gap-2.5">
            <SkeletonLine className="h-3 w-28" />
            <SkeletonLine className="h-12 w-24 rounded-2xl" />
            <SkeletonLine className="h-3 w-16" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="liquid-surface rounded-2xl p-3 space-y-2">
              <SkeletonLine className="h-3 w-20" />
              <SkeletonLine className="h-2.5 w-24" />
            </div>
            <div className="liquid-surface rounded-2xl p-3 space-y-2">
              <SkeletonLine className="h-3 w-16" />
              <SkeletonLine className="h-2.5 w-24" />
            </div>
          </div>
        </section>

        {/* 次の予定骨格 */}
        <section className="liquid-glass rounded-[28px] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <SkeletonLine className="h-4 w-20" />
            <SkeletonLine className="h-3.5 w-20" />
          </div>
          <div className="liquid-surface rounded-3xl p-5 flex flex-col items-center gap-2.5">
            <SkeletonLine className="h-5 w-28" />
            <SkeletonLine className="h-12 w-20 rounded-2xl" />
            <SkeletonLine className="h-3 w-40" />
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5" aria-busy="true" aria-label="読み込み中">
      <section className="liquid-glass rounded-[28px] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <SkeletonLine className="h-4 w-24" />
          <SkeletonLine className="h-7 w-16" />
        </div>
        <div className="glass-skeleton h-9 w-full rounded-2xl" />
        <div className="space-y-2.5">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="liquid-surface rounded-2xl p-3.5 flex items-center gap-3"
            >
              <div className="glass-skeleton w-8 h-8 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2">
                <SkeletonLine className="h-3.5 w-3/4" />
                <SkeletonLine className="h-2.5 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
