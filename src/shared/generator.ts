import type { Direction, GameMode } from './types';
import { CLASSIC_WORDS } from './words';

export type GeneratedPrompt = {
  content: string;
  answer: string;
  direction: Direction;
};

const reverseString = (value: string): string => {
  return value.split('').reverse().join('');
};

const generateClassicPrompt = (rng: () => number): GeneratedPrompt => {
  const idx = Math.floor(rng() * CLASSIC_WORDS.length);
  const word = CLASSIC_WORDS[idx] ?? 'REMIT';
  const direction: Direction = rng() < 0.5 ? 'forward' : 'reverse';
  const answer = direction === 'forward' ? word : reverseString(word);
  return {
    content: word,
    answer,
    direction,
  };
};

const generateMathPrompt = (rng: () => number): GeneratedPrompt => {
  const ops = ['+', '-', '×', '÷'] as const;
  const op = ops[Math.floor(rng() * ops.length)] ?? '+';

  let a: number;
  let b: number;
  let result: number;

  if (op === '+') {
    a = 4 + Math.floor(rng() * 45);
    b = 4 + Math.floor(rng() * 45);
    result = a + b;
    if (result < 10 || result > 99) {
      a = 12;
      b = 15;
      result = 27;
    }
  } else if (op === '-') {
    result = 10 + Math.floor(rng() * 70);
    b = 3 + Math.floor(rng() * 25);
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

export const generatePrompt = (mode: GameMode, rng: () => number): GeneratedPrompt => {
  return mode === 'classic' ? generateClassicPrompt(rng) : generateMathPrompt(rng);
};
