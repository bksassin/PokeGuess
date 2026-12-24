/**
 * Real cards from the Pokémon TCG API (https://pokemontcg.io).
 *
 * The API often rejects a request at random and accepts the same one a moment later, so
 * requests are retried, each one brings a big page, and a reserve is kept on the device.
 * If the API stays down, cards come from the same project's data files on GitHub.
 */
import { makeQuestion, shuffle, type Card, type Question } from './rules';

const API = 'https://api.pokemontcg.io/v2/cards';
const RAW = 'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master/cards/en';
const FIELDS = 'id,name,images,types,nationalPokedexNumbers,flavorText,hp,rarity,set,artist,subtypes';
const PAGE = 60;
const LOW = 45;
const RESERVE = 180;
const STORE = 'pokeguess.cards.v1';

const FALLBACK_SETS: [id: string, name: string, year: string][] = [
  ['base1', 'Base', '1999'], ['neo1', 'Neo Genesis', '2000'], ['ex1', 'Ruby & Sapphire', '2003'],
  ['dp1', 'Diamond & Pearl', '2007'], ['bw1', 'Black & White', '2011'], ['xy1', 'XY', '2014'],
  ['sm1', 'Sun & Moon', '2017'], ['swsh1', 'Sword & Shield', '2020'], ['sv1', 'Scarlet & Violet', '2023'],
];

let lastPage = 290;
let pool: Card[] = readPool();
let refilling: Promise<void> | null = null;
let upcoming: Promise<Question> | null = null;
const used = new Set<string>();

function readPool(): Card[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

const STAGES = ['Basic', 'Stage 1', 'Stage 2', 'VMAX', 'VSTAR', 'MEGA', 'BREAK', 'LEVEL-UP', 'Restored', 'Baby'];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toCard(raw: any, set?: { name: string; year: string }): Card | null {
  const dex = raw?.nationalPokedexNumbers?.[0];
  if (!raw?.id || !raw.name || !dex || !raw.types?.length || !raw.images?.small) return null;
  return {
    id: raw.id,
    name: raw.name,
    dex,
    types: raw.types,
    stage: raw.subtypes?.find((s: string) => STAGES.includes(s)) ?? raw.subtypes?.[0] ?? 'Basic',
    hp: raw.hp ?? '–',
    set: set?.name ?? raw.set?.name ?? '',
    year: set?.year ?? raw.set?.releaseDate?.slice(0, 4) ?? '',
    rarity: raw.rarity ?? '',
    artist: raw.artist ?? '',
    flavor: raw.flavorText ?? '',
    image: raw.images.small,
    imageLarge: raw.images.large ?? raw.images.small,
  };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

async function fromApi(): Promise<Card[]> {
  for (let attempt = 0; attempt < 6; attempt++) {
    if (attempt) await wait(250 * attempt);
    try {
      const page = 1 + Math.floor(Math.random() * lastPage);
      const params = new URLSearchParams({ q: 'supertype:pokemon', page: `${page}`, pageSize: `${PAGE}`, select: FIELDS });
      const body = await getJson(`${API}?${params}`);
      if (body.totalCount) lastPage = Math.max(1, Math.floor(body.totalCount / PAGE));
      const cards = (body.data as unknown[]).map((c) => toCard(c)).filter((c) => c !== null);
      if (cards.length) return cards;
    } catch {
      // Try again with another page.
    }
  }
  throw new Error('The Pokémon TCG API is not answering.');
}

/** Many pages hold a single set, so a few are mixed. Slow ones are not waited for. */
async function mixedPages(): Promise<Card[]> {
  const pages = [fromApi(), fromApi(), fromApi()];
  const got: Card[][] = [];
  const all = Promise.allSettled(pages.map((p) => p.then((cards) => got.push(cards))));
  await Promise.any(pages);
  await Promise.race([all, wait(1500)]);
  return got.flat();
}

async function fromGitHub(): Promise<Card[]> {
  const picks = shuffle(FALLBACK_SETS).slice(0, 3);
  const sets = await Promise.all(
    picks.map(async ([id, name, year]) =>
      ((await getJson(`${RAW}/${id}.json`)) as { supertype: string }[])
        .filter((c) => c.supertype === 'Pokémon')
        .map((c) => toCard(c, { name, year }))
        .filter((c) => c !== null)),
  );
  return shuffle(sets.flat()).slice(0, 90);
}

function refill(): Promise<void> {
  refilling ??= mixedPages()
    .catch(fromGitHub)
    .then((cards) => {
      const byId = new Map([...cards, ...pool].map((c) => [c.id, c]));
      const unused = [...byId.values()].filter((c) => !used.has(c.id));
      pool = unused.slice(0, RESERVE);
      try {
        localStorage.setItem(STORE, JSON.stringify(pool));
      } catch {
        // Storage is full or blocked: play on without a reserve.
      }
    })
    .finally(() => (refilling = null));
  return refilling;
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

async function prepare(): Promise<Question> {
  for (let attempt = 0; attempt < 12; attempt++) {
    if (pool.length < 12) await refill();
    else if (pool.length < LOW) refill().catch(() => {});
    const question = makeQuestion(pool, used);
    if (!question) {
      await refill();
      continue;
    }
    used.add(question.card.id);
    pool = pool.filter((c) => c.id !== question.card.id);
    try {
      await loadImage(question.card.image);
      return question;
    } catch {
      // A card without a working picture is no use: take another.
    }
  }
  throw new Error('Could not load a card.');
}

/** Gets the following card and its picture ready, so it appears at once. */
export function warmUp(): Promise<unknown> {
  if (!upcoming) {
    upcoming = prepare();
    upcoming.catch(() => (upcoming = null));
  }
  return upcoming;
}

export async function nextQuestion(): Promise<Question> {
  void warmUp();
  const question = await upcoming!;
  upcoming = null;
  return question;
}
