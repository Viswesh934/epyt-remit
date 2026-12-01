import { showToast } from '@devvit/web/client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  InitResponse,
  ShareScoreResponse,
  StartRunResponse,
  StreakInfo,
  SubmitRunResponse,
} from '../../shared/api';
import { getDailyChallenge, WEEKLY_SCHEDULE } from '../../shared/daily';
import { generatePrompt, reverseString } from '../../shared/generator';
import { createPrng, getDailySeed } from '../../shared/prng';
import type { Block, DailyModifierId, GameMode, GameStatus, RunStats } from '../../shared/types';
import { soundEngine } from '../audio/sound';
import { LeaderboardModal } from './LeaderboardModal';
import { VirtualKeyboard } from './VirtualKeyboard';

const getModifierExamples = (
  mode: GameMode,
  modifier: DailyModifierId
): [string, string, string, string] => {
  if (mode === 'math') return ['7 + 5 →', '12', '← 8 × 3', '42'];
  if (mode === 'classic') return ['MUSIC →', 'MUSIC', '← TIMER', 'REMIT'];
  switch (modifier) {
    case 'number_crunch':
      return ['7 + 5 →', '12', '← 8 × 3', '42'];
    case 'missing_pieces':
      return ['M_SIC →', 'MUSIC', '← T_MER', 'REMIT'];
    case 'false_friends':
      return ['LIVE →', 'LIVE', '← STOP', 'POTS'];
    case 'double_trouble':
      return ['ORBIT →', 'ORBIT', '← 8 × 3', '42'];
    case 'identity_crisis':
      return ['MUSIC →', 'MUSIC', '⇄ FLIPS', 'REMIT'];
    case 'overload':
      return ['CODE →', 'CODE', '← 6 × 7', '24'];
    case 'brain_flip':
    default:
      return ['MUSIC →', 'MUSIC', '← TIMER', 'REMIT'];
  }
};

const ROUND_DURATION_MS = 60_000;
const DISSOLVE_MS = 150;
const MAX_ACTIVE_BLOCKS = 5;

const formatTime = (ms: number): string => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const CloseIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
    <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
  </svg>
);

const SettingsIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M7.84 1.804A1 1 0 0 1 8.82 1h2.36a1 1 0 0 1 .98.804l.331 1.652a6.993 6.993 0 0 1 1.929 1.115l1.598-.54a1 1 0 0 1 1.186.447l1.18 2.044a1 1 0 0 1-.205 1.251l-1.267 1.113a7.047 7.047 0 0 1 0 2.228l1.267 1.113a1 1 0 0 1 .206 1.25l-1.18 2.045a1 1 0 0 1-1.187.447l-1.598-.54a6.993 6.993 0 0 1-1.929 1.115l-.33 1.652a1 1 0 0 1-.98.804H8.82a1 1 0 0 1-.98-.804l-.331-1.652a6.993 6.993 0 0 1-1.929-1.115l-1.598.54a1 1 0 0 1-1.186-.447l-1.18-2.044a1 1 0 0 1 .205-1.251l1.267-1.114a7.05 7.05 0 0 1 0-2.227L1.821 7.773a1 1 0 0 1-.206-1.25l1.18-2.045a1 1 0 0 1 1.187-.447l1.598.54A6.993 6.993 0 0 1 7.51 3.456l.33-1.652ZM10 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
      clipRule="evenodd"
    />
  </svg>
);

const HelpIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM8.94 6.94a.75.75 0 1 1-1.061-1.061 3 3 0 1 1 2.871 5.026v.345a.75.75 0 0 1-1.5 0v-.5c0-.72.57-1.172 1.081-1.287A1.5 1.5 0 1 0 8.94 6.94ZM10 15a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
      clipRule="evenodd"
    />
  </svg>
);

const ClockIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-zinc-400" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-13a.75.75 0 0 0-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 0 0 0-1.5h-3.25V5Z"
      clipRule="evenodd"
    />
  </svg>
);

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-9 h-9 translate-x-0.5" aria-hidden="true">
    <path d="M8 5.14v14l11-7-11-7Z" />
  </svg>
);

const TrophyIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M10 1a.75.75 0 0 1 .75.75V3h2.5A2.75 2.75 0 0 1 16 5.75v1.5a3.75 3.75 0 0 1-3.175 3.704 4.502 4.502 0 0 1-2.075 2.383V15.5h2.5a.75.75 0 0 1 0 1.5h-6.5a.75.75 0 0 1 0-1.5h2.5v-2.163a4.502 4.502 0 0 1-2.075-2.383A3.75 3.75 0 0 1 4 7.25v-1.5A2.75 2.75 0 0 1 6.75 3h2.5V1.75A.75.75 0 0 1 10 1ZM6.75 4.5A1.25 1.25 0 0 0 5.5 5.75v1.5a2.25 2.25 0 0 0 1.608 2.157A4.516 4.516 0 0 1 7 8.5v-4H6.75Zm6.5 0H13v4c0 .311-.037.614-.108.907A2.25 2.25 0 0 0 14.5 7.25v-1.5A1.25 1.25 0 0 0 13.25 4.5Z"
      clipRule="evenodd"
    />
  </svg>
);

const RemitWordmark = ({ className = '' }: { className?: string }) => (
  <span className={`inline-flex items-baseline font-mono font-black tracking-[0.22em] ${className}`}>
    <span>R</span>
    <span className="inline-block scale-x-[-1] text-rose-400">E</span>
    <span>MIT</span>
  </span>
);

export const RemitGame = () => {
  const [dayOffset, setDayOffset] = useState<number>(0);
  const dailyChallenge = useMemo(() => {
    const base = new Date();
    if (dayOffset !== 0) {
      base.setUTCDate(base.getUTCDate() + dayOffset);
    }
    return getDailyChallenge(base);
  }, [dayOffset]);
  const isTodayDaily = dayOffset === 0;
  const [mode, setMode] = useState<GameMode>('daily');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showVirtualKeyboard, setShowVirtualKeyboard] = useState(() => {
    if (typeof window === 'undefined') return true;
    const isDesktop =
      window.innerWidth >= 768 && window.matchMedia('(pointer: fine)').matches;
    return !isDesktop;
  });
  const [status, setStatus] = useState<GameStatus>('ready');
  const [timeLeftMs, setTimeLeftMs] = useState(ROUND_DURATION_MS);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [buffer, setBuffer] = useState('');
  const [stats, setStats] = useState<RunStats>({
    score: 0,
    forwardCleared: 0,
    reverseCleared: 0,
    missed: 0,
  });
  const [bestScore, setBestScore] = useState<Record<GameMode, number>>({
    daily: 0,
    classic: 0,
    math: 0,
  });
  const [dailyRank, setDailyRank] = useState<number | null>(null);
  const [streak, setStreak] = useState<StreakInfo>({
    currentStreak: 0,
    lastPlayedDate: null,
    weekDays: [false, false, false, false, false, false, false],
  });
  const [sharing, setSharing] = useState(false);
  const [shared, setShared] = useState(false);
  const [overlay, setOverlay] = useState<'none' | 'help' | 'settings' | 'leaderboard'>('none');

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const blocksRef = useRef<Block[]>([]);
  const rngRef = useRef<() => number>(createPrng(dailyChallenge.seed));
  const nextIndexRef = useRef(0);
  const lastFrameRef = useRef(0);
  const spawnTimerRef = useRef(0);
  const elapsedRef = useRef(0);
  const scoreRef = useRef(0);
  const lastLaneRef = useRef(-1);
  const bufferRef = useRef('');
  const runIdRef = useRef<string | null>(null);
  const clearedIndicesRef = useRef<number[]>([]);
  const statsRef = useRef<RunStats>({
    score: 0,
    forwardCleared: 0,
    reverseCleared: 0,
    missed: 0,
  });

  useEffect(() => {
    bufferRef.current = buffer;
  }, [buffer]);

  useEffect(() => {
    const loadInit = async () => {
      try {
        const res = await fetch('/api/init');
        if (!res.ok) return;
        const data: InitResponse = await res.json();
        setBestScore((prev) => ({ ...prev, daily: data.dailyBest }));
        setDailyRank(data.dailyRank);
        setStreak(data.streak);
      } catch {
        // Offline / preview fallback
      }
    };
    void loadInit();
  }, []);

  const usesAlpha = mode === 'daily' ? dailyChallenge.usesAlpha : mode === 'classic';
  const usesDigits = mode === 'daily' ? dailyChallenge.usesDigits : mode === 'math';

  const spawnBlock = useCallback(
    (currentMode: GameMode, currentScore: number) => {
      const activeCount = blocksRef.current.filter((b) => !b.clearing).length;
      if (activeCount >= MAX_ACTIVE_BLOCKS) return;

      const rng = rngRef.current;
      const prompt = generatePrompt(currentMode, rng, currentScore, dailyChallenge);

      const lanes = [18, 34, 50, 66, 82];
      let laneIndex = Math.floor(rng() * lanes.length);
      if (laneIndex === lastLaneRef.current) {
        laneIndex = (laneIndex + 1 + Math.floor(rng() * (lanes.length - 1))) % lanes.length;
      }
      lastLaneRef.current = laneIndex;

      const pace = Math.min(1, currentScore / 28);
      const baseSpeed = currentMode === 'math' ? 25 : 28;
      const speed = baseSpeed + pace * 28 + rng() * 4;

      const index = nextIndexRef.current;
      nextIndexRef.current += 1;

      const newBlock: Block = {
        id: `b-${index}`,
        index,
        content: prompt.content,
        rawAnswer: prompt.rawAnswer,
        answer: prompt.answer,
        direction: prompt.direction,
        xPercent: lanes[laneIndex] ?? 50,
        y: -44,
        speed,
        clearing: false,
        flipAtRatio: prompt.flipAtRatio,
        flipped: false,
      };

      blocksRef.current = [...blocksRef.current, newBlock];
    },
    [dailyChallenge]
  );

  const startRound = useCallback(
    (targetMode: GameMode = mode) => {
      const seed =
        targetMode === 'daily'
          ? dailyChallenge.seed
          : Math.floor(Math.random() * 2 ** 31) || getDailySeed(targetMode);
      rngRef.current = createPrng(seed);
      blocksRef.current = [];
      nextIndexRef.current = 0;
      elapsedRef.current = 0;
      scoreRef.current = 0;
      spawnTimerRef.current = 0;
      lastLaneRef.current = -1;
      clearedIndicesRef.current = [];
      runIdRef.current = null;
      setShared(false);

      const initialStats: RunStats = {
        score: 0,
        forwardCleared: 0,
        reverseCleared: 0,
        missed: 0,
      };
      statsRef.current = initialStats;

      setOverlay('none');
      setBuffer('');
      setTimeLeftMs(ROUND_DURATION_MS);
      setStats(initialStats);
      spawnBlock(targetMode, 0);
      setBlocks([...blocksRef.current]);
      lastFrameRef.current = performance.now();
      setStatus('playing');

      void fetch('/api/run/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: targetMode,
          isTodayDaily: targetMode === 'daily' && isTodayDaily,
        }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const data: StartRunResponse = await res.json();
          runIdRef.current = data.runId;
        })
        .catch(() => {
          // Ignore in offline preview
        });
    },
    [dailyChallenge.seed, isTodayDaily, mode, spawnBlock]
  );

  useEffect(() => {
    if (status !== 'playing') return;

    let rafId = 0;

    const tick = (now: number) => {
      const rawDt = now - lastFrameRef.current;
      lastFrameRef.current = now;
      const dtMs = Math.min(rawDt, 100);
      const dtSec = dtMs / 1000;

      elapsedRef.current += dtMs;
      const remaining = Math.max(0, ROUND_DURATION_MS - elapsedRef.current);
      setTimeLeftMs(remaining);

      if (remaining <= 0) {
        soundEngine.playGameOver();
        setStatus('gameover');
        const activeRunId = runIdRef.current;
        runIdRef.current = null;
        if (activeRunId) {
          const finalStats = statsRef.current;
          void fetch('/api/run/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              runId: activeRunId,
              mode,
              isTodayDaily: mode === 'daily' && isTodayDaily,
              score: finalStats.score,
              forwardCleared: finalStats.forwardCleared,
              reverseCleared: finalStats.reverseCleared,
              missed: finalStats.missed,
              clearedIndices: clearedIndicesRef.current,
            }),
          })
            .then(async (res) => {
              if (!res.ok) return;
              const data: SubmitRunResponse = await res.json();
              if (!data.accepted) return;
              setBestScore((prev) => ({
                ...prev,
                daily: data.dailyBest,
                [mode]: Math.max(prev[mode], data.modeBest),
              }));
              setDailyRank(data.dailyRank);
              setStreak(data.streak);
            })
            .catch(() => {
              // Ignore in offline preview
            });
        }
        return;
      }

      const pace = Math.min(1, scoreRef.current / 28);
      const isMixed = usesAlpha && usesDigits;
      const spawnInterval =
        mode === 'math' || isMixed ? 2300 - pace * 1050 : 2100 - pace * 1000;
      spawnTimerRef.current += dtMs;
      if (spawnTimerRef.current >= spawnInterval) {
        spawnTimerRef.current = 0;
        spawnBlock(mode, scoreRef.current);
      }

      const arenaHeight = arenaRef.current?.clientHeight ?? 420;
      let missedDelta = 0;
      const updated: Block[] = [];
      const activeBuffer = bufferRef.current;

      for (const block of blocksRef.current) {
        if (block.clearing) {
          if (block.clearedAt !== undefined && now - block.clearedAt < DISSOLVE_MS) {
            updated.push(block);
          }
          continue;
        }

        const nextY = block.y + block.speed * dtSec;
        if (nextY > arenaHeight - 16) {
          missedDelta += 1;
          continue;
        }

        const isBeingTyped =
          activeBuffer.length > 0 && block.answer.startsWith(activeBuffer);

        if (
          block.flipAtRatio !== undefined &&
          !block.flipped &&
          !isBeingTyped &&
          nextY >= arenaHeight * block.flipAtRatio
        ) {
          const nextDir = block.direction === 'forward' ? 'reverse' : 'forward';
          const nextAnswer =
            nextDir === 'forward' ? block.rawAnswer : reverseString(block.rawAnswer);
          updated.push({
            ...block,
            y: nextY,
            direction: nextDir,
            answer: nextAnswer,
            flipped: true,
          });
          continue;
        }

        updated.push({ ...block, y: nextY });
      }

      blocksRef.current = updated;
      setBlocks(updated);

      if (missedDelta > 0) {
        setStats((prev) => ({ ...prev, missed: prev.missed + missedDelta }));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isTodayDaily, mode, spawnBlock, status, usesAlpha, usesDigits]);

  const applyInputBuffer = useCallback(
    (nextBuffer: string) => {
      if (status !== 'playing') return;

      const matchIndex = blocksRef.current.findIndex(
        (b) => !b.clearing && b.answer === nextBuffer
      );

      if (matchIndex !== -1) {
        const matched = blocksRef.current[matchIndex];
        if (!matched) return;

        const now = performance.now();
        blocksRef.current = blocksRef.current.map((b, i) =>
          i === matchIndex ? { ...b, clearing: true, clearedAt: now } : b
        );
        setBlocks([...blocksRef.current]);
        setBuffer('');
        soundEngine.playSolve(matched.direction);
        clearedIndicesRef.current = [...clearedIndicesRef.current, matched.index];
        const nextScore = stats.score + 1;
        scoreRef.current = nextScore;
        const nextStats: RunStats = {
          ...statsRef.current,
          score: statsRef.current.score + 1,
          forwardCleared:
            statsRef.current.forwardCleared + (matched.direction === 'forward' ? 1 : 0),
          reverseCleared:
            statsRef.current.reverseCleared + (matched.direction === 'reverse' ? 1 : 0),
        };
        statsRef.current = nextStats;
        setStats(nextStats);
        setBestScore((prev) => ({
          ...prev,
          [mode]: Math.max(prev[mode], nextScore),
        }));
        return;
      }

      setBuffer(nextBuffer);
    },
    [mode, stats.score, status]
  );

  const handleChar = useCallback(
    (char: string) => {
      if (status !== 'playing') return;
      const maxLen = usesAlpha ? 10 : 3;
      if (buffer.length >= maxLen) return;
      soundEngine.playKeyTap();
      applyInputBuffer(buffer + char.toUpperCase());
    },
    [applyInputBuffer, buffer, status, usesAlpha]
  );

  const handleBackspace = useCallback(() => {
    if (status !== 'playing' || buffer.length === 0) return;
    soundEngine.playKeyTap();
    setBuffer((prev) => prev.slice(0, -1));
  }, [buffer.length, status]);

  const handleClear = useCallback(() => {
    if (status !== 'playing') return;
    if (buffer.length > 0) soundEngine.playKeyTap();
    setBuffer('');
  }, [buffer.length, status]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (overlay !== 'none') {
        if (e.key === 'Escape') setOverlay('none');
        return;
      }
      if (status !== 'playing') {
        if (e.key === 'Enter') {
          startRound();
        }
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
        return;
      }

      if (usesAlpha && /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleChar(e.key.toUpperCase());
      } else if (usesDigits && /^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleChar(e.key);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleChar, handleClear, overlay, startRound, status, usesAlpha, usesDigits]);

  const switchMode = (nextMode: GameMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setOverlay('none');
    setStatus('ready');
    setBuffer('');
    setBlocks([]);
    blocksRef.current = [];
    setTimeLeftMs(ROUND_DURATION_MS);
  };

  const hasTargetMatch =
    buffer.length > 0 &&
    blocks.some((b) => !b.clearing && b.answer.startsWith(buffer));
  const hasDeadBuffer = status === 'playing' && buffer.length > 0 && !hasTargetMatch;
  const totalSeen = stats.score + stats.missed;
  const accuracyPct = totalSeen > 0 ? Math.round((stats.score / totalSeen) * 100) : 100;
  const [ex1Prompt, ex1Ans, ex2Prompt, ex2Ans] = getModifierExamples(
    mode,
    dailyChallenge.modifier
  );

  return (
    <div className="h-full w-full bg-[#070709] text-zinc-100 flex flex-col overflow-hidden select-none">
      {/* Arcade Cabinet Frame */}
      <div className="flex-1 min-h-0 w-full max-w-xl md:max-w-3xl mx-auto flex flex-col sm:border-x-2 border-zinc-800 bg-[#0d0d10]">
        {/* Top Cabinet Header */}
        <header className="shrink-0 h-11 px-3 border-b-2 border-zinc-800 flex items-center justify-between bg-[#121216]">
          <div className="flex items-center gap-2">
            <RemitWordmark className="text-base text-zinc-100" />
            {mode === 'daily' && (
              <span className="hidden sm:inline-block text-[10px] font-mono text-zinc-500">
                #{String(dailyChallenge.dayNumber).padStart(3, '0')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex rounded bg-[#09090b] p-0.5 border border-zinc-800 font-mono text-[10px] sm:text-[11px] font-bold">
              <button
                type="button"
                onClick={() => switchMode('daily')}
                className={`px-2 py-1 rounded-sm uppercase cursor-pointer transition-colors ${
                  mode === 'daily'
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Daily
              </button>
              <button
                type="button"
                onClick={() => switchMode('classic')}
                className={`px-2 py-1 rounded-sm uppercase cursor-pointer transition-colors ${
                  mode === 'classic'
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Classic
              </button>
              <button
                type="button"
                onClick={() => switchMode('math')}
                className={`px-2 py-1 rounded-sm uppercase cursor-pointer transition-colors ${
                  mode === 'math'
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Math
              </button>
            </div>

            <button
              type="button"
              onClick={() => setOverlay(overlay === 'leaderboard' ? 'none' : 'leaderboard')}
              title="Leaderboard"
              aria-label="Leaderboard"
              className="w-8 h-8 flex items-center justify-center rounded bg-zinc-800 border border-zinc-700 border-b-2 border-b-zinc-950 text-amber-400 hover:bg-zinc-700 active:translate-y-[1px] cursor-pointer"
            >
              <TrophyIcon />
            </button>
            <button
              type="button"
              onClick={() => setOverlay(overlay === 'settings' ? 'none' : 'settings')}
              title="Settings"
              aria-label="Settings"
              className="w-8 h-8 flex items-center justify-center rounded bg-zinc-800 border border-zinc-700 border-b-2 border-b-zinc-950 text-zinc-200 hover:bg-zinc-700 active:translate-y-[1px] cursor-pointer"
            >
              <SettingsIcon />
            </button>
            <button
              type="button"
              onClick={() => setOverlay(overlay === 'help' ? 'none' : 'help')}
              title="How to play"
              aria-label="How to play"
              className="w-8 h-8 flex items-center justify-center rounded bg-zinc-800 border border-zinc-700 border-b-2 border-b-zinc-950 text-zinc-200 hover:bg-zinc-700 active:translate-y-[1px] cursor-pointer"
            >
              <HelpIcon />
            </button>
          </div>
        </header>

        {/* Arcade Scoreboard HUD */}
        <div className="shrink-0 bg-[#09090b] border-b-2 border-zinc-800">
          <div className="h-10 px-4 flex items-center justify-between font-mono text-xs tracking-wider uppercase">
            <div className="flex items-center gap-1.5">
              <ClockIcon />
              <span className="text-base font-bold text-zinc-100 tabular-nums">
                {formatTime(timeLeftMs)}
              </span>
            </div>
            <div className="text-[11px] font-mono text-zinc-500">
              {mode === 'daily'
                ? `${dailyChallenge.dayLabel} · ${dailyChallenge.title}`
                : `BEST ${bestScore[mode]}`}
            </div>
            <div className="flex items-center gap-2 text-zinc-400">
              <span>SCORE</span>
              <span className="text-base font-bold text-emerald-400 tabular-nums">
                {stats.score}
              </span>
            </div>
          </div>
          <div className="h-[2px] w-full bg-zinc-900">
            <div
              className="h-full bg-emerald-500/70 transition-[width] duration-100 ease-linear"
              style={{ width: `${Math.max(0, Math.min(100, (timeLeftMs / ROUND_DURATION_MS) * 100))}%` }}
            />
          </div>
        </div>

        {/* Playfield Well */}
        <main
          ref={arenaRef}
          className="relative flex-1 min-h-0 w-full remit-well-bg overflow-hidden"
        >
          {/* Drop-zone threshold line */}
          <div className="pointer-events-none absolute inset-x-0 bottom-4 border-t border-dashed border-zinc-800" />

          {blocks.map((block) => {
            const isForward = block.direction === 'forward';
            const isTargeted =
              buffer.length > 0 && !block.clearing && block.answer.startsWith(buffer);
            return (
              <div
                key={block.id}
                style={{
                  left: `${block.xPercent}%`,
                  transform: `translate3d(-50%, ${block.y}px, 0)`,
                }}
                className={`absolute top-0 px-3 py-1.5 rounded-sm border-2 border-b-4 font-mono text-base sm:text-lg font-extrabold tracking-widest whitespace-nowrap transition-[box-shadow,background-color,border-color,color] duration-200 ${
                  isForward
                    ? 'bg-emerald-950 border-emerald-500 border-b-emerald-800 text-emerald-200'
                    : 'bg-rose-950 border-rose-500 border-b-rose-800 text-rose-200'
                } ${isTargeted ? 'ring-2 ring-zinc-100/80' : ''} ${
                  block.clearing ? 'animate-block-dissolve' : ''
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {!isForward && <span aria-hidden="true">←</span>}
                  <span>{block.content}</span>
                  {isForward && <span aria-hidden="true">→</span>}
                </span>
              </div>
            );
          })}

          {/* Blended Calm Start State */}
          {status === 'ready' && overlay === 'none' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
              <div className="max-w-xs flex flex-col items-center space-y-5">
                <div className="space-y-1.5 pointer-events-none">
                  <h1 className="text-4xl text-zinc-500/80">
                    <RemitWordmark />
                  </h1>
                  {mode === 'daily' ? (
                    <div className="space-y-1">
                      <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-zinc-400">
                        #{String(dailyChallenge.dayNumber).padStart(3, '0')} · {dailyChallenge.title}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-500">
                        {dailyChallenge.subtitle}
                        {dailyChallenge.modifier !== 'number_crunch'
                          ? ` · ${dailyChallenge.themeLabel}`
                          : ''}
                      </p>
                    </div>
                  ) : (
                    <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-600">
                      Think forward. Type backward.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  aria-label="Play"
                  onClick={() => startRound(mode)}
                  className="group relative w-28 h-20 rounded-xl bg-zinc-700 border border-zinc-500/80 border-b-[6px] border-b-zinc-600 p-1.5 pb-2 hover:border-emerald-400/70 active:translate-y-[3px] active:border-b-[3px] transition-all cursor-pointer shadow-lg shadow-black/70"
                >
                  <div className="w-full h-full rounded-lg bg-zinc-800 border border-zinc-500/50 group-hover:bg-zinc-750 flex items-center justify-center text-emerald-400 group-hover:text-emerald-300">
                    <PlayIcon />
                  </div>
                </button>

                <div className="font-mono text-[11px] text-zinc-600 space-y-1 pointer-events-none">
                  <div>
                    <span className="text-emerald-500/70 font-semibold">{ex1Prompt}</span>{' '}
                    <span>{ex1Ans}</span>
                  </div>
                  <div>
                    <span className="text-rose-500/70 font-semibold">{ex2Prompt}</span>{' '}
                    <span>{ex2Ans}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {status === 'gameover' && overlay === 'none' && (
            <div className="absolute inset-0 bg-[#09090b]/92 flex items-center justify-center p-3">
              <div className="w-full max-w-xs max-h-full overflow-y-auto border-2 border-zinc-700 bg-[#121216] p-4 text-center space-y-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-400">
                    {mode === 'daily'
                      ? `REMIT #${String(dailyChallenge.dayNumber).padStart(3, '0')} · ${dailyChallenge.title}`
                      : 'Run Complete'}
                  </p>
                  <div className="font-mono text-4xl font-black text-zinc-100 mt-0.5 tabular-nums">
                    {stats.score}
                  </div>
                  <p className="font-mono text-[10px] text-zinc-400 mt-0.5 uppercase">
                    Best ({mode}): {bestScore[mode]}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-xs font-mono">
                  <div className="p-1.5 bg-zinc-900 border border-zinc-800 text-emerald-400 font-bold">
                    → {stats.forwardCleared}
                  </div>
                  <div className="p-1.5 bg-zinc-900 border border-zinc-800 text-rose-400 font-bold">
                    ← {stats.reverseCleared}
                  </div>
                  <div className="p-1.5 bg-zinc-900 border border-zinc-800 text-zinc-200 font-bold">
                    {accuracyPct}%
                  </div>
                </div>

                {mode === 'daily' && isTodayDaily && (
                  <div className="p-2 bg-zinc-900/80 border border-zinc-800 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-zinc-400">
                        RANK{' '}
                        <strong className="text-emerald-400">
                          {dailyRank ? `#${dailyRank}` : '—'}
                        </strong>
                      </span>
                      <span className="text-zinc-400">
                        STREAK <strong className="text-amber-400">{streak.currentStreak}d</strong>
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-1">
                      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => (
                        <div key={idx} className="flex flex-col items-center gap-0.5">
                          <span className="text-[9px] font-mono text-zinc-500">{d}</span>
                          <span
                            className={`w-2 h-2 rounded-full border ${
                              streak.weekDays[idx]
                                ? 'bg-emerald-400 border-emerald-300'
                                : 'bg-zinc-800 border-zinc-700'
                            }`}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => startRound(mode)}
                    className="w-full py-2.5 bg-emerald-500 text-zinc-950 border border-emerald-400 border-b-4 border-b-emerald-800 font-mono text-sm font-black uppercase tracking-wider hover:bg-emerald-400 active:translate-y-[2px] active:border-b-2 cursor-pointer"
                  >
                    Play Again
                  </button>

                  <div className={`grid gap-2 ${mode === 'daily' && isTodayDaily ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {mode === 'daily' && isTodayDaily && (
                      <button
                        type="button"
                        disabled={sharing || shared}
                        onClick={() => {
                          setSharing(true);
                          void fetch('/api/share', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              score: stats.score,
                              forwardCleared: stats.forwardCleared,
                              reverseCleared: stats.reverseCleared,
                              accuracyPct,
                              dayNumber: dailyChallenge.dayNumber,
                              title: dailyChallenge.title,
                              dailyRank,
                              streak: streak.currentStreak,
                            }),
                          })
                            .then(async (res) => {
                              const data: ShareScoreResponse = await res.json();
                              if (data.ok) {
                                setShared(true);
                                showToast('Score posted to comments!');
                              } else {
                                showToast(data.message ?? 'Could not post comment');
                              }
                            })
                            .catch(() => {
                              showToast('Could not post comment');
                            })
                            .finally(() => setSharing(false));
                        }}
                        className="py-2 rounded bg-zinc-100 text-zinc-950 border border-zinc-300 border-b-[3px] border-b-zinc-500 font-mono text-[11px] font-bold uppercase hover:bg-white active:translate-y-[1px] cursor-pointer disabled:opacity-50"
                      >
                        {shared ? 'Shared ✓' : sharing ? 'Sharing...' : 'Share'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setStatus('ready');
                        setBuffer('');
                        setBlocks([]);
                        blocksRef.current = [];
                        setTimeLeftMs(ROUND_DURATION_MS);
                      }}
                      className="py-2 rounded bg-zinc-800 text-zinc-300 border border-zinc-700 border-b-[3px] border-b-zinc-950 font-mono text-[11px] font-bold uppercase hover:bg-zinc-700 active:translate-y-[1px] cursor-pointer"
                    >
                      Menu
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Leaderboard Overlay */}
          {overlay === 'leaderboard' && (
            <LeaderboardModal
              initialScope={mode === 'classic' ? 'classic' : mode === 'math' ? 'math' : 'daily'}
              onClose={() => setOverlay('none')}
            />
          )}

          {/* Help Overlay */}
          {overlay === 'help' && (
            <div
              onClick={() => setOverlay('none')}
              className="absolute inset-0 bg-[#09090b]/92 flex items-center justify-center p-3"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xs max-h-full overflow-y-auto border-2 border-zinc-700 bg-[#121216] p-4 space-y-2.5 text-xs font-mono"
              >
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                  <h2 className="font-bold text-sm uppercase tracking-wider">Rules</h2>
                  <button
                    type="button"
                    aria-label="Close rules"
                    onClick={() => setOverlay('none')}
                    className="w-7 h-7 flex items-center justify-center rounded bg-zinc-800 border border-zinc-700 text-zinc-300 hover:bg-zinc-700 cursor-pointer"
                  >
                    <CloseIcon />
                  </button>
                </div>
                <ul className="space-y-1 text-zinc-300 leading-snug text-[11px]">
                  <li>
                    <span className="text-emerald-400 font-bold">GREEN (→)</span> Type forward ·{' '}
                    <span className="text-rose-400 font-bold">RED (←)</span> Type backward
                  </li>
                  <li>Matches clear automatically. Missed blocks have zero penalty.</li>
                </ul>
                <div className="border-t border-zinc-800 pt-2 space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                    Weekly Daily Modes
                  </p>
                  <div className="grid grid-cols-1 gap-0.5 text-[11px]">
                    {WEEKLY_SCHEDULE.map((item) => (
                      <div
                        key={item.label}
                        className={`flex items-center justify-between px-1.5 py-0.5 rounded ${
                          item.label === dailyChallenge.dayLabel
                            ? 'bg-emerald-950/60 text-emerald-300'
                            : 'text-zinc-400'
                        }`}
                      >
                        <span>
                          <span className="inline-block w-8 text-zinc-500">{item.label}</span>
                          <span className="font-bold">{item.title}</span>
                        </span>
                        <span className="text-[10px] text-zinc-500">{item.icon}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Settings Overlay */}
          {overlay === 'settings' && (
            <div
              onClick={() => setOverlay('none')}
              className="absolute inset-0 bg-[#09090b]/92 flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xs border-2 border-zinc-700 bg-[#121216] p-5 space-y-4 text-xs font-mono"
              >
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                  <h2 className="font-bold text-sm uppercase tracking-wider">Settings</h2>
                  <button
                    type="button"
                    aria-label="Close settings"
                    onClick={() => setOverlay('none')}
                    className="w-7 h-7 flex items-center justify-center rounded bg-zinc-800 border border-zinc-700 text-zinc-300 hover:bg-zinc-700 cursor-pointer"
                  >
                    <CloseIcon />
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400 uppercase">Sound</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !soundEnabled;
                        setSoundEnabled(next);
                        soundEngine.setEnabled(next);
                      }}
                      className={`px-2.5 py-1 border cursor-pointer ${
                        soundEnabled
                          ? 'bg-zinc-100 text-zinc-950 border-zinc-200 font-bold'
                          : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                      }`}
                    >
                      {soundEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400 uppercase">Keypad</span>
                    <button
                      type="button"
                      onClick={() => setShowVirtualKeyboard((prev) => !prev)}
                      className={`px-2.5 py-1 border cursor-pointer ${
                        showVirtualKeyboard
                          ? 'bg-zinc-100 text-zinc-950 border-zinc-200 font-bold'
                          : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                      }`}
                    >
                      {showVirtualKeyboard ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="border-t border-zinc-800 pt-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400 uppercase text-[10px]">
                        Daily Challenge
                      </span>
                      <span className="text-[10px] text-emerald-400">
                        {isTodayDaily ? 'Today (Ranked)' : `${dailyChallenge.dayLabel} (Practice)`}
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {[0, 1, 2, 3, 4, 5, 6].map((offset) => {
                        const d = new Date();
                        d.setUTCDate(d.getUTCDate() + offset);
                        const info = getDailyChallenge(d);
                        return (
                          <button
                            key={offset}
                            type="button"
                            title={`${info.dayLabel}: ${info.title}`}
                            onClick={() => {
                              setDayOffset(offset);
                              setMode('daily');
                              setStatus('ready');
                              setBuffer('');
                              setBlocks([]);
                              blocksRef.current = [];
                              setTimeLeftMs(ROUND_DURATION_MS);
                            }}
                            className={`py-1 text-[10px] border cursor-pointer ${
                              dayOffset === offset
                                ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-bold'
                                : 'bg-zinc-800 text-zinc-300 border-zinc-700 hover:bg-zinc-700'
                            }`}
                          >
                            {info.dayLabel.slice(0, 2)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Input Tray + Mechanical Keycaps */}
        {status !== 'gameover' && (
          <footer className="shrink-0 px-3 py-2.5 border-t-2 border-zinc-800 bg-[#121216] space-y-2">
            <div className="flex items-center justify-center gap-2">
              <div
                className={`min-w-[170px] h-9 px-3 bg-[#09090b] border-2 flex items-center justify-center font-mono text-base font-bold tracking-[0.22em] transition-colors ${
                  hasDeadBuffer
                    ? 'border-rose-500/70 text-rose-300'
                    : 'border-zinc-800 text-zinc-100'
                }`}
              >
                <span>{buffer}</span>
                <span
                  className={`animate-pulse ${
                    hasDeadBuffer ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  _
                </span>
              </div>
              {buffer.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="h-9 px-2.5 bg-zinc-800 border border-zinc-700 border-b-2 border-b-zinc-950 text-zinc-300 text-xs font-mono font-bold hover:bg-zinc-700 cursor-pointer"
                >
                  CLR
                </button>
              )}
            </div>

            {showVirtualKeyboard && (
              <VirtualKeyboard
                usesAlpha={usesAlpha}
                usesDigits={usesDigits}
                disabled={status !== 'playing'}
                onChar={handleChar}
                onBackspace={handleBackspace}
                onClear={handleClear}
              />
            )}
          </footer>
        )}
      </div>
    </div>
  );
};
