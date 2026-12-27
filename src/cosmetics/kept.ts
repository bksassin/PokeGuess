/** The earlier very rare Pokédex colors that needed no redrawing. Their scenes are in wraps.ts and repeat after a while. */
import type { Skin } from './kit';
import { WRAPS } from './wraps';
/** Case color and the light of the reveal. */
const HUES: Record<string, [string, string]> = { vines: ['#0d4526', '#8fe05a'], ice: ['#1f4a70', '#c8efff'], gears: ['#3a2210', '#ffd98a'], fairy: ['#8e2f74', '#ffa8dc'], slime: ['#33560c', '#c8ff5a'], gold: ['#6e4604', '#ffd95a'] };
export const KEPT_SKINS: Skin[] = WRAPS.filter((w) => w.id in HUES).map((w) => ({
  id: w.id, name: w.id === 'gold' ? 'Solid Gold' : w.name, tier: 3, red: HUES[w.id][0], tint: HUES[w.id][1], plate: '#e6eaeb',
  face: (c, k, m) => w.back(c, (m.s / w.time) % 1, k), trim: (c, k, m) => w.over(c, (m.s / w.time) % 1, k),
}));
