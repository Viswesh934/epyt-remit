import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

export const Splash = () => {
  return (
    <div className="h-screen w-full remit-well-bg text-zinc-100 flex flex-col items-center justify-center p-4 select-none">
      <div className="w-full max-w-xs border-2 border-zinc-700 bg-[#121216] p-5 text-center space-y-4">
        <div>
          <h1 className="font-mono text-3xl font-black tracking-[0.25em] text-zinc-100">
            R<span className="inline-block scale-x-[-1] text-rose-400">E</span>MIT
          </h1>
          <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400 mt-1">
            Think forward. Type backward.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
          <div className="p-2 border-2 border-b-4 border-emerald-500 border-b-emerald-800 bg-emerald-950 text-emerald-200 font-bold">
            MUSIC →
          </div>
          <div className="p-2 border-2 border-b-4 border-rose-500 border-b-rose-800 bg-rose-950 text-rose-200 font-bold">
            ← TIMER
          </div>
        </div>

        <p className="font-mono text-[11px] text-zinc-400">
          {context.username ? `PLAYER: u/${context.username}` : '60-SECOND DAILY ARCADE'}
        </p>

        <button
          type="button"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          className="w-full py-2.5 bg-emerald-500 text-zinc-950 border border-emerald-400 border-b-4 border-b-emerald-800 font-mono text-sm font-black uppercase tracking-wider hover:bg-emerald-400 active:translate-y-[2px] active:border-b-2 cursor-pointer"
        >
          Play Daily Run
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
