/**
 * What playing earns: experience, levels, and packs with things to wear. Packs are only ever
 * earned, never sold, and nothing in them changes the score or fills the Pokédex.
 */
export type Tier = 1 | 2 | 3;
export type Fx = 'sheen' | 'sunset' | 'frost' | 'blossom' | 'storm' | 'midnight' | 'aurora' | 'magma' | 'galaxy' | 'prism' | 'gold' | 'master';
export interface Item {
  id: string;
  kind: 'avatar' | 'skin' | 'frame';
  name: string;
  tier: Tier;
  /** An avatar's picture, or the color of a skin or frame. */
  look: string;
  /** Not in packs: how to get it. */
  only?: string;
  /** A moving effect on a Pokédex color, drawn by ui/Fx.tsx and styles.css. */
  fx?: Fx;
}

const item = (kind: Item['kind'], id: string, name: string, tier: Tier, look: string, only?: string): Item => ({ id: `${kind}:${id}`, kind, name, tier, look, ...(only && { only }) });

const shiny = (id: Fx, name: string, tier: Tier, look: string, only?: string) => ({ ...item('skin', id, name, tier, look, only), fx: id });

/** Colors for the Pokédex. White text sits on them, so none may be light. The rarer ones move. */
const SKINS: Item[] = [
  item('skin', 'ocean', 'Ocean', 1, '#1c4f96'), item('skin', 'forest', 'Forest', 1, '#24703d'), item('skin', 'teal', 'Lagoon', 1, '#12706b'), item('skin', 'graphite', 'Graphite', 1, '#4a5059'),
  { ...item('skin', 'rose', 'Rose', 1, '#b8326f'), fx: 'sheen' }, { ...item('skin', 'violet', 'Violet', 1, '#6a3fb0'), fx: 'sheen' },
  shiny('sunset', 'Sunset', 2, '#a8431a'), shiny('frost', 'Frost', 2, '#2a5f8f'), shiny('blossom', 'Blossom', 2, '#a23a68'), shiny('storm', 'Storm', 2, '#39424f'), shiny('midnight', 'Midnight', 2, '#232a4d'),
  shiny('aurora', 'Aurora', 3, '#11504f'), shiny('magma', 'Magma', 3, '#551212'), shiny('galaxy', 'Galaxy', 3, '#38206b'), shiny('prism', 'Prism', 3, '#6b2a6b'), shiny('gold', 'Solid Gold', 3, '#84600a'),
  shiny('master', 'Master', 3, '#4d1f7a', '30 Dailies in a row'),
];
const FRAMES = [
  item('frame', 'leaf', 'Leaf', 1, '#4cc764'), item('frame', 'wave', 'Wave', 1, '#36a3ff'), item('frame', 'spark', 'Spark', 1, '#ffe04a'), item('frame', 'flame', 'Flame', 1, '#ff7a2b'),
  item('frame', 'psychic', 'Psychic', 2, '#c77dff'), item('frame', 'silver', 'Silver', 2, '#dfe7ec'), item('frame', 'gold', 'Gold', 3, '#ffcb1f'),
  item('frame', 'ember', 'Ember', 3, '#ff4d2e', '7 Dailies in a row'),
];
const AVATAR_CARDS = `
Pikachu|pgo/28 Eevee|sm115/48 Gengar|swsh11/66|3 Mew|cel25/11|3 Snorlax|swsh4/131|2 Charmander|svp/44 Squirtle|swshp/SWSH233 Bulbasaur|smp/SM198
Jigglypuff|bw4/78 Dragonite|swsh12/131|2 Gyarados|swsh2/40|2 Lapras|xy1/35 Vaporeon|ex10/19 Jolteon|xy7/26 Flareon|ex2/5 Espeon|col1/4|2
Umbreon|bw9/64|3 Leafeon|dp5/7 Glaceon|dp5/5 Sylveon|pgo/35|2 Arcanine|sm10/22 Ninetales|xy12/15 Alakazam|dp2/2 Machamp|swsh35/26 Haunter|me2/55
Cubone|sv9/76 Psyduck|smp/SM199 Meowth|bwp/BW35 Lugia|sm9/131|3 Ho-Oh|dp3/10|3 Celebi|sm11/4|2 Tyranitar|swsh3/88|2 Togepi|ex7/50 Scizor|sm8/126
Suicune|xy9/30|2 Entei|swsh12pt5/21|2 Raikou|sm35/32|2 Rayquaza|bw11/93|3 Kyogre|sm7/46|2 Groudon|ex9/5|2 Gardevoir|swsh6/61|2 Absol|swsh10/97
Blaziken|sm75/6 Metagross|hgss2/4|2 Jirachi|xy6/42|2 Lucario|swsh9/79|2 Garchomp|sm6/62|2 Darkrai|sm3/87|3 Luxray|swsh5/48 Zoroark|swsh7/103|2
Reshiram|bw1/26|2 Zekrom|swsh4/60|2 Greninja|sm10/117|3 Mimikyu|sm2/58|2 Rowlet|swshp/SWSH220 Litten|smp/SM02 Dragapult|swsh8/130|2
Corviknight|swsh3/156 Toxtricity|swsh8/107 Wooloo|swshp/SWSH011 Sprigatito|svp/1 Fuecoco|svp/2 Ditto|bw7/108 Houndoom|bw10/56
`;
const AVATARS = AVATAR_CARDS.trim().split(/\s+/).map((entry) => {
  const [name, card, tier] = entry.split('|');
  return item('avatar', card, name, (Number(tier) || 1) as Tier, `https://images.pokemontcg.io/${card}.png`);
});

export const ITEMS: Item[] = [...SKINS, ...FRAMES, ...AVATARS];
const byId = new Map(ITEMS.map((i) => [i.id, i]));
export const itemById = (id: string | undefined) => (id ? byId.get(id) : undefined);

/* ---------- Levels ---------- */
export const XP = { first: 10, second: 6, miss: 2, fresh: 5, daily: 50, duplicate: 20 };
/** Experience from one level to the next: five cards at first, more every level. */
export const costOf = (level: number) => Math.min(500, 50 + 25 * (level - 1));
export function levelOf(xp: number) {
  let level = 1, into = xp;
  while (into >= costOf(level)) into -= costOf(level++);
  return { level, into, need: costOf(level) };
}

export interface Packs { earned: number; opened: number }
/** The parts of a save that hold rewards. */
export interface Rewards { xp: number; packs: Packs; items: string[]; skin?: string; frame?: string }
export const packsLeft = ({ packs }: Pick<Rewards, 'packs'>) => Math.max(0, packs.earned - packs.opened);

/** Every new level comes with a pack. */
export function addXp<T extends Rewards>(save: T, xp: number): T {
  const up = levelOf(save.xp + xp).level - levelOf(save.xp).level;
  return { ...save, xp: save.xp + xp, packs: { ...save.packs, earned: save.packs.earned + up } };
}

/* ---------- Dailies in a row ---------- */
export function dailyReward(streak: number): { packs: number; item?: string } {
  return {
    packs: 1 + (streak === 3 ? 1 : 0) + (streak % 7 === 0 ? 2 : 0) + (streak === 30 ? 3 : 0),
    ...(streak === 7 && { item: 'frame:ember' }), ...(streak === 30 && { item: 'skin:master' }),
  };
}
/** The next day that pays more than the usual pack. */
export function nextBigDay(streak: number) {
  let day = streak + 1;
  while (dailyReward(day).packs === 1) day++;
  return { day, ...dailyReward(day) };
}

/* ---------- Packs ---------- */
export const PACK_SIZE = 3;
const CHANCE: Record<Tier, number> = { 1: 0.68, 2: 0.25, 3: 0.07 };

/** Picks what is in a pack. The first is always something new, for as long as there is anything new. */
export function drawPack(owned: string[], rng = Math.random): string[] {
  const inPacks = ITEMS.filter((i) => !i.only);
  const got: string[] = [];
  for (let slot = 0; slot < PACK_SIZE; slot++) {
    const roll = rng();
    const tier: Tier = roll < CHANCE[3] ? 3 : roll < CHANCE[3] + CHANCE[2] ? 2 : 1;
    // There are far more avatars, so what kind it is gets decided first.
    const pick = rng();
    const kind: Item['kind'] = pick < 0.6 ? 'avatar' : pick < 0.8 ? 'skin' : 'frame';
    const left = inPacks.filter((i) => !got.includes(i.id));
    const fresh = left.filter((i) => !owned.includes(i.id));
    const from = slot === 0 && fresh.length ? fresh : left;
    const pool = [from.filter((i) => i.tier === tier && i.kind === kind), from.filter((i) => i.tier === tier), from].find((l) => l.length)!;
    got.push(pool[Math.floor(rng() * pool.length)].id);
  }
  return got;
}

/** Puts what was in a pack with the rest. Doubles turn into experience. */
export function openPack<T extends Rewards>(save: T, got: string[]): T {
  if (!packsLeft(save) || got.length !== PACK_SIZE || !got.every((id) => byId.has(id))) return save;
  const fresh = got.filter((id) => !save.items.includes(id));
  return addXp({ ...save, packs: { ...save.packs, opened: save.packs.opened + 1 }, items: [...save.items, ...fresh] }, (got.length - fresh.length) * XP.duplicate);
}

/** Cards named before levels existed still count, with a few packs to start with. */
export function welcome(correct: number): Pick<Rewards, 'xp' | 'packs'> {
  const xp = correct * XP.first;
  return { xp, packs: { earned: Math.min(5, levelOf(xp).level - 1), opened: 0 } };
}
