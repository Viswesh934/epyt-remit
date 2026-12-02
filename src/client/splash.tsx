import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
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
  const [initData, setInitData] = useState<InitResponse | null>(null);

  useEffect(() => {
    let active = true;
    void fetch('/api/init')
      .then(async (res) => {
        if (!res.ok) return;
        const json: InitResponse = await res.json();
        if (active) setInitData(json);
      })
      .catch(() => {
        // Offline preview fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const streakCount = initData?.streak.currentStreak ?? 0;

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
      <div className="relative z-10 w-full max-w-[340px] flex flex-col items-center text-center space-y-3.5">
        {/* Title Keycaps + Daily Badge */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5">
            {TITLE_TILES.map((tile, idx) => (
              <span
                key={idx}
                className={`w-10 h-11 rounded-lg border-2 border-b-[5px] font-mono text-2xl font-black flex items-center justify-center shadow-xs ${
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

          <p className="font-mono text-[11px] font-semibold text-[#4A5058]">
            <span className="text-[#0E9F6E] font-bold">{daily.title}:</span> {daily.subtitle}
          </p>
        </div>

        {/* Middle Action Row: Compact ▶ TYPE ▌ Keycap + Flame Streak */}
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
            className="px-7 py-2.5 rounded-xl bg-[#0d8a5c] text-white border border-[#14b87c] border-t-[#34d399] border-b-[5px] border-b-[#07593b] font-mono text-base font-black uppercase tracking-[0.18em] hover:bg-[#0f9d69] active:translate-y-[3px] active:border-b-[2px] transition-all cursor-pointer shadow-md inline-flex items-center gap-2"
          >
            <span aria-hidden="true" className="text-sm">
              ▶
            </span>
            <span>TYPE</span>
            <span
              aria-hidden="true"
              className="inline-block w-2 h-4 bg-white/90 animate-step-blink"
            />
          </button>

          {streakCount > 0 && (
            <div
              className="relative w-8 h-9 flex items-center justify-center shrink-0"
              title={`${streakCount} day streak`}
            >
              <svg viewBox="0 0 24 28" className="w-8 h-9 drop-shadow-xs" aria-hidden="true">
                <path
                  d="M12 1.5C12 1.5 18.5 7.2 18.5 14.5C18.5 18.9 15.6 22.5 12 22.5C8.4 22.5 5.5 18.9 5.5 14.5C5.5 11.4 7.1 8.5 8.5 6.8C8.7 9.1 10.1 10.3 10.1 10.3C10.1 10.3 9.7 5.8 12 1.5Z"
                  fill="#F59E0B"
                  stroke="#B45309"
                  strokeWidth="1.4"
                />
              </svg>
              <span className="absolute pt-2 font-mono text-[11px] font-black text-[#12161A]">
                {streakCount}
              </span>
            </div>
          )}
        </div>

        {/* Mini Gameplay Hero Under Button */}
        <div className="w-full rounded-xl bg-[#0A0E11] border-2 border-[#C9C3B6] px-4 py-3 relative overflow-hidden">
          <div className="flex flex-col gap-2 font-mono text-xs font-black tracking-wider">
            <div className="self-start -rotate-2 px-3 py-1 rounded-sm border-2 border-b-4 bg-[#0B3B2E] border-[#0E9F6E] border-b-[#076B4A] text-[#A7F3D0] inline-flex items-center gap-1.5">
              <span>TIMER</span>
              <span className="px-1 rounded-xs bg-[#0E9F6E] text-[#052E21] text-[10px]">→</span>
            </div>

            <div className="self-end rotate-2 px-3 py-1 rounded-sm border-2 border-b-4 border-dashed bg-[#3B0F1B] border-[#FF5C7A] border-b-[#9E1C36] text-[#FECDD3] inline-flex items-center gap-1.5">
              <span className="px-1 rounded-xs bg-[#E23A55] text-white text-[10px]">←</span>
              <span>
                <span className="opacity-55">BU</span>
                <span className="text-white underline">G</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
