import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { getDailyChallenge } from '../shared/daily';

export const Splash = () => {
  const daily = getDailyChallenge();

  return (
    <div className="h-screen w-full remit-well-bg text-zinc-100 flex flex-col items-center justify-center p-4 select-none">
      <div className="w-full max-w-xs border-2 border-zinc-700 bg-[#121216] p-5 text-center space-y-4">
        <div>
          <h1 className="font-mono text-3xl font-black tracking-[0.25em] text-zinc-100">
            R<span className="inline-block scale-x-[-1] text-rose-400">E</span>MIT
          </h1>
          <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-400 mt-1">
            #{String(daily.dayNumber).padStart(3, '0')} · {daily.title}
          </p>
          <p className="font-mono text-[10px] text-zinc-400 mt-0.5">
            {daily.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs font-mono pointer-events-none">
          <div className="p-2 border border-emerald-500/40 bg-emerald-950/40 text-emerald-200 font-bold rounded-sm">
            {!daily.usesAlpha ? '7 + 5 →' : 'MUSIC →'}
          </div>
          <div className="p-2 border border-rose-500/40 bg-rose-950/40 text-rose-200 font-bold rounded-sm">
            {!daily.usesAlpha ? '← 8 × 3' : '← TIMER'}
          </div>
        </div>

        <p className="font-mono text-[11px] text-zinc-400">
          {context.username ? `u/${context.username}` : '60-SECOND DAILY ARCADE'}
        </p>

        <button
          type="button"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          className="w-full py-2.5 bg-emerald-500 text-zinc-950 border border-emerald-400 border-b-4 border-b-emerald-800 font-mono text-sm font-black uppercase tracking-wider hover:bg-emerald-400 active:translate-y-[2px] active:border-b-2 cursor-pointer"
        >
          Play Daily #{String(daily.dayNumber).padStart(3, '0')}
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
