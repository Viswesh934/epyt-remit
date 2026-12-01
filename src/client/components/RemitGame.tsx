import { useCallback, useEffect, useRef, useState } from 'react';
import { generatePrompt } from '../../shared/generator';
import { createPrng, getDailySeed, getUtcDateKey } from '../../shared/prng';
import type { Block, GameMode, GameStatus, RunStats } from '../../shared/types';
import { VirtualKeyboard } from './VirtualKeyboard';

const ROUND_DURATION_MS = 60_000;
const DISSOLVE_MS = 160;
const MAX_ACTIVE_BLOCKS = 5;

const formatTime = (ms: number): string => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const RemitGame = () => {
  const [mode, setMode] = useState<GameMode>('classic');
  const [isDaily, setIsDaily] = useState(true);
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
  const lastLaneRef = useRef(-1);

  const spawnBlock = useCallback(
    (currentMode: GameMode, elapsedMs: number) => {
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

      const progress = Math.min(1, elapsedMs / ROUND_DURATION_MS);
      const baseSpeed = currentMode === 'classic' ? 46 : 42;
      const speed = baseSpeed + progress * 26 + rng() * 6;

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
    },
    []
  );

  const startRound = useCallback(
    (targetMode: GameMode = mode, daily: boolean = isDaily) => {
      const seed = daily ? getDailySeed(targetMode) : Math.floor(Math.random() * 2 ** 31);
      rngRef.current = createPrng(seed);
      blocksRef.current = [];
      nextIndexRef.current = 0;
      elapsedRef.current = 0;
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
        setStatus('gameover');
        setBestScore((prev) => ({
          ...prev,
          [mode]: Math.max(prev[mode], stats.score),
        }));
        return;
      }

      const progress = elapsedRef.current / ROUND_DURATION_MS;
      const spawnInterval = mode === 'classic' ? 1650 - progress * 550 : 1850 - progress * 550;
      spawnTimerRef.current += dtMs;
      if (spawnTimerRef.current >= spawnInterval) {
        spawnTimerRef.current = 0;
        spawnBlock(mode, elapsedRef.current);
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
        if (nextY > arenaHeight + 10) {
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
    return () => cancelAnimationFrame(rafId);
  }, [mode, spawnBlock, stats.score, status]);

  useEffect(() => {
    if (status !== 'gameover') return;
    setBestScore((prev) => ({
      ...prev,
      [mode]: Math.max(prev[mode], stats.score),
    }));
  }, [mode, stats.score, status]);

  const applyInputBuffer = useCallback((nextBuffer: string) => {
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
      setStats((prev) => ({
        ...prev,
        score: prev.score + 1,
        forwardCleared: prev.forwardCleared + (matched.direction === 'forward' ? 1 : 0),
        reverseCleared: prev.reverseCleared + (matched.direction === 'reverse' ? 1 : 0),
      }));
      return;
    }

    setBuffer(nextBuffer);
  }, [status]);

  const handleChar = useCallback(
    (char: string) => {
      if (status !== 'playing') return;
      const maxLen = mode === 'math' ? 3 : 10;
      if (buffer.length >= maxLen) return;
      applyInputBuffer(buffer + char.toUpperCase());
    },
    [applyInputBuffer, buffer, mode, status]
  );

  const handleBackspace = useCallback(() => {
    if (status !== 'playing' || buffer.length === 0) return;
    setBuffer((prev) => prev.slice(0, -1));
  }, [buffer.length, status]);

  const handleClear = useCallback(() => {
    if (status !== 'playing') return;
    setBuffer('');
  }, [status]);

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
    if (status === 'playing') {
      startRound(nextMode, isDaily);
    } else {
      setStatus('ready');
      setBuffer('');
      setBlocks([]);
      setTimeLeftMs(ROUND_DURATION_MS);
    }
  };

  return (
    <div className="h-dvh w-full bg-[#0b0f17] text-slate-100 flex flex-col overflow-hidden select-none">
      {/* Header */}
      <header className="shrink-0 h-12 px-3 border-b border-slate-800/80 flex items-center justify-between bg-[#0d121c]">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-lg font-bold tracking-[0.2em] text-slate-100">
            REMIT
          </span>
          <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/70">
            {mode}
          </span>
          {isDaily && (
            <span className="hidden sm:inline-block text-[11px] font-mono text-slate-400">
              {getUtcDateKey()}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOverlay(overlay === 'settings' ? 'none' : 'settings')}
            className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700/70 cursor-pointer"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={() => setOverlay(overlay === 'help' ? 'none' : 'help')}
            aria-label="How to play"
            className="w-8 h-8 rounded-md text-sm font-mono font-bold bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700/70 cursor-pointer"
          >
            ?
          </button>
        </div>
      </header>

      {/* HUD */}
      <div className="shrink-0 h-10 px-4 border-b border-slate-800/60 flex items-center justify-between bg-[#0b0f17] font-mono text-sm">
        <div className="text-slate-300 tabular-nums">
          Time: <span className="text-slate-100 font-semibold">{formatTime(timeLeftMs)}</span>
        </div>
        <div className="text-slate-400 text-xs hidden sm:block">
          Best: <span className="text-slate-200 tabular-nums">{bestScore[mode]}</span>
        </div>
        <div className="text-slate-300 tabular-nums">
          Score: <span className="text-slate-100 font-semibold">{stats.score}</span>
        </div>
      </div>

      {/* Arena */}
      <main
        ref={arenaRef}
        className="relative flex-1 w-full max-w-2xl mx-auto remit-grid-bg overflow-hidden border-x border-slate-800/40"
      >
        {blocks.map((block) => {
          const isForward = block.direction === 'forward';
          return (
            <div
              key={block.id}
              style={{
                left: `${block.xPercent}%`,
                transform: `translate3d(-50%, ${block.y}px, 0)`,
              }}
              className={`absolute top-0 px-3.5 py-2 rounded-lg border font-mono text-base sm:text-lg font-bold tracking-wider whitespace-nowrap shadow-sm ${
                isForward
                  ? 'bg-emerald-950/85 border-emerald-500/70 text-emerald-200'
                  : 'bg-rose-950/85 border-rose-500/70 text-rose-200'
              } ${block.clearing ? 'animate-block-dissolve' : ''}`}
            >
              <span className="inline-flex items-center gap-2">
                {!isForward && <span aria-hidden="true">←</span>}
                <span>{block.content}</span>
                {isForward && <span aria-hidden="true">→</span>}
              </span>
            </div>
          );
        })}

        {/* Ready Overlay */}
        {status === 'ready' && overlay === 'none' && (
          <div className="absolute inset-0 bg-[#0b0f17]/85 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-xl bg-[#111827] border border-slate-800 p-5 text-center space-y-4">
              <div>
                <h1 className="font-mono text-2xl font-bold tracking-[0.22em] text-slate-100">
                  REMIT
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Think forward. Type backward.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-emerald-200">
                  <div>MUSIC →</div>
                  <div className="text-[11px] text-emerald-300/80 mt-1">Type: MUSIC</div>
                </div>
                <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-200">
                  <div>← TIMER</div>
                  <div className="text-[11px] text-rose-300/80 mt-1">Type: REMIT</div>
                </div>
              </div>

              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => switchMode('classic')}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold border cursor-pointer ${
                    mode === 'classic'
                      ? 'bg-slate-100 text-slate-900 border-slate-100'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  Classic
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('math')}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold border cursor-pointer ${
                    mode === 'math'
                      ? 'bg-slate-100 text-slate-900 border-slate-100'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  Math
                </button>
              </div>

              <button
                type="button"
                onClick={() => startRound(mode, isDaily)}
                className="w-full py-2.5 rounded-lg bg-slate-100 text-slate-950 font-mono text-sm font-bold hover:bg-white transition-colors cursor-pointer"
              >
                Start 60s Run
              </button>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {status === 'gameover' && overlay === 'none' && (
          <div className="absolute inset-0 bg-[#0b0f17]/88 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-xl bg-[#111827] border border-slate-800 p-5 text-center space-y-4">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest text-slate-400">
                  Time Up
                </p>
                <div className="font-mono text-4xl font-bold text-slate-100 mt-1 tabular-nums">
                  {stats.score}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Personal Best ({mode}): {bestScore[mode]}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-emerald-300">
                  → Forward: {stats.forwardCleared}
                </div>
                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-rose-300">
                  ← Reverse: {stats.reverseCleared}
                </div>
              </div>

              <button
                type="button"
                onClick={() => startRound(mode, isDaily)}
                className="w-full py-2.5 rounded-lg bg-slate-100 text-slate-950 font-mono text-sm font-bold hover:bg-white transition-colors cursor-pointer"
              >
                Play Again
              </button>
            </div>
          </div>
        )}

        {/* Help Overlay */}
        {overlay === 'help' && (
          <div className="absolute inset-0 bg-[#0b0f17]/90 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-xl bg-[#111827] border border-slate-800 p-5 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-mono font-bold text-base">How to Play</h2>
                <button
                  type="button"
                  onClick={() => setOverlay('none')}
                  className="text-xs font-mono px-2 py-1 rounded bg-slate-800 text-slate-300 cursor-pointer"
                >
                  Close
                </button>
              </div>
              <ul className="space-y-2 text-slate-300 text-xs leading-relaxed">
                <li>
                  • <span className="text-emerald-300 font-semibold">Green (→)</span>: Type the word or math answer <strong>forward</strong>.
                </li>
                <li>
                  • <span className="text-rose-300 font-semibold">Red (←)</span>: Type the word or math answer <strong>backward</strong>.
                </li>
                <li>• Answers submit automatically when matched.</li>
                <li>• Missed blocks vanish with zero penalty.</li>
                <li>• Score as many points as you can in 60 seconds.</li>
              </ul>
            </div>
          </div>
        )}

        {/* Settings Overlay */}
        {overlay === 'settings' && (
          <div className="absolute inset-0 bg-[#0b0f17]/90 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-xl bg-[#111827] border border-slate-800 p-5 space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-mono font-bold text-base">Settings</h2>
                <button
                  type="button"
                  onClick={() => setOverlay('none')}
                  className="text-xs font-mono px-2 py-1 rounded bg-slate-800 text-slate-300 cursor-pointer"
                >
                  Done
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Game Mode</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => switchMode('classic')}
                      className={`px-2.5 py-1 rounded font-mono cursor-pointer ${
                        mode === 'classic'
                          ? 'bg-slate-100 text-slate-900 font-semibold'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Classic
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('math')}
                      className={`px-2.5 py-1 rounded font-mono cursor-pointer ${
                        mode === 'math'
                          ? 'bg-slate-100 text-slate-900 font-semibold'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Math
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Daily Seed</span>
                  <button
                    type="button"
                    onClick={() => setIsDaily((prev) => !prev)}
                    className={`px-2.5 py-1 rounded font-mono cursor-pointer ${
                      isDaily
                        ? 'bg-emerald-900/70 text-emerald-200 border border-emerald-600/50'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {isDaily ? 'On (UTC)' : 'Random'}
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-300">On-Screen Keyboard</span>
                  <button
                    type="button"
                    onClick={() => setShowVirtualKeyboard((prev) => !prev)}
                    className={`px-2.5 py-1 rounded font-mono cursor-pointer ${
                      showVirtualKeyboard
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {showVirtualKeyboard ? 'Shown' : 'Hidden'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Input Buffer + Keyboard Dock */}
      <footer className="shrink-0 w-full max-w-2xl mx-auto px-3 py-2.5 border-t border-slate-800/80 bg-[#0d121c] space-y-2">
        <div className="flex items-center justify-center gap-2">
          <div className="min-w-[160px] h-9 px-3 rounded-lg bg-[#0b0f17] border border-slate-800 flex items-center justify-center font-mono text-base font-bold tracking-[0.2em] text-slate-100">
            <span>{buffer}</span>
            <span className="text-slate-500 animate-pulse">_</span>
          </div>
          {buffer.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="h-9 px-2.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-mono hover:bg-slate-700 cursor-pointer"
            >
              Clear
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
  );
};
