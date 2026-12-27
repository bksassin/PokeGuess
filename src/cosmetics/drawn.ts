/** The drawn cosmetics the game has, loaded only once one is in sight. The names and rarities are in game/rewards.ts. */
import { COTTON_FRAMES, COTTON_SKINS } from './cotton';
import type { Case, Point } from './kit';
import { TYPE_SKINS } from './types';

export { calm, drawFace, drawFrame, drawTrim } from './kit';
export { once, play } from './stage';

export const SKINS = new Map([...TYPE_SKINS, ...COTTON_SKINS].map((s) => [`skin:${s.id}`, s]));
export const FRAMES = new Map(COTTON_FRAMES.map((f) => [`frame:${f.id}`, f]));

/** A part of the Pokédex to draw on, from the outline the game cuts it to. */
export function caseOf(d: string, w: number, h: number, low: number, p: Case['p'], shut: boolean): Case {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', d);
  const len = path.getTotalLength(), n = Math.max(24, Math.round(len / 5));
  const line = Array.from({ length: n }, (_, i): Point => { const q = path.getPointAtLength((i / n) * len); return [q.x, q.y]; });
  let turn = 0; line.forEach((a, i) => { const b = line[(i + 1) % n]; turn += a[0] * b[1] - b[0] * a[1]; });
  return { w, h, low, s: (low / 56) * (p === 'in' ? 0.85 : 1), p, shut, line: turn < 0 ? line.reverse() : line, len };
}
