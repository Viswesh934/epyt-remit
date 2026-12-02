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
  modifier: DailyModifierId,
  surpriseVariant?: string
): [string, string, string, string] => {
  if (mode === 'math') return ['7 + 5 →', '12', '← 8 × 3', '42'];
  if (mode === 'classic') return ['MUSIC →', 'MUSIC', '← TIMER', 'REMIT'];
  switch (modifier) {
    case 'surprise':
      if (surpriseVariant === 'color_stroop') return ['GREEN →', 'GREEN', '← GREEN', 'NEERG'];
      if (surpriseVariant === 'pattern_codes') return ['K4M →', 'K4M', '← 7B2', '2B7'];
      return ['K4M →', '•••', '← 7B2', '2B7'];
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
    case 'sentence_flip':
    default:
      return ['THINK →', 'THINK', '← FORWARD', 'DRAWROF'];
  }
};

const DEFAULT_DURATION_SEC = 60;
const DURATION_OPTIONS = [30, 60, 90, 120] as const;
const DISSOLVE_MS = 150;
const MAX_ACTIVE_BLOCKS = 5;

const formatTime = (ms: number): string => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const getNextDailyCountdown = (now: Date = new Date()): string => {
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1
  );
  const diffSec = Math.max(0, Math.floor((nextMidnight - now.getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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

const TrophyIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M10 1a.75.75 0 0 1 .75.75V3h2.5A2.75 2.75 0 0 1 16 5.75v1.5a3.75 3.75 0 0 1-3.175 3.704 4.502 4.502 0 0 1-2.075 2.383V15.5h2.5a.75.75 0 0 1 0 1.5h-6.5a.75.75 0 0 1 0-1.5h2.5v-2.163a4.502 4.502 0 0 1-2.075-2.383A3.75 3.75 0 0 1 4 7.25v-1.5A2.75 2.75 0 0 1 6.75 3h2.5V1.75A.75.75 0 0 1 10 1ZM6.75 4.5A1.25 1.25 0 0 0 5.5 5.75v1.5a2.25 2.25 0 0 0 1.608 2.157A4.516 4.516 0 0 1 7 8.5v-4H6.75Zm6.5 0H13v4c0 .311-.037.614-.108.907A2.25 2.25 0 0 0 14.5 7.25v-1.5A1.25 1.25 0 0 0 13.25 4.5Z"
      clipRule="evenodd"
    />
  </svg>
);

const MirrorIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
    <path d="M10 2a.75.75 0 0 1 .75.75v14.5a.75.75 0 0 1-1.5 0V2.75A.75.75 0 0 1 10 2ZM7.5 5.25a.75.75 0 0 0-1.28-.53l-3.5 3.5a.75.75 0 0 0 0 1.06l3.5 3.5a.75.75 0 0 0 1.28-.53v-7Zm5 0v7a.75.75 0 0 0 1.28.53l3.5-3.5a.75.75 0 0 0 0-1.06l-3.5-3.5a.75.75 0 0 0-1.28.53Z" />
  </svg>
);

const LaserIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="w-4 h-4" aria-hidden="true">
    <circle cx="10" cy="10" r="6.5" strokeOpacity="0.85" />
    <circle cx="10" cy="10" r="2" fill="currentColor" stroke="none" />
    <path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" strokeLinecap="round" />
  </svg>
);

const ShareIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
    <path d="M13 4.5a2.5 2.5 0 1 1 .702 1.737L6.97 9.604a2.518 2.518 0 0 1 0 .792l6.733 3.367a2.5 2.5 0 1 1-.671 1.341l-6.733-3.367a2.5 2.5 0 1 1 0-3.474l6.733-3.367A2.52 2.52 0 0 1 13 4.5Z" />
  </svg>
);

const HomeIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M9.293 2.293a1 1 0 0 1 1.414 0l7 7A1 1 0 0 1 17 11h-1v6a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-6H3a1 1 0 0 1-.707-1.707l7-7Z"
      clipRule="evenodd"
    />
  </svg>
);

const RemitWordmark = ({ className = '' }: { className?: string }) => (
  <span className={`inline-flex items-baseline font-mono font-black tracking-[0.16em] ${className}`}>
    <span className="mr-[0.04em]">R</span>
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
  const [mirrorWorld, setMirrorWorld] = useState(false);
  const [durationSec, setDurationSec] = useState<number>(DEFAULT_DURATION_SEC);
  const roundDurationMs = durationSec * 1000;
  const isRankedDuration = durationSec === 60;
  const isRankedDaily = mode === 'daily' && isTodayDaily && !mirrorWorld && isRankedDuration;
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = window.localStorage.getItem('remit-theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const isLight = theme === 'light';
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showVirtualKeyboard, setShowVirtualKeyboard] = useState(() => {
    if (typeof window === 'undefined') return true;
    const isDesktop =
      window.innerWidth >= 768 && window.matchMedia('(pointer: fine)').matches;
    return !isDesktop;
  });
  const [status, setStatus] = useState<GameStatus>('ready');
  const [timeLeftMs, setTimeLeftMs] = useState(DEFAULT_DURATION_SEC * 1000);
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
  const [isNewBest, setIsNewBest] = useState(false);
  const [countdown, setCountdown] = useState(() => getNextDailyCountdown());
  const [laserActive, setLaserActive] = useState(false);
  const [laserPreset, setLaserPreset] = useState(0);
  const [titleBlocksZapped, setTitleBlocksZapped] = useState(false);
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
  const lastTickSecRef = useRef<number>(60);
  const previousBestRef = useRef(0);
  const statsRef = useRef<RunStats>({
    score: 0,
    forwardCleared: 0,
    reverseCleared: 0,
    missed: 0,
  });

  const tomorrowChallenge = useMemo(() => {
    const t = new Date();
    t.setUTCDate(t.getUTCDate() + 1);
    return getDailyChallenge(t);
  }, []);

  useEffect(() => {
    if (status !== 'gameover') return;
    const id = window.setInterval(() => {
      setCountdown(getNextDailyCountdown());
    }, 1000);
  return () => window.clearInterval(id);
  }, [status]);

  useEffect(() => {
    const loadInit = async () => {
      try {
        const res = await fetch('/api/init');
        if (!res.ok) return;
        const data: InitResponse = await res.json();
        setBestScore({
          daily: data.dailyBest,
          classic: data.classicBest,
          math: data.mathBest,
        });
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
      const index = nextIndexRef.current;
      let prompt = generatePrompt(currentMode, rng, currentScore, dailyChallenge, index);
      if (dailyChallenge.modifier !== 'sentence_flip' || currentMode !== 'daily') {
        for (let attempt = 0; attempt < 6; attempt++) {
          const hasDuplicate = blocksRef.current.some(
            (b) => !b.clearing && b.content === prompt.content
          );
          if (!hasDuplicate) break;
          prompt = generatePrompt(currentMode, rng, currentScore, dailyChallenge, index);
        }
      }

      const lanes = [22, 36, 50, 64, 78];
      let laneIndex = Math.floor(rng() * lanes.length);
      if (laneIndex === lastLaneRef.current) {
        laneIndex = (laneIndex + 1 + Math.floor(rng() * (lanes.length - 1))) % lanes.length;
      }
      lastLaneRef.current = laneIndex;

      const pace = Math.min(1, currentScore / 28);
      const baseSpeed = currentMode === 'math' ? 25 : 28;
      const speed = baseSpeed + pace * 28 + rng() * 4;

      const trajRoll = rng();
      let xPercent = lanes[laneIndex] ?? 50;
      let vxPercent = 0;
      let startY = 12;
      let vy = speed;

      if (trajRoll >= 0.42 && trajRoll < 0.62) {
        // Upper-left diagonal
        xPercent = 18;
        vxPercent = 4.5 + rng() * 2.5;
        vy = speed * 0.9;
      } else if (trajRoll >= 0.62 && trajRoll < 0.82) {
        // Upper-right diagonal
        xPercent = 82;
        vxPercent = -(4.5 + rng() * 2.5);
        vy = speed * 0.9;
      } else if (trajRoll >= 0.82) {
        // Upper side sweep (left or right)
        const fromLeft = rng() < 0.5;
        xPercent = fromLeft ? 14 : 86;
        vxPercent = fromLeft ? 6.5 + rng() * 3 : -(6.5 + rng() * 3);
        startY = 42 + rng() * 68;
        vy = speed * 0.55;
      }

      nextIndexRef.current += 1;

      const newBlock: Block = {
        id: `b-${index}`,
        index,
        content: prompt.content,
        rawAnswer: prompt.rawAnswer,
        answer: prompt.answer,
        direction: prompt.direction,
        xPercent,
        vxPercent,
        y: startY,
        speed: vy,
        clearing: false,
        flipAtRatio: prompt.flipAtRatio,
        flipped: false,
        maskAtRatio: prompt.maskAtRatio,
        masked: false,
      };

      blocksRef.current = [...blocksRef.current, newBlock];
    },
    [dailyChallenge]
  );

  useEffect(() => {
    bufferRef.current = buffer;
  }, [buffer]);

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
      lastTickSecRef.current = 60;
      clearedIndicesRef.current = [];
      runIdRef.current = null;
      setShared(false);
      setIsNewBest(false);
      previousBestRef.current = bestScore[targetMode];

      const initialStats: RunStats = {
        score: 0,
        forwardCleared: 0,
        reverseCleared: 0,
        missed: 0,
      };
      statsRef.current = initialStats;

      setOverlay('none');
      setBuffer('');
      setTimeLeftMs(roundDurationMs);
      setStats(initialStats);
      spawnBlock(targetMode, 0);
      setBlocks([...blocksRef.current]);
      lastFrameRef.current = performance.now();
      setStatus('playing');

      if (!isRankedDuration) return;

      void fetch('/api/run/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: targetMode,
          isTodayDaily: targetMode === 'daily' && isTodayDaily && !mirrorWorld,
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
    [bestScore, dailyChallenge.seed, isRankedDuration, isTodayDaily, mirrorWorld, mode, roundDurationMs, spawnBlock]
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
      const remaining = Math.max(0, roundDurationMs - elapsedRef.current);
      setTimeLeftMs(remaining);

      const secLeft = Math.ceil(remaining / 1000);
      if (secLeft <= 5 && secLeft >= 1 && secLeft !== lastTickSecRef.current) {
        lastTickSecRef.current = secLeft;
        soundEngine.playTick();
      }

      if (remaining <= 0) {
        soundEngine.playGameOver();
        blocksRef.current = [];
        setBlocks([]);
        setCountdown(getNextDailyCountdown());
        setIsNewBest(scoreRef.current > previousBestRef.current && scoreRef.current > 0);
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
              isTodayDaily: isRankedDaily,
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
        const nextX = block.xPercent + block.vxPercent * dtSec;
        if (nextY > arenaHeight - 16 || nextX < 6 || nextX > 94) {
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
            xPercent: nextX,
            y: nextY,
            direction: nextDir,
            answer: nextAnswer,
            flipped: true,
          });
          continue;
        }

        if (
          block.maskAtRatio !== undefined &&
          !block.masked &&
          nextY >= arenaHeight * block.maskAtRatio
        ) {
          updated.push({
            ...block,
            xPercent: nextX,
            y: nextY,
            content: '•'.repeat(block.rawAnswer.length),
            masked: true,
          });
          continue;
        }

        updated.push({ ...block, xPercent: nextX, y: nextY });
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
  }, [isRankedDaily, mode, roundDurationMs, spawnBlock, status, usesAlpha, usesDigits]);

  const applyInputBuffer = useCallback(
    (nextBuffer: string) => {
      if (status !== 'playing') return;

      let matchIndex = -1;
      let highestY = -Infinity;
      for (let i = 0; i < blocksRef.current.length; i++) {
        const b = blocksRef.current[i];
        if (b && !b.clearing && b.answer === nextBuffer && b.y > highestY) {
          highestY = b.y;
          matchIndex = i;
        }
      }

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
    setTimeLeftMs(roundDurationMs);
  };

  const hasTargetMatch =
    buffer.length > 0 &&
    blocks.some((b) => !b.clearing && b.answer.startsWith(buffer));
  const hasDeadBuffer = status === 'playing' && buffer.length > 0 && !hasTargetMatch;
  const totalSeen = stats.score + stats.missed;
  const accuracyPct = totalSeen > 0 ? Math.round((stats.score / totalSeen) * 100) : 100;
  const [ex1Prompt, , ex2Prompt] = getModifierExamples(
    mode,
    dailyChallenge.modifier,
    dailyChallenge.surpriseVariant
  );
  const isFinalTenSec = status === 'playing' && timeLeftMs <= 10_000 && timeLeftMs > 0;
  let lowestBlockId: string | null = null;
  let lowestY = -Infinity;
  for (const b of blocks) {
    if (!b.clearing && b.y > lowestY) {
      lowestY = b.y;
      lowestBlockId = b.id;
    }
  }

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      window.localStorage.setItem('remit-theme', next);
    } catch {
      // Ignore storage errors
    }
  };

  const fireTitleLaser = () => {
    if (status !== 'ready') return;
    soundEngine.playLaser();
    setLaserPreset(Math.floor(Math.random() * 5));
    setLaserActive(true);
    setTitleBlocksZapped(true);
    window.setTimeout(() => setLaserActive(false), 320);
    window.setTimeout(() => setTitleBlocksZapped(false), 1400);
  };

return (
    <div
      className={`h-full w-full flex flex-col overflow-hidden select-none ${
        isLight ? 'bg-zinc-200 text-zinc-900' : 'bg-[#070709] text-zinc-100'
      }`}
    >
      {/* Arcade Cabinet Frame */}
      <div
        className={`flex-1 min-h-0 w-full max-w-xl md:max-w-3xl mx-auto flex flex-col sm:border-x-2 ${
          isLight ? 'border-zinc-300 bg-zinc-100' : 'border-zinc-800 bg-[#0d0d10]'
        }`}
      >
        {/* Top Cabinet Header */}
        <header
          className={`shrink-0 h-11 px-3 border-b-2 flex items-center justify-between ${
            isLight ? 'border-zinc-300 bg-zinc-100' : 'border-zinc-800 bg-[#121216]'
          }`}
        >
          <div className="flex items-center gap-2">
            <RemitWordmark className={`text-base ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`} />
            {mode === 'daily' && (
              <span className="hidden sm:inline-block text-[10px] font-mono text-zinc-500">
                #{String(dailyChallenge.dayNumber).padStart(3, '0')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {status !== 'playing' && (
              <div
                className={`flex rounded p-0.5 border font-mono text-[10px] sm:text-[11px] font-bold ${
                  isLight ? 'bg-zinc-200 border-zinc-300' : 'bg-[#09090b] border-zinc-800'
                }`}
              >
                {(['daily', 'classic', 'math'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => switchMode(tab)}
                    className={`px-2 py-1 rounded-sm uppercase cursor-pointer transition-colors ${
                      mode === tab
                        ? isLight
                          ? 'bg-white text-zinc-900 border border-zinc-300 shadow-2xs'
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
            )}

            <button
              type="button"
              onClick={() => {
                setMirrorWorld((prev) => !prev);
                setOverlay('none');
                setStatus('ready');
                setBuffer('');
                setBlocks([]);
                blocksRef.current = [];
                setTimeLeftMs(roundDurationMs);
              }}
              title="Mirror World (Inverts letters)"
              aria-label="Mirror World"
              className={`w-8 h-8 flex items-center justify-center rounded border border-b-2 active:translate-y-[1px] cursor-pointer ${
                mirrorWorld
                  ? 'bg-rose-950 border-rose-500 border-b-rose-700 text-rose-300'
                  : isLight
                    ? 'bg-white border-zinc-300 border-b-zinc-400 text-zinc-700 hover:bg-zinc-50'
                    : 'bg-zinc-800 border-zinc-700 border-b-zinc-950 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              <MirrorIcon />
            </button>
            <button
              type="button"
              onClick={() => setOverlay(overlay === 'leaderboard' ? 'none' : 'leaderboard')}
              title="Leaderboard"
              aria-label="Leaderboard"
              className={`w-8 h-8 flex items-center justify-center rounded border border-b-2 active:translate-y-[1px] cursor-pointer ${
                isLight
                  ? 'bg-white border-zinc-300 border-b-zinc-400 text-zinc-700 hover:bg-zinc-50'
                  : 'bg-zinc-800 border-zinc-700 border-b-zinc-950 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              <TrophyIcon />
            </button>
            <button
              type="button"
              onClick={() => setOverlay(overlay === 'settings' ? 'none' : 'settings')}
              title="Settings"
              aria-label="Settings"
              className={`w-8 h-8 flex items-center justify-center rounded border border-b-2 active:translate-y-[1px] cursor-pointer ${
                isLight
                  ? 'bg-white border-zinc-300 border-b-zinc-400 text-zinc-700 hover:bg-zinc-50'
                  : 'bg-zinc-800 border-zinc-700 border-b-zinc-950 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              <SettingsIcon />
            </button>
            <button
              type="button"
              onClick={() => setOverlay(overlay === 'help' ? 'none' : 'help')}
              title="How to play"
              aria-label="How to play"
              className={`w-8 h-8 flex items-center justify-center rounded border border-b-2 active:translate-y-[1px] cursor-pointer ${
                isLight
                  ? 'bg-white border-zinc-300 border-b-zinc-400 text-zinc-700 hover:bg-zinc-50'
                  : 'bg-zinc-800 border-zinc-700 border-b-zinc-950 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              <HelpIcon />
            </button>
          </div>
        </header>

        {/* Arcade Scoreboard HUD */}
        <div
          className={`shrink-0 border-b-2 ${
            isLight ? 'bg-zinc-50 border-zinc-300' : 'bg-[#09090b] border-zinc-800'
          }`}
        >
          <div className="h-11 px-4 flex items-center justify-between font-mono text-xs uppercase">
            <div className="flex items-center gap-1.5">
              <ClockIcon />
              <span
                className={`text-lg font-bold tabular-nums transition-colors ${
                  isFinalTenSec
                    ? 'text-amber-400'
                    : isLight
                      ? 'text-zinc-900'
                      : 'text-zinc-100'
                }`}
              >
                {formatTime(timeLeftMs)}
              </span>
            </div>
            <div className={`text-[11px] font-mono ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
              {mirrorWorld
                ? 'MIRROR WORLD'
                : mode === 'daily'
                  ? `${dailyChallenge.dayLabel} · ${dailyChallenge.title}`
                  : `BEST ${bestScore[mode]}`}
            </div>
            <div className={`flex items-center gap-2 ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
              {status === 'ready' && (
                <button
                  type="button"
                  onClick={fireTitleLaser}
                  title="Zap rising blocks"
                  aria-label="Laser"
                  className={`w-6 h-6 flex items-center justify-center rounded border cursor-pointer transition-transform active:scale-90 ${
                    laserActive
                      ? 'bg-rose-500 border-rose-400 text-white'
                      : isLight
                        ? 'bg-white border-zinc-300 text-rose-600 hover:bg-rose-50'
                        : 'bg-zinc-800 border-zinc-700 text-rose-400 hover:bg-zinc-700'
                  }`}
                >
                  <LaserIcon />
                </button>
              )}
              <span>SCORE</span>
              <span
                key={stats.score}
                className={`inline-block text-xl font-black tabular-nums animate-score-pop ${
                  isLight ? 'text-emerald-600' : 'text-emerald-400'
                }`}
              >
                {stats.score}
              </span>
            </div>
          </div>
          <div className={`h-[2px] w-full ${isLight ? 'bg-zinc-200' : 'bg-zinc-900'}`}>
            <div
              className={`h-full transition-[width,background-color] duration-150 ease-linear ${
                isFinalTenSec ? 'bg-amber-400' : 'bg-emerald-500/80'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, (timeLeftMs / roundDurationMs) * 100))}%` }}
            />
          </div>
        </div>

        {/* Playfield Well */}
        <main
          ref={arenaRef}
          className={`relative flex-1 min-h-0 w-full overflow-hidden ${
            isLight ? 'remit-well-bg-light' : 'remit-well-bg'
          }`}
        >
          {/* Visible Landing Floor (only during active play) */}
          {status === 'playing' && (
            <div
              className={`pointer-events-none absolute inset-x-0 bottom-4 border-t-2 border-dashed flex justify-end px-3 ${
                isLight
                  ? 'border-zinc-400/80 shadow-[0_-2px_10px_rgba(0,0,0,0.06)]'
                  : 'border-zinc-600/80 shadow-[0_-2px_12px_rgba(16,185,129,0.08)]'
              }`}
            >
              <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500 -translate-y-3.5 bg-transparent px-1">
                Drop Zone
              </span>
            </div>
          )}

          {blocks.map((block) => {
            const isForward = block.direction === 'forward';
            const isTargeted =
              buffer.length > 0 && !block.clearing && block.answer.startsWith(buffer);
            const isLowest = block.id === lowestBlockId && !block.clearing;
            const isSameLenWord = block.content.length === block.answer.length;
            const matchLen = isTargeted && isSameLenWord ? buffer.length : 0;

          return (
              <div
                key={block.id}
                style={{
                  left: `${block.xPercent}%`,
                  transform: `translate3d(-50%, ${block.y}px, 0)`,
                }}
                className={`animate-block-spawn absolute top-0 px-2.5 sm:px-3 py-1.5 rounded-sm border-2 border-b-4 font-mono text-sm sm:text-lg font-extrabold tracking-wider whitespace-nowrap transition-[box-shadow,background-color,border-color,color] duration-200 ${
                  isForward
                    ? isLight
                      ? 'bg-emerald-100 border-emerald-600 border-b-emerald-700 text-emerald-950'
                      : 'bg-emerald-950 border-emerald-500 border-b-emerald-800 text-emerald-200'
                    : isLight
                      ? 'border-dashed bg-rose-100 border-rose-600 border-b-rose-700 text-rose-950'
                      : 'border-dashed bg-rose-950 border-rose-500 border-b-rose-800 text-rose-200'
                } ${
                  isTargeted
                    ? isLight
                      ? 'ring-2 ring-zinc-900/80'
                      : 'ring-2 ring-zinc-100/90'
                    : isLowest
                      ? isForward
                        ? 'ring-1 ring-emerald-400/55'
                        : 'ring-1 ring-rose-400/55'
                      : ''
                } ${block.clearing ? 'animate-block-dissolve' : ''}`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {!isForward && (
                    <span
                      aria-hidden="true"
                      className={`px-1 rounded-xs text-xs font-black ${
                        isLight ? 'bg-rose-200 text-rose-900' : 'bg-rose-900/90 text-rose-200'
                      }`}
                    >
                      ←
                    </span>
                  )}
                  {matchLen > 0 ? (
                    isForward ? (
                      <span className={mirrorWorld ? 'inline-block scale-x-[-1]' : ''}>
                        <span className={isLight ? 'text-emerald-600 underline' : 'text-white'}>
                          {block.content.slice(0, matchLen)}
                        </span>
                        <span className="opacity-55">{block.content.slice(matchLen)}</span>
                      </span>
                    ) : (
                      <span className={mirrorWorld ? 'inline-block scale-x-[-1]' : ''}>
                        <span className="opacity-55">
                          {block.content.slice(0, block.content.length - matchLen)}
                        </span>
                        <span className={isLight ? 'text-rose-600 underline' : 'text-white'}>
                          {block.content.slice(block.content.length - matchLen)}
                        </span>
                      </span>
                    )
                  ) : (
                    <span className={mirrorWorld ? 'inline-block scale-x-[-1]' : ''}>
                      {block.content}
                    </span>
                  )}
                  {isForward && (
                    <span
                      aria-hidden="true"
                      className={`px-1 rounded-xs text-xs font-black ${
                        isLight ? 'bg-emerald-200 text-emerald-900' : 'bg-emerald-900/90 text-emerald-200'
                      }`}
                    >
                      →
                    </span>
                  )}
                  {block.flipped && (
                    <span className="text-[10px] opacity-80" title="Flipped mid-fall">
                      ⇄
                    </span>
                  )}
                </span>
              </div>
            );
          })}

          {/* Arcade Title Screen */}
          {status === 'ready' && overlay === 'none' && (
            <div
              className={`absolute inset-0 flex flex-col items-center justify-between py-6 px-5 text-center overflow-hidden ${
                isLight ? 'remit-stage-light' : 'remit-stage-dark'
              }`}
            >
              {/* Chameleon Hero Art Background */}
              <img
                src="/remit-hero.jpg"
                alt=""
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 w-full h-full object-cover object-center ${
                  isLight ? 'opacity-25' : 'opacity-45'
                }`}
              />
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 ${
                  isLight
                    ? 'bg-gradient-to-b from-zinc-100/75 via-zinc-100/45 to-zinc-100/85'
                    : 'bg-gradient-to-b from-[#08090d]/70 via-[#08090d]/35 to-[#08090d]/85'
                }`}
              />

              {/* Multi-Direction Plasma Laser Beams & Shockwave FX */}
              {laserActive && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
                >
                  {laserPreset === 0 && (
                    <div className="absolute inset-x-0 top-0 h-[65%] flex justify-center gap-24">
                      <div className="relative flex flex-col items-center h-full -rotate-18 origin-top">
                        <div className="w-1.5 h-full bg-gradient-to-b from-white via-emerald-400 to-transparent shadow-[0_0_16px_rgba(16,185,129,0.95)] animate-laser-beam" />
                        <div className="absolute top-[38%] w-10 h-10 rounded-full border-2 border-emerald-300 animate-laser-burst" />
                      </div>
                      <div className="relative flex flex-col items-center h-full rotate-18 origin-top">
                        <div className="w-1.5 h-full bg-gradient-to-b from-white via-rose-400 to-transparent shadow-[0_0_16px_rgba(244,63,94,0.95)] animate-laser-beam" />
                        <div className="absolute top-[38%] w-10 h-10 rounded-full border-2 border-rose-300 animate-laser-burst" />
                      </div>
                    </div>
                  )}
                  {laserPreset === 1 && (
                    <>
                      <div className="absolute left-0 top-[22%] w-full h-1.5 -rotate-12 origin-left bg-gradient-to-r from-white via-emerald-400 to-transparent shadow-[0_0_16px_rgba(16,185,129,0.95)] animate-laser-beam" />
                      <div className="absolute right-0 top-[28%] w-full h-1.5 rotate-12 origin-right bg-gradient-to-l from-white via-rose-400 to-transparent shadow-[0_0_16px_rgba(244,63,94,0.95)] animate-laser-beam" />
                      <div className="absolute left-[45%] top-[24%] w-12 h-12 rounded-full border-2 border-white/80 animate-laser-burst" />
                    </>
                  )}
                  {laserPreset === 2 && (
                    <>
                      <div className="absolute left-[15%] bottom-0 w-1.5 h-[85%] rotate-25 origin-bottom bg-gradient-to-t from-white via-emerald-400 to-transparent shadow-[0_0_16px_rgba(16,185,129,0.95)] animate-laser-beam" />
                      <div className="absolute right-[15%] bottom-0 w-1.5 h-[85%] -rotate-25 origin-bottom bg-gradient-to-t from-white via-rose-400 to-transparent shadow-[0_0_16px_rgba(244,63,94,0.95)] animate-laser-beam" />
                      <div className="absolute left-[46%] top-[26%] w-12 h-12 rounded-full border-2 border-emerald-300 animate-laser-burst" />
                    </>
                  )}
                  {laserPreset === 3 && (
                    <>
                      <div className="absolute left-[8%] top-0 w-1.5 h-[90%] rotate-32 origin-top bg-gradient-to-b from-white via-rose-400 to-transparent shadow-[0_0_16px_rgba(244,63,94,0.95)] animate-laser-beam" />
                      <div className="absolute right-[8%] top-0 w-1.5 h-[90%] -rotate-32 origin-top bg-gradient-to-b from-white via-emerald-400 to-transparent shadow-[0_0_16px_rgba(16,185,129,0.95)] animate-laser-beam" />
                      <div className="absolute left-[47%] top-[30%] w-12 h-12 rounded-full border-2 border-rose-300 animate-laser-burst" />
                    </>
                  )}
                  {laserPreset === 4 && (
                    <>
                      <div className="absolute inset-x-0 top-[24%] h-1.5 bg-gradient-to-r from-emerald-400 via-white to-rose-400 shadow-[0_0_18px_rgba(255,255,255,0.9)] animate-laser-beam" />
                      <div className="absolute left-[38%] top-[20%] w-10 h-10 rounded-full border-2 border-emerald-300 animate-laser-burst" />
                      <div className="absolute right-[38%] top-[20%] w-10 h-10 rounded-full border-2 border-rose-300 animate-laser-burst" />
                    </>
                  )}
                </div>
              )}

              {/* Top Daily / Mode Pill */}
              <div className="relative z-10 flex flex-col items-center gap-2.5">
                <div
                  className={`flex items-center gap-2 px-3 py-1 rounded-full border text-[11px] font-mono uppercase tracking-wider backdrop-blur-xs ${
                    mirrorWorld
                      ? 'bg-rose-950/80 border-rose-500/70 text-rose-200'
                      : isLight
                        ? 'bg-white/80 border-zinc-300 text-zinc-800'
                        : 'bg-black/45 border-zinc-700/80 text-zinc-300'
                  }`}
                >
                  {mirrorWorld ? (
                    <span className="font-bold">Mirror World · Inverted Letters</span>
                  ) : mode === 'daily' ? (
                    <>
                      <span className="text-emerald-400 font-bold">
                        #{String(dailyChallenge.dayNumber).padStart(3, '0')}
                      </span>
                      <span className={isLight ? 'text-zinc-900 font-bold' : 'text-zinc-100 font-bold'}>
                        {dailyChallenge.title}
                      </span>
                      <span className="opacity-75 hidden sm:inline">· {dailyChallenge.subtitle}</span>
                    </>
                  ) : (
                    <span className="font-bold">
                      Free Play · {mode === 'classic' ? 'Classic Words' : 'Mental Math'}
                    </span>
                  )}
                </div>

                {/* Rising Blocks from Chameleon to Top */}
                {!titleBlocksZapped && (
                  <div className="relative flex items-center justify-center gap-6 font-mono text-[11px] font-black tracking-wider pointer-events-none">
                    <div
                      className={`animate-remit-rise px-2.5 py-1 rounded-sm border-2 border-b-4 shadow-md ${
                        isLight
                          ? 'bg-emerald-100 border-emerald-600 border-b-emerald-700 text-emerald-950'
                          : 'bg-emerald-950/90 border-emerald-400 border-b-emerald-800 text-emerald-200'
                      }`}
                    >
                      <span className={mirrorWorld ? 'inline-block scale-x-[-1]' : ''}>
                        {ex1Prompt}
                      </span>
                    </div>
                    <div
                      className={`animate-remit-rise-delayed px-2.5 py-1 rounded-sm border-2 border-b-4 border-dashed shadow-md ${
                        isLight
                          ? 'bg-rose-100 border-rose-600 border-b-rose-700 text-rose-950'
                          : 'bg-rose-950/90 border-rose-400 border-b-rose-800 text-rose-200'
                      }`}
                    >
                      <span className={mirrorWorld ? 'inline-block scale-x-[-1]' : ''}>
                        {ex2Prompt}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Lower-Center Title + PLAY Keycap (Leaves Upper Chameleon Clear) */}
              <div className="relative z-10 flex flex-col items-center space-y-3.5 mt-14">
                <div className="space-y-1 pointer-events-none">
                  <h1
                    className={`text-5xl sm:text-6xl font-black drop-shadow-[0_4px_0_rgba(0,0,0,0.65)] ${
                      isLight ? 'text-zinc-900' : 'text-zinc-50'
                    }`}
                  >
                    <RemitWordmark />
                  </h1>
                  <p
                    className={`font-mono text-xs uppercase tracking-[0.26em] font-bold ${
                      isLight ? 'text-zinc-600' : 'text-zinc-300'
                    }`}
                  >
                    Think forward. Type backward.
                  </p>
                </div>

                {/* Chunky Mechanical PLAY Keycap */}
                <button
                  type="button"
                  aria-label="Play"
                  onClick={() => {
                    soundEngine.playKeyTap();
                    startRound(mode);
                  }}
                  className={`group relative mt-1 px-9 py-3.5 rounded-xl border-2 border-b-[7px] active:translate-y-[4px] active:border-b-[3px] transition-all cursor-pointer shadow-xl ${
                    isLight
                      ? 'bg-zinc-200 border-zinc-400 border-b-zinc-500 hover:bg-white shadow-zinc-400/50'
                      : 'bg-zinc-300 border-zinc-100 border-b-zinc-500 hover:bg-white shadow-black/80'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 font-mono text-lg font-black uppercase tracking-[0.2em] text-zinc-950">
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5" aria-hidden="true">
                      <path d="M8 5.14v14l11-7-11-7Z" />
                    </svg>
                    PLAY
                  </span>
                </button>
              </div>

              {/* Clean Footer: Only Personal Best / Rank / Streak */}
              <div className="relative z-10 min-h-[18px] pointer-events-none">
                {mode === 'daily' && isTodayDaily && (bestScore.daily > 0 || streak.currentStreak > 0) ? (
                  <p
                    className={`font-mono text-xs font-bold uppercase ${
                      isLight ? 'text-emerald-700' : 'text-emerald-400'
                    }`}
                  >
                    Best {bestScore.daily}
                    {dailyRank ? ` · Rank #${dailyRank}` : ''}
                    {streak.currentStreak > 0 ? ` · 🔥 ${streak.currentStreak}d` : ''}
                  </p>
                ) : mode !== 'daily' && bestScore[mode] > 0 ? (
                  <p
                    className={`font-mono text-xs font-bold uppercase ${
                      isLight ? 'text-emerald-700' : 'text-emerald-400'
                    }`}
                  >
                    Personal Best: {bestScore[mode]}
                  </p>
                ) : null}
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {status === 'gameover' && overlay === 'none' && (
            <div
              className={`absolute inset-0 flex items-center justify-center p-3 ${
                isLight ? 'bg-zinc-200/95' : 'bg-[#09090b]/96'
              }`}
            >
              <div
                className={`w-full max-w-xs max-h-full overflow-y-auto rounded-xl border-2 border-b-[6px] p-4 text-center space-y-2.5 ${
                  isLight
                    ? 'border-zinc-300 border-b-zinc-400 bg-white'
                    : 'border-zinc-700 border-b-zinc-900 bg-[#121216]'
                }`}
              >
                <div>
                  <p
                    className={`font-mono text-xs font-bold uppercase ${
                      isLight ? 'text-zinc-700' : 'text-zinc-200'
                    }`}
                  >
                    {mode === 'daily'
                      ? `RƎMIT #${String(dailyChallenge.dayNumber).padStart(3, '0')} · ${dailyChallenge.title}`
                      : `Free Play · ${mode}`}
                  </p>
                  <div
                    className={`font-mono text-4xl font-black mt-0.5 tabular-nums ${
                      isLight ? 'text-zinc-900' : 'text-zinc-100'
                    }`}
                  >
                    {stats.score}
                  </div>
                  <p
                    className={`font-mono text-[11px] font-semibold mt-0.5 ${
                      isNewBest
                        ? isLight
                          ? 'text-emerald-600'
                          : 'text-emerald-400'
                        : isLight
                          ? 'text-zinc-600'
                          : 'text-zinc-400'
                    }`}
                  >
                    {isNewBest
                      ? '★ New Personal Best!'
                      : bestScore[mode] > stats.score
                        ? `${bestScore[mode] - stats.score} short of your best (${bestScore[mode]})`
                        : bestScore[mode] > 0
                          ? `Tied your best (${bestScore[mode]})`
                          : 'First run recorded'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1.5 font-mono">
                  <div
                    className={`p-1.5 rounded-sm border ${
                      isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-zinc-800'
                    }`}
                  >
                    <div className={`text-xs font-bold ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}>
                      → {stats.forwardCleared}
                    </div>
                    <div className="text-[9px] text-zinc-400 uppercase mt-0.5">Forward</div>
                  </div>
                  <div
                    className={`p-1.5 rounded-sm border ${
                      isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-zinc-800'
                    }`}
                  >
                    <div className={`text-xs font-bold ${isLight ? 'text-rose-600' : 'text-rose-400'}`}>
                      ← {stats.reverseCleared}
                    </div>
                    <div className="text-[9px] text-zinc-400 uppercase mt-0.5">Backward</div>
                  </div>
                  <div
                    className={`p-1.5 rounded-sm border ${
                      isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900 border-zinc-800'
                    }`}
                  >
                    <div className={`text-xs font-bold ${isLight ? 'text-zinc-800' : 'text-zinc-200'}`}>
                      {accuracyPct}%
                    </div>
                    <div className="text-[9px] text-zinc-400 uppercase mt-0.5">Accuracy</div>
                  </div>
                </div>

                {mode === 'daily' && isTodayDaily && (
                  <div
                    className={`p-2 rounded-sm border space-y-1.5 ${
                      isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-zinc-900/80 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className={isLight ? 'text-zinc-600' : 'text-zinc-400'}>
                        RANK{' '}
                        <strong className={isLight ? 'text-emerald-600' : 'text-emerald-400'}>
                          {dailyRank ? `#${dailyRank}` : '—'}
                        </strong>
                      </span>
                      <span className={isLight ? 'text-zinc-600' : 'text-zinc-400'}>
                        STREAK{' '}
                        <strong className={isLight ? 'text-amber-600' : 'text-amber-400'}>
                          🔥 {streak.currentStreak}d
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-1">
                      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => {
                        const todayIdx = (new Date().getUTCDay() + 6) % 7;
                        const isTodayDot = idx === todayIdx;
                      return (
                          <div key={idx} className="flex flex-col items-center gap-0.5">
                            <span
                              className={`text-[9px] font-mono ${
                                isTodayDot
                                  ? isLight
                                    ? 'text-zinc-900 font-bold'
                                    : 'text-zinc-200 font-bold'
                                  : 'text-zinc-400'
                              }`}
                            >
                              {d}
                            </span>
                            <span
                              className={`w-2.5 h-2.5 rounded-full border ${
                                streak.weekDays[idx]
                                  ? 'bg-emerald-500 border-emerald-300'
                                  : isLight
                                    ? 'bg-zinc-200 border-zinc-400'
                                    : 'bg-zinc-800 border-zinc-500'
                              } ${isTodayDot ? 'ring-2 ring-emerald-400/70' : ''}`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startRound(mode)}
                      className="flex-1 py-2.5 rounded-lg bg-emerald-500 text-zinc-950 border border-emerald-400 border-b-4 border-b-emerald-800 font-mono text-sm font-black uppercase tracking-wider hover:bg-emerald-400 active:translate-y-[2px] active:border-b-2 cursor-pointer"
                    >
                      Play Again
                    </button>

                    {mode === 'daily' && isRankedDaily && (
                      <button
                        type="button"
                        title={shared ? 'Shared to Comments' : 'Share to Comments'}
                        aria-label="Share to Comments"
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
                        className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-lg border border-b-4 active:translate-y-[2px] active:border-b-2 cursor-pointer disabled:opacity-50 ${
                          shared
                            ? 'bg-emerald-950 border-emerald-500 border-b-emerald-800 text-emerald-300'
                            : isLight
                              ? 'bg-zinc-100 text-zinc-800 border-zinc-300 border-b-zinc-400 hover:bg-zinc-200'
                              : 'bg-zinc-800 text-zinc-100 border-zinc-600 border-b-zinc-600 hover:bg-zinc-700'
                        }`}
                      >
                        {shared ? '✓' : <ShareIcon />}
                      </button>
                    )}

                    <button
                      type="button"
                      title="Menu"
                      aria-label="Menu"
                      onClick={() => {
                        setStatus('ready');
                        setBuffer('');
                        setBlocks([]);
                        blocksRef.current = [];
                        setTimeLeftMs(roundDurationMs);
                      }}
                      className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-lg border border-b-4 active:translate-y-[2px] active:border-b-2 cursor-pointer ${
                        isLight
                          ? 'bg-zinc-100 text-zinc-700 border-zinc-300 border-b-zinc-400 hover:bg-zinc-200'
                          : 'bg-zinc-800 text-zinc-300 border-zinc-600 border-b-zinc-600 hover:bg-zinc-700'
                      }`}
                    >
                      <HomeIcon />
                    </button>
                  </div>

                  {mode === 'daily' && isRankedDaily && (
                    <p className="font-mono text-[10px] text-zinc-400">
                      Next in {countdown} · {tomorrowChallenge.title}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Leaderboard Overlay */}
          {overlay === 'leaderboard' && (
            <LeaderboardModal
              initialScope={mode === 'classic' ? 'classic' : mode === 'math' ? 'math' : 'daily'}
              isLight={isLight}
              onClose={() => setOverlay('none')}
            />
          )}

          {/* Help Overlay */}
          {overlay === 'help' && (
            <div
              onClick={() => setOverlay('none')}
              className={`absolute inset-0 flex items-center justify-center p-3 ${
                isLight ? 'bg-zinc-200/90' : 'bg-[#09090b]/92'
              }`}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-xs max-h-full overflow-y-auto border-2 p-4 space-y-2.5 text-xs font-mono ${
                  isLight ? 'border-zinc-300 bg-white' : 'border-zinc-700 bg-[#121216]'
                }`}
              >
                <div
                  className={`flex items-center justify-between border-b pb-2 ${
                    isLight ? 'border-zinc-200' : 'border-zinc-800'
                  }`}
                >
                  <h2 className="font-bold text-sm uppercase tracking-wider">Rules</h2>
                  <button
                    type="button"
                    aria-label="Close rules"
                    onClick={() => setOverlay('none')}
                    className={`w-7 h-7 flex items-center justify-center rounded border cursor-pointer ${
                      isLight
                        ? 'bg-zinc-100 border-zinc-300 text-zinc-700 hover:bg-zinc-200'
                        : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    <CloseIcon />
                  </button>
                </div>
                <ul
                  className={`space-y-1 leading-snug text-[11px] ${
                    isLight ? 'text-zinc-700' : 'text-zinc-300'
                  }`}
                >
                  <li>
                    <span className={`font-bold ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}>
                      GREEN (→)
                    </span>{' '}
                    Type forward ·{' '}
                    <span className={`font-bold ${isLight ? 'text-rose-600' : 'text-rose-400'}`}>
                      RED (←)
                    </span>{' '}
                    Type backward
                  </li>
                  <li>Matches clear automatically. Missed blocks have zero penalty.</li>
                </ul>
                <div
                  className={`border-t pt-2 space-y-1 ${
                    isLight ? 'border-zinc-200' : 'border-zinc-800'
                  }`}
                >
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                    Weekly Daily Modes
                  </p>
                  <div className="grid grid-cols-1 gap-0.5 text-[11px]">
                    {WEEKLY_SCHEDULE.map((item) => (
                      <div
                        key={item.label}
                        className={`flex items-center justify-between px-1.5 py-0.5 rounded ${
                          item.label === dailyChallenge.dayLabel
                            ? isLight
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-emerald-950/60 text-emerald-300'
                            : isLight
                              ? 'text-zinc-600'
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
              className={`absolute inset-0 flex items-center justify-center p-4 ${
                isLight ? 'bg-zinc-200/90' : 'bg-[#09090b]/92'
              }`}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-xs border-2 p-5 space-y-4 text-xs font-mono ${
                  isLight ? 'border-zinc-300 bg-white' : 'border-zinc-700 bg-[#121216]'
                }`}
              >
                <div
                  className={`flex items-center justify-between border-b pb-2 ${
                    isLight ? 'border-zinc-200' : 'border-zinc-800'
                  }`}
                >
                  <h2 className="font-bold text-sm uppercase tracking-wider">Settings</h2>
                  <button
                    type="button"
                    aria-label="Close settings"
                    onClick={() => setOverlay('none')}
                    className={`w-7 h-7 flex items-center justify-center rounded border cursor-pointer ${
                      isLight
                        ? 'bg-zinc-100 border-zinc-300 text-zinc-700 hover:bg-zinc-200'
                        : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    <CloseIcon />
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 uppercase">Theme</span>
                    <button
                      type="button"
                      onClick={toggleTheme}
                      className={`px-2.5 py-1 border cursor-pointer font-bold ${
                        isLight
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-zinc-100 text-zinc-950 border-zinc-200'
                      }`}
                    >
                      {isLight ? 'LIGHT' : 'DARK'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 uppercase">Sound</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !soundEnabled;
                        setSoundEnabled(next);
                        soundEngine.setEnabled(next);
                      }}
                      className={`px-2.5 py-1 border cursor-pointer ${
                        soundEnabled
                          ? isLight
                            ? 'bg-zinc-900 text-white border-zinc-900 font-bold'
                            : 'bg-zinc-100 text-zinc-950 border-zinc-200 font-bold'
                          : isLight
                            ? 'bg-zinc-100 text-zinc-600 border-zinc-300'
                            : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                      }`}
                    >
                      {soundEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 uppercase">Keypad</span>
                    <button
                      type="button"
                      onClick={() => setShowVirtualKeyboard((prev) => !prev)}
                      className={`px-2.5 py-1 border cursor-pointer ${
                        showVirtualKeyboard
                          ? isLight
                            ? 'bg-zinc-900 text-white border-zinc-900 font-bold'
                            : 'bg-zinc-100 text-zinc-950 border-zinc-200 font-bold'
                          : isLight
                            ? 'bg-zinc-100 text-zinc-600 border-zinc-300'
                            : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                      }`}
                    >
                      {showVirtualKeyboard ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 uppercase">Timer</span>
                      <span className="text-[10px] text-zinc-500">
                        {isRankedDuration ? 'Ranked' : 'Practice'}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {DURATION_OPTIONS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            setDurationSec(sec);
                            setStatus('ready');
                            setBuffer('');
                            setBlocks([]);
                            blocksRef.current = [];
                            setTimeLeftMs(sec * 1000);
                          }}
                          className={`py-1 text-[10px] border cursor-pointer ${
                            durationSec === sec
                              ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-bold'
                              : isLight
                                ? 'bg-zinc-100 text-zinc-700 border-zinc-300 hover:bg-zinc-200'
                                : 'bg-zinc-800 text-zinc-300 border-zinc-700 hover:bg-zinc-700'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    className={`border-t pt-3 space-y-1.5 ${
                      isLight ? 'border-zinc-200' : 'border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 uppercase text-[10px]">
                        Daily Challenge
                      </span>
                      <span className={`text-[10px] ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}>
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
                              setTimeLeftMs(roundDurationMs);
                            }}
                            className={`py-1 text-[10px] border cursor-pointer ${
                              dayOffset === offset
                                ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-bold'
                                : isLight
                                  ? 'bg-zinc-100 text-zinc-700 border-zinc-300 hover:bg-zinc-200'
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

        {/* Input Tray + Mechanical Keycaps (only during active gameplay) */}
        {status === 'playing' && (
          <footer
            className={`shrink-0 px-3 py-2.5 border-t-2 space-y-2 ${
              isLight ? 'border-zinc-300 bg-zinc-100' : 'border-zinc-800 bg-[#121216]'
            }`}
          >
            <div className="flex items-center justify-center gap-2.5">
              <div
                className={`min-w-[200px] sm:min-w-[240px] h-11 px-4 rounded-md border-2 border-b-4 flex items-center justify-center font-mono text-xl font-black tracking-[0.2em] transition-colors ${
                  hasDeadBuffer
                    ? isLight
                      ? 'bg-rose-50 border-rose-500 border-b-rose-700 text-rose-700'
                      : 'bg-[#09090b] border-rose-500 border-b-rose-800 text-rose-300'
                    : isLight
                      ? 'bg-white border-zinc-300 border-b-zinc-400 text-zinc-900'
                      : 'bg-[#09090b] border-zinc-600 border-b-zinc-800 text-zinc-100'
                }`}
              >
                <span>{buffer}</span>
                <span
                  className={`inline-block w-2.5 h-5 ml-0.5 align-middle animate-pulse ${
                    hasDeadBuffer ? 'bg-rose-500' : 'bg-emerald-400'
                  }`}
                />
              </div>
              <button
                type="button"
                disabled={buffer.length === 0 || status !== 'playing'}
                onClick={handleClear}
                className={`h-11 px-3.5 shrink-0 rounded-md border border-b-[3px] text-xs font-mono font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default ${
                  isLight
                    ? 'bg-zinc-200 border-zinc-400 border-b-zinc-500 text-zinc-800 hover:bg-zinc-300'
                    : 'bg-zinc-800 border-zinc-500 border-b-zinc-950 text-zinc-200 hover:bg-zinc-700'
                }`}
              >
                CLR
              </button>
            </div>

            {showVirtualKeyboard && (
              <VirtualKeyboard
                usesAlpha={usesAlpha}
                usesDigits={usesDigits}
                isLight={isLight}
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
