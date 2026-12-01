import { useCallback, useEffect, useRef, useState } from 'react';
import { generatePrompt } from '../../shared/generator';
import { createPrng, getDailySeed, getUtcDateKey } from '../../shared/prng';
import type { Block, GameMode, GameStatus, RunStats } from '../../shared/types';
import { soundEngine } from '../audio/sound';
import { VirtualKeyboard } from './VirtualKeyboard';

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

const RemitWordmark = ({ className = '' }: { className?: string }) => (
  <span className={`inline-flex items-baseline font-mono font-black tracking-[0.22em] ${className}`}>
    <span>R</span>
    <span className="inline-block scale-x-[-1] text-rose-400">E</span>
    <span>MIT</span>
  </span>
);

export const RemitGame = () => {
  const [mode, setMode] = useState<GameMode>('classic');
  const [isDaily, setIsDaily] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showVirtualKeyboard, setShowVirtualKeyboard] = useState(true);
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
    classic: 0,
    math: 0,
  });
  const [overlay, setOverlay] = useState<'none' | 'help' | 'settings'>('none');

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const blocksRef = useRef<Block[]>([]);
  const rngRef = useRef<() => number>(createPrng(getDailySeed('classic')));
  const nextIndexRef = useRef(0);
  const lastFrameRef = useRef(0);
  const spawnTimerRef = useRef(0);
  const elapsedRef = useRef(0);
  const scoreRef = useRef(0);
  const lastLaneRef = useRef(-1);

  const spawnBlock = useCallback((currentMode: GameMode, currentScore: number) => {
    const activeCount = blocksRef.current.filter((b) => !b.clearing).length;
    if (activeCount >= MAX_ACTIVE_BLOCKS) return;

    const rng = rngRef.current;
    const prompt = generatePrompt(currentMode, rng);

    const lanes = [18, 34, 50, 66, 82];
    let laneIndex = Math.floor(rng() * lanes.length);
    if (laneIndex === lastLaneRef.current) {
      laneIndex = (laneIndex + 1 + Math.floor(rng() * (lanes.length - 1))) % lanes.length;
    }
    lastLaneRef.current = laneIndex;

    const pace = Math.min(1, currentScore / 28);
    const baseSpeed = currentMode === 'classic' ? 28 : 25;
    const speed = baseSpeed + pace * 28 + rng() * 4;

    const index = nextIndexRef.current;
    nextIndexRef.current += 1;

    const newBlock: Block = {
      id: `b-${index}`,
      index,
      content: prompt.content,
      answer: prompt.answer,
      direction: prompt.direction,
      xPercent: lanes[laneIndex] ?? 50,
      y: -44,
      speed,
      clearing: false,
    };

    blocksRef.current = [...blocksRef.current, newBlock];
  }, []);

  const startRound = useCallback(
    (targetMode: GameMode = mode, daily: boolean = isDaily) => {
      const seed = daily ? getDailySeed(targetMode) : Math.floor(Math.random() * 2 ** 31);
      rngRef.current = createPrng(seed);
      blocksRef.current = [];
      nextIndexRef.current = 0;
      elapsedRef.current = 0;
      scoreRef.current = 0;
      spawnTimerRef.current = 0;
      lastLaneRef.current = -1;

      setOverlay('none');
      setBuffer('');
      setTimeLeftMs(ROUND_DURATION_MS);
      setStats({ score: 0, forwardCleared: 0, reverseCleared: 0, missed: 0 });
      spawnBlock(targetMode, 0);
      setBlocks([...blocksRef.current]);
      lastFrameRef.current = performance.now();
      setStatus('playing');
    },
    [isDaily, mode, spawnBlock]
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
        return;
      }

      const pace = Math.min(1, scoreRef.current / 28);
      const spawnInterval = mode === 'classic' ? 2100 - pace * 1000 : 2300 - pace * 1050;
      spawnTimerRef.current += dtMs;
      if (spawnTimerRef.current >= spawnInterval) {
        spawnTimerRef.current = 0;
        spawnBlock(mode, scoreRef.current);
      }

      const arenaHeight = arenaRef.current?.clientHeight ?? 420;
      let missedDelta = 0;
      const updated: Block[] = [];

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
    const hasTargetMatch =
    buffer.length > 0 &&
    blocks.some((b) => !b.clearing && b.answer.startsWith(buffer));
  const hasDeadBuffer = status === 'playing' && buffer.length > 0 && !hasTargetMatch;
  const totalSeen = stats.score + stats.missed;
  const accuracyPct = totalSeen > 0 ? Math.round((stats.score / totalSeen) * 100) : 100;

  return () => cancelAnimationFrame(rafId);
  }, [mode, spawnBlock, status]);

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
        const nextScore = stats.score + 1;
        scoreRef.current = nextScore;
        setStats((prev) => ({
          ...prev,
          score: prev.score + 1,
          forwardCleared: prev.forwardCleared + (matched.direction === 'forward' ? 1 : 0),
          reverseCleared: prev.reverseCleared + (matched.direction === 'reverse' ? 1 : 0),
        }));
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
      const maxLen = mode === 'math' ? 3 : 10;
      if (buffer.length >= maxLen) return;
      soundEngine.playKeyTap();
      applyInputBuffer(buffer + char.toUpperCase());
    },
    [applyInputBuffer, buffer, mode, status]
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
        if (e.key === 'Enter' && status === 'ready') {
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

      if (mode === 'classic' && /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleChar(e.key.toUpperCase());
      } else if (mode === 'math' && /^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleChar(e.key);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleChar, handleClear, mode, overlay, startRound, status]);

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

  return (
    <div className="h-dvh w-full bg-[#070709] text-zinc-100 flex flex-col overflow-hidden select-none">
      {/* Arcade Cabinet Frame */}
      <div className="flex-1 min-h-0 w-full max-w-xl mx-auto flex flex-col border-x-2 border-zinc-800 bg-[#0d0d10]">
        {/* Top Cabinet Header */}
        <header className="shrink-0 h-11 px-3 border-b-2 border-zinc-800 flex items-center justify-between bg-[#121216]">
          <div className="flex items-center gap-2.5">
            <RemitWordmark className="text-base text-zinc-100" />
            {isDaily && (
              <span className="hidden sm:inline-block text-[10px] font-mono text-zinc-500">
                {getUtcDateKey()}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded bg-[#09090b] p-0.5 border border-zinc-800 font-mono text-[11px] font-bold">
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
            <div className="hidden sm:flex items-center gap-1.5 text-zinc-500">
              <span>BEST</span>
              <span className="text-sm font-bold text-zinc-300 tabular-nums">
                {bestScore[mode]}
              </span>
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
                className={`absolute top-0 px-3 py-1.5 rounded-sm border-2 border-b-4 font-mono text-base sm:text-lg font-extrabold tracking-widest whitespace-nowrap transition-shadow ${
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
              <div className="max-w-xs space-y-5">
                <div className="space-y-1.5">
                  <h1 className="text-4xl text-zinc-100">
                    <RemitWordmark />
                  </h1>
                  <p className="font-mono text-xs uppercase tracking-[0.18em] text-zinc-400">
                    Think forward. Type backward.
                  </p>
                </div>

                <div className="font-mono text-xs text-zinc-400 space-y-1.5">
                  <div>
                    <span className="text-emerald-400 font-bold">
                      {mode === 'classic' ? 'MUSIC →' : '7 + 5 →'}
                    </span>{' '}
                    <span className="text-zinc-500">type</span>{' '}
                    <span className="text-zinc-200 font-semibold">
                      {mode === 'classic' ? 'MUSIC' : '12'}
                    </span>
                  </div>
                  <div>
                    <span className="text-rose-400 font-bold">
                      {mode === 'classic' ? '← TIMER' : '← 8 × 3'}
                    </span>{' '}
                    <span className="text-zinc-500">type</span>{' '}
                    <span className="text-zinc-200 font-semibold">
                      {mode === 'classic' ? 'REMIT' : '42'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startRound(mode, isDaily)}
                  className="w-44 py-2.5 bg-emerald-500 text-zinc-950 border border-emerald-400 border-b-4 border-b-emerald-800 font-mono text-sm font-black uppercase tracking-widest hover:bg-emerald-400 active:translate-y-[2px] active:border-b-2 cursor-pointer"
                >
                  Play
                </button>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {status === 'gameover' && overlay === 'none' && (
            <div className="absolute inset-0 bg-[#09090b]/92 flex items-center justify-center p-4">
              <div className="w-full max-w-xs border-2 border-zinc-700 bg-[#121216] p-5 text-center space-y-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-400">
                    Run Complete
                  </p>
                  <div className="font-mono text-5xl font-black text-zinc-100 mt-1 tabular-nums">
                    {stats.score}
                  </div>
                  <p className="font-mono text-[11px] text-zinc-400 mt-1 uppercase">
                    Best ({mode}): {bestScore[mode]}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                  <div className="p-2 bg-zinc-900 border border-zinc-800 text-emerald-400 font-bold">
                    → {stats.forwardCleared}
                  </div>
                  <div className="p-2 bg-zinc-900 border border-zinc-800 text-rose-400 font-bold">
                    ← {stats.reverseCleared}
                  </div>
                  <div className="p-2 bg-zinc-900 border border-zinc-800 text-zinc-200 font-bold">
                    {accuracyPct}%
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startRound(mode, isDaily)}
                  className="w-full py-2.5 bg-emerald-500 text-zinc-950 border border-emerald-400 border-b-4 border-b-emerald-800 font-mono text-sm font-black uppercase tracking-wider hover:bg-emerald-400 active:translate-y-[2px] active:border-b-2 cursor-pointer"
                >
                  Play Again
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => switchMode(mode === 'classic' ? 'math' : 'classic')}
                    className="py-2 rounded bg-zinc-800 text-zinc-200 border border-zinc-700 border-b-[3px] border-b-zinc-950 font-mono text-xs font-bold uppercase hover:bg-zinc-700 active:translate-y-[1px] cursor-pointer"
                  >
                    Try {mode === 'classic' ? 'Math' : 'Classic'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStatus('ready');
                      setBuffer('');
                      setBlocks([]);
                      blocksRef.current = [];
                      setTimeLeftMs(ROUND_DURATION_MS);
                    }}
                    className="py-2 rounded bg-zinc-800 text-zinc-300 border border-zinc-700 border-b-[3px] border-b-zinc-950 font-mono text-xs font-bold uppercase hover:bg-zinc-700 active:translate-y-[1px] cursor-pointer"
                  >
                    Menu
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Help Overlay */}
          {overlay === 'help' && (
            <div
              onClick={() => setOverlay('none')}
              className="absolute inset-0 bg-[#09090b]/92 flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xs border-2 border-zinc-700 bg-[#121216] p-5 space-y-3 text-xs font-mono"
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
                <ul className="space-y-2 text-zinc-300 leading-relaxed">
                  <li>
                    <span className="text-emerald-400 font-bold">GREEN (→)</span>: Type forward.
                  </li>
                  <li>
                    <span className="text-rose-400 font-bold">RED (←)</span>: Type backward.
                  </li>
                  <li>Matches clear automatically—no Enter key needed.</li>
                  <li>Missed blocks vanish with zero penalty.</li>
                  <li>60 seconds on the clock.</li>
                </ul>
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
                    <span className="text-zinc-400 uppercase">Mode</span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => switchMode('classic')}
                        className={`px-2.5 py-1 border cursor-pointer ${
                          mode === 'classic'
                            ? 'bg-zinc-100 text-zinc-950 border-zinc-200 font-bold'
                            : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                        }`}
                      >
                        CLASSIC
                      </button>
                      <button
                        type="button"
                        onClick={() => switchMode('math')}
                        className={`px-2.5 py-1 border cursor-pointer ${
                          mode === 'math'
                            ? 'bg-zinc-100 text-zinc-950 border-zinc-200 font-bold'
                            : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                        }`}
                      >
                        MATH
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400 uppercase">Seed</span>
                    <button
                      type="button"
                      onClick={() => setIsDaily((prev) => !prev)}
                      className={`px-2.5 py-1 border cursor-pointer ${
                        isDaily
                          ? 'bg-emerald-950 text-emerald-300 border-emerald-600'
                          : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                      }`}
                    >
                      {isDaily ? 'DAILY (UTC)' : 'RANDOM'}
                    </button>
                  </div>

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
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Input Tray + Mechanical Keycaps */}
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
              mode={mode}
              disabled={status !== 'playing'}
              onChar={handleChar}
              onBackspace={handleBackspace}
              onClear={handleClear}
            />
          )}
        </footer>
      </div>
    </div>
  );
};
