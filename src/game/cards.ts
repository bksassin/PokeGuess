/**
 * Deals the cards. All of them are listed with the game (see stored.ts), so every draw is
 * from the full list; only the pictures come from elsewhere.
 */
import { pictures, REGIONS, SPECIES, type Found } from './dex';
import { dailyQuestions } from './daily';
import { askAbout, makeQuestion, shuffle, type Card, type Question, type Run } from './rules';
import { foundBySet, setIdOf } from './sets';
import { unpack, type Index, type Row } from './stored';

/** Species played lately, by dex number, the latest last. Kept between visits. */
const RECENT = 'pokeguess.recent.v1';
/** A species stays away for this many Classic cards. In a region it is this share of its species. */
const REST = 500;
const REGION_REST = 0.6;
/** Names used as wrong answers that aren't used again yet. In a region it is this share of its species. */
const NAMES_REST = 300;
const REGION_NAMES_REST = 0.4;

function readRecent(): number[] {
  try {
    const saved = JSON.parse(localStorage.getItem(RECENT) ?? '[]');
    return Array.isArray(saved) ? saved.filter(Number.isInteger) : [];
  } catch {
    return [];
  }
}
let recent = readRecent();
function remember(dex: number) {
  recent = [...recent.filter((d) => d !== dex), dex].slice(-REST);
  try {
    localStorage.setItem(RECENT, JSON.stringify(recent));
  } catch {
    // Remembered until the game is closed.
  }
}

/** How often a draw is one of this week's Wanted cards: in Classic, in its region, and in its own set, for those who know it. */
const WANTED_ODDS = { classic: 1 / 25, region: 1 / 15, set: 1 / 5 };
/** After one, this many other cards come first. */
const WANTED_REST = 8;
function makeHunt(odds: number) {
  let since = WANTED_REST;
  return (wanted: string[]): string | undefined => {
    if (++since <= WANTED_REST || !wanted.length || Math.random() >= odds) return;
    since = 0;
    return shuffle(wanted)[0];
  };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (!res.ok) throw new Error(`${res.status}`);
      return await res.json();
    } catch (e) {
      if (attempt === 3) throw e;
      await wait(400 * attempt);
    }
  }
}

/** Loads something once, and again only if that failed. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let got: Promise<T> | null = null;
  return () => {
    if (!got) {
      got = load();
      got.catch(() => (got = null));
    }
    return got;
  };
}

function loadImage(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => reject(new Error('Image timed out')), 12000);
    img.onload = () => {
      clearTimeout(timer);
      // Where a picture is missing, the API serves the back of a card in this exact size.
      if (img.naturalWidth === 640 && img.naturalHeight === 892) reject(new Error('Only a card back'));
      else resolve();
    };
    img.onerror = () => (clearTimeout(timer), reject(new Error('Image failed')));
    img.src = src;
  });
}

/** Every card there is, by species: just enough of each to make a question. */
const bySpecies = once(async () => {
  const species = new Map<number, Card[]>();
  for (const [set, cards] of Object.entries((await getJson('/cards/index.json')) as Index)) {
    for (const [number, name, dex, types] of cards) {
      const card = { id: `${set}-${number}`, name, dex, types: types.split('/') } as Card;
      const same = species.get(dex);
      if (same) same.push(card); else species.set(dex, [card]);
    }
  }
  // Cards were kept on the device before the game had its own list.
  try { localStorage.removeItem('pokeguess.cards.v1'); } catch { /* Nothing to clear. */ }
  return species;
});

const setCards = new Map<string, () => Promise<Card[]>>();
/** Every card in a set, in printed order. */
export function cardsOf(id: string): Promise<Card[]> {
  if (!setCards.has(id)) setCards.set(id, once(async () => ((await getJson(`/cards/${id}.json`)) as Row[]).map(unpack)));
  return setCards.get(id)!();
}

/**
 * Classic, or Generation for one region. Every species has the same chance, however many
 * cards it has, except that three draws in four look for one the player hasn't found.
 */
function makeDeck(region?: number) {
  const { from, to } = region === undefined ? { from: 1, to: SPECIES.length } : REGIONS[region];
  const size = to - from + 1;
  const [rest, namesRest] = region === undefined ? [REST, NAMES_REST] : [Math.floor(size * REGION_REST), Math.floor(size * REGION_NAMES_REST)];
  let found: Found = {}, wanted: string[] = [];
  const hunt = makeHunt(region === undefined ? WANTED_ODDS.classic : WANTED_ODDS.region);
  let upcoming: Promise<Question> | null = null;
  const used = new Set<string>();
  /** Species shown as wrong answers, the latest last. */
  let shown: number[] = [];

  async function prepare(): Promise<Question> {
    const species = await bySpecies();
    const inReach = [...species.values()].flat().filter((c) => wanted.includes(c.id) && c.dex >= from && c.dex <= to);
    const special = hunt(inReach.map((c) => c.id));
    for (let attempt = 0; attempt < 8; attempt++) {
      // One card of each species, one the player hasn't found as long as there are any.
      const pool: Card[] = [];
      for (let dex = from; dex <= to; dex++) {
        const cards = species.get(dex) ?? [];
        const have = new Set(found[dex]?.map((entry) => pictures(entry).id));
        const unused = cards.filter((c) => !used.has(c.id) && !have.has(c.id));
        const some = unused.length ? unused : cards;
        if (some.length) pool.push(some[Math.floor(Math.random() * some.length)]);
      }
      const recently = recent.filter((dex) => dex >= from && dex <= to).slice(-rest);
      // In a region the last few missing ones may come back sooner, or it would take forever.
      const resting = new Set(recently);
      const star = attempt === 0 && inReach.find((c) => c.id === special);
      const question = star ? askAbout(star, shuffle(pool)) : makeQuestion(pool, undefined, Math.random, (c) => !found[c.dex] && (region !== undefined || !resting.has(c.dex)), recently, shown);
      if (!question) break;
      const { id, dex } = question.card;
      used.add(id);
      try {
        const card = (await cardsOf(setIdOf(id))).find((c) => c.id === id);
        if (!card) continue;
        await loadImage(card.image);
        remember(dex);
        shown = [...shown, ...pool.filter((c) => question.choices.includes(c.name)).map((c) => c.dex)].slice(-namesRest);
        return { ...question, card };
      } catch {
        // A card without a working picture is no use: take another.
      }
    }
    throw new Error('Could not load a card.');
  }

  /** Gets the following card and its picture ready, so it appears at once. */
  function warm(now: Found, after: string[]): Promise<unknown> {
    found = now;
    wanted = after;
    if (!upcoming) {
      upcoming = prepare();
      upcoming.catch(() => (upcoming = null));
    }
    return upcoming;
  }
  async function next(now: Found, after: string[]): Promise<Question> {
    void warm(now, after);
    const question = await upcoming!;
    upcoming = null;
    return question;
  }
  return { warm, next };
}

/** A Sets run: only cards still missing from the set, until there are none left. */
function makeSetDeck(id: string) {
  const used = new Set<string>();
  let last = '';
  const hunt = makeHunt(WANTED_ODDS.set);
  let upcoming: Promise<Question> | null = null;

  async function prepare(found: Found, wanted: string[]): Promise<Question> {
    const all = await cardsOf(id);
    const special = hunt(wanted.filter((w) => all.some((c) => c.id === w)));
    const have = foundBySet(found).get(id) ?? new Set();
    const missing = all.filter((c) => !have.has(c.id));
    const from = missing.length ? missing : all;
    for (let attempt = 0; attempt < 6; attempt++) {
      let left = from.filter((c) => !used.has(c.id));
      if (!left.length) {
        // Missed cards come round again.
        from.forEach((c) => used.delete(c.id));
        left = from.length > 1 ? from.filter((c) => c.id !== last) : from;
      }
      const card = (attempt === 0 && all.find((c) => c.id === special)) || shuffle(left)[0];
      used.add(card.id);
      last = card.id;
      const question = askAbout(card, shuffle(all));
      if (!question) break;
      try {
        await loadImage(card.image);
        return question;
      } catch {
        // Try another card.
      }
    }
    throw new Error('Could not load a card.');
  }
  function warm(found: Found, wanted: string[]): Promise<unknown> {
    if (!upcoming) {
      upcoming = prepare(found, wanted);
      upcoming.catch(() => (upcoming = null));
    }
    return upcoming;
  }
  async function next(found: Found, wanted: string[]): Promise<Question> {
    void warm(found, wanted);
    let question = await upcoming!;
    // It was picked before the last answer, which may have found that very card.
    const have = foundBySet(found).get(id);
    if (have?.has(question.card.id) && !wanted.includes(question.card.id)) question = await prepare(found, wanted);
    upcoming = null;
    return question;
  }
  return { warm, next };
}

/** The Daily deals by position, so coming back later goes on with the same card. */
async function dailyCard(day: number, at: number): Promise<Question> {
  const question = (await dailyQuestions(day))[at];
  if (question) await loadImage(question.card.image);
  return question;
}

const decks = new Map<string, { warm: (found: Found, wanted: string[]) => Promise<unknown>; next: (found: Found, wanted: string[]) => Promise<Question> }>();
function deck({ region, set }: Partial<Run>) {
  const key = set !== undefined ? `set ${set}` : region !== undefined ? `region ${region}` : 'classic';
  if (!decks.has(key)) decks.set(key, set !== undefined ? makeSetDeck(set) : makeDeck(region));
  return decks.get(key)!;
}

/** Gets the card after the one in play ready. */
export const warmUp = (run: Partial<Run> = {}, found: Found = {}, wanted: string[] = []): Promise<unknown> =>
  (run.day ? dailyCard(run.day, run.marks!.length + 1) : deck(run).warm(found, wanted));
export const nextQuestion = (run: Partial<Run>, found: Found, wanted: string[] = []): Promise<Question> =>
  (run.day ? dailyCard(run.day, run.marks!.length) : deck(run).next(found, wanted));
