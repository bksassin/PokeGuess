/** Game rules and saved progress. Pure functions only, so they can later run on a server too. */

import { takeRegionPrize } from './regions';
import { addFound, type Found } from './dex';
import { stillWanted, gotIn, wantedIn, weekOf, WANTED_PACKS, WANTED_XP, type Wanted } from './wanted';
import { afterBattle, battleXp, type Battles } from './battle';
import { dayNumber } from './daily';
import { addXp, dailyReward, itemById, openPack, receive, XP, type Rewards } from './rewards';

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
/** Points count double from 5 cards in a row and triple from 10. */
export const timesFor = (streak: number) => (streak >= 10 ? 3 : streak >= 5 ? 2 : 1);

/** How special a card is: 0 for ordinary ones, up to 3 for the rarest. Goes by words, so new rarities fit in. */
export function rareTier(rarity: string): 0 | 1 | 2 | 3 {
  if (/secret|rainbow|special|hyper|\bstar\b|legend|amazing|prism|shiny (ultra|gx)|mega.attack/i.test(rarity)) return 3;
  if (/ultra|illustration|shiny|radiant|vmax|vstar/i.test(rarity)) return 2;
  return /holo|double|break/i.test(rarity) ? 1 : 0;
}
export const RARE_BONUS = [0, 10, 25, 50];
/** firestore.rules holds scores to this too. */
export const MAX_PER_CARD = POINTS.first * timesFor(Infinity) + RARE_BONUS[3];

/** What naming a card earns. The Daily pays the same for everyone, whatever the streak or the card. */
export function pointsFor({ day, wrong }: Pick<Run, 'day' | 'wrong'>, streak: number, card: Card): number {
  const base = wrong.length === 0 ? POINTS.first : POINTS.second;
  return day ? base : base * timesFor(streak) + RARE_BONUS[rareTier(card.rarity)];
}

export const START_LIVES = 3;
export const GUESSES = 2;
/** How many caught cards a player can show off. */
export const STARTERS = 5;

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

export type Mark = 'first' | 'second' | 'miss';
/** Where a run is played: one region, one set, or neither for Classic. */
export interface Where { region?: number; set?: string }

export interface Run {
  /** Index in REGIONS for a Generation run; missing for Classic. */
  region?: number;
  /** The set being collected in a Sets run. */
  set?: string;
  /** The day of a Daily Challenge, and how each of its cards went. */
  day?: number;
  marks?: Mark[];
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
  /** Points earned with the card just named. */
  gained?: number;
  over: boolean;
}

export interface Save extends Rewards {
  /** The account this progress belongs to; null for a guest. */
  owner: string | null;
  run: Run | null;
  /** Best Classic score, which is the one on the leaderboard. */
  best: number;
  /** Best Generation score in each region. */
  regionBests: Record<number, number>;
  setBests: Record<string, number>;
  /** The latest Daily Challenge. It has its own place so other runs can't end it. */
  daily: Run | null;
  /** Whether the Daily is what's being played, rather than `run`. */
  inDaily: boolean;
  /** `saver` is false once a missed day has been forgiven; every seventh day in a row brings it back. */
  dailyRecord: { last: number; streak: number; bestStreak: number; saver?: boolean };
  bestCards: number;
  bestStreak: number;
  answered: number;
  correct: number;
  caught: Card[];
  /** The Wanted cards named in the latest week that had any. */
  wanted?: Wanted;
  battles?: Battles;
  /** The caught cards shown to other players, by id. */
  team?: string[];
  /** Every card ever named correctly. */
  found: Found;
  history: { score: number; cards: number; date: string; region?: number; set?: string }[];
  musicOff: boolean;
  effectsOff: boolean;
  /** When it was last changed, in ms. Set when stored. */
  changed?: number;
}

export type Action =
  | { type: 'start'; date: string; region?: number; set?: string }
  | { type: 'daily'; day: number }
  | { type: 'enter' }
  | { type: 'load'; question: Question }
  | { type: 'answer'; name: string; date: string }
  | { type: 'hint' }
  | { type: 'skip' }
  | { type: 'next' }
  | { type: 'catch'; release?: string }
  | { type: 'release'; id: string }
  | { type: 'favor'; id: string }
  | { type: 'team'; ids: string[] }
  | { type: 'battled'; won: boolean; day: number; /** The player it was against, if it was one. */ rival?: string }
  | { type: 'open'; got: string[] }
  | { type: 'won'; event: string; items: string[] }
  | { type: 'region' }
  | { type: 'equip'; what: 'skin' | 'frame'; id: string | undefined }
  | { type: 'toggle'; what: 'musicOff' | 'effectsOff' }
  | { type: 'switch'; save: Save }
  | { type: 'replace'; with: (save: Save) => Save };

export const emptySave: Save = {
  owner: null,
  run: null, best: 0, regionBests: {}, setBests: {},
  daily: null, inDaily: false, dailyRecord: { last: 0, streak: 0, bestStreak: 0 }, bestCards: 0, bestStreak: 0, answered: 0, correct: 0,
  caught: [], found: {}, history: [], musicOff: false, effectsOff: false,
  xp: 0, packs: { earned: 0, opened: 0 }, items: [], won: [],
};

/** Ticks off a Wanted card, with a pack for the last one. */
function bounty(save: Save, id: string, date: string): Save {
  const day = dayNumber(new Date(date)), week = weekOf(day);
  if (!stillWanted(save, day).includes(id)) return save;
  const got = [...gotIn(save, week), id], paid = addXp(save, WANTED_XP);
  return { ...paid, wanted: { week, got }, ...(got.length === wantedIn(week).length && { packs: { ...paid.packs, earned: paid.packs.earned + WANTED_PACKS } }) };
}

/** The starters once a card is no longer one of them. */
const without = ({ team }: Save, id: string | undefined) => (team ? { team: team.filter((t) => t !== id) } : {});

const newRun: Run = {
  score: 0, lives: START_LIVES, cards: 0, streak: 0, bestStreak: 0,
  question: null, wrong: [], hint: false, result: null, over: false,
};

const cleared = { question: null, wrong: [], hint: false, result: null } as const;

/** Keeps the personal bests in step with a run. */
function withRun(save: Save, run: Run): Save {
  // A Daily can't be lost, so it doesn't count towards scores or badges.
  if (run.day) return { ...save, run, bestStreak: Math.max(save.bestStreak, run.bestStreak) };
  return {
    ...save,
    run,
    ...(run.set !== undefined
      ? { setBests: { ...save.setBests, [run.set]: Math.max(save.setBests[run.set] ?? 0, run.score) } }
      : run.region === undefined
      ? { best: Math.max(save.best, run.score) }
      : { regionBests: { ...save.regionBests, [run.region]: Math.max(save.regionBests[run.region] ?? 0, run.score) } }),
    bestCards: Math.max(save.bestCards, run.cards),
    bestStreak: Math.max(save.bestStreak, run.bestStreak),
  };
}

/** The best score in the mode a run is played in. */
export const bestFor = (save: Save, { region, set }: Where = {}) =>
  (set !== undefined ? save.setBests[set] ?? 0 : region !== undefined ? save.regionBests[region] ?? 0 : save.best);

/** The save as the play screen sees it, with the run being played as `run`. */
export const playing = (save: Save): Save => (save.inDaily ? { ...save, run: save.daily } : save);

const DAILY_LENGTH = 10;
/** Dailies in a row that a new one would add to: yesterday's, or the day before's when a missed day can be forgiven. */
export function streakBefore({ last, streak, saver }: Save['dailyRecord'], day: number): number {
  return last === day - 1 || (last === day - 2 && saver !== false) ? streak : 0;
}

/** Notes how a card went in a Daily, and keeps the day streak once all ten are done. */
function mark(save: Save, how: Mark): Save {
  const run = save.run!;
  if (!run.day) return save;
  const marks = [...(run.marks ?? []), how];
  const next = { ...save, run: { ...run, marks } };
  const { last, bestStreak } = save.dailyRecord;
  if (marks.length < DAILY_LENGTH || last >= run.day) return next;
  const before = streakBefore(save.dailyRecord, run.day);
  const streak = before + 1;
  const reward = dailyReward(streak);
  const forgiven = before > 0 && last !== run.day - 1;
  return addXp({
    ...next,
    dailyRecord: { last: run.day, streak, bestStreak: Math.max(bestStreak, streak), saver: streak % 7 === 0 || (!forgiven && save.dailyRecord.saver !== false) },
    packs: { ...save.packs, earned: save.packs.earned + reward.packs },
    items: reward.item && !save.items.includes(reward.item) ? [...save.items, reward.item] : save.items,
  }, XP.daily);
}

function record(save: Save, run: Run, date: string): Save {
  if (run.cards === 0) return save;
  const history = [...save.history, { score: run.score, cards: run.cards, date, ...(run.region !== undefined && { region: run.region }), ...(run.set !== undefined && { set: run.set }) }]
    .sort((a, b) => b.score - a.score || b.cards - a.cards)
    .slice(0, 10);
  return { ...save, history };
}

export function reduce(save: Save, action: Action): Save {
  if (!save.inDaily || !['load', 'answer', 'hint', 'skip', 'next', 'catch'].includes(action.type)) return apply(save, action);
  const after = apply(playing(save), action);
  return { ...after, run: save.run, daily: after.run };
}

function apply(save: Save, action: Action): Save {
  const run = save.run;
  switch (action.type) {
    case 'switch':
      return action.save;
    case 'replace':
      return action.with(save);
    case 'toggle':
      return { ...save, [action.what]: !save[action.what] };
    case 'release':
      return { ...save, caught: save.caught.filter((c) => c.id !== action.id), ...without(save, action.id) };
    case 'favor': {
      const team = save.team ?? [];
      if (team.includes(action.id)) return { ...save, ...without(save, action.id) };
      return team.length >= STARTERS || !save.caught.some((c) => c.id === action.id) ? save : { ...save, team: [...team, action.id] };
    }
    case 'team':
      return { ...save, team: [...new Set(action.ids)].filter((id) => save.caught.some((c) => c.id === id)).slice(0, STARTERS) };
    case 'battled':
      return { ...addXp(save, battleXp(save.battles, action.day, action.won)), battles: afterBattle(save.battles, action.day, action.won, action.rival) };
    case 'open':
      return openPack(save, action.got);
    case 'won':
      return receive(save, action.event, action.items);
    case 'region':
      return takeRegionPrize(save);
    case 'equip':
      return action.id && (!save.items.includes(action.id) || itemById(action.id)?.kind !== action.what) ? save : { ...save, [action.what]: action.id };
    case 'start': {
      // An unfinished run still counts towards the record list.
      const base = run && !run.over ? record(save, run, action.date) : save;
      return { ...base, inDaily: false, run: { ...newRun, ...(action.region !== undefined && { region: action.region }), ...(action.set !== undefined && { set: action.set }) } };
    }
    case 'daily':
      return { ...save, inDaily: true, daily: save.daily?.day === action.day ? save.daily : { ...newRun, day: action.day, marks: [] } };
    case 'enter':
      return { ...save, inDaily: false };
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
        const gained = pointsFor(run, streak, q.card);
        const next = withRun(save, {
          ...run,
          result: 'right',
          fresh: !save.found[q.card.dex],
          gained,
          score: run.score + gained,
          cards: run.cards + 1,
          streak,
          bestStreak: Math.max(run.bestStreak, streak),
        });
        const how = run.wrong.length ? 'second' : 'first';
        const done = mark(addXp(next, XP[how] + (next.run!.fresh ? XP.fresh : 0)), how);
        return { ...bounty(done, q.card.id, action.date), found: addFound(save.found, q.card), answered: save.answered + 1, correct: save.correct + 1 };
      }
      const wrong = [...run.wrong, action.name];
      if (wrong.length < GUESSES) return { ...save, run: { ...run, wrong } };
      const lives = run.day ? run.lives : run.lives - 1;
      const done: Run = { ...run, wrong, lives, result: 'wrong', streak: 0, cards: run.cards + 1, over: lives <= 0 };
      const next = { ...addXp(withRun(save, done), XP.miss), answered: save.answered + 1 };
      return done.over ? record(next, done, action.date) : mark(next, 'miss');
    }

    case 'hint':
      if (!q || run.hint || run.result || run.score < POINTS.hint) return save;
      return { ...save, run: { ...run, hint: true, score: run.score - POINTS.hint } };

    case 'skip':
      if (!q || run.result || run.day || run.score < POINTS.skip) return save;
      return withRun(save, { ...run, ...cleared, wrong: [], score: run.score - POINTS.skip, cards: run.cards + 1 });

    case 'next':
      if (run.result && run.marks?.length === DAILY_LENGTH) return { ...save, run: { ...run, over: true } };
      return !run.result || run.over ? save : { ...save, run: { ...run, ...cleared, wrong: [] } };

    case 'catch': {
      // Guests can play, but catching needs an account.
      if (!save.owner || !q || run.result !== 'right' || save.caught.some((c) => c.id === q.card.id)) return save;
      const kept = save.caught.filter((c) => c.id !== action.release);
      if (kept.length >= slotsFor(save.bestCards)) return save;
      return { ...save, caught: [...kept, q.card], ...without(save, action.release) };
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
 * Species in `recent` (dex numbers, the latest last) wait their turn, and names in `shown`
 * are only used as wrong answers when there is nothing else.
 */
export function makeQuestion(pool: Card[], avoid: Set<string> = new Set(), rng = Math.random, wanted?: (card: Card) => boolean, recent: number[] = [], shown: number[] = []): Question | null {
  const mixed = shuffle(pool, rng);
  const fresh = mixed.filter((c) => !avoid.has(c.id));
  const before = new Set(recent), just = new Set(recent.slice(-WANTED_REST)), named = new Set(shown);
  const card = (wanted && rng() < 0.75 && fresh.find((c) => wanted(c) && !just.has(c.dex)))
    || fresh.find((c) => !before.has(c.dex))
    // Every species here was played lately: the one longest ago.
    || fresh.sort((a, b) => recent.lastIndexOf(a.dex) - recent.lastIndexOf(b.dex))[0];
  if (!card) return null;
  return askAbout(card, [...mixed.filter((c) => !named.has(c.dex)), ...mixed.filter((c) => named.has(c.dex))], rng);
}

/** Cards before a species still being looked for may come back. */
const WANTED_REST = 15;

/** A question about one card, with wrong names taken from cards in the order given. */
export function askAbout(card: Card, mixed: Card[], rng = Math.random): Question | null {
  const picks: Card[] = [];
  let sameType = 0;
  for (const c of mixed) {
    if (picks.length === 3) break;
    if (c.dex === card.dex || c.name === card.name) continue;
    if (picks.some((p) => p.dex === c.dex || p.name === c.name)) continue;
    if (c.types[0] === card.types[0] && ++sameType > 1) continue;
    picks.push(c);
  }
  // A set can be nearly all one type; then any other species will do.
  for (const c of mixed) {
    if (picks.length === 3) break;
    if (![card, ...picks].some((p) => p.dex === c.dex || p.name === c.name)) picks.push(c);
  }
  if (picks.length < 3) return null;
  return { card, choices: shuffle([card, ...picks].map((c) => c.name), rng) };
}
