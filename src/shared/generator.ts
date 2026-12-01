import type { Direction, GameMode } from './types';
import { getWordsInLengthRange } from './words';

export type GeneratedPrompt = {
  content: string;
  answer: string;
  direction: Direction;
};

const reverseString = (value: string): string => {
  return value.split('').reverse().join('');
};

const getWordLengthRange = (score: number): [number, number] => {
  if (score < 4) return [3, 3];
  if (score < 10) return [3, 4];
  if (score < 18) return [4, 5];
  if (score < 26) return [5, 6];
  return [5, 7];
};

const generateClassicPrompt = (rng: () => number, score: number): GeneratedPrompt => {
  const [minLen, maxLen] = getWordLengthRange(score);
  const candidates = getWordsInLengthRange(minLen, maxLen);
  const idx = Math.floor(rng() * candidates.length);
  const word = candidates[idx] ?? 'REMIT';
  const direction: Direction = rng() < 0.5 ? 'forward' : 'reverse';
  const answer = direction === 'forward' ? word : reverseString(word);
  return {
    content: word,
    answer,
    direction,
  };
};

const generateMathPrompt = (rng: () => number, score: number): GeneratedPrompt => {
  const ops =
    score < 5
      ? (['+', '-'] as const)
      : score < 14
        ? (['+', '-', '×'] as const)
        : (['+', '-', '×', '÷'] as const);
  const op = ops[Math.floor(rng() * ops.length)] ?? '+';

  let a: number;
  let b: number;
  let result: number;

  if (op === '+') {
    const maxTerm = score < 5 ? 20 : 45;
    a = 4 + Math.floor(rng() * maxTerm);
    b = 4 + Math.floor(rng() * maxTerm);
    result = a + b;
    if (result < 10 || result > 99) {
      a = 12;
      b = 15;
      result = 27;
    }
  } else if (op === '-') {
    result = 10 + Math.floor(rng() * (score < 5 ? 30 : 70));
    b = 3 + Math.floor(rng() * (score < 5 ? 12 : 25));
    a = result + b;
  } else if (op === '×') {
    a = 3 + Math.floor(rng() * 9);
    b = 3 + Math.floor(rng() * 9);
    result = a * b;
    if (result < 10 || result > 99) {
      a = 6;
      b = 7;
      result = 42;
    }
  } else {
    b = 2 + Math.floor(rng() * 8);
    result = 10 + Math.floor(rng() * Math.floor(89 / b));
    a = b * result;
  }

  const rawAnswer = String(result);
  const direction: Direction = rng() < 0.5 ? 'forward' : 'reverse';
  const answer = direction === 'forward' ? rawAnswer : reverseString(rawAnswer);

  return {
    content: `${a} ${op} ${b}`,
    answer,
    direction,
  };
};

export const generatePrompt = (
  mode: GameMode,
  rng: () => number,
  score: number = 0
): GeneratedPrompt => {
  return mode === 'classic'
    ? generateClassicPrompt(rng, score)
    : generateMathPrompt(rng, score);
};
