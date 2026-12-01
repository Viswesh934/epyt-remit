import { useEffect, useState } from 'react';
import type { LeaderboardResponse, LeaderboardScope } from '../../shared/api';

type LeaderboardModalProps = {
  initialScope: LeaderboardScope;
  onClose: () => void;
};

export const LeaderboardModal = ({ initialScope, onClose }: LeaderboardModalProps) => {
  const [scope, setScope] = useState<LeaderboardScope>(initialScope);
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/leaderboard?scope=${scope}`);
        if (!res.ok) return;
        const json: LeaderboardResponse = await res.json();
        if (active) setData(json);
      } catch {
        // Ignore network errors in offline preview
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [scope]);

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 bg-[#09090b]/92 flex items-center justify-center p-3 z-20"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs max-h-full flex flex-col border-2 border-zinc-700 bg-[#121216] p-4 space-y-3 text-xs font-mono"
      >
        <div className="flex items-center justify-between border-b border-zinc-800 pb-2 shrink-0">
          <h2 className="font-bold text-sm uppercase tracking-wider">Leaderboard</h2>
          <button
            type="button"
            aria-label="Close leaderboard"
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded bg-zinc-800 border border-zinc-700 text-zinc-300 hover:bg-zinc-700 cursor-pointer"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
            </svg>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 bg-[#09090b] p-0.5 border border-zinc-800 shrink-0">
          {(['daily', 'classic', 'math'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setScope(tab)}
              className={`py-1 uppercase text-[10px] font-bold cursor-pointer ${
                scope === tab ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab === 'daily' ? 'Today' : tab}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-[160px] max-h-[240px] overflow-y-auto space-y-1">
          {loading ? (
            <div className="py-10 text-center text-zinc-500">Loading...</div>
          ) : !data || data.entries.length === 0 ? (
            <div className="py-10 text-center text-zinc-500">
              No scores yet. Be the first!
            </div>
          ) : (
            data.entries.map((entry) => {
              const isMe = data.currentUser?.username === entry.username;
              return (
                <div
                  key={entry.username}
                  className={`flex items-center justify-between px-2 py-1.5 rounded-sm border ${
                    isMe
                      ? 'bg-emerald-950/50 border-emerald-600/50 text-emerald-200'
                      : 'bg-zinc-900/70 border-zinc-800/80 text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 text-zinc-500 font-bold">#{entry.rank}</span>
                    <span className="truncate">u/{entry.username}</span>
                  </div>
                  <span className="font-bold tabular-nums text-zinc-100">{entry.score}</span>
                </div>
              );
            })
          )}
        </div>

        {data?.currentUser && (
          <div className="border-t border-zinc-800 pt-2 flex items-center justify-between text-[11px] text-zinc-400 shrink-0">
            <span>
              Your Rank: <strong className="text-emerald-400">#{data.currentUser.rank}</strong> /{' '}
              {data.totalPlayers}
            </span>
            <span>
              Best: <strong className="text-zinc-100">{data.currentUser.score}</strong>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
