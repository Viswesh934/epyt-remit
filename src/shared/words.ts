import { generate } from 'random-words';

const raw = generate({
  exactly: 4000,
  minLength: 3,
  maxLength: 7,
  seed: 'remit-word-pool-v3',
});

const pool = Array.isArray(raw) ? raw : [raw];

export const CLASSIC_WORDS: readonly string[] = Array.from(
  new Set(pool.filter((word) => /^[a-z]+$/.test(word)).map((word) => word.toUpperCase()))
);

const WORD_SET = new Set(CLASSIC_WORDS);

export const REVERSIBLE_WORDS: readonly string[] = CLASSIC_WORDS.filter((word) => {
  const rev = word.split('').reverse().join('');
  return WORD_SET.has(rev);
});

export const getWordsInLengthRange = (minLen: number, maxLen: number): readonly string[] => {
  const filtered = CLASSIC_WORDS.filter(
    (word) => word.length >= minLen && word.length <= maxLen
  );
  return filtered.length > 0 ? filtered : CLASSIC_WORDS;
};
