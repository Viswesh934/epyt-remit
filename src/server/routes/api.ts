import crypto from 'node:crypto';
import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import type {
  InitResponse,
  LeaderboardEntry,
  LeaderboardResponse,
  LeaderboardScope,
  ShareScoreRequest,
  ShareScoreResponse,
  StartRunRequest,
  StartRunResponse,
  StreakInfo,
  SubmitRunRequest,
  SubmitRunResponse,
} from '../../shared/api';
import { getUtcDateKey } from '../../shared/prng';

type ErrorResponse = {
  status: 'error';
  message: string;
};

type StoredRun = {
  username: string;
  mode: string;
  isTodayDaily: boolean;
  startedAt: number;
};

type StoredStreak = {
  currentStreak: number;
  lastPlayedDate: string | null;
  playedDates: string[];
};

const getLeaderboardKey = (
  postId: string,
  scope: LeaderboardScope,
  dateKey: string
): string => {
  if (scope === 'daily') return `lb:${postId}:daily:${dateKey}`;
  return `lb:${postId}:${scope}`;
};

const getStreakKey = (postId: string, username: string): string => {
  return `streak:${postId}:${username}`;
};

const getCurrentWeekDates = (now: Date = new Date()): string[] => {
  const utcDay = now.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  const monday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMonday)
  );
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getTime() + i * 86_400_000);
    dates.push(getUtcDateKey(d));
  }
  return dates;
};

const getYesterdayKey = (now: Date = new Date()): string => {
  const y = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1)
  );
  return getUtcDateKey(y);
};

const buildStreakInfo = (stored: StoredStreak | null): StreakInfo => {
  const weekDates = getCurrentWeekDates();
  const playedSet = new Set(stored?.playedDates ?? []);
  const todayKey = getUtcDateKey();
  const yesterdayKey = getYesterdayKey();

  let currentStreak = stored?.currentStreak ?? 0;
  if (
    stored?.lastPlayedDate &&
    stored.lastPlayedDate !== todayKey &&
    stored.lastPlayedDate !== yesterdayKey
  ) {
    currentStreak = 0;
  }

  return {
    currentStreak,
    lastPlayedDate: stored?.lastPlayedDate ?? null,
    weekDays: weekDates.map((d) => playedSet.has(d)),
  };
};

const readStoredStreak = async (
  postId: string,
  username: string
): Promise<StoredStreak | null> => {
  const raw = await redis.get(getStreakKey(postId, username));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredStreak;
  } catch {
    return null;
  }
};

const recordDailyParticipation = async (
  postId: string,
  username: string
): Promise<StreakInfo> => {
  const todayKey = getUtcDateKey();
  const yesterdayKey = getYesterdayKey();
  const existing = await readStoredStreak(postId, username);

  if (!existing) {
    const fresh: StoredStreak = {
      currentStreak: 1,
      lastPlayedDate: todayKey,
      playedDates: [todayKey],
    };
    await redis.set(getStreakKey(postId, username), JSON.stringify(fresh));
    return buildStreakInfo(fresh);
  }

  if (existing.lastPlayedDate === todayKey) {
    return buildStreakInfo(existing);
  }

  const nextStreak =
    existing.lastPlayedDate === yesterdayKey ? existing.currentStreak + 1 : 1;
  const recentDates = Array.from(new Set([...existing.playedDates, todayKey])).slice(-14);
  const updated: StoredStreak = {
    currentStreak: nextStreak,
    lastPlayedDate: todayKey,
    playedDates: recentDates,
  };
  await redis.set(getStreakKey(postId, username), JSON.stringify(updated));
  return buildStreakInfo(updated);
};

const getRankAndScore = async (
  key: string,
  username: string
): Promise<{ score: number; rank: number | null }> => {
  const [score, ascRank, total] = await Promise.all([
    redis.zScore(key, username),
    redis.zRank(key, username),
    redis.zCard(key),
  ]);
  if (score === undefined || ascRank === undefined) {
    return { score: 0, rank: null };
  }
  return { score, rank: Math.max(1, total - ascRank) };
};

export const api = new Hono();

api.get('/init', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }

  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const dateKey = getUtcDateKey();
    const dailyKey = getLeaderboardKey(postId, 'daily', dateKey);
    const classicKey = getLeaderboardKey(postId, 'classic', dateKey);
    const mathKey = getLeaderboardKey(postId, 'math', dateKey);

    const [dailyInfo, classicBest, mathBest, rawTopDaily, storedStreak] = await Promise.all([
      getRankAndScore(dailyKey, username),
      redis.zScore(classicKey, username),
      redis.zScore(mathKey, username),
      redis.zRange(dailyKey, 0, 2, { reverse: true, by: 'rank' }),
      readStoredStreak(postId, username),
    ]);

    const topDaily: LeaderboardEntry[] = rawTopDaily.map((item, idx) => ({
      username: item.member,
      score: item.score,
      rank: idx + 1,
    }));

    return c.json<InitResponse>({
      type: 'init',
      postId,
      username,
      dailyBest: dailyInfo.score,
      dailyRank: dailyInfo.rank,
      classicBest: classicBest ?? 0,
      mathBest: mathBest ?? 0,
      topDaily,
      streak: buildStreakInfo(storedStreak),
    });
  } catch (error) {
    console.error('API Init Error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Initialization failed' },
      500
    );
  }
});

api.post('/run/start', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'postId is required' }, 400);
  }

  const body = await c.req.json<StartRunRequest>();
  const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
  const runId = crypto.randomUUID();
  const startedAt = Date.now();

  const stored: StoredRun = {
    username,
    mode: body.mode,
    isTodayDaily: Boolean(body.isTodayDaily),
    startedAt,
  };

  await redis.set(`run:${runId}`, JSON.stringify(stored), {
    expiration: new Date(startedAt + 120_000),
  });

  return c.json<StartRunResponse>({ runId, startedAt });
});

api.post('/run/submit', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'postId is required' }, 400);
  }

  const body = await c.req.json<SubmitRunRequest>();
  const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
  const runKey = `run:${body.runId}`;
  const rawRun = await redis.get(runKey);

  if (!rawRun) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Run token expired or invalid' },
      400
    );
  }

  await redis.del(runKey);
  const storedRun = JSON.parse(rawRun) as StoredRun;

  if (storedRun.username !== username) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Run user mismatch' }, 403);
  }

  const elapsedMs = Date.now() - storedRun.startedAt;
  const uniqueIndices = new Set(body.clearedIndices);
  const validIntegrity =
    Number.isInteger(body.score) &&
    body.score >= 0 &&
    body.score <= 120 &&
    body.score === body.forwardCleared + body.reverseCleared &&
    body.score === body.clearedIndices.length &&
    uniqueIndices.size === body.clearedIndices.length &&
    elapsedMs <= 80_000 &&
    (body.score === 0 || elapsedMs >= 3_000);

  const dateKey = getUtcDateKey();
  const dailyKey = getLeaderboardKey(postId, 'daily', dateKey);

  if (!validIntegrity) {
    const [dailyInfo, storedStreak] = await Promise.all([
      getRankAndScore(dailyKey, username),
      readStoredStreak(postId, username),
    ]);
    return c.json<SubmitRunResponse>({
      accepted: false,
      reason: 'Run failed validation',
      dailyBest: dailyInfo.score,
      dailyRank: dailyInfo.rank,
      modeBest: 0,
      streak: buildStreakInfo(storedStreak),
      isNewBest: false,
    });
  }

  const targetScope: LeaderboardScope | null =
    body.mode === 'daily' && body.isTodayDaily
      ? 'daily'
      : body.mode === 'classic'
        ? 'classic'
        : body.mode === 'math'
          ? 'math'
          : null;

  let isNewBest = false;
  let modeBest = body.score;

  if (targetScope) {
    const lbKey = getLeaderboardKey(postId, targetScope, dateKey);
    const existing = await redis.zScore(lbKey, username);
    if (existing === undefined || body.score > existing) {
      await redis.zAdd(lbKey, { member: username, score: body.score });
      isNewBest = true;
      modeBest = body.score;
    } else {
      modeBest = existing;
    }
  }

  const streak =
    body.mode === 'daily' && body.isTodayDaily
      ? await recordDailyParticipation(postId, username)
      : buildStreakInfo(await readStoredStreak(postId, username));

  const dailyInfo = await getRankAndScore(dailyKey, username);

  return c.json<SubmitRunResponse>({
    accepted: true,
    dailyBest: dailyInfo.score,
    dailyRank: dailyInfo.rank,
    modeBest,
    streak,
    isNewBest,
  });
});

api.get('/leaderboard', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'postId is required' }, 400);
  }

  const rawScope = c.req.query('scope');
  const scope: LeaderboardScope =
    rawScope === 'classic' || rawScope === 'math' ? rawScope : 'daily';
  const dateKey = getUtcDateKey();
  const yesterdayKey = getYesterdayKey();
  const key = getLeaderboardKey(postId, scope, dateKey);
  const username = (await reddit.getCurrentUsername()) ?? 'anonymous';

  const [rawTop, totalPlayers, userInfo, rawYesterdayTop] = await Promise.all([
    redis.zRange(key, 0, 9, { reverse: true, by: 'rank' }),
    redis.zCard(key),
    getRankAndScore(key, username),
    scope === 'daily'
      ? redis.zRange(getLeaderboardKey(postId, 'daily', yesterdayKey), 0, 0, {
          reverse: true,
          by: 'rank',
        })
      : Promise.resolve([]),
  ]);

  const entries: LeaderboardEntry[] = rawTop.map((item, idx) => ({
    username: item.member,
    score: item.score,
    rank: idx + 1,
  }));

  const currentUser: LeaderboardEntry | null =
    userInfo.rank !== null
      ? { username, score: userInfo.score, rank: userInfo.rank }
      : null;

  const yFirst = rawYesterdayTop[0];
  const yesterdayWinner: LeaderboardEntry | null = yFirst
    ? { username: yFirst.member, score: yFirst.score, rank: 1 }
    : null;

  return c.json<LeaderboardResponse>({
    scope,
    dateKey,
    entries,
    totalPlayers,
    currentUser,
    yesterdayWinner,
  });
});

const getEarnedTitles = (body: ShareScoreRequest): string[] => {
  const titles: string[] = [];
  if (body.dailyRank === 1) {
    titles.push('👑 Top of the Sub');
  } else if (body.dailyRank !== null && body.dailyRank <= 3) {
    titles.push('🥉 Podium Lurker');
  }

  if (body.streak >= 7) {
    titles.push(`📅 ${body.streak}-Day Habit`);
  } else if (body.streak >= 3) {
    titles.push(`🔥 ${body.streak}-Day Ritual`);
  }

  if (body.accuracyPct === 100 && body.score >= 12) {
    titles.push('🧊 Zero Hesitation');
  } else if (body.accuracyPct < 65 && body.score >= 8) {
    titles.push('🌪️ Chaos Typist');
  }

  if (body.reverseCleared >= body.forwardCleared + 4 && body.reverseCleared >= 8) {
    titles.push('🙃 Backwards Native');
  } else if (Math.abs(body.forwardCleared - body.reverseCleared) <= 1 && body.score >= 12) {
    titles.push('⚖️ Ambidextrous Brain');
  }

  if (body.score >= 35) {
    titles.push('⌨️ Keyboard Ghost');
  }

  if (body.dailyRank !== null && body.dailyRank > 3 && body.score >= 5) {
    titles.push('🐶 Underdog');
  }

  if (titles.length === 0) {
    titles.push('🧠 Rewired');
  }

  return titles.slice(0, 2);
};

api.post('/share', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'postId is required' }, 400);
  }

  const body = await c.req.json<ShareScoreRequest>();
  const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
  const dayStr = String(body.dayNumber).padStart(3, '0');
  const rankPart = body.dailyRank ? ` · Rank #${body.dailyRank}` : '';
  const streakPart = body.streak > 0 ? ` · Streak: ${body.streak}d` : '';
  const titles = getEarnedTitles(body);

  const text = [
    `**RƎMIT #${dayStr} — ${body.title}** (u/${username})`,
    `Title: **${titles.join(' · ')}**`,
    `Score: **${body.score}**${rankPart}${streakPart}`,
    `→ ${body.forwardCleared} | ← ${body.reverseCleared} | ${body.accuracyPct}% accuracy`,
  ].join('\n\n');

  try {
    const comment = await reddit.submitComment({
      id: postId,
      text,
    });
    return c.json<ShareScoreResponse>({ ok: true, commentId: comment.id });
  } catch (error) {
    console.error('Share comment failed:', error);
    return c.json<ShareScoreResponse>({
      ok: false,
      message: 'Could not post comment',
    });
  }
});
