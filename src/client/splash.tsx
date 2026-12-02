import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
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

  const topPlayer = initData?.topDaily[0] ?? null;

  return (
    <div
      className="h-full w-full flex flex-col items-center justify-center p-4 overflow-hidden select-none"
      style={{
        backgroundColor: '#F2EEE6',
        backgroundImage: 'radial-gradient(rgba(18, 22, 26, 0.08) 1px, transparent 1px)',
        backgroundSize: '18px 18px',
        color: '#12161A',
      }}
    >
      <div className="w-full max-w-[340px] flex flex-col items-center text-center space-y-3.5">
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

        {/* Mini Gameplay Hero */}
        <div className="w-full rounded-xl bg-[#0A0E11] border-2 border-[#C9C3B6] px-4 py-3.5 relative overflow-hidden">
          <div className="flex flex-col gap-2.5 font-mono text-xs font-black tracking-wider">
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

        {/* Primary Keycap CTA */}
        <button
          type="button"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          className="w-full py-3 rounded-xl bg-[#0E9F6E] text-white border-2 border-[#12B881] border-b-[6px] border-b-[#086A49] font-mono text-sm font-black uppercase tracking-[0.16em] hover:bg-[#10B57D] active:translate-y-[3px] active:border-b-[3px] transition-all cursor-pointer shadow-md"
        >
          ▶ Play Today’s Run
        </button>

        {/* Challenge Pill + Personal Proof */}
        <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[11px]">
          {topPlayer ? (
            <span className="px-2.5 py-1 rounded-full bg-white border border-[#C9C3B6] text-[#12161A] font-bold shadow-2xs">
              👑 u/{topPlayer.username} · {topPlayer.score} — beat it
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-white/80 border border-[#D6D0C4] text-[#4A5058] font-semibold">
              {context.username ? `u/${context.username} · Be first on today’s board` : 'Be first on today’s board'}
            </span>
          )}

          {initData && initData.dailyBest > 0 && (
            <span className="px-2 py-1 rounded-full bg-[#12161A] text-[#F2EEE6] text-[10px] font-bold">
              Best {initData.dailyBest}
            </span>
          )}

          {initData && initData.streak.currentStreak > 0 && (
            <span className="px-2 py-1 rounded-full bg-[#FFF4E5] border border-[#F59E0B]/60 text-[#B45309] text-[10px] font-bold">
              🔥 {initData.streak.currentStreak}d
            </span>
          )}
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
