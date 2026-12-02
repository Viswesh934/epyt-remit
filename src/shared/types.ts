export type GameMode = 'daily' | 'classic' | 'math';

export type FreePlayMode = 'classic' | 'math';

export type Direction = 'forward' | 'reverse';

export type GameStatus = 'ready' | 'playing' | 'gameover';

export type DailyModifierId =
  | 'sentence_flip'
  | 'surprise'
  | 'identity_crisis'
  | 'missing_pieces'
  | 'double_trouble'
  | 'false_friends'
  | 'overload';

export type SurpriseVariant = 'memory_flash' | 'color_stroop' | 'pattern_codes';

export type DailyThemeId =
  | 'space'
  | 'programming'
  | 'mythology'
  | 'food'
  | 'palindromes'
  | 'reversible';

export type DailyChallenge = {
  dayNumber: number;
  dateKey: string;
  dayLabel: string;
  modifier: DailyModifierId;
  title: string;
  subtitle: string;
  icon: string;
  theme: DailyThemeId;
  themeLabel: string;
  seed: number;
  usesAlpha: boolean;
  usesDigits: boolean;
  surpriseVariant?: SurpriseVariant | undefined;
};

export type Block = {
  id: string;
  index: number;
  content: string;
  rawAnswer: string;
  answer: string;
  direction: Direction;
  xPercent: number;
  y: number;
  speed: number;
  clearing: boolean;
  clearedAt?: number | undefined;
  flipAtRatio?: number | undefined;
  flipped?: boolean | undefined;
  maskAtRatio?: number | undefined;
  masked?: boolean | undefined;
};

export type RunStats = {
  score: number;
  forwardCleared: number;
  reverseCleared: number;
  missed: number;
};
