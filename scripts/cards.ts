/**
 * Refreshes the cards kept with the game: `npm run cards`, then build and publish.
 * New card sets come out every month or two. They must be listed in src/game/sets.ts first;
 * this script prints the line to add for each one that has all its pictures.
 */
import fs from 'node:fs';
import { NO_PICTURE, setById } from '../src/game/sets';
import { largePicture, usualPicture, type Index, type Row } from '../src/game/stored';

const SOURCE = 'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master';
const FOLDER = 'public/cards';
const STAGES = ['Basic', 'Stage 1', 'Stage 2', 'VMAX', 'VSTAR', 'MEGA', 'BREAK', 'LEVEL-UP', 'Restored', 'Baby'];

async function getJson(url: string): Promise<any> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`${res.status} for ${url}`);
      return await res.json();
    } catch (e) {
      if (attempt === 5) throw e;
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
}

async function each<T>(list: T[], work: (item: T) => Promise<void>) {
  const left = [...list];
  await Promise.all(Array.from({ length: 10 }, async () => { while (left.length) await work(left.shift()!); }));
}

/** Where a picture is missing, the back of a card comes in this exact size. */
async function hasPicture(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    const png = Buffer.from(await res.arrayBuffer());
    return res.ok && !(png.readUInt32BE(16) === 640 && png.readUInt32BE(20) === 892);
  } catch {
    return false;
  }
}

function toRow(raw: any): Row | null {
  const dex = raw.nationalPokedexNumbers?.[0];
  if (raw.supertype !== 'Pokémon' || !raw.name || !dex || !raw.types?.length || !raw.images?.small || NO_PICTURE.has(raw.id)) return null;
  const stage = raw.subtypes?.find((s: string) => STAGES.includes(s)) ?? raw.subtypes?.[0] ?? 'Basic';
  const { small, large } = raw.images;
  if (large && large !== largePicture(small)) console.log('Unusual large picture:', raw.id, large);
  const row: Row = [raw.id, raw.name, dex, raw.types.join('/'), stage, raw.hp ?? '–', raw.rarity ?? '', raw.artist ?? '', raw.flavorText ?? ''];
  return small === usualPicture(raw.id) ? row : [...row, small] as Row;
}

const sets: any[] = await getJson(`${SOURCE}/sets/en.json`);
const files = new Map<string, Row[]>();
await each(sets, async ({ id }) => {
  const rows = ((await getJson(`${SOURCE}/cards/en/${id}.json`)) as any[]).map(toRow).filter((r) => r !== null);
  files.set(id, rows.sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true })));
});

const index: Index = {};
fs.mkdirSync(FOLDER, { recursive: true });
let total = 0, stop = false;
for (const { id, name, series, releaseDate } of sets) {
  const rows = files.get(id)!, known = setById(id);
  if (!rows.length) continue;
  if (!known) {
    let without = 0;
    await each(rows, async (r) => { if (!(await hasPicture(r[9] ?? usualPicture(r[0])))) without++; });
    console.log(without ? `Left out: ${name} (${id}), ${without} of ${rows.length} cards have no picture.`
      : `New set! Add to src/game/sets.ts and run this again:\n  ${JSON.stringify([id, name, series, releaseDate.slice(0, 4), rows.length])},`);
    continue;
  }
  if (known.cards !== rows.length) { console.log(`${name} (${id}) has ${rows.length} cards, but src/game/sets.ts says ${known.cards}.`); stop = true; }
  index[id] = rows.map((r) => [r[0].slice(id.length + 1), r[1], r[2], r[3]]);
  fs.writeFileSync(`${FOLDER}/${id}.json`, JSON.stringify(rows));
  total += rows.length;
}
fs.writeFileSync(`${FOLDER}/index.json`, JSON.stringify(index));
console.log(`${total} cards from ${Object.keys(index).length} sets.`);
if (stop) process.exitCode = 1;
