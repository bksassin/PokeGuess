import { expect, it } from 'vitest';
import { REGIONS, SPECIES } from './dex';
import { NO_PICTURE, SETS } from './sets';
import { unpack, type Index, type Row } from './stored';

const files = import.meta.glob('../../public/cards/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const read = (name: string) => JSON.parse(files[`../../public/cards/${name}.json`]);
const index: Index = read('index');

it('has every card of every set, the same in the list as in the set\'s own file', () => {
  expect(Object.keys(index).sort()).toEqual(SETS.map((s) => s.id).sort());
  for (const { id, cards } of SETS) {
    const rows: Row[] = read(id);
    expect(rows.length, id).toBe(cards);
    expect(index[id]).toEqual(rows.map((r) => [r[0].slice(id.length + 1), r[1], r[2], r[3]]));
    expect(rows.some((r) => NO_PICTURE.has(r[0]))).toBe(false);
  }
});

it('has every Pokémon', () => {
  const species = new Set(Object.values(index).flat().map((c) => c[2]));
  expect(species.size).toBe(SPECIES.length);
  expect(REGIONS.at(-1)!.to).toBe(SPECIES.length);
});

it('unpacks a card', () => {
  const row = (read('base1') as Row[]).find((r) => r[0] === 'base1-4')!;
  expect(unpack(row)).toMatchObject({ name: 'Charizard', dex: 6, types: ['Fire'], set: 'Base', year: '1999', image: 'https://images.pokemontcg.io/base1/4.png', imageLarge: 'https://images.pokemontcg.io/base1/4_hires.png' });
});
