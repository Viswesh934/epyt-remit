import { SENTENCE_STREAMS, THEMED_WORDS } from './daily';
import type { DailyChallenge, Direction, GameMode } from './types';
import { getWordsInLengthRange } from './words';

export type GeneratedPrompt = {
  content: string;
  rawAnswer: string;
  answer: string;
  direction: Direction;
  flipAtRatio?: number | undefined;
  maskAtRatio?: number | undefined;
};

export const reverseString = (value: string): string => {
  return value.split('').reverse().join('');
};

const getWordLengthRange = (score: number): [number, number] => {
  if (score < 4) return [3, 3];
  if (score < 10) return [3, 4];
  if (score < 18) return [4, 5];
  if (score < 26) return [5, 6];
  return [5, 7];
};

const pickClassicWord = (rng: () => number, score: number): string => {
  const [minLen, maxLen] = getWordLengthRange(score);
  const candidates = getWordsInLengthRange(minLen, maxLen);
  return candidates[Math.floor(rng() * candidates.length)] ?? 'REMIT';
};

const pickThemedWord = (
  rng: () => number,
  score: number,
  challenge: DailyChallenge
): string => {
  const themed = THEMED_WORDS[challenge.theme];
  const [minLen, maxLen] = getWordLengthRange(score);
  const matchingThemed = themed.filter((w) => w.length >= minLen && w.length <= maxLen);

  // Mix themed words (70%) with progressive random-words (30%) once past score 4
  if (matchingThemed.length > 0 && (score < 4 || rng() < 0.72)) {
    return matchingThemed[Math.floor(rng() * matchingThemed.length)] ?? 'REMIT';
  }
  if (themed.length > 0 && rng() < 0.5) {
    return themed[Math.floor(rng() * themed.length)] ?? 'REMIT';
  }
  return pickClassicWord(rng, score);
};

const maskInnerLetter = (word: string, rng: () => number): string => {
  if (word.length < 3) return word;
  const idx = 1 + Math.floor(rng() * (word.length - 2));
  return `${word.slice(0, idx)}_${word.slice(idx + 1)}`;
};

const generateWordPrompt = (
  word: string,
  rng: () => number,
  options?: { mask?: boolean | undefined; flipAtRatio?: number | undefined }
): GeneratedPrompt => {
  const direction: Direction = rng() < 0.5 ? 'forward' : 'reverse';
  const answer = direction === 'forward' ? word : reverseString(word);
  const content = options?.mask ? maskInnerLetter(word, rng) : word;
  return {
    content,
    rawAnswer: word,
    answer,
    direction,
    flipAtRatio: options?.flipAtRatio,
  };
};

const generateMathPrompt = (rng: () => number, score: number): GeneratedPrompt => {
  const ops =
    score < 4
      ? (['+', '-'] as const)
      : score < 18
        ? (['+', '-', '×'] as const)
        : (['+', '-', '×', '÷'] as const);
  const op = ops[Math.floor(rng() * ops.length)] ?? '+';

  let a: number;
  let b: number;
  let result: number;

  if (score < 4) {
    // Warm-up: clean even numbers & tens with zero carrying/borrowing
    const tens = 10 + Math.floor(rng() * 2) * 10; // 10 or 20
    const evenSmall = (1 + Math.floor(rng() * 4)) * 2; // 2, 4, 6, 8
    if (op === '+') {
      a = tens + (rng() < 0.5 ? 0 : 2);
      b = evenSmall;
      result = a + b;
    } else {
      a = 20 + (rng() < 0.5 ? 0 : 8);
      b = evenSmall;
      result = a - b;
    }
  } else if (op === '+') {
    const maxTerm = score < 10 ? 22 : 45;
    a = 4 + Math.floor(rng() * maxTerm);
    b = 4 + Math.floor(rng() * maxTerm);
    result = a + b;
    if (result < 10 || result > 99) {
      a = 12;
      b = 15;
      result = 27;
    }
  } else if (op === '-') {
    result = 10 + Math.floor(rng() * (score < 10 ? 30 : 70));
    b = 3 + Math.floor(rng() * (score < 10 ? 12 : 25));
    a = result + b;
  } else if (op === '×') {
    const maxFactor = score < 10 ? 4 : 7;
    a = 3 + Math.floor(rng() * maxFactor);
    b = 3 + Math.floor(rng() * maxFactor);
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
    rawAnswer,
    answer,
    direction,
  };
};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const STROOP_WORDS = ['GREEN', 'RED', 'BLUE', 'GOLD', 'PINK', 'CYAN', 'LIME', 'ROSE'] as const;

const generateCodePrompt = (
  rng: () => number,
  score: number,
  maskAtRatio?: number
): GeneratedPrompt => {
  const len = score < 10 ? 3 : 4;
  let code = '';
  for (let i = 0; i < len; i++) {
    code += CODE_CHARS[Math.floor(rng() * CODE_CHARS.length)] ?? 'K';
  }
  const direction: Direction = rng() < 0.5 ? 'forward' : 'reverse';
  const answer = direction === 'forward' ? code : reverseString(code);
  return {
    content: code,
    rawAnswer: code,
    answer,
    direction,
    maskAtRatio,
  };
};

const generateStroopPrompt = (rng: () => number): GeneratedPrompt => {
  const word = STROOP_WORDS[Math.floor(rng() * STROOP_WORDS.length)] ?? 'GREEN';
  const direction: Direction = rng() < 0.5 ? 'forward' : 'reverse';
  const answer = direction === 'forward' ? word : reverseString(word);
  return {
    content: word,
    rawAnswer: word,
    answer,
    direction,
  };
};

const generateSentencePrompt = (
  rng: () => number,
  blockIndex: number,
  dayNumber: number
): GeneratedPrompt => {
  const streamOffset = dayNumber % SENTENCE_STREAMS.length;
  const flatWords: string[] = [];
  for (let i = 0; i < SENTENCE_STREAMS.length; i++) {
    const s = SENTENCE_STREAMS[(streamOffset + i) % SENTENCE_STREAMS.length] ?? [];
    flatWords.push(...s);
  }
  const word = flatWords[blockIndex % flatWords.length] ?? 'REMIT';
  const direction: Direction = rng() < 0.5 ? 'forward' : 'reverse';
  const answer = direction === 'forward' ? word : reverseString(word);
  return {
    content: word,
    rawAnswer: word,
    answer,
    direction,
  };
};

export const generatePrompt = (
  mode: GameMode,
  rng: () => number,
  score: number = 0,
  dailyChallenge?: DailyChallenge,
  blockIndex: number = 0
): GeneratedPrompt => {
  if (mode === 'classic') {
    return generateWordPrompt(pickClassicWord(rng, score), rng);
  }
  if (mode === 'math') {
    return generateMathPrompt(rng, score);
  }

  const challenge = dailyChallenge;
  if (!challenge) {
    return generateWordPrompt(pickClassicWord(rng, score), rng);
  }

  switch (challenge.modifier) {
    case 'sentence_flip':
      return generateSentencePrompt(rng, blockIndex, challenge.dayNumber);
    case 'surprise':
      if (challenge.surpriseVariant === 'color_stroop') {
        return generateStroopPrompt(rng);
      }
      if (challenge.surpriseVariant === 'pattern_codes') {
        return generateCodePrompt(rng, score);
      }
      return generateCodePrompt(rng, score, 0.42);
    case 'identity_crisis': {
      const word = pickThemedWord(rng, score, challenge);
      const flipAtRatio = rng() < 0.7 ? 0.34 + rng() * 0.1 : undefined;
      return generateWordPrompt(word, rng, { flipAtRatio });
    }
    case 'missing_pieces': {
      const themed = THEMED_WORDS[challenge.theme].filter((w) => w.length >= 5);
      const word =
        themed.length > 0 && (score < 4 || rng() < 0.75)
          ? (themed[Math.floor(rng() * themed.length)] ?? 'ORBIT')
          : pickClassicWord(rng, Math.max(score, 12));
      return generateWordPrompt(word, rng, { mask: true });
    }
    case 'double_trouble':
      return rng() < 0.5
        ? generateMathPrompt(rng, score)
        : generateWordPrompt(pickThemedWord(rng, score, challenge), rng);
    case 'false_friends': {
      const pairs = THEMED_WORDS.reversible;
      const word = pairs[Math.floor(rng() * pairs.length)] ?? 'LIVE';
      return generateWordPrompt(word, rng);
    }
    case 'overload': {
      const roll = rng();
      if (roll < 0.35) return generateMathPrompt(rng, score);
      const word = pickThemedWord(rng, score, challenge);
      const flipAtRatio = roll > 0.72 ? 0.35 + rng() * 0.1 : undefined;
      return generateWordPrompt(word, rng, { flipAtRatio });
    }
    default:
      return generateWordPrompt(pickThemedWord(rng, score, challenge), rng);
  }
};
