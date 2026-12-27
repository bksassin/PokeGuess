/**
 * What every cosmetic is drawn with. A frame is drawn round an avatar of radius 100 at the middle; a skin is drawn on the
 * parts of the Pokédex. Nothing here loops: s runs on, so give each layer its own pace and nothing falls in step.
 */
export type C = CanvasRenderingContext2D;
export type Point = [number, number];
export const TAU = Math.PI * 2;
const { sin, cos, floor, max, min, PI, hypot, atan2 } = Math;

export interface Moment {
  /** Seconds, running on without end. */ s: number;
  /** Seconds since the reveal began, or Infinity. */ since: number;
  /** Seconds since someone asked to see the special moment, or Infinity. */ replay: number;
  /** Drawn small, as on the leaderboard: leave out what can't be seen. */ small: boolean;
}
export interface Frame { id: string; name: string; tier: 1 | 2 | 3; /** For the burst of the reveal. */ tint: string; draw: (c: C, m: Moment) => void }
/** One part of the Pokédex. Its surface runs from 0,0 to w,h. */
export interface Case {
  w: number; h: number;
  /** Height of the strip above the screen, the biggest open surface. */ low: number;
  /** Size of details: 1 on a phone, about 1.7 on a computer. */ s: number;
  /** The half with the screen, or the half with the buttons and lists. */ p: 'body' | 'in';
  shut: boolean;
  /** The real outline, clockwise, a point every few pixels, and its length. */ line: Point[]; len: number;
}
export interface Skin {
  id: string; name: string; tier: 1 | 2 | 3; tint: string;
  /** The case behind words (always dark), and the rim of the screen. */ red: string; plate: string;
  /** The surface, under the screen and the buttons. */ face: (c: C, k: Case, m: Moment) => void;
  /** The edge, over the case: bevels, rims, things that hold on to it. It passes under every button. */ trim?: (c: C, k: Case, m: Moment) => void;
}

/* ---------- Numbers ---------- */
export const rnd = (seed: number) => { const x = sin(seed * 127.1 + 311.7) * 43758.5453; return x - floor(x); };
export const wrap = (x: number) => x - floor(x);
export const clamp = (x: number, a = 0, b = 1) => max(a, min(b, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
export const at = (a: number, r: number): Point => [cos(a) * r, sin(a) * r];
/** Wanders between -1 and 1 and never quite repeats. */
export const drift = (s: number, pace: number, seed = 0) => (sin(s * pace + seed * 7.3) + 0.6 * sin(s * pace * 1.618 + seed * 3.1) + 0.4 * sin(s * pace * 0.414 + seed)) / 2;
/** 0 most of the time, rising to 1 and back now and then. */
export const glint = (s: number, every: number, seed: number) => max(0, sin((s / every + rnd(seed)) * TAU)) ** 8;
/** A special moment: 0 to 1 while it lasts, otherwise -1. It comes about once in `every` seconds, never on the beat, and whenever it is asked for. */
export function special(m: Moment, every: number, lasts: number, seed = 0): number {
  if (m.replay < lasts) return m.replay / lasts;
  const n = floor(m.s / every), p = (m.s - n * every - rnd(n * 3.7 + seed) * max(0, every - lasts)) / lasts;
  return p >= 0 && p <= 1 ? p : -1;
}

/* ---------- Color ---------- */
export type Rgb = [number, number, number];
export const rgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
/** Through a row of colors, 0 to 1. */
export function shade(ramp: Rgb[], t: number, alpha = 1): string {
  const x = clamp(t) * (ramp.length - 1), i = min(ramp.length - 2, floor(x)), f = x - i, a = ramp[i], b = ramp[i + 1];
  return `rgba(${mix(a[0], b[0], f) | 0},${mix(a[1], b[1], f) | 0},${mix(a[2], b[2], f) | 0},${alpha})`;
}
export const line = (c: C, x0: number, y0: number, x1: number, y1: number, ...stops: string[]) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((q, i) => g.addColorStop(i / (stops.length - 1), q)); return g; };
export const conic = (c: C, from: number, ...stops: string[]) => { const g = c.createConicGradient(from, 0, 0); stops.forEach((q, i) => g.addColorStop(i / (stops.length - 1), q)); return g; };
export const fill = (c: C, w: number, h: number, ...stops: string[]) => { c.fillStyle = line(c, 0, 0, 0, h, ...stops); c.fillRect(0, 0, w, h); };

/* ---------- Drawing ---------- */
const spots = new Map<string, HTMLCanvasElement>();
/** A soft round light, kept as a picture because gradients are slow. */
export function glow(c: C, x: number, y: number, r: number, color: string, alpha = 1) {
  if (r <= 0 || alpha <= 0.004) return;
  let q = spots.get(color);
  if (!q) { q = document.createElement('canvas'); q.width = q.height = 64; const k = q.getContext('2d')!, g = k.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, color); g.addColorStop(0.35, color + 'b0'); g.addColorStop(1, color + '00'); k.fillStyle = g; k.fillRect(0, 0, 64, 64); spots.set(color, q); }
  const was = c.globalAlpha; c.globalAlpha = was * min(1, alpha); c.drawImage(q, x - r, y - r, r * 2, r * 2); c.globalAlpha = was;
}
const kept = new Map<string, HTMLCanvasElement>();
/**
 * Draws something still once, at the sharpness needed, and from then on only copies it. The key must name everything it
 * depends on; the size is added by itself. x, y, w, h: the area it covers.
 */
export function baked(c: C, key: string, x: number, y: number, w: number, h: number, draw: (c: C) => void) {
  const z = c.getTransform(), k = min(3, max(0.2, hypot(z.a, z.b))), name = `${key}|${w | 0}|${h | 0}|${k.toFixed(2)}`;
  let q = kept.get(name);
  if (q) { kept.delete(name); kept.set(name, q); }
  else {
    q = document.createElement('canvas'); q.width = Math.ceil(w * k); q.height = Math.ceil(h * k); const g = q.getContext('2d')!; g.scale(k, k); g.translate(-x, -y); draw(g); kept.set(name, q);
    if (kept.size > 160) kept.delete(kept.keys().next().value!);
  }
  c.drawImage(q, x, y, w, h);
}
export const put = (c: C, x: number, y: number, a: number, z: number, draw: () => void) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z); draw(); c.restore(); };
export const poly = (c: C, pts: Point[]) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
/** A ring between two circles, ready to fill or clip. */
export const band = (c: C, inner: number, outer: number) => { c.beginPath(); c.arc(0, 0, outer, 0, TAU); c.arc(0, 0, inner, 0, TAU, true); };
export const ring = (c: C, r: number, width: number, style: string | CanvasGradient) => { c.strokeStyle = style; c.lineWidth = width; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); };
/** A closed line whose distance from the middle changes with the angle. */
export const blob = (c: C, r: (a: number) => number, n = 160) => { for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, [x, y] = at(a, r(a)); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); };
export const star = (c: C, x: number, y: number, r: number, color: string, alpha = 1) => { if (alpha <= 0.01 || r <= 0) return; const was = c.globalAlpha; c.globalAlpha = was * min(1, alpha); c.fillStyle = color; c.beginPath(); for (let i = 0; i < 8; i++) { const [px, py] = at((i / 8) * TAU, i % 2 ? r * 0.2 : r); c.lineTo(x + px, y + py); } c.fill(); c.globalAlpha = was; };

/* ---------- Round the case ---------- */
/** The point a share u (0 to 1) of the way round the case, pushed out by d (in is negative). a points outward; a + PI / 2 is the way on. */
export function spot(k: Case, u: number, d: number, go: (x: number, y: number, a: number) => void) {
  const p = k.line, n = p.length, e = wrap(u) * n, i = floor(e) % n, f = e - floor(e), get = (j: number) => p[((j % n) + n) % n], A = get(i), B = get(i + 1), P = get(i - 2), Q = get(i + 3), a = atan2(Q[1] - P[1], Q[0] - P[0]) - PI / 2;
  go(A[0] + (B[0] - A[0]) * f + cos(a) * d, A[1] + (B[1] - A[1]) * f + sin(a) * d, a);
}
/** Something every `step` pixels round the case. */
export function round(k: Case, d: number, step: number, go: (x: number, y: number, a: number, i: number, n: number) => void) {
  const n = max(8, Math.round(k.len / step)); for (let i = 0; i < n; i++) spot(k, i / n, d, (x, y, a) => go(x, y, a, i, n));
}
/** Adds the outline of the case to the path, pushed out by d. Follow with stroke, fill or clip. */
export const outline = (c: C, k: Case, d: number | ((i: number, n: number) => number) = 0, step = 5) => { round(k, 0, step * k.s, (x, y, a, i, n) => { const o = typeof d === 'number' ? d : d(i, n); i ? c.lineTo(x + cos(a) * o, y + sin(a) * o) : c.moveTo(x + cos(a) * o, y + sin(a) * o); }); c.closePath(); };
/** The outline between u0 and u1, open. */
export const stretch = (c: C, k: Case, u0: number, u1: number, d: number, n = 10) => { for (let i = 0; i <= n; i++) spot(k, mix(u0, u1, i / n), d, (x, y) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
/** The middle of the free space in the strip, between the little lights and the buttons. */
export const middle = (k: Case) => k.w * (k.shut ? 0.33 : 0.45);

/* ---------- Showing it ---------- */
/** Draws a frame with its reveal, if one is going on. */
export function drawFrame(c: C, f: Frame, m: Moment) {
  const p = m.since / 1.1;
  if (!(p < 1)) return f.draw(c, m);
  const e = 1 - (1 - p) ** 3, z = 1 + 0.45 * (1 - e) * cos(p * 9) * (1 - p);
  c.save(); c.scale(z, z); c.save(); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 400, -PI / 2, -PI / 2 + TAU * min(1, e * 1.15)); c.closePath(); c.clip(); f.draw(c, m); c.restore();
  if (e < 0.87) { const [x, y] = at(-PI / 2 + TAU * e * 1.15, 110); glow(c, x, y, 46, '#ffffff', 0.95); glow(c, x, y, 70, f.tint, 0.7); }
  c.restore(); burst(c, p, f.tint, 104, 62);
}
export function burst(c: C, p: number, tint: string, r: number, reach: number) {
  const q = clamp((p - 0.35) / 0.65); if (q <= 0 || q >= 1) return;
  c.save(); c.globalAlpha = (1 - q) ** 2; ring(c, r + reach * q, 9 * (1 - q) + 1, tint); c.restore();
  for (let i = 0; i < 22; i++) { const [x, y] = at((i + rnd(i)) / 22 * TAU, r + reach * q * (0.5 + rnd(i + 9))); star(c, x, y, (5 + 8 * rnd(i + 4)) * (1 - q), i % 2 ? tint : '#ffffff', 1 - q); }
}
/** The surface, then a calm dark layer where words and buttons go, so they always read well. */
export function drawFace(c: C, sk: Skin, k: Case, m: Moment, over: 'body' | 'in' | 'out') {
  sk.face(c, k, m); if (over !== 'body') calm(c, sk, k, over);
}
export function calm(c: C, sk: Skin, k: Case, over: 'in' | 'out') {
  const e = k.low * 0.2; c.save(); c.fillStyle = sk.red; c.globalAlpha *= over === 'in' ? 0.76 : 0.72; c.beginPath();
  if (over === 'in') c.rect(0, 0, k.w, k.h); else c.roundRect(e, k.low + 4, k.w - e * 2, k.h - k.low - e - 4, e);
  c.fill(); c.restore();
}
/** Bright light running round the case while it is revealed. */
export function drawTrim(c: C, sk: Skin, k: Case, m: Moment) {
  const p = m.since / 1.3; if (!(p < 1)) { sk.trim?.(c, k, m); return; }
  const e = ease(p); c.save(); c.globalAlpha = e; sk.trim?.(c, k, m); c.restore();
  for (const u of [e / 2, -e / 2]) for (let q = 0; q < 7; q++) spot(k, u - Math.sign(u) * q * 0.008, 0, (x, y) => { glow(c, x, y, (26 - q * 3) * k.s, sk.tint, 1 - p); glow(c, x, y, (12 - q) * k.s, '#ffffff', 1 - p); });
}
