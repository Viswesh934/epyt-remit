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
  const lbHeading = topEntries.length >= 3 ? "Today's Top 3" : "Today's Best";

  return (
    <div className="relative h-full w-full remit-stage-dark text-zinc-100 flex flex-col items-center justify-center p-4 overflow-hidden select-none">
      {/* Quieted atmospheric Chameleon backdrop */}
      <img
        src="/remit-hero.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-25 blur-[1px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#08090d]/80 via-[#08090d]/60 to-[#08090d]/95"
      />

      <div className="relative z-10 w-full max-w-xs text-center space-y-3">
        {/* Title lockup with Daily #NNN */}
        <div className="space-y-1">
          <div className="inline-flex items-baseline justify-center gap-2">
            <h1 className="font-mono text-4xl font-black tracking-[0.16em] text-zinc-50 drop-shadow-[0_3px_0_rgba(0,0,0,0.75)]">
              R<span className="inline-block scale-x-[-1] text-rose-400">E</span>MIT
            </h1>
            <span className="font-mono text-xs font-bold text-emerald-400">
              #{String(daily.dayNumber).padStart(3, '0')}
            </span>
          </div>
          <p className="font-mono text-xs font-semibold text-zinc-200">
            Think forward. Type backward.
          </p>
          <p className="font-mono text-[11px] text-zinc-400">
            Today: <span className="text-emerald-300 font-semibold">{daily.title}</span> — {daily.subtitle}
          </p>
        </div>

        {/* Mechanic chips */}
        <div className="inline-flex items-center gap-2 font-mono text-[11px] font-black">
          <span className="px-2.5 py-1 rounded-sm border-2 border-b-4 bg-emerald-950 border-emerald-400 border-b-emerald-800 text-emerald-200">
            TIMER →
          </span>
          <span className="text-zinc-400">⇄</span>
          <span className="px-2.5 py-1 rounded-sm border-2 border-b-4 border-dashed bg-rose-950 border-rose-400 border-b-rose-800 text-rose-200">
            ← REMIT
          </span>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          className="w-full py-2.5 rounded-xl bg-zinc-200 text-zinc-950 border-2 border-zinc-100 border-b-[6px] border-b-zinc-500 font-mono text-sm font-black uppercase tracking-[0.16em] hover:bg-white active:translate-y-[3px] active:border-b-[3px] transition-all cursor-pointer shadow-lg shadow-black/70"
        >
          ▶ Play Today’s Run
        </button>

        {/* Quiet floating social proof + streak */}
        <div className="pt-1 space-y-1.5 text-[11px] font-mono">
          <div className="flex items-center justify-center gap-2 text-zinc-300">
            {initData && initData.dailyBest > 0 ? (
              <span>
                Best <strong className="text-emerald-400">{initData.dailyBest}</strong>
                {initData.dailyRank ? ` (#${initData.dailyRank})` : ''}
              </span>
            ) : (
              <span>{context.username ? `u/${context.username}` : '60s Daily Arcade'}</span>
            )}
            {initData && initData.streak.currentStreak > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/40 text-amber-300 text-[10px] font-bold">
                🔥 {initData.streak.currentStreak}d
              </span>
            )}
          </div>

          {topEntries.length > 0 ? (
            <div className="space-y-0.5 text-[10px] text-zinc-400">
              <div className="uppercase tracking-wider text-zinc-500 text-[9px]">{lbHeading}</div>
              {topEntries.map((entry) => (
                <div key={entry.username} className="flex items-center justify-between px-4">
                  <span className="truncate">
                    <span className="text-zinc-500 mr-1">#{entry.rank}</span>u/{entry.username}
                  </span>
                  <span className="font-bold text-emerald-400 tabular-nums">{entry.score}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[10px] text-zinc-400">Be the first to score today</p>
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
