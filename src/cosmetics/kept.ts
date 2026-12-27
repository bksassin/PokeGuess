/** The earlier very rare Pokédex colors and frames that needed no redrawing. Their scenes are in wraps.ts and illustrated.ts and repeat after a while. */
import { FRAMES } from './illustrated';
import type { Frame, Skin } from './kit';
import { WRAPS } from './wraps';
/** Case color and the light of the reveal. */
const HUES: Record<string, [string, string]> = { vines: ['#0d4526', '#8fe05a'], ice: ['#1f4a70', '#c8efff'], gears: ['#3a2210', '#ffd98a'], fairy: ['#8e2f74', '#ffa8dc'], slime: ['#33560c', '#c8ff5a'], gold: ['#6e4604', '#ffd95a'] };
export const KEPT_SKINS: Skin[] = WRAPS.filter((w) => w.id in HUES).map((w) => ({
  id: w.id, name: w.id === 'gold' ? 'Solid Gold' : w.name, tier: 3, red: HUES[w.id][0], tint: HUES[w.id][1], plate: '#e6eaeb',
  face: (c, k, m) => w.back(c, (m.s / w.time) % 1, k), trim: (c, k, m) => w.over(c, (m.s / w.time) % 1, k),
}));
const TINTS: Record<string, string> = { vines: '#8fe05a', icicle: '#c8efff', gears: '#ffd98a', fairy: '#ffa8dc', slime: '#c8ff5a', aurora: '#6affc8', gold: '#ffd95a', ember: '#ff7a2a' };
export const KEPT_FRAMES: Frame[] = FRAMES.filter((f) => f.id in TINTS).map((f) => ({
  id: f.id, name: f.id === 'gold' ? 'Gold' : f.name, tier: 3, tint: TINTS[f.id], draw: (c, m) => f.draw(c, (m.s / f.time) % 1),
}));
