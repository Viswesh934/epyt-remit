import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import { getDailyChallenge } from '../shared/daily';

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

  const topEntries = initData?.topDaily ?? [];

  return (
    <div className="h-screen w-full remit-well-bg text-zinc-100 flex flex-col items-center justify-center p-4 select-none">
      <div className="w-full max-w-xs border-2 border-zinc-700 bg-[#121216] p-4 text-center space-y-3">
        <div>
          <h1 className="font-mono text-2xl font-black tracking-[0.25em] text-zinc-100">
            R<span className="inline-block scale-x-[-1] text-rose-400">E</span>MIT
          </h1>
          <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-400 mt-0.5">
            #{String(daily.dayNumber).padStart(3, '0')} · {daily.title}
          </p>
          <p className="font-mono text-[10px] text-zinc-400 mt-0.5">{daily.subtitle}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs font-mono pointer-events-none">
          <div className="p-1.5 border border-emerald-500/40 bg-emerald-950/40 text-emerald-200 font-bold rounded-sm">
            {!daily.usesAlpha ? '7 + 5 →' : 'MUSIC →'}
          </div>
          <div className="p-1.5 border border-rose-500/40 bg-rose-950/40 text-rose-200 font-bold rounded-sm">
            {!daily.usesAlpha ? '← 8 × 3' : '← TIMER'}
          </div>
        </div>

        {topEntries.length > 0 && (
          <div className="bg-[#09090b] border border-zinc-800 p-2 space-y-1 text-[10px] font-mono text-left">
            <div className="text-zinc-500 uppercase tracking-wider text-[9px]">Today’s Top 3</div>
            {topEntries.map((entry) => (
              <div key={entry.username} className="flex items-center justify-between text-zinc-300">
                <span className="truncate">
                  <span className="text-zinc-500 mr-1">#{entry.rank}</span>u/{entry.username}
                </span>
                <span className="font-bold text-emerald-400 tabular-nums">{entry.score}</span>
              </div>
            ))}
          </div>
        )}

        <p className="font-mono text-[10px] text-zinc-400">
          {initData && initData.dailyBest > 0
            ? `Your Best: ${initData.dailyBest}${initData.dailyRank ? ` (#${initData.dailyRank})` : ''} · Streak: ${initData.streak.currentStreak}d`
            : context.username
              ? `u/${context.username} · 60s Daily Arcade`
              : '60-SECOND DAILY ARCADE'}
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
