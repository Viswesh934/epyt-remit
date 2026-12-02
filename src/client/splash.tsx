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
    <div className="relative h-full w-full remit-stage-dark text-zinc-100 flex flex-col items-center justify-center p-4 overflow-hidden select-none">
      <img
        src="/remit-hero.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#08090d]/70 via-[#08090d]/35 to-[#08090d]/85"
      />

      <div className="relative z-10 w-full max-w-xs text-center space-y-3.5">
        <div className="animate-remit-float inline-flex items-center gap-2 font-mono text-[11px] font-black tracking-wider">
          <span className="px-2.5 py-1 rounded-sm border-2 border-b-4 bg-emerald-950 border-emerald-400 border-b-emerald-800 text-emerald-200">
            TIMER →
          </span>
          <span className="text-zinc-500">⇄</span>
          <span className="px-2.5 py-1 rounded-sm border-2 border-b-4 bg-rose-950 border-rose-400 border-b-rose-800 text-rose-200">
            ← REMIT
          </span>
        </div>

        <div>
          <h1 className="font-mono text-4xl font-black tracking-[0.25em] text-zinc-50 drop-shadow-[0_3px_0_rgba(0,0,0,0.7)]">
            R<span className="inline-block scale-x-[-1] text-rose-400">E</span>MIT
          </h1>
          <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-400 mt-1 font-bold">
            #{String(daily.dayNumber).padStart(3, '0')} · {daily.title}
          </p>
          <p className="font-mono text-[10px] text-zinc-400 mt-0.5">{daily.subtitle}</p>
        </div>

        {topEntries.length > 0 && (
          <div className="bg-[#09090b]/85 border border-zinc-800 p-2 space-y-1 text-[10px] font-mono text-left">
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

        <button
          type="button"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          className="w-full py-2.5 rounded-xl bg-zinc-200 text-zinc-950 border-2 border-zinc-100 border-b-[6px] border-b-zinc-500 font-mono text-sm font-black uppercase tracking-[0.18em] hover:bg-white active:translate-y-[3px] active:border-b-[3px] transition-all cursor-pointer shadow-lg shadow-black/70"
        >
          ▶ Play Daily #{String(daily.dayNumber).padStart(3, '0')}
        </button>

        <p className="font-mono text-[10px] text-zinc-400">
          {initData && initData.dailyBest > 0
            ? `Your Best: ${initData.dailyBest}${initData.dailyRank ? ` (#${initData.dailyRank})` : ''} · Streak: ${initData.streak.currentStreak}d`
            : context.username
              ? `u/${context.username} · 60s Daily Arcade`
              : '60-SECOND DAILY ARCADE'}
        </p>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
