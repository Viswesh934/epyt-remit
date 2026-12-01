export type GameMode = 'classic' | 'math';

export type Direction = 'forward' | 'reverse';

export type GameStatus = 'ready' | 'playing' | 'gameover';

export type Block = {
  id: string;
  index: number;
  content: string;
  answer: string;
  direction: Direction;
  xPercent: number;
  y: number;
  speed: number;
  clearing: boolean;
  clearedAt?: number;
};

export type RunStats = {
  score: number;
  forwardCleared: number;
  reverseCleared: number;
  missed: number;
};
