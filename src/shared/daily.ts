import { getUtcDateKey, hashSeed } from './prng';
import type { DailyChallenge, DailyModifierId, DailyThemeId, SurpriseVariant } from './types';

const LAUNCH_EPOCH_UTC = Date.UTC(2026, 11, 1); // 2026-12-01 = REMIT #001
const MS_PER_DAY = 86_400_000;

export const SENTENCE_STREAMS: readonly (readonly string[])[] = [
  ['THINK', 'FORWARD', 'TYPE', 'BACKWARD'],
  ['NIGHT', 'OWLS', 'NEVER', 'SLEEP'],
  ['STAY', 'CALM', 'KEEP', 'FOCUS'],
  ['SMALL', 'STEPS', 'BUILD', 'HABITS'],
  ['READ', 'EVERY', 'SIGN', 'TWICE'],
  ['TIME', 'MOVES', 'ONLY', 'AHEAD'],
  ['MIND', 'OVER', 'PURE', 'SPEED'],
  ['CHASE', 'THE', 'DAILY', 'STREAK'],
  ['STARS', 'ORBIT', 'IN', 'SPACE'],
  ['FRESH', 'CODE', 'SHIPS', 'TODAY'],
  ['QUIET', 'MINDS', 'THINK', 'CLEAR'],
  ['WORDS', 'FLIP', 'MID', 'AIR'],
  ['TYPE', 'WITH', 'STEADY', 'HANDS'],
  ['LEARN', 'THE', 'RULE', 'FAST'],
  ['TRUST', 'YOUR', 'OWN', 'PACE'],
  ['BREAK', 'THE', 'HABIT', 'LOOP'],
];

export const THEMED_WORDS: Record<DailyThemeId, readonly string[]> = {
  space: [
    'SUN',
    'ORB',
    'SKY',
    'STAR',
    'MOON',
    'MARS',
    'VOID',
    'NOVA',
    'ORBIT',
    'LUNAR',
    'COMET',
    'SOLAR',
    'VENUS',
    'ASTRO',
    'SPACE',
    'PULSE',
    'QUASAR',
    'NEBULA',
    'GALAXY',
    'METEOR',
    'PLANET',
    'COSMOS',
    'ECLIPSE',
    'HORIZON',
  ],
  programming: [
    'BUG',
    'GIT',
    'API',
    'DEV',
    'CODE',
    'NODE',
    'LOOP',
    'BYTE',
    'HASH',
    'DATA',
    'TYPE',
    'JSON',
    'STACK',
    'ARRAY',
    'CACHE',
    'TOKEN',
    'QUERY',
    'ASYNC',
    'BUILD',
    'LINUX',
    'DEBUG',
    'SCRIPT',
    'THREAD',
    'KERNEL',
  ],
  mythology: [
    'GOD',
    'HEX',
    'ARC',
    'ZEUS',
    'ODIN',
    'THOR',
    'LOKI',
    'ARES',
    'HERA',
    'FATE',
    'MYTH',
    'RUNE',
    'TITAN',
    'ATLAS',
    'HADES',
    'HERMES',
    'ATHENA',
    'APOLLO',
    'ORACLE',
    'SPHINX',
    'DRAGON',
    'KRAKEN',
    'VALKYR',
    'PHOENIX',
  ],
  food: [
    'PIE',
    'TEA',
    'JAM',
    'OAT',
    'CAKE',
    'TACO',
    'SOUP',
    'RICE',
    'MINT',
    'PEAR',
    'PLUM',
    'PIZZA',
    'PASTA',
    'BREAD',
    'SUSHI',
    'MANGO',
    'CURRY',
    'APPLE',
    'BERRY',
    'DONUT',
    'COOKIE',
    'WAFFLE',
    'NOODLE',
    'PRETZEL',
  ],
  palindromes: [
    'EYE',
    'DAD',
    'MOM',
    'POP',
    'NUN',
    'GIG',
    'NOON',
    'DEED',
    'PEEP',
    'TOOT',
    'SEES',
    'LEVEL',
    'RADAR',
    'CIVIC',
    'KAYAK',
    'MADAM',
    'REFER',
    'ROTOR',
    'TENET',
    'STATS',
    'SOLOS',
    'MINIM',
    'REVIVER',
    'RACECAR',
  ],
  reversible: [
    'BAT',
    'TAB',
    'NET',
    'TEN',
    'PAN',
    'NAP',
    'TOP',
    'POT',
    'LIVE',
    'EVIL',
    'STOP',
    'POTS',
    'STAR',
    'RATS',
    'DRAW',
    'WARD',
    'FLOW',
    'WOLF',
    'EDIT',
    'TIDE',
    'TRAP',
    'PART',
    'TIME',
    'EMIT',
    'LOOP',
    'POOL',
    'STRESSED',
    'DESSERTS',
  ],
};

type ModifierSpec = {
  modifier: DailyModifierId;
  title: string;
  subtitle: string;
  icon: string;
  usesAlpha: boolean;
  usesDigits: boolean;
};

const WEEKLY_ROTATION: Record<number, ModifierSpec> = {
  0: {
    modifier: 'overload',
    title: 'Overload',
    subtitle: 'Words, math & mid-fall flips mixed',
    icon: '∞',
    usesAlpha: true,
    usesDigits: true,
  },
  1: {
    modifier: 'sentence_flip',
    title: 'Sentence Flip',
    subtitle: 'Full sentences falling word by word',
    icon: '¶',
    usesAlpha: true,
    usesDigits: false,
  },
  2: {
    modifier: 'surprise',
    title: 'Surprise Day',
    subtitle: 'Mystery non-math, non-word twist',
    icon: '?',
    usesAlpha: true,
    usesDigits: true,
  },
  3: {
    modifier: 'identity_crisis',
    title: 'Identity Crisis',
    subtitle: 'Blocks flip direction mid-fall',
    icon: '⇄',
    usesAlpha: true,
    usesDigits: false,
  },
  4: {
    modifier: 'missing_pieces',
    title: 'Missing Pieces',
    subtitle: 'Type the full word for masked clues',
    icon: 'A_E',
    usesAlpha: true,
    usesDigits: false,
  },
  5: {
    modifier: 'double_trouble',
    title: 'Double Trouble',
    subtitle: 'Words & math mixed together',
    icon: 'A+2',
    usesAlpha: true,
    usesDigits: true,
  },
  6: {
    modifier: 'false_friends',
    title: 'False Friends',
    subtitle: 'Words that form real words backward',
    icon: '↔',
    usesAlpha: true,
    usesDigits: false,
  },
};

const DAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

export const WEEKLY_SCHEDULE: readonly {
  weekday: number;
  short: string;
  label: string;
  icon: string;
  title: string;
  subtitle: string;
}[] = [
  { weekday: 1, short: 'M', label: 'MON', icon: '¶', title: 'Sentence Flip', subtitle: 'Continuous sentence stream' },
  { weekday: 2, short: 'T', label: 'TUE', icon: '?', title: 'Surprise Day', subtitle: 'Memory, Stroop, or Codes' },
  { weekday: 3, short: 'W', label: 'WED', icon: '⇄', title: 'Identity Crisis', subtitle: 'Blocks flip direction mid-fall' },
  { weekday: 4, short: 'T', label: 'THU', icon: 'A_E', title: 'Missing Pieces', subtitle: 'Type full word for masked clues' },
  { weekday: 5, short: 'F', label: 'FRI', icon: 'A+2', title: 'Double Trouble', subtitle: 'Words & math mixed' },
  { weekday: 6, short: 'S', label: 'SAT', icon: '↔', title: 'False Friends', subtitle: 'Reversible word pairs' },
  { weekday: 0, short: 'S', label: 'SUN', icon: '∞', title: 'Overload', subtitle: 'All rules mixed' },
];

const SURPRISE_VARIANTS: readonly {
  id: SurpriseVariant;
  title: string;
  subtitle: string;
  usesAlpha: boolean;
  usesDigits: boolean;
}[] = [
  {
    id: 'memory_flash',
    title: 'Memory Flash',
    subtitle: 'Codes hide to ••• mid-fall',
    usesAlpha: true,
    usesDigits: true,
  },
  {
    id: 'color_stroop',
    title: 'Color Stroop',
    subtitle: 'Ignore the color, type the word',
    usesAlpha: true,
    usesDigits: false,
  },
  {
    id: 'pattern_codes',
    title: 'Pattern Codes',
    subtitle: 'Pure alphanumeric sequences',
    usesAlpha: true,
    usesDigits: true,
  },
];

const ROTATING_THEMES: readonly { id: DailyThemeId; label: string }[] = [
  { id: 'space', label: 'Space' },
  { id: 'programming', label: 'Programming' },
  { id: 'mythology', label: 'Mythology' },
  { id: 'food', label: 'Food' },
  { id: 'palindromes', label: 'Palindromes' },
];

export const getDailyChallenge = (date: Date = new Date()): DailyChallenge => {
  const dateKey = getUtcDateKey(date);
  const utcDayStart = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const dayNumber = Math.max(1, Math.floor((utcDayStart - LAUNCH_EPOCH_UTC) / MS_PER_DAY) + 1);
  const weekday = date.getUTCDay();
  const spec = WEEKLY_ROTATION[weekday] ?? WEEKLY_ROTATION[1]!;

  const surprise =
    spec.modifier === 'surprise'
      ? SURPRISE_VARIANTS[Math.floor((dayNumber - 1) / 7) % SURPRISE_VARIANTS.length]
      : undefined;

  const themeEntry =
    spec.modifier === 'false_friends'
      ? { id: 'reversible' as const, label: 'Reversible Pairs' }
      : spec.modifier === 'surprise'
        ? { id: 'space' as const, label: 'Mystery' }
        : ROTATING_THEMES[(dayNumber - 1) % ROTATING_THEMES.length]!;

  return {
    dayNumber,
    dateKey,
    dayLabel: DAY_LABELS[weekday] ?? 'MON',
    modifier: spec.modifier,
    title: surprise ? surprise.title : spec.title,
    subtitle: surprise ? surprise.subtitle : spec.subtitle,
    icon: spec.icon,
    theme: themeEntry.id,
    themeLabel: themeEntry.label,
    seed: hashSeed(`daily:${dateKey}:${spec.modifier}`),
    usesAlpha: surprise ? surprise.usesAlpha : spec.usesAlpha,
    usesDigits: surprise ? surprise.usesDigits : spec.usesDigits,
    surpriseVariant: surprise?.id,
  };
};
