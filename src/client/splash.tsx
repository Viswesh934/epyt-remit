import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { getDailyChallenge } from '../shared/daily';

const TITLE_TILES = [
  { char: 'R', flipped: false },
  { char: 'E', flipped: true },
  { char: 'M', flipped: false },
  { char: 'I', flipped: false },
  { char: 'T', flipped: false },
] as const;

export const Splash = () => {
  const daily = getDailyChallenge();

  return (
    <div
      className="relative h-full w-full flex flex-col items-center justify-center p-4 overflow-hidden select-none"
      style={{
        backgroundColor: '#F2EEE6',
        color: '#12161A',
      }}
    >
      <img
        src="/splash-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-85"
      />

      {/* Side Gameplay Accents (Left & Right) */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden sm:flex absolute left-6 top-1/2 -translate-y-1/2 -rotate-6 px-3 py-1.5 rounded-sm border-2 border-b-4 bg-[#0B3B2E] border-[#0E9F6E] border-b-[#076B4A] text-[#A7F3D0] font-mono text-xs font-black tracking-wider items-center gap-1.5 shadow-sm"
      >
        <span>TIMER</span>
        <span className="px-1 rounded-xs bg-[#0E9F6E] text-[#052E21] text-[10px]">→</span>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none hidden sm:flex absolute right-6 top-1/2 -translate-y-1/2 rotate-6 px-3 py-1.5 rounded-sm border-2 border-b-4 border-dashed bg-[#3B0F1B] border-[#FF5C7A] border-b-[#9E1C36] text-[#FECDD3] font-mono text-xs font-black tracking-wider items-center gap-1.5 shadow-sm"
      >
        <span className="px-1 rounded-xs bg-[#E23A55] text-white text-[10px]">←</span>
        <span>
          <span className="opacity-55">BU</span>
          <span className="text-white underline">G</span>
        </span>
      </div>

      {/* Pure Centered Focus: Title + Tagline + ▶ TYPE ▌ */}
      <div className="relative z-10 w-full max-w-[340px] flex flex-col items-center text-center space-y-5">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5">
            {TITLE_TILES.map((tile, idx) => (
              <span
                key={idx}
                className={`w-11 h-12 rounded-lg border-2 border-b-[5px] font-mono text-2xl font-black flex items-center justify-center shadow-xs ${
                  tile.flipped
                    ? 'bg-[#E23A55] border-[#B82840] border-b-[#8E1C2F] text-white'
                    : 'bg-white border-[#D6D0C4] border-b-[#C9C3B6] text-[#12161A]'
                }`}
              >
                <span className={tile.flipped ? 'inline-block scale-x-[-1]' : ''}>
                  {tile.char}
                </span>
              </span>
            ))}
          </div>

          <div className="flex items-center justify-center gap-2 font-mono">
            <span className="px-1.5 py-0.5 rounded bg-[#12161A] text-[#F2EEE6] text-[10px] font-bold">
              #{String(daily.dayNumber).padStart(3, '0')}
            </span>
            <span className="text-xs font-extrabold tracking-tight text-[#12161A]">
              Think forward. Type backward.
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          className="px-10 py-3 rounded-xl bg-[#0d8a5c] text-white border border-[#14b87c] border-t-[#34d399] border-b-[5px] border-b-[#07593b] font-mono text-lg font-black uppercase tracking-[0.2em] hover:bg-[#0f9d69] active:translate-y-[3px] active:border-b-[2px] transition-all cursor-pointer shadow-lg inline-flex items-center gap-2.5"
        >
          <span aria-hidden="true" className="text-base">
            ▶
          </span>
          <span>TYPE</span>
          <span
            aria-hidden="true"
            className="inline-block w-2.5 h-5 bg-white/90 animate-step-blink"
          />
        </button>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
