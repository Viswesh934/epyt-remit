import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

export const Splash = () => {
  return (
    <div className="h-screen w-full remit-grid-bg text-slate-100 flex flex-col items-center justify-center p-5 select-none">
      <div className="w-full max-w-sm rounded-2xl bg-[#111827]/95 border border-slate-800 p-6 text-center space-y-4 shadow-lg">
        <div>
          <h1 className="font-mono text-3xl font-bold tracking-[0.25em] text-slate-100">
            REMIT
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Think forward. Type backward.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
          <div className="p-2 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-200">
            MUSIC →
          </div>
          <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200">
            ← TIMER
          </div>
        </div>

        <p className="text-xs text-slate-400">
          {context.username ? `Ready, u/${context.username}?` : '60-second daily focus arcade.'}
        </p>

        <button
          type="button"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          className="w-full py-2.5 rounded-lg bg-slate-100 text-slate-950 font-mono text-sm font-bold hover:bg-white transition-colors cursor-pointer"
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
