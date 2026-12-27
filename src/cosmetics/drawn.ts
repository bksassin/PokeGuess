/** Draws cosmetics in the game, loaded only once one is in sight. Their names and rarities are in game/rewards.ts. */
import { GROUPS } from './groups';
import type { Case, Frame, Point, Skin } from './kit';

export { calm, drawFace, drawFrame, drawTrim } from './kit';
export { fit, once, play, still } from './stage';
export { compose } from './glide';

/** What has arrived so far. */
export const SKINS = new Map<string, Skin>();
export const FRAMES = new Map<string, Frame>();
export async function fetchArt(id: string) {
  const g = await GROUPS.find(({ ids }) => ids.includes(id))?.load();
  g?.skins?.forEach((s) => SKINS.set(`skin:${s.id}`, s));
  g?.frames?.forEach((f) => FRAMES.set(`frame:${f.id}`, f));
}

/** Samples are drawn one per picture, so a page full of them doesn't hold up the game. */
const line: (() => void)[] = [];
export function queue(draw: () => void): () => void {
  if (line.push(draw) === 1) requestAnimationFrame(function step() { line[0]?.(); line.shift(); if (line.length) requestAnimationFrame(step); });
  return () => { const at = line.indexOf(draw); if (at >= 0) line[at] = () => {}; };
}

/** A part of the Pokédex to draw on, from the outline the game cuts it to. */
export function caseOf(d: string, w: number, h: number, low: number, p: Case['p'], shut: boolean): Case {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', d);
  const len = path.getTotalLength(), n = Math.max(24, Math.round(len / 5));
  const line = Array.from({ length: n }, (_, i): Point => { const q = path.getPointAtLength((i / n) * len); return [q.x, q.y]; });
  let turn = 0; line.forEach((a, i) => { const b = line[(i + 1) % n]; turn += a[0] * b[1] - b[0] * a[1]; });
  return { w, h, low, s: (low / 56) * (p === 'in' ? 0.85 : 1), p, shut, line: turn < 0 ? line.reverse() : line, len };
}
