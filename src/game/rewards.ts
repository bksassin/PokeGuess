/**
 * What playing earns: experience, levels, and packs with things to wear. Packs are only ever
 * earned, never sold, and nothing in them changes the score or fills the Pokédex.
 */
export type Tier = 1 | 2 | 3;
export type Fx = 'toxic' | 'coral' | 'candy' | 'neon' | 'holo' | 'sunset' | 'frost' | 'blossom' | 'storm' | 'midnight' | 'aurora' | 'magma' | 'prism' | 'master';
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
  /** Drawn by src/cosmetics, on a canvas. */
  drawn?: true;
  /** The rim of the screen on a drawn Pokédex color. */
  plate?: string;
}

const item = (kind: Item['kind'], id: string, name: string, tier: Tier, look: string, only?: string): Item => ({ id: `${kind}:${id}`, kind, name, tier, look, ...(only && { only }) });

const shiny = (id: Fx, name: string, tier: Tier, look: string, only?: string) => ({ ...item('skin', id, name, tier, look, only), fx: id });

const drawn = (id: string, name: string, tier: Tier, look: string, plate = '#e6eaeb'): Item => ({ ...item('skin', id, name, tier, look), drawn: true, plate });

/** Colors for the Pokédex. White text sits on them, so none may be light. The common ones are plain, so the moving ones stay special. */
const SKINS: Item[] = [
  item('skin', 'ocean', 'Ocean', 1, '#1c4f96'), item('skin', 'forest', 'Forest', 1, '#24703d'), item('skin', 'teal', 'Lagoon', 1, '#12706b'), item('skin', 'graphite', 'Graphite', 1, '#4a5059'), item('skin', 'rose', 'Rose', 1, '#b8326f'), item('skin', 'violet', 'Violet', 1, '#6a3fb0'),
  shiny('sunset', 'Sunset', 2, '#a8431a'), shiny('frost', 'Frost', 2, '#2a5f8f'), shiny('blossom', 'Blossom', 2, '#a23a68'), shiny('storm', 'Storm', 2, '#39424f'), shiny('midnight', 'Midnight', 2, '#232a4d'),
  shiny('toxic', 'Toxic', 2, '#43205f'), shiny('coral', 'Coral Reef', 2, '#0f5c80'), shiny('candy', 'Cotton Candy', 2, '#8a3f8f'),
  drawn('ruby', 'Ruby', 2, '#6a0a1e', '#e9c98c'), drawn('sapphire', 'Sapphire', 2, '#12266e', '#dfe7f2'), drawn('emerald', 'Emerald', 2, '#0b4a2e', '#e9c98c'), drawn('amethyst', 'Amethyst', 2, '#3c1674', '#e3daf2'), drawn('topaz', 'Topaz', 2, '#6e3f06', '#f0d9a8'), drawn('rosegold', 'Rose Gold', 2, '#7d4248', '#f0cdbf'), drawn('bronze', 'Bronze', 2, '#4e2e14', '#c89a62'), drawn('titanium', 'Titanium', 2, '#3a434c', '#b9c4cd'), drawn('turquoise', 'Turquoise', 2, '#0c5a5e', '#d8c49a'), drawn('obsidian', 'Obsidian', 2, '#15141b', '#55525f'),
  drawn('balls', 'Poké Balls', 2, '#8e1a27', '#f2f4f5'), drawn('camo', 'Camo', 2, '#3b4826', '#8e9169'), drawn('tiger', 'Tiger Stripes', 2, '#7a3a08', '#3a2618'), drawn('leopard', 'Leopard', 2, '#6b4214', '#e6c583'), drawn('scales', 'Dragon Scales', 2, '#0a4f48', '#e0b85a'), drawn('checkers', 'Checkers', 2, '#22262c', '#d4342f'), drawn('dots', 'Polka Dots', 2, '#8c2257', '#fff3f8'), drawn('retro', 'Retro Stripes', 2, '#173f52', '#f2e3c0'), drawn('carbon', 'Carbon Fiber', 2, '#1a1d22', '#49525c'), drawn('marble', 'Marble', 2, '#4a5560', '#d9b55c'),
  shiny('aurora', 'Aurora', 3, '#11504f'), shiny('magma', 'Magma', 3, '#551212'), drawn('galaxy', 'Galaxy', 3, '#23125a'), shiny('prism', 'Prism', 3, '#6b2a6b'), drawn('gold', 'Solid Gold', 3, '#6e4604'),
  shiny('neon', 'Neon', 3, '#1a1033'), drawn('shadow', 'Shadow', 3, '#2a1548'), drawn('thunder', 'Thunder', 3, '#1c2360'), shiny('holo', 'Hologram', 3, '#4b5f86'),
  drawn('vines', 'Vines', 3, '#0d4526'), drawn('blaze', 'Blaze', 3, '#5a1506'), drawn('splash', 'Splash', 3, '#0a3c74'), drawn('ice', 'Ice Spikes', 3, '#1f4a70'), drawn('dragon', 'Dragon', 3, '#0b4744'), drawn('mind', 'Mind Power', 3, '#4a1580'), drawn('boulder', 'Boulder', 3, '#4a3020'), drawn('gears', 'Gears', 3, '#3a2210'), drawn('fairy', 'Fairy Garden', 3, '#8e2f74'), drawn('slime', 'Toxic Slime', 3, '#33560c'), drawn('wings', 'Angel Wings', 3, '#35659a'), drawn('crystal', 'Rainbow Crystal', 3, '#3a2a6e'),
  drawn('hive', 'Honeycomb', 3, '#4a2c08', '#ffd76a'), drawn('dunes', 'Sandstorm', 3, '#6a3a1c', '#f4d49a'), drawn('dojo', 'Dojo', 3, '#5a1414', '#f0dcc0'), drawn('quilt', 'Patchwork', 3, '#5c4030', '#fff1dc'), drawn('eclipse', 'Eclipse', 3, '#12131f', '#9fb0e8'), drawn('cotton', 'Candy Cloud', 3, '#8e4a86', '#fff0fa'),
  shiny('master', 'Master', 3, '#4d1f7a', '30 Dailies in a row'),
];
const ringed = (id: string, name: string, tier: Tier, look: string, only?: string): Item => ({ ...item('frame', id, name, tier, look, only), drawn: true });
/** Frames: the common ones plain, the others drawn. Their colors around caught cards are in styles.css, by id; firestore.rules lists the ids too. */
const FRAMES: Item[] = [
  item('frame', 'leaf', 'Leaf', 1, '#4cc764'), item('frame', 'wave', 'Wave', 1, '#36a3ff'), item('frame', 'spark', 'Spark', 1, '#ffe04a'), item('frame', 'flame', 'Flame', 1, '#ff7a2b'),
  ringed('psychic', 'Psychic', 2, '#c77dff'), ringed('silver', 'Silver', 2, '#dfe7ec'), ringed('frost', 'Frost', 2, '#8fe3ff'), ringed('toxic', 'Toxic', 2, '#a6e22e'), ringed('candy', 'Candy', 2, '#ff8ac6'),
  ringed('tide', 'Tide', 2, '#4ab8f0'), ringed('dusk', 'Dusk', 2, '#ff9a4a'), ringed('jade', 'Jade', 2, '#3fcf94'), ringed('garnet', 'Garnet', 2, '#e0304f'), ringed('bronze', 'Bronze', 2, '#d08a48'),
  ringed('gold', 'Gold', 3, '#ffcb1f'), ringed('prism', 'Prism', 3, '#ff6ad5'), ringed('galaxy', 'Galaxy', 3, '#8a5bff'), ringed('aurora', 'Aurora', 3, '#3dffb0'), ringed('thunder', 'Thunder', 3, '#ffe94a'), ringed('shadow', 'Shadow', 3, '#a01fff'), ringed('cotton', 'Cotton Candy', 3, '#ff9ccf'),
  ringed('vines', 'Vines', 3, '#6fd04a'), ringed('blaze', 'Blaze', 3, '#ff7a1f'), ringed('splash', 'Splash', 3, '#3fb4ff'), ringed('icicle', 'Ice Spikes', 3, '#a8e4ff'), ringed('dragon', 'Dragon', 3, '#2fc8a0'), ringed('mind', 'Mind Power', 3, '#d65cff'),
  ringed('boulder', 'Boulder', 3, '#c08a58'), ringed('gears', 'Gears', 3, '#e0a850'), ringed('fairy', 'Fairy Garden', 3, '#ff9ad8'), ringed('slime', 'Toxic Slime', 3, '#a8f030'), ringed('wings', 'Angel Wings', 3, '#d8ecff'),
  ringed('ember', 'Ember', 3, '#ff4d2e', '7 Dailies in a row'),
];
/** Very rare cards only: name, id, card and tier. The ids are what saves remember, so they stay when a card changes. */
const AVATAR_CARDS = `
Pikachu|pgo/28|me2pt5-276 Eevee|sm115/48|me6-114 Gengar|swsh11/66|me55-154|3 Mew|cel25/11|sv4pt5/232|3 Snorlax|swsh4/131|swsh11tg/TG10|2
Charmander|svp/44|dp7/101 Squirtle|swshp/SWSH233|sv3pt5/170 Bulbasaur|smp/SM198|sv7/143 Jigglypuff|bw4/78|sv4pt5/198 Dragonite|swsh12/131|me2pt5-290|2
Gyarados|swsh2/40|ex13/102|2 Lapras|xy1/35|sv10/194 Vaporeon|ex10/19|ex16/102 Jolteon|xy7/26|ex16/101 Flareon|ex2/5|ex16/100 Espeon|col1/4|swsh7/179|2
Umbreon|bw9/64|swsh7/188|3 Leafeon|dp5/7|swsh7/166 Glaceon|dp5/5|swsh7/174 Sylveon|pgo/35|me55-153|2 Arcanine|sm10/22|swsh11tg/TG08
Ninetales|xy12/15|sv3pt5/186 Alakazam|dp2/2|ex14/99 Machamp|swsh35/26|swsh10/171 Charizard|me2/55|me2/125|3 Mewtwo|sv9/76|me55-151|3
Psyduck|smp/SM199|me2pt5-226 Meowth|bwp/BW35|me3-121 Lugia|sm9/131|me55c-149|3 Ho-Oh|dp3/10|sv10/230|3 Celebi|sm11/4|ex14/100|2
Tyranitar|swsh3/88|sv2/222|2 Togekiss|ex7/50|swsh4/178 Scizor|sm8/126|swsh3/183 Suicune|xy9/30|ex10/115|2 Entei|swsh12pt5/21|ex10/113|2
Raikou|sm35/32|ex10/114|2 Rayquaza|bw11/93|ex8/107|3 Kyogre|sm7/46|ex11/112|2 Groudon|ex9/5|ex11/111|2 Gardevoir|swsh6/61|sv4pt5/233|2
Absol|swsh10/97|me1/180 Blaziken|sm75/6|sv10/192 Metagross|hgss2/4|me2pt5-289|2 Jirachi|xy6/42|sm35/42|2 Lucario|swsh9/79|me1/160|2
Garchomp|sm6/62|bw9/120|2 Darkrai|sm3/87|me5-101|3 Luxray|swsh5/48|swsh10/168 Zoroark|swsh7/103|sv9/185|2 Reshiram|bw1/26|rsv10pt5/166|2
Zekrom|swsh4/60|zsv10pt5/166|2 Greninja|sm10/117|me55-148|3 Mimikyu|sm2/58|me2pt5-238|2 Rowlet|swshp/SWSH220|me3-90 Blastoise|smp/SM02|sv3pt5/200|3
Dragapult|swsh8/130|swsh2/183|2 Corviknight|swsh3/156|swsh5/156 Toxtricity|swsh8/107|me55-134 Wooloo|swshp/SWSH011|swsh45sv/SV103
Sprigatito|svp/1|me6-105 Fuecoco|svp/2|me55-147 Ditto|bw7/108|det1/17 Houndoom|bw10/56|swsh5/179
`;
const AVATARS = AVATAR_CARDS.trim().split(/\s+/).map((entry) => {
  const [name, id, card, tier] = entry.split('|');
  const look = card.includes('/') ? `https://images.pokemontcg.io/${card}.png` : `https://images.scrydex.com/pokemon/${card}/small`;
  return item('avatar', id, name, (Number(tier) || 1) as Tier, look);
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
/** The first new level comes with a pack, so there is one early on. After that every third one does. */
const hasPack = (level: number) => level % 3 === 2;
const packsBy = (level: number) => Math.floor((level + 1) / 3);
/** Whether going from one level to another passed one with a pack. */
export const packsBetween = (from: number, to: number) => packsBy(to) - packsBy(from);
/** The next level with a pack, and the experience still needed for it. */
export function nextPack(xp: number) {
  let { level, into, need } = levelOf(xp), left = need - into;
  while (!hasPack(++level)) left += costOf(level);
  return { level, left };
}

export interface Packs { earned: number; opened: number }
/** The parts of a save that hold rewards. */
export interface Rewards { xp: number; packs: Packs; items: string[]; /** Events whose prizes have arrived. */ won: string[]; skin?: string; frame?: string }
export const packsLeft = ({ packs }: Pick<Rewards, 'packs'>) => Math.max(0, packs.earned - packs.opened);

/** Adds experience, and the packs of any level reached with it. */
export function addXp<T extends Rewards>(save: T, xp: number): T {
  const up = packsBetween(levelOf(save.xp).level, levelOf(save.xp + xp).level);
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

/** Hands over what was won in an event, once. Something already owned becomes a pack instead. */
export function receive<T extends Rewards>(save: T, event: string, ids: string[]): T {
  if (save.won.includes(event)) return save;
  const known = ids.filter((id) => byId.has(id)), fresh = known.filter((id) => !save.items.includes(id));
  return { ...save, won: [...save.won, event], items: [...save.items, ...fresh], packs: { ...save.packs, earned: save.packs.earned + known.length - fresh.length } };
}

/** Cards named before levels existed still count, with a few packs to start with. */
export function welcome(correct: number): Pick<Rewards, 'xp' | 'packs'> {
  const xp = correct * XP.first;
  return { xp, packs: { earned: Math.min(5, packsBy(levelOf(xp).level)), opened: 0 } };
}
