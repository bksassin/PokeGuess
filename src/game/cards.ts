/**
 * Real cards from the Pokémon TCG API (https://pokemontcg.io).
 *
 * The API often rejects a request at random and accepts the same one a moment later, so
 * requests are retried, each one brings a big page, and a reserve is kept on the device.
 * If the API stays down, cards come from the same project's data files on GitHub.
 */
import { countFound, REGIONS, SPECIES, type Found } from './dex';
import { dailyQuestions } from './daily';
import { askAbout, makeQuestion, shuffle, type Card, type Question, type Run } from './rules';
import { foundBySet, NO_PICTURE, setById, SETS } from './sets';

const API = 'https://api.pokemontcg.io/v2/cards';
const RAW = 'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master/cards/en';
const FIELDS = 'id,name,images,types,nationalPokedexNumbers,flavorText,hp,rarity,set,artist,subtypes';
const PAGE = 60;
const LOW = 45;
const RESERVE = 180;
const STORE = 'pokeguess.cards.v1';
/** Species played lately, by dex number, the latest last. Kept between visits. */
const RECENT = 'pokeguess.recent.v1';
/** A species stays away for this many Classic cards. In a region it is this share of its species. */
const REST = 300;
const REGION_REST = 0.6;
/** A name isn't used as a wrong answer again for this many cards, three names each. */
const NAMES_REST = 20;
/** With no missing species left in the pile, a region looks for more every this many cards. */
const HUNT = 8;

/** The year each region's Pokémon first had cards, in the order of REGIONS. */
const DEBUT = ['1999', '2000', '2003', '2007', '2011', '2014', '2017', '2020', '2023'];

function readPool(): Card[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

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

/** At most so many cards of each species: popular ones have dozens, and would keep coming up. */
export function spread(cards: Card[], each: number): Card[] {
  const count = new Map<number, number>();
  return cards.filter((c) => {
    const n = (count.get(c.dex) ?? 0) + 1;
    count.set(c.dex, n);
    return n <= each;
  });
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

/**
 * The cards waiting to be played in one mode: every card for Classic, or one region's for
 * Generation, which also goes looking for species the player hasn't found.
 */
function makeDeck(region?: number) {
  const span = region === undefined ? null : REGIONS[region];
  const belongs = (c: Card) => !span || (c.dex >= span.from && c.dex <= span.to);
  const query = 'supertype:pokemon' + (span ? ` nationalPokedexNumbers:[${span.from} TO ${span.to}]` : '');
  /** A low first guess for regions; the API's first answer corrects it. */
  let lastPage = span ? Math.floor((span.to - span.from) / 10) : 290;
  let pool: Card[] = span ? [] : readPool();
  let found: Found = {};
  let refilling: Promise<void> | null = null;
  let upcoming: Promise<Question> | null = null;
  const used = new Set<string>();
  /** Species shown as wrong answers, the latest last. */
  let shown: number[] = [];
  const size = span ? span.to - span.from + 1 : SPECIES.length;
  const resting = () => (span ? recent.filter((dex) => dex >= span.from && dex <= span.to).slice(-Math.floor(size * REGION_REST)) : recent);
  let sinceHunt = 0;
  const hunting = () => !!span && ++sinceHunt >= HUNT && !pool.some((c) => !found[c.dex]) && countFound(found, span.from, span.to) < size;
  /** Cards that can be played now. A region has too few species to insist on new ones. */
  const ready = () => {
    if (span) return pool.length;
    const rest = new Set(recent);
    return pool.filter((c) => !rest.has(c.dex)).length;
  };

  async function ask(q: string, pageSize: number, pick: () => number, total?: (count: number) => void): Promise<Card[]> {
    for (let attempt = 0; attempt < 6; attempt++) {
      if (attempt) await wait(250 * attempt);
      try {
        const params = new URLSearchParams({ q, page: `${pick()}`, pageSize: `${pageSize}`, select: FIELDS });
        const body = await getJson(`${API}?${params}`);
        if (body.totalCount) total?.(body.totalCount);
        const cards = (body.data as unknown[]).map((c) => toCard(c)).filter((c) => c !== null).filter(belongs);
        if (cards.length) return cards;
      } catch {
        // Try again with another page.
      }
    }
    throw new Error('The Pokémon TCG API is not answering.');
  }
  const anyPage = () => ask(query, PAGE, () => 1 + Math.floor(Math.random() * lastPage), (count) => (lastPage = Math.max(1, Math.floor(count / PAGE))));

  /** Cards of a dozen species still missing, so the last few in a region do turn up. */
  async function missing(): Promise<Card[]> {
    const left = SPECIES.map((_, i) => i + 1).filter((dex) => dex >= span!.from && dex <= span!.to && !found[dex]);
    if (!left.length) return anyPage();
    const some = shuffle(left).slice(0, 12).map((dex) => `nationalPokedexNumbers:${dex}`);
    const cards = shuffle(await ask(`supertype:pokemon (${some.join(' OR ')})`, PAGE * 2, () => 1));
    // Three of each, or the same few would keep coming back once found.
    return cards.filter((c, i) => cards.slice(0, i).filter((o) => o.dex === c.dex).length < 3);
  }

  /** Many pages hold a single set, so a few are mixed. Slow ones are not waited for, but join the pile when they come. */
  async function mixedPages(): Promise<Card[]> {
    const pages = [anyPage(), anyPage(), span ? missing() : anyPage()];
    const got: Card[][] = [];
    let waiting = true;
    const all = Promise.allSettled(pages.map((p) => p.then((cards) => (waiting ? void got.push(cards) : stock(cards)))));
    await Promise.any(pages);
    await Promise.race([all, wait(1500)]);
    waiting = false;
    return got.flat();
  }

  async function fromGitHub(): Promise<Card[]> {
    // Any sets will do. A region is only in sets from its games on, and spread thin over them, so it takes more.
    const picks = shuffle(region === undefined ? SETS : SETS.filter((s) => s.year >= DEBUT[region])).slice(0, span ? 9 : 5);
    const sets = await Promise.allSettled(
      picks.map(async ({ id, name, year }) =>
        ((await getJson(`${RAW}/${id}.json`)) as { supertype: string }[])
          .filter((c) => c.supertype === 'Pokémon')
          .map((c) => toCard(c, { name, year }))
          .filter((c) => c !== null)
          .filter(belongs)),
    );
    const cards = sets.flatMap((s) => (s.status === 'fulfilled' ? s.value : [])).filter((c) => !NO_PICTURE.has(c.id));
    if (!cards.length) throw new Error('No cards to be had.');
    return shuffle(cards);
  }

  /** Mixes new cards into the pile. */
  function stock(cards: Card[]) {
    const byId = new Map([...cards, ...pool].map((c) => [c.id, c]));
    const unused = [...byId.values()].filter((c) => !used.has(c.id));
    // Everything here has been played: let the cards come round again.
    if (span && unused.length < 12) used.clear();
    if (span) pool = spread(shuffle(unused.length < 12 ? [...byId.values()] : unused), 3).slice(0, RESERVE);
    else {
      // One card of each species, those not played lately first.
      const rest = new Set(recent);
      const mixed = spread(shuffle(unused), 1);
      pool = [...mixed.filter((c) => !rest.has(c.dex)), ...mixed.filter((c) => rest.has(c.dex))].slice(0, RESERVE);
    }
    if (span) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(pool));
    } catch {
      // Storage is full or blocked: play on without a reserve.
    }
  }

  function refill(): Promise<void> {
    refilling ??= mixedPages()
      .catch(fromGitHub)
      .then(stock)
      .finally(() => (refilling = null));
    return refilling;
  }

  async function prepare(): Promise<Question> {
    for (let attempt = 0; attempt < 12; attempt++) {
      const left = ready();
      if (left < 12) await refill();
      else if (left < LOW || hunting()) { sinceHunt = 0; refill().catch(() => {}); }
      const question = makeQuestion(pool, used, Math.random, span ? (c) => !found[c.dex] : undefined, resting(), shown);
      if (!question) {
        await refill();
        continue;
      }
      used.add(question.card.id);
      pool = pool.filter((c) => c.id !== question.card.id);
      try {
        await loadImage(question.card.image);
        remember(question.card.dex);
        const wrong = pool.filter((c) => question.choices.includes(c.name)).map((c) => c.dex);
        shown = [...shown, ...wrong].slice(-Math.min(NAMES_REST * 3, Math.floor(size * 0.4)));
        return question;
      } catch {
        // A card without a working picture is no use: take another.
      }
    }
    throw new Error('Could not load a card.');
  }

  /** Gets the following card and its picture ready, so it appears at once. */
  function warm(now: Found): Promise<unknown> {
    found = now;
    if (!upcoming) {
      upcoming = prepare();
      upcoming.catch(() => (upcoming = null));
    }
    return upcoming;
  }
  async function next(now: Found): Promise<Question> {
    void warm(now);
    const question = await upcoming!;
    upcoming = null;
    return question;
  }
  return { warm, next };
}

const setCards = new Map<string, Promise<Card[]>>();
async function fetchSet(id: string): Promise<Card[]> {
  const info = setById(id);
  const usable = (list: unknown[]) => list.map((c) => toCard(c, info)).filter((c) => c !== null && !NO_PICTURE.has(c.id)) as Card[];
  const byNumber = (a: Card, b: Card) => a.id.localeCompare(b.id, 'en', { numeric: true });
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await wait(250 * attempt);
    try {
      const page = async (n: number) => getJson(`${API}?${new URLSearchParams({ q: `supertype:pokemon set.id:${id}`, page: `${n}`, pageSize: '250', select: FIELDS })}`);
      const first = await page(1);
      const rest = first.totalCount > 250 ? (await page(2)).data : [];
      const cards = usable([...first.data, ...rest]);
      // A short answer would leave holes in the set: better ask again.
      if (cards.length >= (info?.cards ?? 1)) return cards.sort(byNumber);
    } catch {
      // Try again.
    }
  }
  const all = (await getJson(`${RAW}/${id}.json`)) as { supertype: string }[];
  return usable(all.filter((c) => c.supertype === 'Pokémon')).sort(byNumber);
}
/** Every card in a set, in printed order. */
export function cardsOf(id: string): Promise<Card[]> {
  if (!setCards.has(id)) {
    const cards = fetchSet(id);
    setCards.set(id, cards);
    cards.catch(() => setCards.delete(id));
  }
  return setCards.get(id)!;
}

/** A Sets run: only cards still missing from the set, until there are none left. */
function makeSetDeck(id: string) {
  const used = new Set<string>();
  let last = '';
  let upcoming: Promise<Question> | null = null;

  async function prepare(found: Found): Promise<Question> {
    const all = await cardsOf(id);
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
      const card = shuffle(left)[0];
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
  function warm(found: Found): Promise<unknown> {
    if (!upcoming) {
      upcoming = prepare(found);
      upcoming.catch(() => (upcoming = null));
    }
    return upcoming;
  }
  async function next(found: Found): Promise<Question> {
    void warm(found);
    let question = await upcoming!;
    // It was picked before the last answer, which may have found that very card.
    const have = foundBySet(found).get(id);
    if (have?.has(question.card.id)) question = await prepare(found);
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

const decks = new Map<string, { warm: (found: Found) => Promise<unknown>; next: (found: Found) => Promise<Question> }>();
function deck({ region, set }: Partial<Run>) {
  const key = set !== undefined ? `set ${set}` : region !== undefined ? `region ${region}` : 'classic';
  if (!decks.has(key)) decks.set(key, set !== undefined ? makeSetDeck(set) : makeDeck(region));
  return decks.get(key)!;
}

/** Gets the card after the one in play ready. */
export const warmUp = (run: Partial<Run> = {}, found: Found = {}): Promise<unknown> =>
  (run.day ? dailyCard(run.day, run.marks!.length + 1) : deck(run).warm(found));
export const nextQuestion = (run: Partial<Run>, found: Found): Promise<Question> =>
  (run.day ? dailyCard(run.day, run.marks!.length) : deck(run).next(found));
