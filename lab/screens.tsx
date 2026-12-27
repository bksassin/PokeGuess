/** The game's own screens, with a skin drawn on them by the renderer the game will use. */
import { useEffect, useRef } from 'react';
import { TAU, drawFace, drawTrim, type C, type Case, type Moment, type Point, type Skin } from '../src/cosmetics/kit';
import { play } from '../src/cosmetics/stage';
import data from './shots.json';
type Rect = { p: 'body' | 'in' | 'out'; x: number; y: number; w: number; h: number; low: number };
type Hole = { x: number; y: number; w: number; h: number; a: number; r: number; t: string };
interface Shot { W: number; G: number; rects: Rect[]; holes: Hole[]; f: number; lines: Record<string, Point[]>; ids: string[] }
export type View = 'Phone' | 'Computer'; export type State = 'shut' | 'play' | 'prizes';
export const shotOf = (view: View, state: State, id: string) => (data as unknown as Record<View, Record<State, Shot[]>>)[view][state].find((q) => q.ids.includes(id));
const clockwise = (pts: Point[]) => { let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }); return a < 0 ? [...pts].reverse() : pts; };
const ready = new WeakMap<Shot, Record<string, Case>>();
function cases(q: Shot, state: State): Record<string, Case> {
  let r = ready.get(q); if (r) return r; r = {};
  for (const p of ['body', 'in'] as const) { const b = q.rects.find((x) => x.p === p); if (!b) continue; const low = b.low * q.f, line = clockwise(q.lines[p]).map(([x, y]): Point => [x * q.f, y * q.f]); let len = 0; line.forEach((a, i) => { const z = line[(i + 1) % line.length]; len += Math.hypot(z[0] - a[0], z[1] - a[1]); }); r[p] = { w: b.w, h: b.h, low, s: (low / 56) * (p === 'in' ? 0.85 : 1), p, shut: state === 'shut', line, len }; }
  ready.set(q, r); return r;
}
export function paintUnder(c: C, q: Shot, state: State, skin: Skin, m: Moment) {
  const all = cases(q, state), body = q.rects.find((r) => r.p === 'body')!;
  for (const r of q.rects) { const b = r.p === 'out' ? body : r; c.save(); c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip(); c.translate(b.x, b.y); drawFace(c, skin, all[r.p === 'out' ? 'body' : r.p], m, r.p); c.restore(); }
}
export function paintOver(c: C, q: Shot, state: State, skin: Skin, m: Moment) {
  const all = cases(q, state); for (const r of q.rects) if (r.p !== 'out') { c.save(); c.translate(r.x, r.y); drawTrim(c, skin, all[r.p], m); c.restore(); }
  c.globalCompositeOperation = 'destination-out';
  for (const h of q.holes) { const knob = h.t.startsWith('knob'), slim = h.t.startsWith('Sign'); c.save(); const page = h.h === 84 && q.rects.find((r) => r.p === 'in'); if (page) { c.beginPath(); c.rect(page.x, page.y, page.w, page.h - 14); c.clip(); } c.translate(h.x, h.y); c.rotate(h.a); c.beginPath(); if (knob) c.arc(0, 0, h.w * 0.4, 0, TAU); else c.roundRect(-h.w / 2, slim ? -h.h * 0.32 : -h.h / 2, h.w, slim ? h.h * 0.64 : h.h, Math.max(4, h.r)); c.fill(); c.restore(); }
  // Score, lives and level are words and signs too: nothing may cross them.
  const low = state === 'play' && q.rects.find((r) => r.p === 'in'); if (low) { const big = q.W >= 700, top = low.y + (big ? 34 : 14); c.beginPath(); c.roundRect(low.x + 18, top, low.w - 36, big ? 84 : 62, 6); c.fill(); }
  c.globalCompositeOperation = 'source-over';
}
export function Screen({ skin, view, state, wide, pic = skin.id, reveal }: { skin: Skin; view: View; state: State; wide: number; pic?: string; reveal?: boolean }) {
  const q = shotOf(view, state, pic), under = useRef<HTMLCanvasElement>(null), over = useRef<HTMLCanvasElement>(null), k = q ? wide / q.W : 1, h = q ? q.G * k : 0;
  useEffect(() => { if (!q) return; const a = play(under.current!, wide, h, (c, m) => { c.scale(k, k); paintUnder(c, q, state, skin, m); }, { reveal }), b = play(over.current!, wide, h, (c, m) => { c.scale(k, k); paintOver(c, q, state, skin, m); }, { reveal }); return () => { a(); b(); }; }, [skin, q, wide]);
  if (!q) return null;
  return <span className="screen" style={{ width: wide, height: h }}><canvas ref={under} /><img src={`/color-test/pics/${q.W}-${state}-${pic}.webp`} alt="" /><canvas ref={over} /></span>;
}
