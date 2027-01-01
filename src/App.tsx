import { HardDrive } from 'lucide-react';
import { CountdownSection } from './components/CountdownSection';
import { WishListSection } from './components/WishListSection';
import { RouletteSection } from './components/RouletteSection';
import { useBoardStorage } from './hooks/useBoardStorage';

export function App() {
  const { config, items, updateConfig, addItem, toggleItem, deleteItem } =
    useBoardStorage();

  return (
    <div className="relative min-h-screen">
      {/* 背景の装飾（雪の結晶モチーフ） */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none"
      >
        <div className="absolute top-12 -left-6 text-[#CBEAF8] text-7xl opacity-60 snow-float">
          ❄
        </div>
        <div
          className="absolute top-52 -right-4 text-[#B8E3F5] text-6xl opacity-50 snow-float"
          style={{ animationDelay: '1.2s' }}
        >
          ✦
        </div>
        <div
          className="absolute bottom-24 left-6 text-[#CBEAF8] text-5xl opacity-50 snow-float"
          style={{ animationDelay: '2.3s' }}
        >
          ❄
        </div>
      </div>

      <main className="relative z-10 max-w-md mx-auto px-4 py-6 pb-16 space-y-6">
        {/* ヘッダー */}
        <header className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            {/* グレイシア風ロゴ（ひし形＋結晶） */}
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#B8E3F5] to-[#7CC9E8] flex items-center justify-center shadow-sm border border-white shrink-0">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path
                  d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"
                  fill="rgba(255,255,255,0.35)"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-[#2C4966] leading-tight">
                Futari Board
              </h1>
              <p className="text-[11px] font-medium text-[#6B8AA6]">
                ふたりだけのちいさなボード ❄️
              </p>
            </div>
          </div>

          <span className="px-3 py-1.5 rounded-full bg-white/80 border border-[#CBEAF8] text-[11px] font-bold text-[#5A85A8] flex items-center gap-1.5 shadow-sm">
            <HardDrive className="w-3.5 h-3.5 text-[#7CC9E8]" />
            <span>ローカル保存</span>
          </span>
        </header>

        {/* セクション1: 記念日＆イベントカウントダウン */}
        <CountdownSection config={config} onSave={updateConfig} />

        {/* セクション2: ふたりの「やりたいこと・欲しいもの」リスト */}
        <WishListSection
          items={items}
          onAdd={addItem}
          onToggle={toggleItem}
          onDelete={deleteItem}
        />

        {/* セクション3: 即決ルーレット */}
        <RouletteSection items={items} />
      </main>
    </div>
  );
}

export default App;
