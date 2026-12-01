import { generate } from 'random-words';

const raw = generate({
  exactly: 2500,
  minLength: 4,
  maxLength: 7,
  seed: 'remit-word-pool-v1',
});

const pool = Array.isArray(raw) ? raw : [raw];

export const CLASSIC_WORDS: readonly string[] = Array.from(
  new Set(pool.filter((word) => /^[a-z]+$/.test(word)).map((word) => word.toUpperCase()))
);
