/**
 * Plays cosmetics. There is one clock for every canvas; only what is in sight is drawn, nothing while the page is hidden,
 * and small ones are drawn less often. With reduced motion each is drawn once, still.
 */
import type { C, Moment } from './kit';

interface Player { draw: (c: C, m: Moment) => void; small: boolean; w: number; h: number; k: number; seen: boolean; last: number; shown: number; replay: number; dirty: boolean }
const players = new Map<HTMLCanvasElement, Player>();
let running = false, paused = false, clock = 7, before = 0, eye: IntersectionObserver | undefined;
export const still = () => calm();
const reduced = typeof matchMedia === 'undefined' ? undefined : matchMedia('(prefers-reduced-motion: reduce)'), calm = () => !!reduced?.matches;
/** On a slow phone the pictures come less often, so the game itself stays quick. */
let strain = 0;
/** What a frame costs, for the test pages. */
export const cost = { ms: 0, drawn: 0 };

function tick(now: number) {
  if (!players.size || document.hidden) { running = false; return; }
  const dt = Math.min(0.1, (now - before) / 1000); before = now; strain += ((dt > 0.034 ? 1 : 0) - strain) * 0.03; const pace = strain > 0.5 ? 2 : 1, quiet = paused || calm(); if (!quiet) clock += dt;
  const from = performance.now(); let drawn = 0;
  for (const [el, p] of players) {
    if (!p.seen || (quiet && !p.dirty && !(clock - p.shown < 1.4) && !(clock - p.replay < 0)) || now - p.last < (p.small ? 62 : 30) * pace) continue;
    p.last = now; p.dirty = false; drawn++;
    const c = el.getContext('2d')!; c.setTransform(p.k, 0, 0, p.k, 0, 0); c.clearRect(0, 0, p.w, p.h); c.save();
    p.draw(c, { s: clock, since: quiet ? Infinity : clock - p.shown, replay: quiet ? Infinity : clock - p.replay, small: p.small }); c.restore();
  }
  cost.ms = performance.now() - from; cost.drawn = drawn; requestAnimationFrame(tick);
}
const wake = () => { if (!running && !document.hidden) { running = true; before = performance.now(); requestAnimationFrame(tick); } };
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', wake);

/** Setting the size wipes a canvas, so only when it changes. */
export const fit = (el: HTMLCanvasElement, w: number, h: number, k: number) => { const W = Math.round(w * k), H = Math.round(h * k); if (el.width !== W || el.height !== H) { el.width = W; el.height = H; } };
/** One still picture. */
export function once(el: HTMLCanvasElement, w: number, h: number, draw: Player['draw']) {
  const k = Math.min(2, devicePixelRatio || 1), c = el.getContext('2d')!; fit(el, w, h, k); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h);
  c.save(); draw(c, { s: clock, since: Infinity, replay: Infinity, small: false }); c.restore();
}

/** Starts drawing on a canvas of w by h pixels. Returns how to stop. */
export function play(el: HTMLCanvasElement, w: number, h: number, draw: Player['draw'], { small = false, reveal = false } = {}): () => void {
  const k = Math.min(2, devicePixelRatio || 1); fit(el, w, h, k);
  eye ??= new IntersectionObserver((all) => all.forEach((e) => { const p = players.get(e.target as HTMLCanvasElement); if (p) { p.seen = e.isIntersecting; p.dirty = true; } }), { rootMargin: '40px' });
  players.set(el, { draw, small, w, h, k, seen: false, last: 0, shown: reveal ? clock : -Infinity, replay: -Infinity, dirty: true }); eye.observe(el); wake();
  return () => { players.delete(el); eye?.unobserve(el); };
}
const each = (go: (p: Player) => void, el?: HTMLCanvasElement) => players.forEach((p, q) => { if (!el || el === q) go(p); });
export const replay = (el?: HTMLCanvasElement) => each((p) => { p.replay = clock; }, el);
export const reveal = (el?: HTMLCanvasElement) => each((p) => { p.shown = clock; }, el);
export const pause = (on: boolean) => { paused = on; each((p) => { p.dirty = true; }); };
/** Stops at a moment, for pictures. */
export const freeze = (s: number) => { clock = s; pause(true); };
