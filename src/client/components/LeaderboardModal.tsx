import { useEffect, useState } from 'react';
import type { LeaderboardResponse, LeaderboardScope } from '../../shared/api';

type LeaderboardModalProps = {
  initialScope: LeaderboardScope;
  isLight: boolean;
  onClose: () => void;
};

const getRankBadge = (rank: number): string => {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `#${rank}`;
};

export const LeaderboardModal = ({ initialScope, isLight, onClose }: LeaderboardModalProps) => {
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

  const userInTopList =
    data?.currentUser !== null &&
    data?.entries.some((e) => e.username === data.currentUser?.username);

  return (
    <div
      onClick={onClose}
      className={`absolute inset-0 flex items-center justify-center p-3 z-20 ${
        isLight ? 'bg-zinc-200/95' : 'bg-[#09090b]/96'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-xs max-h-full flex flex-col rounded-xl border-2 border-b-[6px] p-4 space-y-3 text-xs font-mono ${
          isLight
            ? 'border-zinc-300 border-b-zinc-400 bg-white text-zinc-900'
            : 'border-zinc-700 border-b-zinc-900 bg-[#121216] text-zinc-100'
        }`}
      >
        <div
          className={`flex items-center justify-between border-b pb-2 shrink-0 ${
            isLight ? 'border-zinc-200' : 'border-zinc-800'
          }`}
        >
          <h2 className="font-bold text-sm uppercase tracking-wider">Leaderboard</h2>
          <button
            type="button"
            aria-label="Close leaderboard"
            onClick={onClose}
            className={`w-7 h-7 flex items-center justify-center rounded border cursor-pointer ${
              isLight
                ? 'bg-zinc-100 border-zinc-300 text-zinc-700 hover:bg-zinc-200'
                : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
            </svg>
          </button>
        </div>

        <div
          className={`grid grid-cols-3 gap-1 p-0.5 rounded border shrink-0 ${
            isLight ? 'bg-zinc-100 border-zinc-300' : 'bg-[#09090b] border-zinc-800'
          }`}
        >
          {(['daily', 'classic', 'math'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setScope(tab)}
              className={`py-1 rounded-xs uppercase text-[10px] font-bold cursor-pointer ${
                scope === tab
                  ? isLight
                    ? 'bg-white text-zinc-900 border border-zinc-300'
                    : 'bg-zinc-800 text-zinc-100 border border-zinc-600'
                  : isLight
                    ? 'text-zinc-600 hover:text-zinc-900 border border-transparent'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="max-h-[240px] overflow-y-auto space-y-1.5">
          {loading ? (
            <div className="py-6 text-center text-zinc-400">Loading...</div>
          ) : !data || data.entries.length === 0 ? (
            <div className="py-6 text-center text-zinc-400">
              No scores yet. Set today’s pace!
            </div>
          ) : (
            <>
              {data.entries.map((entry) => {
                const isMe = data.currentUser?.username === entry.username;
                return (
                  <div
                    key={entry.username}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-sm border ${
                      isMe
                        ? isLight
                          ? 'bg-emerald-100 border-emerald-500 text-emerald-950'
                          : 'bg-emerald-950/60 border-emerald-500/70 text-emerald-200'
                        : isLight
                          ? 'bg-zinc-50 border-zinc-200 text-zinc-800'
                          : 'bg-zinc-900/70 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 font-bold text-center shrink-0">
                        {getRankBadge(entry.rank)}
                      </span>
                      <span className="truncate">u/{entry.username}</span>
                      {isMe && (
                        <span
                          className={`px-1 py-0.2 rounded-xs text-[9px] font-bold uppercase ${
                            isLight
                              ? 'bg-emerald-600 text-white'
                              : 'bg-emerald-500 text-zinc-950'
                          }`}
                        >
                          You
                        </span>
                      )}
                    </div>
                    <span className="font-bold tabular-nums">{entry.score}</span>
                  </div>
                );
              })}
              {data.entries.length < 3 && (
                <p className="text-center text-[10px] text-zinc-500 pt-1">
                  Open podium — invite others to beat the top score
                </p>
              )}
            </>
          )}
        </div>

        {data?.currentUser && !userInTopList && (
          <div
            className={`border-t pt-2 flex items-center justify-between text-[11px] shrink-0 ${
              isLight ? 'border-zinc-200 text-zinc-600' : 'border-zinc-800 text-zinc-300'
            }`}
          >
            <span>
              Your Rank:{' '}
              <strong className={isLight ? 'text-emerald-700' : 'text-emerald-400'}>
                #{data.currentUser.rank}
              </strong>{' '}
              / {data.totalPlayers}
            </span>
            <span>
              Best: <strong>{data.currentUser.score}</strong>
            </span>
          </div>
        )}

        {scope === 'daily' && data?.yesterdayWinner && (
          <div
            className={`border-t pt-2 flex items-center justify-between text-[10px] shrink-0 ${
              isLight ? 'border-zinc-200 text-zinc-500' : 'border-zinc-800 text-zinc-400'
            }`}
          >
            <span>Yesterday’s #1</span>
            <span className="font-bold">
              u/{data.yesterdayWinner.username} ({data.yesterdayWinner.score})
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
