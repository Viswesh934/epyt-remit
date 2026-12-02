import type { GameMode } from './types';

export type LeaderboardScope = 'daily' | 'classic' | 'math';

export type LeaderboardEntry = {
  username: string;
  score: number;
  rank: number;
};

export type StreakInfo = {
  currentStreak: number;
  lastPlayedDate: string | null;
  weekDays: boolean[];
};

export type InitResponse = {
  type: 'init';
  postId: string;
  username: string;
  dailyBest: number;
  dailyRank: number | null;
  classicBest: number;
  mathBest: number;
  topDaily: LeaderboardEntry[];
  streak: StreakInfo;
};

export type StartRunRequest = {
  mode: GameMode;
  isTodayDaily: boolean;
};

export type StartRunResponse = {
  runId: string;
  startedAt: number;
};

export type SubmitRunRequest = {
  runId: string;
  mode: GameMode;
  isTodayDaily: boolean;
  score: number;
  forwardCleared: number;
  reverseCleared: number;
  missed: number;
  clearedIndices: number[];
};

export type SubmitRunResponse = {
  accepted: boolean;
  reason?: string;
  dailyBest: number;
  dailyRank: number | null;
  modeBest: number;
  streak: StreakInfo;
  isNewBest: boolean;
};

export type LeaderboardResponse = {
  scope: LeaderboardScope;
  dateKey: string;
  entries: LeaderboardEntry[];
  totalPlayers: number;
  currentUser: LeaderboardEntry | null;
  yesterdayWinner: LeaderboardEntry | null;
};

export type ShareScoreRequest = {
  score: number;
  forwardCleared: number;
  reverseCleared: number;
  accuracyPct: number;
  dayNumber: number;
  title: string;
  dailyRank: number | null;
  streak: number;
};

export type ShareScoreResponse = {
  ok: boolean;
  commentId?: string;
  message?: string;
};
