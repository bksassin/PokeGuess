/** Four very rare sets, drawn and moved anew: Blaze, Thunder, Dragon and Galaxy. Each has a frame and a skin made of the same parts. */
import { TAU, at, band, clamp, conic, drift, ease, fill, glint, line, mix, outline, poly, put, ring, rnd, round, special, spot, star, wrap, type C, type Case, type Frame, type Moment, type Point, type Skin } from './kit';
const { sin, cos, PI, min, max, floor, hypot, abs, atan2 } = Math;

/* ---------- Shared ---------- */
const pics = new Map<string, HTMLCanvasElement>(), stills = new Map<string, HTMLCanvasElement>(), spots = new Map<string, HTMLCanvasElement>();
/** Kept pictures live in ordinary memory: copied dozens of times a frame, reading them back from the graphics card costs more than the drawing. */
const sheet = (w: number, h: number, draw: (c: C) => void) => { const q = document.createElement('canvas'); q.width = Math.ceil(w); q.height = Math.ceil(h); draw(q.getContext('2d', { willReadFrequently: true })!); return q; };
/** As in the kit, but kept in ordinary memory. */
function glow(c: C, x: number, y: number, r: number, color: string, alpha = 1) {
  if (r <= 0 || alpha <= 0.01) return; let q = spots.get(color);
  if (!q) spots.set(color, (q = sheet(32, 32, (k) => { const g = k.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, color); g.addColorStop(0.35, color + 'b0'); g.addColorStop(1, color + '00'); k.fillStyle = g; k.fillRect(0, 0, 32, 32); })));
  const was = c.globalAlpha; c.globalAlpha = was * min(1, alpha); c.drawImage(q, x - r, y - r, r * 2, r * 2); c.globalAlpha = was;
}
/** As in the kit, but kept in ordinary memory. */
function baked(c: C, key: string, x: number, y: number, w: number, h: number, draw: (c: C) => void) {
  const t = c.getTransform(), k = min(3, max(0.15, hypot(t.a, t.b))), name = `${key}|${w | 0}|${h | 0}|${k.toFixed(2)}`; let q = stills.get(name);
  if (q) stills.delete(name); else q = sheet(w * k, h * k, (g) => { g.scale(k, k); g.translate(-x, -y); draw(g); });
  stills.set(name, q); if (stills.size > 90) stills.delete(stills.keys().next().value!); c.drawImage(q, x, y, w, h);
}
/** Like baked, for things whose size changes all the time: kept at a few fixed sharpnesses, so moving never draws them again. */
function sprite(c: C, key: string, x: number, y: number, w: number, h: number, draw: (c: C) => void, dx = 0, dy = 0) {
  const t = c.getTransform(), k = hypot(t.a, t.b), z = k <= 0.15 ? 0.15 : k <= 0.3 ? 0.3 : k <= 0.6 ? 0.6 : k <= 1.2 ? 1.2 : k <= 2.4 ? 2.4 : 4, name = key + z;
  let q = pics.get(name);
  if (!q) pics.set(name, (q = sheet(w * z, h * z, (g) => { g.scale(z, z); g.translate(-x, -y); draw(g); })));
  c.drawImage(q, x + dx, y + dy, w, h);
}
/** The still part of an edge. Only four strips are kept, because the middle is empty and big pictures are slow. */
function edges(c: C, k: Case, key: string, draw: (c: C, seen: (x: number, y: number) => boolean) => void) {
  const m = Math.ceil(9 * k.s), d = Math.round(30 * k.s), e = Math.ceil(16 * k.s), w = Math.ceil(k.w), h = Math.ceil(k.h);
  ([[-m, -m, w + 2 * m, m + d], [-m, h - d, w + 2 * m, m + d], [-m, d, m + e, h - 2 * d], [w - e, d, m + e, h - 2 * d]] as const).forEach(([x, y, a, b], i) => baked(c, `${key}${k.p}${k.shut}${i}|${w}|${h}`, x, y, a, b, (g) => draw(g, (X, Y) => X > x - 2 * m && X < x + a + 2 * m && Y > y - 2 * m && Y < y + b + 2 * m)));
}
const rim = (c: C, k: Case, d: number, width: number, style: string | CanvasGradient) => { c.strokeStyle = style; c.lineWidth = width * k.s; c.lineJoin = 'round'; c.beginPath(); outline(c, k, d * k.s, 4); c.stroke(); };
const dot = (c: C, x: number, y: number, r: number) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };

/* ---------- Fire ---------- */
/** A flame: the line it follows, and how wide it is. */
interface Tongue { x: number[]; y: number[]; w: number }
type Flow = (x: number, y: number) => Point;
const SEG = 5, FAT = [0.62, 1, 0.9, 0.6, 0.27, 0];
/** Each flame follows the air. Waves run from its foot to its tip, which is what makes fire lick. */
function tongue(s: number, x: number, y: number, h: number, w: number, seed: number, flow: Flow, sway = 1): Tongue {
  const t: Tongue = { x: [x], y: [y], w }, r = rnd(seed), pace = 6.2 + 2.6 * r, step = (h * (0.74 + 0.3 * drift(s, 3.4 + 1.8 * r, seed))) / SEG;
  for (let j = 1; j <= SEG; j++) {
    const [dx, dy] = flow(x, y), b = sway * 0.17 * j * (sin(s * pace - j * 1.15 + seed * 40) + 0.5 * sin(s * pace * 0.57 - j * 0.7 + seed * 9)), u = cos(b), v = sin(b);
    x += (dx * u - dy * v) * step; y += (dx * v + dy * u) * step; t.x.push(x); t.y.push(y);
  }
  return t;
}
/** Adds a flame to the path, `len` of its length and `wide` of its width. */
function lick(c: C, t: Tongue, len: number, wide: number) {
  const px: number[] = [], py: number[] = [], qx: number[] = [], qy: number[] = []; let tx = 0, ty = 0;
  for (let j = 0; j <= SEG; j++) {
    const e = j * len, i = min(SEG - 1, floor(e)), f = e - i, x = mix(t.x[i], t.x[i + 1], f), y = mix(t.y[i], t.y[i + 1], f), dx = t.x[i + 1] - t.x[i], dy = t.y[i + 1] - t.y[i], l = hypot(dx, dy) || 1, o = (t.w * wide * FAT[j]) / l;
    if (j === SEG) { tx = x; ty = y; } else { px.push(x + dy * o); py.push(y - dx * o); qx.push(x - dy * o); qy.push(y + dx * o); }
  }
  c.moveTo(px[0], py[0]); for (let j = 1; j < SEG - 1; j++) c.quadraticCurveTo(px[j], py[j], (px[j] + px[j + 1]) / 2, (py[j] + py[j + 1]) / 2);
  c.quadraticCurveTo(px[SEG - 1], py[SEG - 1], tx, ty); c.quadraticCurveTo(qx[SEG - 1], qy[SEG - 1], (qx[SEG - 1] + qx[SEG - 2]) / 2, (qy[SEG - 1] + qy[SEG - 2]) / 2);
  for (let j = SEG - 2; j > 0; j--) c.quadraticCurveTo(qx[j], qy[j], (qx[j] + qx[j - 1]) / 2, (qy[j] + qy[j - 1]) / 2);
  const ex = t.x[1] - t.x[0], ey = t.y[1] - t.y[0], e = (t.w * wide * 0.55) / (hypot(ex, ey) || 1); c.quadraticCurveTo((px[0] + qx[0]) / 2 - ex * e, (py[0] + qy[0]) / 2 - ey * e, px[0], py[0]); c.closePath();
}
/** Outside to inside: color, share of the length, share of the width. */
type Heat = [string, number, number][];
const FIRE: Heat = [['#8a1204', 1, 1.12], ['#e23a08', 0.88, 0.86], ['#ff8a14', 0.7, 0.64], ['#ffd040', 0.5, 0.42], ['#fff4c4', 0.3, 0.22]], FAR: Heat = [['#5c0a03', 1, 1.1], ['#b82a08', 0.74, 0.64]], NEAR: Heat = [['#d23a08', 1, 1.05], ['#ff8212', 0.76, 0.66]], CORE: Heat = [['#ffc838', 0.6, 0.44], ['#fff2b4', 0.38, 0.22]], HOT: Heat = [['#e8400a', 1, 1.1], ['#ff9418', 0.76, 0.76], ['#ffe066', 0.48, 0.46]];
const burn = (c: C, all: Tongue[], heat: Heat) => { for (const [col, len, wide] of heat) { c.fillStyle = col; c.beginPath(); for (const t of all) lick(c, t, len, wide); c.fill(); } };
/** Sparks that leave the fire, sway, cool and go out. */
function embers(c: C, s: number, n: number, high: number, size: number, from: (seed: number) => Point) {
  for (let i = 0; i < n; i++) {
    const e = s * (0.26 + 0.2 * rnd(i + 0.7)) + rnd(i), life = floor(e), p = e - life, [x, y] = from(i * 7.7 + life * 3.1), up = high * (0.6 + 0.6 * rnd(i + life)) * p ** 0.85, o = sin(p * 7 + i * 2 + s * 0.7) * size * 4 * p, a = min(1, p * 7) * (1 - p) ** 1.3;
    glow(c, x + o, y - up, size * 2.6 * (1 - p * 0.4), '#ff6a10', a * 0.6); c.globalAlpha = a; c.fillStyle = p < 0.4 ? '#fff0b0' : '#ffb040'; c.beginPath(); c.arc(x + o, y - up, size * 0.62 * (1 - 0.6 * p), 0, TAU); c.fill(); c.globalAlpha = 1;
  }
}
/** Hot air flows up and round a ball: it leaves the bottom sideways and only rises freely from the top. */
const past: Flow = (x, y) => { const r = hypot(x, y), nx = x / r, ny = y / r, d = max(0, ny), u = nx * ny * 0.95 * (d > 0 ? 1 : 0) + nx * 0.52 + (d > 0.8 ? (nx < 0 ? -1 : 1) * (d - 0.8) * 2 : 0), v = -1 + d * d * 0.95 + ny * 0.1, l = hypot(u, v) || 1; return [u / l, v / l]; };
const rise: Flow = () => [0, -1];
/** Black, cracked and hot inside. */
const charred = (c: C) => {
  ring(c, 104, 12, line(c, 0, -116, 0, 116, '#7a2a10', '#4a1408', '#6a1c08')); ring(c, 109.5, 2, '#120302');
  for (let i = 0; i < 38; i++) { let a = (i / 38) * TAU + rnd(i) * 0.08, r = 98 + 3 * rnd(i + 5); c.beginPath(); c.moveTo(...at(a, r)); for (let j = 0; j < 4; j++) { a += (rnd(i * 5 + j) - 0.5) * 0.1; r += 2.8; c.lineTo(...at(a, r)); } c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#c02a06'; c.lineWidth = 3.4; c.stroke(); c.strokeStyle = '#ff9a2a'; c.lineWidth = 1.3; c.stroke(); }
  ring(c, 98.6, 4.4, '#e04a08'); ring(c, 98.4, 2.6, '#ffb52e'); ring(c, 98, 1.1, '#fff2b8');
};
function blazeFrame(c: C, m: Moment) {
  const { s, small } = m, p = special(m, 11, 2.8, 4), n = small ? 24 : 46, back: Tongue[] = [], far: Tongue[] = [], front: Tongue[] = [];
  // Flames of the upper half stand behind the rim, those of the lower half wrap round in front of it.
  const flare = (up: number) => (p < 0 ? 0 : ease((p * 2.8 - up * 0.7) / 0.45) * (1 - ease((p * 2.8 - 1.1 - up * 0.6) / 1)));
  baked(c, 'blaze-heat', -170, -170, 340, 340, (g) => { for (let i = 0; i < 40; i++) { const [x, y] = at((i / 40) * TAU, 112); glow(g, x, y - 8, 40 + 16 * (y < 0 ? 1 : 0), '#e8420a', 0.16); } });
  if (p >= 0) for (let i = 0; i < 9; i++) { const [x, y] = at(PI * (1 + (i + 0.5) / 9), 122); glow(c, x, y, 52, '#ff7a1a', 0.3 * flare(0.8)); }
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5 * rnd(i)) / n) * TAU, up = (1 - sin(a)) / 2, big = 0.62 + 0.7 * rnd(i + 3), f = flare(up), h = min(small ? 62 : 60, mix(46, 50, up) * big * (1 + (0.25 + 0.37 * up) * f)), under = up < 0.46, [x, y] = at(a, small ? 107 : under ? 104 + 10 * rnd(i + 12) : 109);
    (under ? front : back).push(tongue(s, x, y, h, (small ? mix(12, 16, up) : mix(6.2, 11.5, ease(up * 1.6))) * (0.8 + 0.4 * rnd(i + 8)) * (1 + 0.2 * f), i, past));
    if (under && !small && i % 3 === 0) back.push(tongue(s * 0.9, ...at(a + 0.03, 110), min(58, h * 1.25), 9, i + 90, past, 1.2));
    if (i % 2 && !small) far.push(tongue(s * 0.8, ...at(a + 0.05, 109), min(63, h * 1.25 + 7), 13, i + 60, past));
  }
  if (!small) for (let i = 0; i < 5; i++) front.push(tongue(s, (i - 2) * 8, 119 - abs(i - 2), 17 + 8 * rnd(i + 50), 7, i + 130, rise));
  const heat = small ? HOT : FIRE; burn(c, far, FAR); burn(c, back, heat);
  baked(c, 'blaze-rim', -118, -118, 236, 236, charred);
  if (!small) for (let i = 0; i < 9; i++) { const [x, y] = at(i * 0.7 + 0.12 * s, 105); glow(c, x, y, 17, '#ff5a10', 0.24 + 0.2 * drift(s, 1.4, i)); }
  if (small) burn(c, front, HOT); else { burn(c, front, FIRE.slice(0, 3)); burn(c, front.filter((_, i) => i % 3 > 0), CORE); }
  embers(c, s, small ? 4 : 17 + (p >= 0 ? 9 : 0), 66, small ? 5 : 2.7, (q) => { const a = PI * (0.98 + 1.04 * rnd(q)); return at(a, 116); });
}
const blazeFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k, { s } = m, p = special(m, 11, 2.8, 4), f = p < 0 ? 0 : sin(p * PI) ** 2;
  baked(c, 'blaze-face' + k.p + low, 0, 0, w, h, (g) => {
    if (k.p === 'in') { fill(g, w, h, '#4a1206', '#5a1708', '#7a2408'); } else { fill(g, w, h, '#200503', '#6a1806', '#3a0d05', '#8a2a08'); g.fillStyle = line(g, 0, 0, 0, low * 1.1, '#1a0403', '#4a0d04', '#c03c08'); g.fillRect(0, 0, w, low * 1.1); }
    for (let i = 0; i < w * h / (1500 * z * z); i++) { let x = rnd(i) * w, y = rnd(i + 0.5) * h; if (k.p !== 'in' && y < low) continue; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (rnd(i * 5 + j) - 0.5) * 26 * z; y += (rnd(i * 7 + j) - 0.4) * 18 * z; g.lineTo(x, y); } g.strokeStyle = '#1a040280'; g.lineWidth = 4 * z; g.stroke(); g.strokeStyle = '#ff7a1a90'; g.lineWidth = z; g.stroke(); }
  });
  if (k.p === 'in') return;
  for (let i = 0; i < 4; i++) glow(c, w * (0.12 + 0.26 * i), low, low * 0.9, '#ff5a10', 0.24 + 0.1 * drift(s, 0.9, i) + 0.2 * f);
  const far: Tongue[] = [], near: Tongue[] = [], n = Math.round(w / (19 * z));
  for (let i = 0; i <= n; i++) {
    const x = ((i + 0.7 * rnd(i) - 0.3) / n) * w, high = 0.62 + 0.5 * rnd(i + 2) + 0.12 * drift(s, 0.6, i * 0.35);
    near.push(tongue(s, x, low + 7 * z, low * 0.78 * high * (1 + 0.32 * f), 11 * z * (0.8 + 0.5 * rnd(i + 6)), i, rise));
    if (i % 2) far.push(tongue(s * 0.72, x + 8 * z, low + 7 * z, low * (0.95 + 0.3 * rnd(i + 9)) * (1 + 0.15 * f), 13 * z, i + 40, rise));
  }
  burn(c, far, FAR); burn(c, near, FIRE); embers(c, s, 14, low, 1.9 * z, (q) => [rnd(q) * w, low * 0.8]);
};
const blazeTrim = (c: C, k: Case, m: Moment) => {
  const { s: z, w, h } = k, { s } = m, p = special(m, 11, 2.8, 4), f = p < 0 ? 0 : sin(p * PI) ** 2, body = k.p === 'body', all: Tongue[] = [], tall: Tongue[] = [];
  edges(c, k, 'blaze', (g) => { rim(g, k, -2, 8, '#260804'); rim(g, k, -0.5, 1.4, '#7a2a10'); round(k, -2 * z, 13 * z, (x, y, a, i) => put(g, x, y, a, z, () => { g.beginPath(); g.moveTo(-3.6, -3 * rnd(i)); g.lineTo(-1, 2 * rnd(i + 3)); g.lineTo(1, -1); g.lineTo(3.6, 3 * rnd(i + 5)); g.strokeStyle = '#d03606'; g.lineWidth = 2.2; g.stroke(); g.strokeStyle = '#ffae3a'; g.lineWidth = 0.8; g.stroke(); })); rim(g, k, -1.5, 4.6, '#d23a0890'); rim(g, k, -1.5, 2.6, '#ff8212a0'); rim(g, k, -6, 2.4, '#d84808'); rim(g, k, -6, 1.1, '#ffc24a'); });
  round(k, 0, (body ? 13 : 16) * z, (x, y, a, i) => {
    const ny = sin(a), nx = cos(a), top = ny < -0.6, low = ny > 0.6, r = 0.45 + 1.0 * rnd(i + 2) ** 1.4, foot = low ? 5 : top ? -4 : 2 - 5 * rnd(i + 14), X = x + nx * foot * z, Y = y + ny * foot * z;
    if (top && body && k.shut) tall.push(tongue(s, X, Y + 3 * z, 34 * r * z * (1 + 0.5 * f), 8.5 * z, i, rise));
    else all.push(tongue(s, X, Y, (top ? 17 : low ? 19 : 44) * r * z * (1 + 0.25 * f), (top || low ? 9 : 3.8) * z, i, top || low ? rise : () => [nx * 0.05, -1], top || low ? 0.9 : 0.45));
  });
  burn(c, tall, FIRE); burn(c, all, NEAR); burn(c, all.filter((_, i) => rnd(i + 31) > 0.55), CORE);
  if (body) { const foot: Tongue[] = []; for (const g of [0, 1]) for (let i = 0; i < 6; i++) foot.push(tongue(s, g ? w - (2 + i * 5) * z : (2 + i * 5) * z, h + 3 * z, (40 - i * 5) * (0.8 + 0.4 * rnd(i + g * 9)) * z * (1 + 0.3 * f), 6 * z, i + g * 20 + 70, rise, 0.6)); burn(c, foot, FIRE); }
  embers(c, s, body ? 11 : 3, 56 * z, 1.8 * z, (q) => { let o: Point = [0, 0]; spot(k, rnd(q), 0, (x, y) => { o = [x, y]; }); return o; });
};

/* ---------- Lightning ---------- */
interface Strike { at: Point[]; w: number; from: number }
const struck = new Map<string, Strike[]>();
/** A bolt broken again and again at its middles, with branches that split off it the same way. */
function strike(x0: number, y0: number, x1: number, y1: number, seed: number, fork = 3, side = 0): Strike[] {
  const key = `${x0 | 0},${y0 | 0},${x1 | 0},${y1 | 0},${seed},${fork},${side}`, had = struck.get(key); if (had) return had;
  const jag = (a: Point, b: Point, q: number, deep: number): Point[] => { let l = [a, b]; for (let d = 0; d < deep; d++) { const o: Point[] = [l[0]]; for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], e = (rnd(q + d * 17 + i * 3.3) - 0.5) * 0.52, k = 0.4 + 0.2 * rnd(q + d * 5 + i); o.push([mix(ax, bx, k) - (by - ay) * e, mix(ay, by, k) + (bx - ax) * e], l[i]); } l = o; } return l; };
  const main = jag([x0, y0], [x1, y1], seed, 4), all: Strike[] = [{ at: main, w: 1, from: 0 }], len = hypot(x1 - x0, y1 - y0);
  for (let i = 0; i < fork; i++) { const j = 3 + floor(((i + rnd(seed + i)) / fork) * 10), [x, y] = main[j], a = atan2(y1 - y0, x1 - x0) + (side || (i % 2 ? 1 : -1)) * (0.45 + 0.5 * rnd(seed + i + 4)), l = len * (0.26 + 0.24 * rnd(seed + i + 8)), b = jag([x, y], [x + cos(a) * l, y + sin(a) * l], seed + i * 31 + 7, 3); all.push({ at: b, w: 0.6, from: j / 16 }); if (i % 2 === 0) { const [u, v] = b[4], e = a + (side || 1) * 0.7; all.push({ at: jag([u, v], [u + cos(e) * l * 0.4, v + sin(e) * l * 0.4], seed + i * 13 + 2, 2), w: 0.4, from: j / 16 + 0.15 }); } }
  if (struck.size > 90) struck.delete(struck.keys().next().value!); struck.set(key, all); return all;
}
const HALO = [[13, 0.05], [8.5, 0.07], [5, 0.12], [2.8, 0.24]], FEW = [[4, 0.3]];
/** Draws it `grown` of the way, tapering to its tips, with `light` left in it. */
function zap(c: C, all: Strike[], w: number, grown: number, light: number, hue = '#ffe94a', halo = '#ffd21e', steps = HALO) {
  if (light <= 0.01) return; const was = c.globalAlpha; c.lineJoin = c.lineCap = 'round';
  const parts = all.map((b) => ({ b, n: floor(clamp((grown - b.from) / (1 - b.from)) * (b.at.length - 1) + 0.001) })).filter((q) => q.n > 0);
  for (const [k, al] of steps) { c.globalAlpha = was * al * light; c.strokeStyle = halo; for (const { b, n } of parts) { c.lineWidth = w * k * b.w; c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(b.at[i][0], b.at[i][1]); c.stroke(); } }
  for (const [col, k, al] of [[hue, 1.35, min(1, light * 3)], ['#fffdf0', 0.62, min(1, light * 1.6)]] as const) { c.globalAlpha = was * al; c.fillStyle = col; c.beginPath(); for (const { b, n } of parts) { const L: Point[] = [], R: Point[] = []; for (let i = 0; i <= n; i++) { const [x, y] = b.at[i], A = b.at[max(0, i - 1)], B = b.at[min(b.at.length - 1, i + 1)], dx = B[0] - A[0], dy = B[1] - A[1], l = hypot(dx, dy) || 1, o = (w * k * b.w * (1 - (i / n) * 0.82) * (0.12 + 0.88 * light)) / l; L.push([x + dy * o, y - dx * o]); R.push([x - dy * o, y + dx * o]); } L.concat(R.reverse()).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); } c.fill('nonzero'); }
  c.globalAlpha = was;
}
/** One place where bolts appear in turn: strikes quickly but softly, holds, then dies away slowly. */
function beat(s: number, every: number, seed: number): { n: number; grown: number; light: number } {
  const e = s / every + rnd(seed), n = floor(e), t = (e - n) * every - rnd(n * 1.7 + seed) * (every - 1.7);
  return t < 0 || t > 1.7 ? { n, grown: 0, light: 0 } : { n, grown: ease(t / 0.22), light: ease(t / 0.2) * (1 - ease((t - 0.62) / 1.05)) };
}
/** A heap of storm cloud in painted steps: shadow, body, light on the tops. Each lobe: x, y, size. */
function heap(c: C, lobes: [number, number, number][], dark: string, mid: string, lit: string) {
  const all = lobes.flatMap(([x, y, r], i): [number, number, number][] => [[x, y, r], ...[0, 1, 2].map((j): [number, number, number] => { const a = -PI * (0.12 + 0.76 * ((j + rnd(i + j * 9)) / 3)); return [x + cos(a) * r * 0.78, y + sin(a) * r * 0.72, r * (0.3 + 0.24 * rnd(i * 3 + j))]; })]);
  const puff = (dx: number, dy: number, z: number, col: string, alpha = 1) => { c.globalAlpha = alpha; c.fillStyle = col; c.beginPath(); for (const [x, y, r] of all) dot(c, x + dx * r, y + dy * r, max(0.1, r * z)); c.fill(); c.globalAlpha = 1; };
  puff(0, 0.06, 1.08, dark); puff(-0.03, -0.06, 0.98, mid, 0.6); puff(-0.07, -0.14, 0.88, mid); puff(-0.1, -0.24, 0.74, lit, 0.3); puff(-0.13, -0.33, 0.6, lit, 0.4); puff(-0.17, -0.44, 0.4, lit, 0.45);
}
const VEIN: Point[] = Array.from({ length: 56 }, (_, i) => at(((i + (rnd(i) - 0.5) * 1.1) / 56) * TAU, 108.5 + (rnd(i + 9) - 0.5) * 13));
const vein = (c: C, i0: number, i1: number) => { c.beginPath(); for (let i = i0; i <= i1; i++) { const [x, y] = VEIN[((i % 56) + 56) % 56]; if (i === i0) c.moveTo(x, y); else c.lineTo(x, y); } };
/** A storm cloud standing on a flat dark base at y = 0, w wide and up to h high: one outline, light from the upper left. */
function cumulus(c: C, w: number, h: number, seed: number, small = false) {
  const n = max(4, Math.round(w / (h * 0.36))), tops: [number, number, number][] = [], front: [number, number, number][] = [];
  for (let i = 0; i < n; i++) { const q = (i + 0.5) / n, f = sin(PI * clamp(q ** 0.85)) ** 0.7, r = h * (0.2 + 0.2 * f + 0.07 * rnd(seed + i)); tops.push([mix(r, w - r, i / (n - 1)), -h * (0.14 + 0.44 * f + 0.14 * f * rnd(seed + i + 7)), r]); }
  for (let i = 0; i < n - 1; i++) { const q = (i + 1) / n, f = sin(PI * q) ** 0.6, r = h * (0.17 + 0.13 * f + 0.05 * rnd(seed + i + 20)); front.push([mix(r * 1.3, w - r * 1.3, i / max(1, n - 2)), -h * (0.1 + 0.2 * f * rnd(seed + i + 30)), r]); }
  const shape = (d: number, x: number, y: number) => { c.beginPath(); c.roundRect(h * 0.1 - d + x, -h * 0.26 - d + y, w - h * 0.2 + d * 2, h * 0.26 + d * 2, h * 0.12 + d); for (const [a, b, r] of [...tops, ...front]) dot(c, a + x, min(b, -r * 0.7) + y, r + d); };
  c.save(); c.beginPath(); c.rect(-w, -h * 3, w * 3, h * 3 + h * 0.05); c.clip();
  c.fillStyle = '#0a0d2e'; shape(h * 0.05, 0, 0); c.fill(); c.save(); shape(0, 0, 0); c.clip();
  c.fillStyle = line(c, 0, -h, 0, 0, '#8794e4', '#5562b6', '#2c3684', '#161b52'); c.fillRect(-w, -h * 2, w * 3, h * 2);
  const lobe = ([x, y0, r]: [number, number, number], low: number) => { const y = min(y0, -r * 0.7); let g = c.createRadialGradient(x, y, r * 0.8, x, y, r * 1.35); g.addColorStop(0, '#0f144870'); g.addColorStop(1, '#0f144800'); c.fillStyle = g; c.beginPath(); c.arc(x, y - r * 0.08, r * 1.35, PI, TAU); c.fill(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = line(c, x - r * 0.4, y - r, x + r * 0.35, y + r * 0.95, low ? '#7280d4' : '#a3b0f6', low ? '#4956aa' : '#6573cb', '#2c368400'); c.fill(); g = c.createRadialGradient(x + r * 0.2, y + r * 0.3, r * 0.92, x + r * 0.2, y + r * 0.3, r * 1.36); g.addColorStop(0, '#dfe6ff00'); g.addColorStop(1, low ? '#c4cfffb0' : '#f2f5ff'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  [...tops].sort((a, b) => a[1] - b[1]).forEach((l) => lobe(l, 0)); if (!small) front.forEach((l) => lobe(l, 1));
  c.fillStyle = line(c, 0, -h * 0.34, 0, 0, '#161b5200', '#12164ae0'); c.fillRect(-w, -h * 0.34, w * 3, h * 0.4); c.restore(); c.restore();
}
const FLASH: Point[] = [[14, -70], [-24, 8], [-3, 5], [-16, 72], [27, -16], [5, -12], [30, -70]];
/** The bolt that is always there: cut from gold, one half of each face in the light. */
const emblem = (c: C) => {
  c.lineJoin = 'round'; poly(c, FLASH); c.strokeStyle = '#0a0d2e'; c.lineWidth = 13; c.stroke(); c.strokeStyle = '#8a5a06'; c.lineWidth = 6; c.stroke();
  c.fillStyle = line(c, -20, -70, 14, 72, '#fff6b8', '#ffe03a', '#ffc21a', '#f08a08'); c.fill(); c.save(); poly(c, FLASH); c.clip();
  c.fillStyle = '#fffbe0'; poly(c, [[14, -70], [-24, 8], [-14, 7], [20, -70]]); c.fill(); poly(c, [[-3, 5], [-16, 72], [-7, 38], [5, 4]]); c.fill();
  c.fillStyle = '#c86a04a0'; poly(c, [[27, -16], [-16, 72], [12, -9]]); c.fill(); poly(c, [[30, -70], [5, -12], [22, -70]]); c.fill(); c.restore(); poly(c, FLASH); c.strokeStyle = '#fff3a0'; c.lineWidth = 1.4; c.stroke();
};
/** A gold collar round the conduit; x runs along it. */
const collar = (c: C, w: number, h: number) => { c.fillStyle = '#0a0d2e'; c.beginPath(); c.roundRect(-w / 2 - 1.2, -h / 2 - 1.2, w + 2.4, h + 2.4, 2.6); c.fill(); c.fillStyle = line(c, 0, -h / 2, 0, h / 2, '#fff2a8', '#ffd23a', '#b87808', '#7a4a04'); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 2); c.fill(); c.fillStyle = '#5a360470'; c.fillRect(-w * 0.12, -h / 2, w * 0.24, h); c.fillStyle = '#ffffff70'; c.fillRect(-w * 0.42, -h / 2, w * 0.12, h); };
function thunderFrame(c: C, m: Moment) {
  const { s, small } = m, p = special(m, 10, 2.6, 8), L = p < 0 ? 0 : ease(p / 0.08) * (1 - ease((p - 0.34) / 0.66));
  baked(c, 'thunder-rim' + small, -128, -128, 256, 256, (g) => {
    ring(g, 109.5, 26, '#0a0d2e'); ring(g, 109.5, 22, conic(g, -2.4, '#6a7ae0', '#26309a', '#38469e', '#141a50', '#2c3890', '#10143f', '#4656bc', '#1f2870', '#6a7ae0')); ring(g, 118.5, 2.4, '#a4b0ff'); ring(g, 115.5, 1.4, '#0a0d2e90');
    g.lineJoin = 'round'; ring(g, 108.5, 11, '#080a26'); if (!small) ring(g, 114.2, 0.9, '#7a8af0'); for (const [w, col] of [[4.4, '#8a5a0a'], [2.2, '#ffd93a']] as const) { g.strokeStyle = col; g.lineWidth = small ? w * 1.7 : w; vein(g, 0, 56); g.stroke(); }
    ring(g, 99.8, 4.6, '#7a5206'); ring(g, 99.5, 3.2, '#ffe03a'); ring(g, 98.7, 1, '#fffbd0');
    if (!small) for (const a of [2.95, 3.65, 4.35, 0.98]) put(g, ...at(a, 109.5), a + PI / 2, 1, () => collar(g, 11, 23));
  });
  // The charge: it runs along the groove and what it passes glows on for a while.
  for (const [pace, dir, q] of small ? [[0.62, 1, 0]] : [[0.62, 1, 0], [0.41, -1, 0.45]]) {
    const head = (q + (dir * s * pace) / TAU + 0.02 * drift(s, 0.8, q)) * 56, i = floor(head), n = small ? 9 : 15; c.lineCap = c.lineJoin = 'round';
    for (let j = n; j >= 0; j -= small ? 3 : 1) { const f = 1 - (j + (dir > 0 ? head - i : 1 - head + i)) / (n + 1); if (f <= 0) continue; const a = i - dir * j; vein(c, a, a + (small ? 3 : 1)); c.globalAlpha = f * 0.35; c.strokeStyle = '#ffd21e'; c.lineWidth = 9 * f + 2; c.stroke(); c.globalAlpha = f ** 0.8; c.strokeStyle = f > 0.7 ? '#fffbe0' : '#ffe94a'; c.lineWidth = small ? 5 : 1.6 + 2.2 * f; c.stroke(); }
    c.globalAlpha = 1;
  }
  // Bolts leave the ring only where it is free, on the left and over the top.
  for (let i = 0; i < (small ? 2 : 3); i++) { const b = beat(s, 3.1 + i * 0.57, i * 3 + 1); if (b.light <= 0) continue; const q = b.n * 7 + i * 31, a = PI * (0.98 + 0.2 * i + 0.16 * rnd(q)), e = a + (rnd(q + 2) > 0.5 ? 0.26 : -0.2), pts = strike(...at(a, 116), ...at(e, 162), q, 3); glow(c, ...at(a, 116), 17, '#ffe94a', 0.7 * b.light ** 2); zap(c, pts, small ? 5 : 2.5, b.grown, b.light, '#ffe94a', '#ffd21e', small ? FEW : HALO); }
  if (L > 0) { const g = ease(p / 0.14), u = at(-1.75, 134), v = at(-2.75, 140); zap(c, strike(82, -112, ...u, 77, 5), small ? 5.5 : 4, g * 1.6, L); zap(c, strike(...u, ...v, 78, 5), small ? 4.5 : 3, (g - 0.55) * 2.2, L); }
  // Clouds: one low on the left, one the gold bolt drops from.
  const x0 = 3 * drift(s, 0.3, 1), x1 = 3 * drift(s, 0.26, 4), low = beat(s, 4.3, 41).light, high = max(beat(s, 5.1, 44).light * 0.7, L);
  c.save(); c.translate(-146 + x0, 134); baked(c, 'thunder-low' + small, -8, -74, 176, 82, (g) => cumulus(g, 156, 56, 3, small)); if (low > 0) glow(c, 62, -30, 24, '#d8e0ff', 0.6 * low); c.restore();
  put(c, 123, 4, 0.06, 1, () => { sprite(c, 'emblem', -36, -82, 80, 166, emblem); const q = glint(s, 5.3, 3) * 0.5 + 0.8 * L; if (q > 0.02) { glow(c, 2, -8, 44, '#ffe94a', 0.45 * q); glow(c, 0, 4, 16, '#ffffff', 0.7 * q); } });
  c.save(); c.translate(56 + x1, -66); baked(c, 'thunder-high' + small, -8, -70, 118, 78, (g) => cumulus(g, 98, 52, 12, small)); if (high > 0) glow(c, 52, -27, 24, '#fff0a0', 0.65 * high); c.restore();
}
/** Clouds hanging in a strip as wide as the case; the ends meet, so it can drift on for ever. */
const sky = (k: Case, seed: number, y: number, size: number, dark: string, mid: string, lit: string) => (g: C) => { const l: [number, number, number][] = [], n = Math.round(k.w / (15 * size * k.s)); for (let i = 0; i < n; i++) { const x = ((i + 0.8 * rnd(i + seed)) / n) * k.w, r = (9 + 10 * rnd(i + seed + 3)) * size * k.s, Y = k.low * (y + 0.2 * (rnd(i + seed + 7) - 0.5)); for (const o of [-k.w, 0, k.w]) l.push([x + o, Y, r]); } l.sort((a, b) => a[1] - b[1]); g.fillStyle = dark; g.fillRect(0, -k.low, k.w, k.low * (1 + y * 0.8)); heap(g, l, dark, mid, lit); };
const SKY: [number, number, number, string, string, string, number][] = [[1, 0.42, 1.15, '#2a358c', '#36439c', '#5666c2', 3.2], [30, 0.24, 1, '#333f94', '#4a58b0', '#7c8bdc', 6.5], [60, 0.04, 0.85, '#232c78', '#5563b8', '#a5b2f4', 11]];
const thunderFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k, { s } = m;
  baked(c, 'thunder-face' + k.p + low, 0, 0, w, h, (g) => { fill(g, w, h, '#222b7a', '#1c2464', '#141a4a'); if (k.p === 'in') { for (let i = 0; i < 26; i++) glow(g, rnd(i) * w, rnd(i + 4) * h, (40 + 50 * rnd(i + 8)) * z, i % 2 ? '#3a48a8' : '#10143c', 0.22); } else { g.fillStyle = line(g, 0, 0, 0, low * 1.15, '#232c7c', '#3d4bb4', '#6070d4'); g.fillRect(0, 0, w, low * 1.05); g.fillStyle = line(g, 0, low, 0, h, '#1c246400', '#141a4a'); g.fillRect(0, low, w, h - low); } });
  if (k.p === 'in') return;
  c.save(); c.beginPath(); c.rect(0, 0, w, low * 1.1); c.clip();
  const p = special(m, 10, 2.6, 8), L = p < 0 ? 0 : ease(p / 0.08) * (1 - ease((p - 0.34) / 0.66));
  SKY.forEach(([seed, y, size, dark, mid, lit, pace], i) => {
    const o = (wrap((s * pace * z) / w) * w); for (const e of [o - w, o]) baked(c, 'thunder-sky' + i + low, e, 0, w, Math.ceil(low * 0.95), sky(k, seed, y, size, dark, mid, lit));
    // Light inside the clouds first, then the bolt that comes out of them.
    for (const j of [0, 1]) { const b = beat(s, 3.3 + i * 0.9 + j * 0.6, i * 11 + j * 5 + 70), x = w * (0.2 + 0.6 * rnd(b.n * 3 + i + j)); glow(c, x, low * (y + 0.1), 46 * z, i === 1 ? '#fff0a0' : '#a8b6ff', 0.55 * b.light); if (i < 2 && b.light > 0) zap(c, strike(x, low * 0.3, x + (rnd(b.n + i) - 0.5) * 34 * z, low * 1.06, b.n * 5 + i * 13 + j, 3), (1.5 - 0.4 * i) * z, b.grown, b.light, i ? '#ffe94a' : '#aebaff', i ? '#ffd21e' : '#6a7cff'); }
    if (i === 1 && L > 0) { const x = w * (k.shut ? 0.24 : 0.36); glow(c, x + 20 * z, low * 0.35, 60 * z, '#fff0a0', 0.6 * L); zap(c, strike(x, low * 0.2, x + 92 * z, low * 1.02, 91, 6), 2.7 * z, ease(p / 0.14), L); }
  });
  c.strokeStyle = '#c4d0ff'; c.lineWidth = 0.8 * z; c.globalAlpha = 0.42; c.beginPath(); for (let i = 0; i < 30; i++) { const f = wrap(s * (0.9 + 0.5 * rnd(i)) + rnd(i + 2)), x = rnd(i + 3 + floor(s * (0.9 + 0.5 * rnd(i)) + rnd(i + 2))) * w, y = low * (0.2 + 0.9 * f); c.moveTo(x, y); c.lineTo(x - 2.4 * z, y + 8 * z); } c.stroke(); c.restore();
};
/** How far round the case its four corners are: upper left, upper right, lower right, lower left. */
const corners = (k: Case) => [[0, 0], [k.w, 0], [k.w, k.h], [0, k.h]].map(([x, y]) => { let best = 0, far = Infinity; k.line.forEach(([a, b], i) => { const d = hypot(a - x, b - y); if (d < far) { far = d; best = i; } }); return best / k.line.length; });
const thunderTrim = (c: C, k: Case, m: Moment) => {
  const { s: z, w, h } = k, { s } = m, body = k.p === 'body', L = k.len, p = special(m, 10, 2.6, 8), light = p < 0 ? 0 : ease(p / 0.08) * (1 - ease((p - 0.34) / 0.66)), pt = (u: number, d: number): Point => { let o: Point = [0, 0]; spot(k, u, d * z, (x, y) => { o = [x, y]; }); return o; };
  const N = Math.round(L / (8 * z)), groove = (i: number) => pt(i / N, -0.4 + (rnd(((i % N) + N) % N) - 0.5) * 5.4), free = body && k.shut;
  edges(c, k, 'thunder', (g) => {
    rim(g, k, -0.6, 13, '#0a0d2e'); rim(g, k, -0.6, 10.6, line(g, 0, 0, w, h, '#5a6ad4', '#26309a', '#3d4bb4', '#1a2264', '#4656c4')); rim(g, k, 3.7, 1.2, '#b0bcff'); rim(g, k, -0.4, 6.4, '#070922');
    g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < N; i++) g.lineTo(...groove(i)); g.closePath(); g.strokeStyle = '#8a5a0a'; g.lineWidth = 2.8 * z; g.stroke(); g.strokeStyle = '#ffd93a'; g.lineWidth = 1.2 * z; g.stroke(); rim(g, k, -5.4, 1.5, '#ffe03a');
    round(k, -0.6 * z, 62 * z, (x, y, a) => put(g, x, y, a + PI / 2, z, () => collar(g, 7, 12.5)));
    // A gold bolt bent round each corner, holding the case.
    for (const u of corners(k)) { const top: Point[] = [], low: Point[] = []; for (let i = -5; i <= 5; i++) { const e = abs(i) / 5, o = (i % 2 ? 2 : -2) * (1 - e * 0.5), t = 5.2 * (1 - e) ** 0.7; top.push(pt(u + (i * 8.6 * z) / L, -0.8 + o + t)); low.push(pt(u + (i * 8.6 * z) / L, -0.8 + o * 0.6 - t * 0.9)); } poly(g, top.concat(low.reverse())); g.lineJoin = 'miter'; g.strokeStyle = '#0a0d2e'; g.lineWidth = 3.4 * z; g.stroke(); g.fillStyle = '#ffd02a'; g.fill(); g.strokeStyle = '#fff6b8'; g.lineWidth = 0.9 * z; g.stroke(); }
  });
  // All that moves stays on the conduit, clear of the buttons on either side; only a shut case may throw sparks upward.
  c.save(); if (free) { c.beginPath(); c.rect(-9 * z, -60 * z, w + 18 * z, h + 70 * z); outline(c, k, -7 * z); c.clip('evenodd'); } else { c.beginPath(); outline(c, k, 7 * z); outline(c, k, (body ? -7 : -5.4) * z); c.clip('evenodd'); }
  for (const [pace, dir, q] of [[74, 1, body ? 0 : 0.3], [52, -1, body ? 0.4 : 0.8]]) {
    const head = (q + (dir * s * pace * z) / L) * N, i = floor(head), n = 13; c.lineCap = c.lineJoin = 'round';
    for (let j = n; j >= 0; j--) { const f = 1 - (j + (dir > 0 ? head - i : 1 - head + i)) / (n + 1); if (f <= 0) continue; const a = i - dir * j; c.beginPath(); c.moveTo(...groove(a)); c.lineTo(...groove(a + 1)); c.globalAlpha = f * 0.35; c.strokeStyle = '#ffd21e'; c.lineWidth = (7 * f + 1) * z; c.stroke(); c.globalAlpha = f ** 0.8; c.strokeStyle = f > 0.7 ? '#fffbe0' : '#ffe94a'; c.lineWidth = (1.3 + 1.5 * f) * z; c.stroke(); }
    c.globalAlpha = 1; const [x, y] = groove(i + (dir > 0 ? 1 : 0)); glow(c, x, y, 13 * z, '#ffe94a', 0.8);
  }
  for (let i = 0; i < (body ? 4 : 2); i++) { const b = beat(s, 3.1 + i * 0.53, i * 5 + (body ? 11 : 50)); if (b.light <= 0) continue; const q = b.n * 7 + i * 17, u = (i + rnd(q)) / (body ? 4 : 2), [x0, y0] = pt(u, 0), [x1, y1] = pt(u + ((40 + 24 * rnd(q + 1)) * z) / L, 1); zap(c, strike(x0, y0, x1, y1, q, 2, -1), 1.7 * z, b.grown, b.light, '#ffe94a', '#ffd21e', FEW); }
  if (free) for (let i = 0; i < 2; i++) { const b = beat(s, 3.8 + i, i + 21); if (b.light > 0) { const x = w * (0.2 + 0.5 * i + 0.12 * rnd(b.n)), y = -16 * z; zap(c, strike(x, y, x + (rnd(b.n + 3) - 0.5) * 50 * z, y - 30 * z, b.n + i * 40, 2), 1.6 * z, b.grown, b.light); } }
  if (light > 0) { if (free) zap(c, strike(w * 0.3, -20 * z, w * 0.68, -40 * z, 65, 5), 2.6 * z, ease(p / 0.14), light); else if (body) zap(c, strike(...pt(0.3, 0), ...pt(0.3 + (120 * z) / L, 1), 66, 4, -1), 2.2 * z, ease(p / 0.14), light); }
  c.restore();
  // Clouds roll over the top edge.
  if (body) for (const [i, [at0, wide, high]] of ([[0.17, 0.27, 27], [0.52, 0.36, 31], [0.86, 0.2, 24]] as const).entries()) { const W = Math.round(w * wide), H = Math.round(high * z * (k.shut ? 1 : 0.68)), x = w * (at0 - wide / 2) + 4 * z * drift(s, 0.28 + i * 0.05, i * 2), y = (k.shut ? 6 : 10.5) * z, M = Math.ceil(4 * z); c.save(); c.translate(x, y); baked(c, 'thunder-roll' + i + k.shut, -M, -H - M * 2, W + 2 * M, H + 3 * M, (g) => cumulus(g, W, H, 40 + i * 9)); const b = beat(s, 4.1 + i, 90 + i).light; if (b > 0 || light > 0) glow(c, W * 0.5, -H * 0.42, H * 0.8, '#d4dcff', 0.5 * max(b, light)); c.restore(); }
};

/* ---------- Dragon ---------- */
const HIDE = '#063330';
/** One ring of the body, seen from the side: back up, belly down, scales lying over the ring behind it. Two kinds, so the rows interlock. */
function slice(c: C, odd: number, lit: boolean) {
  const rows: [number, string, string][] = [[-10.6, '#0c6e66', '#15988a'], [-5.6, '#17a48e', '#4fe6bc'], [-0.4, '#129584', '#2cc6a2'], [4.8, '#0b7268', '#189482']], o = (y: number) => 14 * (1 - ((y / 15) ** 2) * 0.2);
  if (!lit) { c.fillStyle = HIDE; c.beginPath(); c.ellipse(0, 0, 8, 15.4, 0, 0, TAU); c.fill(); }
  // Belly plate.
  c.beginPath(); c.moveTo(7, 7.2); c.quadraticCurveTo(-7, 6.4, -8.6, 9); c.quadraticCurveTo(-9, 13, -3, 14.6); c.lineTo(7, 14); c.closePath();
  if (lit) { c.fillStyle = '#ffd86a60'; c.fill(); } else { c.fillStyle = line(c, 0, 7, 0, 15, '#ffe9a0', '#f0b040', '#a86414'); c.fill(); c.strokeStyle = '#5a3208'; c.lineWidth = 0.9; c.stroke(); }
  for (let i = 3; i >= 0; i--) {
    const [y0, dark, light] = rows[i], y = y0 + (odd ? 1.3 : -1.3), x = -o(y) * 0.5 + (i % 2 === odd ? -2 : 1.2), r = 4;
    c.beginPath(); c.moveTo(9, y - r); c.lineTo(x + 5, y - r); c.quadraticCurveTo(x - 1, y - r * 0.8, x - 3.6, y); c.quadraticCurveTo(x - 1, y + r * 0.8, x + 5, y + r); c.lineTo(9, y + r); c.closePath();
    if (lit) { c.fillStyle = line(c, x - 4, 0, 8, 0, '#d8fff0', '#4fffc890', '#2affc000'); c.fill(); continue; }
    c.fillStyle = line(c, x - 4, 0, 9, 0, light, dark, HIDE); c.fill(); c.strokeStyle = HIDE; c.lineWidth = 0.8; c.stroke();
    c.strokeStyle = i === 1 ? '#c8ffe8' : '#9affdc80'; c.lineWidth = i === 1 ? 1.1 : 0.7; c.beginPath(); c.moveTo(x + 2.6, y - r * 0.72); c.quadraticCurveTo(x - 1, y - r * 0.5, x - 2.4, y - 0.3); c.stroke();
  }
}
/** Drawn small, scales would only be noise: broad light and dark rings instead. */
const plain = (c: C) => { c.fillStyle = HIDE; c.beginPath(); c.ellipse(0, 0, 11, 17.5, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-1, 0, 9, 14, 0, 0, TAU); c.fillStyle = line(c, 0, -14, 0, 14, '#0f9a86', '#5af0c4', '#1cb296', '#ffd76a', '#f0a830'); c.fill(); };
const ridge = (c: C) => { c.fillStyle = line(c, -10, -16, 5, 0, '#fff0a8', '#ffb52e', '#c85a10'); c.strokeStyle = '#6a2a04'; c.lineWidth = 1.3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(8, 3); c.quadraticCurveTo(3, -7, -11, -15); c.quadraticCurveTo(-7, -5, -8, 3); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = '#fff8d8a0'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(4, 0); c.quadraticCurveTo(0, -6, -7, -12); c.stroke(); };
const leg = (c: C) => {
  c.lineJoin = 'round'; c.fillStyle = '#fff0c0'; c.strokeStyle = '#6a3a08'; c.lineWidth = 0.9; for (const [x, y, a] of [[17, 14, -0.1], [15, 17.5, 0.35], [11.5, 19.5, 0.8]]) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(7, -2.5, 9, 3); c.quadraticCurveTo(4, 1, 0, 2); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  c.fillStyle = line(c, 0, -5, 6, 18, '#3ad8b0', '#129584', '#0a625a'); c.strokeStyle = HIDE; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-7, -2); c.bezierCurveTo(-6, -9, 7, -8, 8, 0); c.bezierCurveTo(8, 5, 10, 8, 16, 10); c.bezierCurveTo(21, 13, 16, 20, 11, 20); c.bezierCurveTo(6, 20, 3, 14, 0, 10); c.bezierCurveTo(-4, 7, -7, 3, -7, -2); c.closePath(); c.fill(); c.stroke();
};
/** The head from the side, looking along x. The jaw is apart, so it can open. */
const skull = (c: C) => {
  c.lineJoin = c.lineCap = 'round';
  const horn = (dx: number, dy: number, dark: boolean) => { c.save(); c.translate(dx, dy); c.fillStyle = line(c, 0, 0, -30, -24, dark ? '#a8641c' : '#e8a83a', dark ? '#d8a050' : '#fff0b8'); c.strokeStyle = '#6a2a04'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(5, 0); c.bezierCurveTo(-3, -13, -17, -17, -33, -20); c.bezierCurveTo(-24, -15, -22, -13, -19, -11); c.bezierCurveTo(-24, -10, -27, -8, -30, -5); c.bezierCurveTo(-22, -7, -12, -5, -6, 4); c.closePath(); c.fill(); c.stroke(); c.restore(); };
  horn(5, -13, true); horn(1, -10, false);
  c.fillStyle = line(c, 0, -18, 6, 14, '#3fe0b6', '#17a892', '#0c7a70'); c.strokeStyle = HIDE; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(-15, -13); c.bezierCurveTo(-8, -17, -2, -18, 5, -18); c.bezierCurveTo(12, -19, 15, -15, 18, -12); c.bezierCurveTo(24, -9, 28, -10, 33, -12); c.bezierCurveTo(39, -14, 46, -10, 46.5, -4); c.bezierCurveTo(47, 0, 45, 3, 42, 3); c.bezierCurveTo(36, 1, 30, 0, 24, 2); c.bezierCurveTo(17, 5, 12, 5, 7, 6); c.bezierCurveTo(5, 11, 0, 15, -6, 14); c.lineTo(-15, 13); c.closePath(); c.fill(); c.stroke();
  // Teeth under the lip.
  c.fillStyle = '#fffbe8'; c.strokeStyle = '#4a5a50'; c.lineWidth = 0.6; for (const [x, y, z] of [[41, 2.5, 1.3], [35.5, 1, 0.8], [30.5, 0.6, 0.8], [25.5, 1.8, 1]]) { c.beginPath(); c.moveTo(x - 1.8 * z, y - 0.5); c.lineTo(x - 0.3, y + 5 * z); c.lineTo(x + 1.7 * z, y - 0.5); c.closePath(); c.fill(); c.stroke(); }
  // Light along the snout, cheek plates, nostril.
  c.strokeStyle = '#b8ffe4'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(20, -9.5); c.bezierCurveTo(26, -7, 31, -8.5, 35, -10); c.stroke(); c.strokeStyle = '#0a5e58'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(43, 0); c.bezierCurveTo(36, -2.5, 28, -3, 20, 1); c.stroke();
  c.fillStyle = '#04211f'; c.beginPath(); c.ellipse(40, -7.3, 2.7, 1.7, -0.5, 0, TAU); c.fill();
  for (const [x, y] of [[-2, 9], [-8, 5], [-9, -2]]) { c.fillStyle = line(c, x - 5, y, x + 5, y, '#6cf0c8', '#129584'); c.strokeStyle = HIDE; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 5, y - 4); c.quadraticCurveTo(x - 4, y - 4.5, x - 7, y + 1); c.quadraticCurveTo(x - 1, y + 5, x + 5, y + 3.5); c.closePath(); c.fill(); c.stroke(); }
  // Eye under a heavy gold brow.
  c.fillStyle = '#04211f'; c.beginPath(); c.ellipse(11, -7.6, 7, 4.6, 0.22, 0, TAU); c.fill(); c.fillStyle = line(c, 5, -9, 17, -5, '#ff9a1a', '#fff27a'); c.beginPath(); c.ellipse(11.5, -7, 5.4, 3.3, 0.22, 0, TAU); c.fill(); c.fillStyle = '#1a0800'; c.beginPath(); c.ellipse(12.5, -7, 1.2, 3.1, 0.1, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(10, -8.2, 0.9, 0, TAU); c.fill();
  c.fillStyle = line(c, 0, -18, 6, -8, '#fff0a8', '#f0a52a'); c.strokeStyle = '#6a2a04'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(20, -8.5); c.bezierCurveTo(14, -15, 5, -17, -5, -19); c.bezierCurveTo(-1, -14, 6, -11, 20, -8.5); c.closePath(); c.fill(); c.stroke();
};
const jaw = (c: C) => { c.lineJoin = 'round'; c.fillStyle = '#fffbe8'; c.strokeStyle = '#4a5a50'; c.lineWidth = 0.6; for (const [x, z] of [[33, 1.2], [27, 0.8], [21, 0.8]]) { c.beginPath(); c.moveTo(x - 1.7 * z, 1); c.lineTo(x + 0.6, -4.5 * z); c.lineTo(x + 1.7 * z, 1); c.closePath(); c.fill(); c.stroke(); } c.fillStyle = line(c, 0, -2, 0, 9, '#1cae96', '#0a625a'); c.strokeStyle = HIDE; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-6, -3); c.bezierCurveTo(8, 1, 22, 0.5, 35, -0.5); c.bezierCurveTo(40, 0, 38, 5, 33, 6); c.bezierCurveTo(20, 8, 8, 10, -4, 8); c.closePath(); c.fill(); c.stroke(); c.fillStyle = line(c, 0, 3, 0, 9, '#ffe08a', '#c07a1c'); c.beginPath(); c.moveTo(31, 5); c.bezierCurveTo(20, 7, 8, 8.5, -3, 7); c.bezierCurveTo(8, 4, 20, 4, 31, 5); c.fill(); };
interface Serpent { s: number; p: number; /** Length of the body, and its half width. */ len: number; w: number; /** Size of the head. */ head: number; /** Where along the body legs grow. */ legs: number[]; small?: boolean; /** Between two rings of scales, as a share of the width. */ step?: number; /** The way it goes: how far behind the head, to a point and the outward direction. */ way: (d: number) => [number, number, number]; /** How far the breath reaches, and how much it bends round. */ reach: number; bend: number }
/** A curl of mane or whisker: a tapering line in which waves run to the tip. */
function curl(c: C, x: number, y: number, a: number, l: number, w: number, s: number, seed: number, bend: number) {
  const L: Point[] = [], R: Point[] = []; for (let j = 0; j <= 6; j++) { const b = a + bend * (j / 6) + 0.11 * j * sin(s * 2.3 - j * 0.8 + seed * 2.1), o = w * (1 - j / 6) ** 0.8; L.push([x - sin(b) * o, y + cos(b) * o]); R.push([x + sin(b) * o, y - cos(b) * o]); x += cos(b) * (l / 6); y += sin(b) * (l / 6); } poly(c, L.concat(R.reverse())); c.fill();
}
function serpent(c: C, o: Serpent) {
  const { s, p, len, w, small } = o, t = p * 3.2, inhale = p < 0 ? 0 : ease(t / 0.7) * (1 - ease((t - 0.7) / 0.4)), blow = p < 0 ? 0 : ease((t - 0.75) / 0.35) * (1 - ease((t - 2.3) / 0.7));
  const wide = (q: number) => w * (0.82 + 0.18 * min(1, q / 0.1)) * max(0.1, min(1, (1 - q) * 1.9) ** 0.8), all: [number, number, number, number, number][] = [];
  for (let d = 0; d < len; ) { const q = d / len, z = wide(q), [x, y, a] = o.way(d); all.push([x, y, a, (z * (1 + 0.045 * sin(s * 1.7 - q * 7) + 0.12 * inhale * max(0, 1 - q * 3))) / 14, q]); d += z * (small ? 1.1 : o.step ?? 0.84); }
  const n = all.length, end = all[n - 1];
  c.fillStyle = '#c8620e'; c.save(); c.translate(end[0], end[1]); c.rotate(end[2] + PI / 2); for (const [a, l, col] of [[2.8, 24, '#e0761a'], [3.5, 26, '#e0761a'], [3.14, 30, '#ffc04a']] as const) { c.fillStyle = col; curl(c, w * 0.15, 0, a, (l * w) / 14, w * 0.2, s, a, 0); } c.restore();
  for (let i = n - 1; i > 1; i -= small ? 4 : 2) { const [x, y, a, z] = all[i]; if (z < 0.16) continue; put(c, x + cos(a) * 11.5 * z, y + sin(a) * 11.5 * z, a + PI / 2, z * (small ? 1.5 : 0.98), () => sprite(c, 'ridge', -13, -17, 24, 22, ridge)); }
  const legs = small ? [] : o.legs.map((q) => all.findIndex((v) => v[4] >= q));
  for (let i = n - 1; i >= 0; i--) {
    const [x, y, a, z, q] = all[i], e = small ? 0 : max(0, cos((q * 1.7 + s * 0.27) * TAU)) ** 14 * 0.75 + (p >= 0 && t < 1.2 ? max(0, 1 - abs(q - (1 - t / 0.95)) * 7) : 0);
    c.save(); c.translate(x, y); c.rotate(a + PI / 2); c.scale(z, z);
    if (small) sprite(c, 'plain', -12, -18, 24, 36, plain); else { sprite(c, 'slice' + (i % 2), -13, -17, 24, 34, (g) => slice(g, i % 2, false)); if (e > 0.03) { c.globalAlpha = min(1, e); sprite(c, 'lit' + (i % 2), -13, -17, 24, 34, (g) => slice(g, i % 2, true)); c.globalAlpha = 1; } }
    if (legs.includes(i)) { c.rotate(0.28 * sin(s * 1.6 + q * 9)); sprite(c, 'leg', -10, -10, 40, 36, leg); }
    c.restore();
  }
  const [x, y, a] = all[0], open = 0.1 + 0.05 * drift(s, 1.3, 3) + 0.14 * inhale + 0.4 * blow;
  put(c, x, y, a + PI / 2 + 0.07 * drift(s, 0.9, 1) - 0.13 * inhale + 0.07 * blow, o.head, () => {
    // Mane, streaming back.
    if (!small) for (const [i, [mx, my, ma, l, ww, col]] of ([[-6, 9, 2.75, 25, 4, '#d8640e'], [-9, 2, 3, 30, 5, '#e88a1e'], [-8, -7, 3.3, 27, 4.6, '#d8640e'], [-6, 5, 2.9, 20, 3.6, '#ffc850'], [-8, -3, 3.15, 23, 3.6, '#ffd86a']] as const).entries()) { c.fillStyle = col; curl(c, mx, my, ma, l, ww, s, i, i < 2 ? -0.2 : 0.15); }
    if (blow > 0.02) { const jet: Tongue[] = [], far: Tongue[] = [], l = o.reach * blow; for (let i = 0; i < (small ? 3 : 7); i++) { const e = ((i % 7) - 3) * 0.085 * (small ? 2 : 1) + 0.05 * drift(s, 5, i); jet.push(tongue(s * 1.5, 38 + 2 * rnd(i), 5, l * (0.78 + 0.35 * rnd(i + 2)), (small ? 9 : 6.5) + l * 0.045, i + 200, (X) => { const b = e + (X - 38) * o.bend; return [cos(b), sin(b)]; }, 0.5)); if (i % 2) far.push(tongue(s * 1.2, 40, 5, l * 1.15, 11, i + 220, (X) => { const b = e * 1.4 + (X - 38) * o.bend; return [cos(b), sin(b)]; }, 0.6)); } glow(c, 44 + l * 0.35, 5 + l * l * 0.06 * o.bend, l * 0.42, '#ff6a10', 0.5 * blow); burn(c, far, FAR); burn(c, jet, FIRE); }
    if (open > 0.02) { c.fillStyle = '#5a0f14'; c.beginPath(); c.moveTo(4, 3); c.lineTo(38, 1); c.lineTo(5 + cos(open) * 32, 6 + sin(open) * 32); c.lineTo(4, 11); c.closePath(); c.fill(); if (blow > 0 || inhale > 0) glow(c, 26, 5, 15, '#ffb03a', max(blow, inhale)); }
    put(c, 5, 5.5, open, 1, () => sprite(c, 'jaw', -8, -8, 50, 20, jaw)); sprite(c, 'skull' + (small ? 1 : 0), -36, -38, 86, 56, small ? (g) => { g.strokeStyle = HIDE; g.lineWidth = 7; g.lineJoin = 'round'; poly(g, [[-15, -13], [5, -18], [33, -12], [46, -4], [42, 3], [7, 6], [-6, 14]]); g.stroke(); skull(g); g.fillStyle = '#fff27a'; g.beginPath(); g.arc(12, -7, 6, 0, TAU); g.fill(); g.fillStyle = '#1a0800'; g.beginPath(); g.arc(13, -7, 2.4, 0, TAU); g.fill(); } : skull);
    if (!small) { c.globalAlpha = 0.4 + 0.25 * drift(s, 1.1, 5) + 0.35 * max(inhale, blow); glow(c, 11.5, -7, 11, '#ffd84a', 0.8); c.globalAlpha = 1; c.fillStyle = '#8a4a08'; curl(c, 40, -3, 1.1, 41, 1.9, s, 4, 1.5); curl(c, 38, -9, -1.2, 37, 1.9, s, 6, -1.4); c.fillStyle = '#ffe9a0'; curl(c, 40, -3, 1.1, 40, 1.2, s, 4, 1.5); curl(c, 38, -9, -1.2, 36, 1.2, s, 6, -1.4); }
    // Only a wisp from the nostril while it waits.
    if (blow < 0.1) for (let i = 0; i < (small ? 0 : 4); i++) { const f = wrap(s * 0.55 + i / 4 + 0.1 * rnd(i)), v = sin(s * 1.3 + i * 2 + f * 4) * 4 * f; glow(c, 46 + 19 * f, -7 - 7 * f + v, 2 + 5 * f, i % 2 ? '#ff8a2a' : '#ffc45a', 0.6 * sin(f * PI)); }
  });
}
function dragonFrame(c: C, m: Moment) {
  const { s, small } = m, p = special(m, 12, 3.2, 6), turn = s * 0.4 + 0.16 * sin(s * 0.9) - 0.4;
  if (!small) baked(c, 'dragon-heat', -130, -130, 260, 260, (g) => { ring(g, 104, 13, '#04282680'); ring(g, 99, 2.4, '#8a5a10'); ring(g, 98.7, 1.3, '#ffd86a'); }); else ring(c, 101, 5, '#043330');
  serpent(c, { s, p, small, len: 545, w: small ? 15 : 14, head: small ? 1.35 : 1.02, legs: [0.17, 0.5], reach: 82, bend: 0.0105, way: (d) => { const a = turn - d / 113, r = 113 + 4.6 * sin(d * 0.028 + s * 2.1) * min(1, d / 130) + 1.4 * sin(s * 1.3); return [cos(a) * r, sin(a) * r, a - 0.115 * cos(d * 0.028 + s * 2.1) * min(1, d / 130)]; } });
}
const dragonFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k, { s } = m, r = (k.p === 'in' ? 13 : 15) * z, scale = (g: C, x: number, y: number, q: number, lit: boolean) => {
    g.beginPath(); g.moveTo(x - r * 0.56, y - r * 0.5); g.bezierCurveTo(x - r * 0.62, y + r * 0.1, x - r * 0.3, y + r * 0.42, x, y + r * 0.62); g.bezierCurveTo(x + r * 0.3, y + r * 0.42, x + r * 0.62, y + r * 0.1, x + r * 0.56, y - r * 0.5); g.closePath();
    if (lit) { g.fillStyle = line(g, 0, y - r * 0.5, 0, y + r * 0.6, '#4fffc800', '#6affd0a0', '#e0fff4'); g.fill(); return; }
    g.fillStyle = line(g, x - r * 0.4, y - r * 0.5, x + r * 0.3, y + r * 0.6, HIDE, q > 0.5 ? '#0f7a6e' : '#0c6a62', q > 0.5 ? '#26b095' : '#1b9a86'); g.fill(); g.strokeStyle = '#04211f'; g.lineWidth = 1.1 * z; g.stroke(); g.strokeStyle = '#8affd870'; g.lineWidth = 0.9 * z; g.beginPath(); g.moveTo(x - r * 0.46, y); g.quadraticCurveTo(x - r * 0.3, y + r * 0.36, x, y + r * 0.52); g.stroke();
  };
  baked(c, 'dragon-face' + k.p + low, 0, 0, w, h, (g) => {
    // Two scales make three rows, and the rows are laid over each other: drawing every scale would hold up the first picture.
    g.fillStyle = HIDE; g.fillRect(0, 0, w, h); for (let y = floor(h / (r * 0.55)) + 1, n = 0; y >= 0; y--) { const v = n++ % 3, W = Math.ceil(w + 3 * r); g.save(); g.translate(((y % 2) * 0.5 - floor(rnd(y) * 2)) * r, y * r * 0.55); baked(g, 'dragon-row' + v + r, 0, -r, W, r * 2, (e) => { for (let x = 0; x * r <= W; x++) { const q = rnd(x * 3.7 + v * 51) > 0.5 ? 1 : 0; sprite(e, 'dragon-scale' + q + r, -r, -r, r * 2, r * 2, (j) => scale(j, 0, 0, q, false), x * r, 0); } }); g.restore(); }
    g.fillStyle = line(g, 0, 0, 0, h, '#0b474400', '#04262aa0'); g.fillRect(0, 0, w, h); g.fillStyle = line(g, 0, 0, 0, low, '#02181a90', '#02181a00'); g.fillRect(0, 0, w, low); });
  if (k.p === 'in') return;
  // Energy goes through the scales in a slanting, uneven front.
  const p = special(m, 12, 3.2, 6), boost = p < 0 ? 0 : sin(p * PI);
  for (let y = 0; y * r * 0.55 < low + r; y++) for (let x = 0; x <= w / r + 1; x++) { const X = (x + (y % 2) * 0.5) * r, Y = y * r * 0.55, e = max(0, cos((X - Y * 0.8) / (150 * z) - s * 0.75 + 0.7 * rnd(x + y * 31))) ** 9 * (0.55 + 0.3 * boost); if (e > 0.08) { c.globalAlpha = e; sprite(c, 'dragon-lit' + r, -r, -r, r * 2, r * 2, (g) => scale(g, 0, 0, 0, true), X, Y); } }
  c.globalAlpha = 1; for (let i = 0; i < 4; i++) { const x = wrap(rnd(i) + (s * (3 + 2 * rnd(i + 3)) * z) / (w + 120 * z)) * (w + 120 * z) - 60 * z, y = low * (0.35 + 0.5 * rnd(i + 5)); c.save(); c.translate(x, y); c.scale(3.2, 0.62); glow(c, 0, 0, 17 * z, '#a8ffe4', 0.17); c.restore(); }
};
const dragonTrim = (c: C, k: Case, m: Moment) => {
  const { s: z, len: L, w, h } = k, { s } = m, p = special(m, 12, 3.2, 6);
  // The edge itself is hide: the same rings of scales as the dragon, asleep.
  edges(c, k, 'dragon', (g, seen) => { rim(g, k, -0.6, 12.6, '#04211f'); round(k, -0.2 * z, 5.6 * z, (x, y, a, i) => { if (seen(x, y)) put(g, x, y, a + PI / 2, 0.42 * z, () => sprite(g, 'slice' + (i % 2), -13, -17, 24, 34, (q) => slice(q, i % 2, false))); }); rim(g, k, -5.8, 2.2, '#7a4e10'); rim(g, k, -5.8, 1.2, '#ffd05a'); });
  if (k.p !== 'body') { for (let i = 0; i < 5; i++) spot(k, (s * 34 * z) / L - (i * 9 * z) / L, 0, (x, y) => glow(c, x, y, (11 - i * 1.6) * z, '#5affc8', 0.5 - i * 0.09)); return; }
  // One dragon. It keeps its head in the open strip above the screen, its body on the top and the outer side.
  const nose = w * (k.shut ? 0.31 : 0.4) + (k.shut ? 0.03 : 0.07) * w * drift(s, 0.34, 2), corner = corners(k)[0], len = min(560 * z, nose + h - 34 * z), sink = 12 * z, neck = 82 * z, f = 0.036 / z;
  c.save(); c.beginPath(); c.rect(-20 * z, -60 * z, w + 14 * z, h + 80 * z); c.clip();
  serpent(c, { s, p, len, w: 7.7 * z, step: 0.95, legs: [0.2], head: 0.92 * z, reach: 74, bend: 0, way: (d) => { let o: [number, number, number] = [0, 0, 0]; const q = min(1, d / (80 * z)), e = clamp(d / neck); spot(k, corner + (nose - d) / L, 0.9 * z - sink * (1 - ease(e)) + 1.1 * sin(d * f + s * 1.7) * q * z, (x, y, a) => { o = [x, y, a - 0.04 * cos(d * f + s * 1.7) * q + ((sink / neck) * 6 * e * (1 - e))]; }); return o; } });
  c.restore();
};

/* ---------- Space ---------- */
interface World { r: number; hues: [string, string, string]; bands?: string[]; pits?: boolean; belt?: string }
const WORLDS: World[] = [{ r: 16, hues: ['#ffe2a0', '#e8935a', '#6a2430'], bands: ['#fff0c8', '#b8562e', '#ffd098', '#c86a3a'], belt: '#ffe9b8' }, { r: 11, hues: ['#b0f4ff', '#2f86e0', '#0e2468'], bands: ['#e8fcff', '#4fc0a0'] }, { r: 13, hues: ['#ffc8f6', '#c04fc8', '#40105a'], bands: ['#ffe0fa', '#8a2a9a', '#f090e0'] }, { r: 7.5, hues: ['#e8ffc0', '#62b85a', '#1c4a38'], pits: true }];
/** A lit ball: the light always comes from the upper left, the far side falls into shadow. */
function planet(c: C, i: number) {
  const { r, hues, bands, pits, belt } = WORLDS[i], loop = (from: number, to: number) => { if (!belt) return; for (const [k, w, col] of [[1.95, 2.8, '#c08a5a'], [1.72, 2.6, belt], [1.5, 1.4, '#8a5a4a']] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(0, 0, r * k, r * k * 0.27, 0, from, to); c.stroke(); } };
  glow(c, 0, 0, r * 1.7, hues[1], 0.35); c.save(); c.rotate(0.42); loop(PI, TAU);
  c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip(); c.fillStyle = hues[1]; c.fillRect(-r, -r, r * 2, r * 2);
  bands?.forEach((col, j) => { const y = mix(-0.75, 0.7, (j + 0.3) / bands.length) * r; c.fillStyle = col + 'a0'; c.beginPath(); c.moveTo(-r, y); c.bezierCurveTo(-r * 0.4, y + r * 0.2, r * 0.3, y - r * 0.06, r, y + r * 0.1); c.lineTo(r, y + r * 0.3); c.bezierCurveTo(r * 0.3, y + r * 0.16, -r * 0.3, y + r * 0.42, -r, y + r * 0.22); c.fill(); });
  if (pits) for (const [x, y, q] of [[-0.3, -0.2, 0.26], [0.3, 0.25, 0.32], [-0.35, 0.5, 0.18], [0.35, -0.5, 0.16]]) { c.fillStyle = '#2f7a4a'; c.beginPath(); c.arc(x * r, y * r, q * r, 0, TAU); c.fill(); c.strokeStyle = '#d8ffb0'; c.lineWidth = 0.6; c.beginPath(); c.arc(x * r, y * r, q * r, 0.4, 2.4); c.stroke(); }
  if (belt) { c.strokeStyle = '#3a102090'; c.lineWidth = r * 0.16; c.beginPath(); c.ellipse(0, -r * 0.1, r * 1.5, r * 0.36, 0, 0, PI); c.stroke(); } c.restore(); c.rotate(-0.42);
  c.beginPath(); c.arc(0, 0, r, 0, TAU); let g = c.createRadialGradient(-r * 0.45, -r * 0.5, r * 0.1, -r * 0.2, -r * 0.25, r * 1.32); g.addColorStop(0, hues[0]); g.addColorStop(0.3, hues[0] + '30'); g.addColorStop(0.55, hues[2] + '00'); g.addColorStop(0.85, hues[2] + 'd8'); g.addColorStop(1, '#0a0420f0'); c.fillStyle = g; c.fill();
  c.strokeStyle = line(c, -r, -r, r * 0.4, r * 0.4, hues[0], hues[0] + '00'); c.lineWidth = r * 0.1; c.beginPath(); c.arc(0, 0, r * 0.96, 0, TAU); c.stroke(); c.rotate(0.42); loop(0, PI); c.restore();
}
const world = (c: C, i: number, x: number, y: number, z: number) => put(c, x, y, 0, z, () => sprite(c, 'world' + i, -34, -34, 68, 68, (g) => planet(g, i)));
const moon = (c: C, x: number, y: number, r: number) => put(c, x, y, 0, r / 4, () => sprite(c, 'moon', -5, -5, 10, 10, (g) => { const f = g.createRadialGradient(-1.5, -1.6, 0.3, 0, 0, 4.6); f.addColorStop(0, '#ffffff'); f.addColorStop(0.5, '#cfc6ea'); f.addColorStop(1, '#3a2a68'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill(); }));
const DUST = ['#8a5bff', '#ff6ad5', '#38b6ff', '#5a2fd0'];
/** Tapering light along any way; f runs from the head (0) to the end of the tail (1). */
function comet(c: C, way: (f: number) => Point, w: number, light: number) {
  if (light <= 0) return; const n = 16, was = c.globalAlpha; c.lineCap = 'round';
  for (let i = n - 1; i >= 0; i--) { const f = i / n; c.beginPath(); c.moveTo(...way(f + 1.15 / n)); c.lineTo(...way(f)); c.globalAlpha = was * light * (1 - f) ** 1.7; c.strokeStyle = f < 0.22 ? '#ffffff' : f < 0.55 ? '#bfe4ff' : '#c08aff'; c.lineWidth = w * (1 - f) ** 0.8 + 0.3; c.stroke(); }
  c.globalAlpha = was; const [x, y] = way(0); glow(c, x, y, w * 5, '#7ac8ff', 0.7 * light); glow(c, x, y, w * 2.2, '#ffffff', light);
}
function galaxyFrame(c: C, m: Moment) {
  const { s, small } = m, p = special(m, 9, 1.9, 5);
  const cloud = (i: number) => (g: C) => { for (let j = 0; j < 150; j++) { const a = rnd(j + i * 200) * TAU, arm = sin(a * (i ? 3 : 2) + i * 2), r = 108 + (13 + 13 * arm) * rnd(j + 9 + i) + 8 * rnd(j + 4), z = 7 + 16 * rnd(j + 8 + i); glow(g, ...at(a, min(r, 164 - z)), z, arm > 0.3 && rnd(j + 2) > 0.35 ? (i ? '#38b6ff' : '#ff6ad5') : DUST[i ? 3 : 0], 0.17 + 0.13 * max(0, arm)); } for (let j = 0; j < (small ? 0 : 26); j++) { const a = rnd(j + i * 40 + 700) * TAU, r = 116 + 18 * rnd(j + 71), l = 0.12 + 0.25 * rnd(j + 72); g.strokeStyle = ['#ffb0ee', '#a8c8ff', '#c8a8ff'][j % 3] + '20'; g.lineWidth = 2 + 4 * rnd(j + 73); g.beginPath(); for (let q = 0; q <= 8; q++) g.lineTo(...at(a + (l * q) / 8, r + 5 * sin(q * 0.6 + j))); g.stroke(); } };
  for (const i of small ? [0] : [0, 1]) { c.save(); c.rotate(i ? -s * 0.03 : s * 0.045); baked(c, 'galaxy-cloud' + i + small, -168, -168, 336, 336, cloud(i)); c.restore(); }
  // Stars at three depths, the near ones faster and bigger.
  if (!small) ([[34, 0.018, 0.8, '#b8a8ff'], [22, 0.045, 1.2, '#cfe6ff'], [11, 0.1, 1.9, '#ffffff']] as const).forEach(([n, pace, r, col], d) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < n; i++) { const [x, y] = at(rnd(i + d * 50) * TAU + s * pace, 117 + 44 * rnd(i + d * 50 + 9)); dot(c, x, y, r * (0.7 + 0.5 * rnd(i))); } c.fill(); });
  for (let i = 0; i < (small ? 3 : 5); i++) { const [x, y] = at(i * 1.32 + 0.5 + s * 0.06, 130 + 14 * rnd(i + 3)), q = 0.45 + 0.55 * glint(s, 5 + i, i); glow(c, x, y, 8 * q + 3, ['#ff9ae8', '#8ad4ff', '#c8a8ff'][i % 3], 0.6); star(c, x, y, (small ? 11 : 6.5) * q, '#ffffff', q); }
  // Every world winds round the ring: out in front of it, then behind it.
  const all = WORLDS.map((_, i) => { const a = s * [0.17, 0.23, 0.14, 0.3][i] + [-0.9, 1.4, 3.1, 4.5][i], b = s * [0.5, 0.71, 0.43, 0.9][i] + i * 1.9, z = sin(b); return { i, a, z, x: cos(a) * (120 + 11 * cos(b)), y: sin(a) * (120 + 11 * cos(b)), size: (small ? 1.25 : 1) * (1 + 0.2 * z) }; }).filter((q) => !small || q.i !== 3).sort((q, r) => q.z - r.z);
  const show = (q: (typeof all)[number]) => { const o = s * 1.1, mz = sin(o), X = q.x + cos(o) * 19 * q.size, Y = q.y + (sin(o) * 6 - cos(o) * 6) * q.size; if (q.i === 1 && !small && mz < 0) moon(c, X, Y, 3.2 * q.size); world(c, q.i, q.x, q.y, q.size); if (q.i === 1 && !small && mz >= 0) moon(c, X, Y, 3.8 * q.size); };
  for (const q of all) if (q.z < 0) show(q);
  baked(c, 'galaxy-rim', -118, -118, 236, 236, (g) => {
    ring(g, 106.5, 16, '#0a0524'); ring(g, 106.5, 13, conic(g, -2.3, '#7a4af0', '#2a1468', '#120a38', '#c040a8', '#3a1a80', '#120a38', '#2a62d8', '#1c0f50', '#7a4af0'));
    g.save(); band(g, 100, 113); g.clip('evenodd'); for (let i = 0; i < 40; i++) glow(g, ...at(rnd(i) * TAU, 100 + 13 * rnd(i + 3)), 4 + 9 * rnd(i + 5), DUST[i % 3], 0.35); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 90; i++) dot(g, ...at(rnd(i + 20) * TAU, 100 + 13 * rnd(i + 23)), 0.3 + 0.6 * rnd(i + 25)); g.fill(); g.restore();
    ring(g, 110.5, 1.6, '#ffffff38'); ring(g, 114, 1.5, '#b48aff'); ring(g, 98.8, 3, '#5a2a9a'); ring(g, 98.6, 1.5, '#ffb0f0');
  });
  // Light passing over the rim, and the shadow of whatever is in front.
  if (!small) for (let i = 0; i < 9; i++) { const f = i / 9, [x, y] = at(s * 0.32 - f * 0.9, 106.5); glow(c, x, y, 8 * (1 - f) + 2, i % 2 ? '#ff9ae8' : '#a8b8ff', 0.5 * (1 - f)); }
  for (const q of all) if (q.z >= 0) { if (!small) { c.save(); c.beginPath(); c.arc(0, 0, 114, 0, TAU); c.arc(0, 0, 99, 0, TAU, true); c.clip(); glow(c, q.x + 7 * q.z, q.y + 9 * q.z, WORLDS[q.i].r * 1.6 * q.size, '#05021a', 0.85 * min(1, q.z * 3)); c.restore(); } show(q); }
  if (p >= 0) { const e = p ** 0.8, head = -2.75 + 2.6 * e; comet(c, (f) => at(head - f * 0.85 * min(1, p * 4) * (1 - 0.4 * p), 137 + 13 * sin((head - f * 0.85) * 1.1 + 1.6)), small ? 9 : 4.6, ease(p / 0.12) * (1 - ease((p - 0.7) / 0.3))); if (!small) for (let i = 0; i < 9; i++) { const b = i / 9, t = p - b * 0.8; if (t > 0) { const [x, y] = at(-2.75 + 2.6 * b, 141 + 14 * (rnd(i) - 0.5) + 12 * t); glow(c, x, y, 3.4, i % 2 ? '#a8dcff' : '#e0b0ff', (1 - clamp(t / 0.55)) * 0.9); } } }
}
/** A far spiral, seen aslant. */
const spiral = (g: C, r: number) => { for (let i = 0; i < 260; i++) { const f = rnd(i) ** 0.8, a = f * 7.5 + (i % 2) * PI + (rnd(i + 3) - 0.5) * 0.8, [x, y] = at(a, f * r * 0.92); glow(g, x, y, r * (0.05 + 0.1 * rnd(i + 5)) * (1.2 - f), f < 0.3 ? '#ffe0f4' : ['#ff8ae0', '#8ab4ff', '#b07aff'][i % 3], 0.42 * (1.1 - f)); } glow(g, 0, 0, r * 0.4, '#ffd8f0', 0.9); glow(g, 0, 0, r * 0.18, '#ffffff', 1); };
const galaxyFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k, { s } = m;
  baked(c, 'galaxy-face' + k.p + low, 0, 0, w, h, (g) => { fill(g, w, h, '#1c0e50', '#241260', '#0c0628'); for (let i = 0; i < 26; i++) glow(g, rnd(i) * w, rnd(i + 3) * h, (40 + 50 * rnd(i + 6)) * z, ['#7a35e8', '#d83ab0', '#2a80e8'][i % 3], k.p === 'in' ? 0.16 : 0.3); g.fillStyle = '#d8ccff'; g.beginPath(); for (let i = 0; i < (w * h) / (420 * z * z); i++) dot(g, rnd(i + 20) * w, rnd(i + 40) * h, (0.25 + 0.6 * rnd(i + 60) ** 3) * z); g.globalAlpha = 0.75; g.fill(); });
  if (k.p === 'in') return;
  c.save(); c.beginPath(); c.rect(0, 0, w, low * 1.1); c.clip(); const H = Math.ceil(low * 1.2);
  // Two veils of nebula, the farther one slower.
  for (const i of [0, 1]) { const o = wrap((s * [1.6, 3.6][i] * z) / w) * w; for (const e of [o - w, o]) baked(c, 'galaxy-veil' + i + low, e, 0, w, H, (g) => { for (let j = 0; j < 44; j++) { const x = rnd(j + i * 90) * w, y = low * (0.55 + 0.33 * sin((x / w) * TAU * (i + 1) + i * 2) + 0.35 * (rnd(j + 7) - 0.5)), r = (12 + 22 * rnd(j + 5)) * z; for (const q of [-w, 0, w]) glow(g, x + q, y, r, (i ? ['#ff5ac8', '#b04af0'] : ['#3a8aff', '#7a3af0'])[j % 2], i ? 0.2 : 0.24); } }); }
  put(c, w * (k.shut ? 0.32 : 0.46), low * 0.52, 0, 1, () => { c.rotate(-0.3); c.scale(1, 0.46); c.rotate(s * 0.07); const r = low * 0.62; sprite(c, 'spiral' + low, -r, -r, r * 2, r * 2, (g) => spiral(g, r)); });
  ([[24, 1.5, 0.55, '#b8a8ff'], [16, 4.2, 0.9, '#cfe6ff'], [8, 9.5, 1.45, '#ffffff']] as const).forEach(([n, pace, r, col], d) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < n; i++) dot(c, wrap(rnd(i + d * 40) + (s * pace * z) / w) * w, rnd(i + d * 40 + 5) * low * 1.05, r * z * (0.7 + 0.5 * rnd(i))); c.fill(); });
  for (let i = 0; i < 3; i++) star(c, wrap(rnd(i + 210) + (s * 6 * z) / w) * w, low * (0.2 + 0.6 * rnd(i + 5)), 5 * z * (0.4 + 0.6 * glint(s, 6 + i, i)), '#ffe8ff', 0.85);
  const p = special(m, 9, 1.9, 5); if (p >= 0) { const X = w * (0.1 + 0.85 * p ** 0.85), Y = low * (0.12 + 0.62 * p); comet(c, (f) => [X - f * 88 * z * min(1, p * 4), Y - f * low * 0.42 * min(1, p * 4)], 3 * z, ease(p / 0.12) * (1 - ease((p - 0.72) / 0.28))); } c.restore();
};
const galaxyTrim = (c: C, k: Case, m: Moment) => {
  const { s: z, len: L, w, h } = k, { s } = m, body = k.p === 'body', p = special(m, 9, 1.9, 5);
  const all = (body ? [0, 1, 2, 3] : [1, 2]).map((i) => { const b = s * [0.5, 0.71, 0.43, 0.9][i] + i * 1.9 + (body ? 0 : 2), q = { i, z: sin(b), u: (s * [9, 13, 7.5, 16][i] * z) / L + [0.13, 0.4, 0.64, 0.88][i] + (body ? 0 : 0.27), d: (2.5 + 3 * cos(b)) * z, x: 0, y: 0, size: 0 }; q.size = (body ? 0.76 : 0.6) * z * (1 + 0.2 * q.z); spot(k, q.u, q.d, (x, y) => { q.x = x; q.y = y; }); return q; });
  if (all.some((q) => q.z < 0)) { c.save(); c.beginPath(); c.rect(-30 * z, -30 * z, w + 60 * z, h + 60 * z); outline(c, k, 0); c.clip('evenodd'); for (const q of all) if (q.z < 0) world(c, q.i, q.x, q.y, q.size); c.restore(); }
  edges(c, k, 'galaxy', (g) => { round(k, 0, 9 * z, (x, y, _a, i) => glow(g, x, y, (6 + 5 * rnd(i)) * z, DUST[floor(rnd(i + 5) * 3)], 0.42)); rim(g, k, -2, 8, '#0c0630'); rim(g, k, -2, 5.4, line(g, 0, 0, w, h, '#7a4af0', '#2a1468', '#b03aa8', '#1c0f50', '#3a6ae0', '#5a2ab8')); round(k, -2 * z, 4 * z, (x, y, a, i) => { const o = (rnd(i) - 0.5) * 5 * z; g.fillStyle = i % 4 ? '#ffffffb0' : '#ffc8f4'; g.beginPath(); g.arc(x + cos(a) * o, y + sin(a) * o, (0.25 + 0.5 * rnd(i + 3)) * z, 0, TAU); g.fill(); }); rim(g, k, 0.8, 0.8, '#d0b8ff'); rim(g, k, -5.6, 2.2, '#4a2090'); rim(g, k, -5.6, 1.1, '#ffb0f0'); });
  for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const f = i / 9; spot(k, j / 3 + ((s * (20 + 7 * j) - i * 6) * z) / L, -2 * z, (x, y) => glow(c, x, y, (6 * (1 - f) + 1.5) * z, ['#ff9ae8', '#a8b8ff', '#8ae0ff'][j], 0.6 * (1 - f))); }
  // Dust that floats along just outside, each speck at its own pace.
  for (let i = 0; i < (body ? 30 : 16); i++) spot(k, rnd(i + 5) + (s * (2 + 9 * rnd(i)) * z) / L, (2 + 4 * rnd(i + 9)) * z, (x, y) => { c.globalAlpha = 0.55 + 0.45 * drift(s, 0.8, i); c.fillStyle = ['#ffffff', '#ffb8f0', '#a8dcff'][i % 3]; c.beginPath(); c.arc(x, y, (0.6 + 0.8 * rnd(i + 2)) * z, 0, TAU); c.fill(); }); c.globalAlpha = 1;
  for (const q of all) if (q.z >= 0) { spot(k, q.u + (4 * z) / L, -2.5 * z, (x, y) => glow(c, x + 2 * z, y + 3 * z, WORLDS[q.i].r * 1.3 * q.size, '#05021a', 0.7 * min(1, q.z * 3))); if (q.i === 1) { const o = s * 1.1, X = q.x + cos(o) * 17 * q.size, Y = q.y - cos(o + 0.6) * 8 * q.size; if (sin(o) < 0) moon(c, X, Y, 3.4 * q.size); world(c, q.i, q.x, q.y, q.size); if (sin(o) >= 0) moon(c, X, Y, 4 * q.size); } else world(c, q.i, q.x, q.y, q.size); }
  if (p >= 0 && body && k.shut) { const X = w * (0.05 + 0.85 * p), Y = (-44 + 26 * p) * z; comet(c, (f) => [X - f * 95 * z * min(1, p * 4), Y - f * 26 * z * min(1, p * 4)], 3.2 * z, ease(p / 0.12) * (1 - ease((p - 0.72) / 0.28))); }
};

/* ---------- The sets ---------- */
const set = (id: string, name: string, tint: string, red: string, draw: Frame['draw'], face: Skin['face'], trim: Skin['trim']): [Frame, Skin] => [{ id, name, tier: 3, tint, draw }, { id, name, tier: 3, tint, red, plate: '#e6eaeb', face, trim }];
const SETS = [set('blaze', 'Blaze', '#ff8a2a', '#5a1506', blazeFrame, blazeFace, blazeTrim), set('thunder', 'Thunder', '#ffe94a', '#1c2360', thunderFrame, thunderFace, thunderTrim), set('dragon', 'Dragon', '#4fe0b8', '#0b4744', dragonFrame, dragonFace, dragonTrim), set('galaxy', 'Galaxy', '#b08aff', '#23125a', galaxyFrame, galaxyFace, galaxyTrim)];
export const POLISHED_FRAMES: Frame[] = SETS.map(([f]) => f);
export const POLISHED_SKINS: Skin[] = SETS.map(([, k]) => k);
