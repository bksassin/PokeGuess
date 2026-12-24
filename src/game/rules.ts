/** Game rules and saved progress. Pure functions only, so they can later run on a server too. */

import { addFound, type Found } from './dex';

export interface Card {
  id: string;
  name: string;
  dex: number;
  types: string[];
  stage: string;
  hp: string;
  set: string;
  year: string;
  rarity: string;
  artist: string;
  flavor: string;
  image: string;
  imageLarge: string;
}

export interface Question {
  card: Card;
  choices: string[];
}

export const POINTS = { first: 50, second: 25, hint: 20, skip: 100 };
export const START_LIVES = 3;
export const GUESSES = 2;

export const BADGES = [
  { name: 'Fan', cards: 10, slots: 5, color: '#c9793f' },
  { name: 'Collector', cards: 25, slots: 10, color: '#aab4bf' },
  { name: 'Trainer', cards: 50, slots: 15, color: '#f0b92b' },
  { name: 'Gym Leader', cards: 100, slots: 20, color: '#8fd0c4' },
  { name: 'Elite 8 Member', cards: 250, slots: 25, color: '#5db4f0' },
  { name: 'Pokémon Master', cards: 500, slots: 30, color: '#e8486a' },
];

export const badgeFor = (cards: number) => BADGES.filter((b) => cards >= b.cards).at(-1) ?? null;
export const nextBadge = (cards: number) => BADGES.find((b) => cards < b.cards) ?? null;
export const slotsFor = (cards: number) => badgeFor(cards)?.slots ?? 0;

export interface Run {
  /** Index in REGIONS for a Generation run; missing for Classic. */
  region?: number;
  score: number;
  lives: number;
  cards: number;
  streak: number;
  bestStreak: number;
  question: Question | null;
  wrong: string[];
  hint: boolean;
  result: 'right' | 'wrong' | null;
  /** The card just named is the first of its species. */
  fresh?: boolean;
  over: boolean;
}

export interface Save {
  /** The account this progress belongs to; null for a guest. */
  owner: string | null;
  run: Run | null;
  /** Best Classic score, which is the one on the leaderboard. */
  best: number;
  /** Best Generation score in each region. */
  regionBests: Record<number, number>;
  bestCards: number;
  bestStreak: number;
  answered: number;
  correct: number;
  caught: Card[];
  /** Every card ever named correctly. */
  found: Found;
  history: { score: number; cards: number; date: string; region?: number }[];
  musicOff: boolean;
  effectsOff: boolean;
}

export type Action =
  | { type: 'start'; date: string; region?: number }
  | { type: 'load'; question: Question }
  | { type: 'answer'; name: string; date: string }
  | { type: 'hint' }
  | { type: 'skip' }
  | { type: 'next' }
  | { type: 'catch'; release?: string }
  | { type: 'release'; id: string }
  | { type: 'toggle'; what: 'musicOff' | 'effectsOff' }
  | { type: 'switch'; save: Save };

export const emptySave: Save = {
  owner: null,
  run: null, best: 0, regionBests: {}, bestCards: 0, bestStreak: 0, answered: 0, correct: 0,
  caught: [], found: {}, history: [], musicOff: false, effectsOff: false,
};

const newRun: Run = {
  score: 0, lives: START_LIVES, cards: 0, streak: 0, bestStreak: 0,
  question: null, wrong: [], hint: false, result: null, over: false,
};

const cleared = { question: null, wrong: [], hint: false, result: null } as const;

/** Keeps the personal bests in step with a run. */
function withRun(save: Save, run: Run): Save {
  return {
    ...save,
    run,
    ...(run.region === undefined
      ? { best: Math.max(save.best, run.score) }
      : { regionBests: { ...save.regionBests, [run.region]: Math.max(save.regionBests[run.region] ?? 0, run.score) } }),
    bestCards: Math.max(save.bestCards, run.cards),
    bestStreak: Math.max(save.bestStreak, run.bestStreak),
  };
}

/** The best score in the mode a run is played in. */
export const bestFor = (save: Save, region?: number) => (region === undefined ? save.best : save.regionBests[region] ?? 0);

function record(save: Save, run: Run, date: string): Save {
  if (run.cards === 0) return save;
  const history = [...save.history, { score: run.score, cards: run.cards, date, ...(run.region !== undefined && { region: run.region }) }]
    .sort((a, b) => b.score - a.score || b.cards - a.cards)
    .slice(0, 10);
  return { ...save, history };
}

export function reduce(save: Save, action: Action): Save {
  const run = save.run;
  switch (action.type) {
    case 'switch':
      return action.save;
    case 'toggle':
      return { ...save, [action.what]: !save[action.what] };
    case 'release':
      return { ...save, caught: save.caught.filter((c) => c.id !== action.id) };
    case 'start': {
      // An unfinished run still counts towards the record list.
      const base = run && !run.over ? record(save, run, action.date) : save;
      return { ...base, run: action.region === undefined ? newRun : { ...newRun, region: action.region } };
    }
  }
  if (!run) return save;
  const q = run.question;

  switch (action.type) {
    case 'load':
      return q || run.over ? save : { ...save, run: { ...run, ...cleared, wrong: [], question: action.question } };

    case 'answer': {
      if (!q || run.result || run.over || run.wrong.includes(action.name) || !q.choices.includes(action.name)) return save;
      if (action.name === q.card.name) {
        const streak = run.streak + 1;
        const next = withRun(save, {
          ...run,
          result: 'right',
          fresh: !save.found[q.card.dex],
          score: run.score + (run.wrong.length === 0 ? POINTS.first : POINTS.second),
          cards: run.cards + 1,
          streak,
          bestStreak: Math.max(run.bestStreak, streak),
        });
        return { ...next, found: addFound(save.found, q.card), answered: save.answered + 1, correct: save.correct + 1 };
      }
      const wrong = [...run.wrong, action.name];
      if (wrong.length < GUESSES) return { ...save, run: { ...run, wrong } };
      const lives = run.lives - 1;
      const done: Run = { ...run, wrong, lives, result: 'wrong', streak: 0, cards: run.cards + 1, over: lives <= 0 };
      const next = { ...withRun(save, done), answered: save.answered + 1 };
      return done.over ? record(next, done, action.date) : next;
    }

    case 'hint':
      if (!q || run.hint || run.result || run.score < POINTS.hint) return save;
      return { ...save, run: { ...run, hint: true, score: run.score - POINTS.hint } };

    case 'skip':
      if (!q || run.result || run.score < POINTS.skip) return save;
      return withRun(save, { ...run, ...cleared, wrong: [], score: run.score - POINTS.skip, cards: run.cards + 1 });

    case 'next':
      return !run.result || run.over ? save : { ...save, run: { ...run, ...cleared, wrong: [] } };

    case 'catch': {
      // Guests can play, but catching needs an account.
      if (!save.owner || !q || run.result !== 'right' || save.caught.some((c) => c.id === q.card.id)) return save;
      const kept = save.caught.filter((c) => c.id !== action.release);
      if (kept.length >= slotsFor(save.bestCards)) return save;
      return { ...save, caught: [...kept, q.card] };
    }
  }
}

export function shuffle<T>(items: T[], rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * One card and three wrong names. All four are different species, and at least two
 * wrong answers have another type, so the type hint is always worth something.
 * With `wanted`, three cards in four are ones it picks out, as long as there are any.
 */
export function makeQuestion(pool: Card[], avoid: Set<string> = new Set(), rng = Math.random, wanted?: (card: Card) => boolean): Question | null {
  const mixed = shuffle(pool, rng);
  const fresh = mixed.filter((c) => !avoid.has(c.id));
  const card = (wanted && rng() < 0.75 && fresh.find(wanted)) || fresh[0];
  if (!card) return null;
  const picks: Card[] = [];
  let sameType = 0;
  for (const c of mixed) {
    if (picks.length === 3) break;
    if (c.dex === card.dex || c.name === card.name) continue;
    if (picks.some((p) => p.dex === c.dex || p.name === c.name)) continue;
    if (c.types[0] === card.types[0] && ++sameType > 1) continue;
    picks.push(c);
  }
  if (picks.length < 3) return null;
  return { card, choices: shuffle([card, ...picks].map((c) => c.name), rng) };
}
