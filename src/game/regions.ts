import { countFound, REGIONS } from './dex';
import type { Save } from './rules';

/** Packs for finding half and all of a region's Pokémon. */
export const REGION_PACKS = { half: 1, all: 3 };
export interface RegionPrize { /** Kept with the save once it was handed over. */ id: string; region: number; what: 'half' | 'all'; /** Pokémon needed for it, and found so far. */ need: number; got: number; packs: number }

/** The prizes of a region that weren't handed over yet, the nearest first. */
export function regionPrizes({ found, won }: Pick<Save, 'found' | 'won'>, region: number): RegionPrize[] {
  const { from, to } = REGIONS[region], all = to - from + 1, got = countFound(found, from, to);
  return (['half', 'all'] as const)
    .map((what) => ({ id: `region:${region}:${what}`, region, what, need: what === 'all' ? all : Math.ceil(all / 2), got, packs: REGION_PACKS[what] }))
    .filter((p) => !won.includes(p.id));
}
const every = (save: Pick<Save, 'found' | 'won'>) => REGIONS.flatMap((_, i) => regionPrizes(save, i));
/** A prize that was earned, whatever way the Pokémon got here, but not handed over yet. */
export const duePrize = (save: Pick<Save, 'found' | 'won'>) => every(save).find((p) => p.got >= p.need) ?? null;
/** The prize with the fewest Pokémon still to find. */
export const nearestPrize = (save: Pick<Save, 'found' | 'won'>) => every(save).filter((p) => p.got < p.need).sort((a, b) => a.need - a.got - (b.need - b.got))[0] ?? null;

export function takeRegionPrize(save: Save): Save {
  const due = duePrize(save);
  return due ? { ...save, won: [...save.won, due.id], packs: { ...save.packs, earned: save.packs.earned + due.packs } } : save;
}
