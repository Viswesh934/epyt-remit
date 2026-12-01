import type { GameMode } from './types';

export const hashSeed = (input: string): number => {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

export const createPrng = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const getUtcDateKey = (date: Date = new Date()): string => {
  return date.toISOString().slice(0, 10);
};

export const getDailySeed = (mode: GameMode, date: Date = new Date()): number => {
  const dateKey = getUtcDateKey(date);
  return hashSeed(`${dateKey}:${mode}`);
};
