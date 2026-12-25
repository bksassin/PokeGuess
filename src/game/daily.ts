/**
 * The Daily Challenge: ten cards a day, the same for everyone. They come from a fixed list
 * shipped with the game, so no server has to hand them out. Changing daily.json or the
 * arithmetic below changes everyone's cards, so leave both alone while a day is running.
 */
import { askAbout, shuffle, type Card, type Question } from './rules';
import { setById, setIdOf } from './sets';

export const DAILY_CARDS = 10;
export const FIRST_DAY = Date.UTC(2026, 11, 24) / 864e5;

/** Which daily it is where the player lives; the first one is 1. */
export const dayNumber = (now = new Date()) => Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5 - FIRST_DAY + 1;

/** Random numbers that come out the same everywhere for the same seed. */
export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Row = [id: string, name: string, dex: number, types: string, stage: string, hp: string, rarity: string, artist: string, flavor: string, image?: string];

function unpack([id, name, dex, types, stage, hp, rarity, artist, flavor, other]: Row): Card {
  const set = setById(setIdOf(id));
  const image = other ?? `https://images.pokemontcg.io/${setIdOf(id)}/${id.slice(setIdOf(id).length + 1)}.png`;
  return {
    id, name, dex, types: types.split('/'), stage, hp, rarity, artist, flavor, set: set?.name ?? '', year: set?.year ?? '',
    image, imageLarge: image.replace(/\.png$/, '_hires.png').replace(/\/small$/, '/large'),
  };
}

let pool: Promise<Card[]> | null = null;
const loadPool = () => {
  pool ??= import('./daily.json').then((m) => (m.default as unknown as Row[]).map(unpack));
  pool.catch(() => (pool = null));
  return pool;
};

export async function dailyQuestions(day: number): Promise<Question[]> {
  const cards = await loadPool();
  // The list is dealt out in a new order each time it has been used up, about every 200 days.
  const days = Math.floor(cards.length / DAILY_CARDS);
  const order = shuffle(cards, seeded(Math.floor((day - 1) / days) + 1));
  const from = ((day - 1) % days) * DAILY_CARDS;
  const rng = seeded(day * 7919);
  return order.slice(from, from + DAILY_CARDS).map((card) => askAbout(card, shuffle(cards, rng), rng)!);
}
