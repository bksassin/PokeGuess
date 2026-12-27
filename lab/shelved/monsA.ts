/** Four very rare sets, each made of a creature of our own: Volt Lynx, Cinder Ram, Reef Crab and Fern Chameleon. */
import { TAU, at, clamp, drift, ease, fill, line, middle, mix, outline, poly, put, ring, rnd, round, special, spot, wrap, type C, type Case, type Frame, type Moment, type Point, type Skin } from './kit';
const { sin, cos, PI, min, max, floor, hypot, abs, atan2 } = Math;

/* ---------- Shared ---------- */
const pics = new Map<string, HTMLCanvasElement>(), stills = new Map<string, HTMLCanvasElement>(), spots = new Map<string, HTMLCanvasElement>(), paths = new Map<string, Path2D>();
/** Kept in ordinary memory: small pictures copied often are quicker from there. */
const sheet = (w: number, h: number, draw: (c: C) => void) => { const q = document.createElement('canvas'); q.width = Math.ceil(w); q.height = Math.ceil(h); draw(q.getContext('2d', { willReadFrequently: true })!); return q; };
function glow(c: C, x: number, y: number, r: number, color: string, alpha = 1) {
  if (r <= 0 || alpha <= 0.01) return; let q = spots.get(color);
  if (!q) spots.set(color, (q = sheet(32, 32, (k) => { const g = k.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, color); g.addColorStop(0.35, color + 'b0'); g.addColorStop(1, color + '00'); k.fillStyle = g; k.fillRect(0, 0, 32, 32); })));
  const was = c.globalAlpha; c.globalAlpha = was * min(1, alpha); c.drawImage(q, x - r, y - r, r * 2, r * 2); c.globalAlpha = was;
}
function baked(c: C, key: string, x: number, y: number, w: number, h: number, draw: (c: C) => void) {
  const t = c.getTransform(), k = min(3, max(0.15, hypot(t.a, t.b))), name = `${key}|${w | 0}|${h | 0}|${k.toFixed(2)}`; let q = stills.get(name);
  if (q) stills.delete(name); else q = sheet(w * k, h * k, (g) => { g.scale(k, k); g.translate(-x, -y); draw(g); });
  stills.set(name, q); if (stills.size > 90) stills.delete(stills.keys().next().value!); c.drawImage(q, x, y, w, h);
}
/** A still picture round the avatar, up to R from the middle (W to the sides). The empty middle is not copied: that is most of the cost. */
function hoop(c: C, key: string, R: number, draw: (c: C) => void, W = 0) {
  const t = c.getTransform(), k = min(3, max(0.15, hypot(t.a, t.b))), name = `${key}|${k.toFixed(3)}`, X = W || R, w = Math.ceil(X * 2 * k), h = Math.ceil(R * 2 * k); let q = stills.get(name);
  if (q) stills.delete(name); else q = sheet(w, h, (g) => { g.translate(X * k, R * k); g.scale(k, k); draw(g); });
  stills.set(name, q); if (stills.size > 90) stills.delete(stills.keys().next().value!);
  const n = R * k < 90 ? 1 : 14, part = (a: number, b: number, y: number, e: number) => { a = max(0, floor(a)); b = min(w, Math.ceil(b)); if (b > a) c.drawImage(q!, a, y, b - a, e, a / k - X, y / k - R, (b - a) / k, e / k); };
  for (let i = 0; i < n; i++) { const y = floor((h * i) / n), e = min(h, floor((h * (i + 1)) / n) + (i < n - 1 ? 1 : 0)) - y, u = abs(y / k - R), v = abs((y + e) / k - R), far = max(u, v), near = (y / k - R) * ((y + e) / k - R) < 0 ? 0 : min(u, v), half = W || n < 2 ? X : Math.sqrt(max(0, R * R - near * near)), gap = n > 1 && far < 96 ? Math.sqrt(96 * 96 - far * far) : 0; if (gap > 4) { part((X - half) * k, (X - gap) * k + 1, y, e); part((X + gap) * k - 1, (X + half) * k, y, e); } else part((X - half) * k, (X + half) * k, y, e); }
}
/** Like baked, for parts that move and turn: kept at a few fixed sharpnesses. */
function sprite(c: C, key: string, x: number, y: number, w: number, h: number, draw: (c: C) => void) {
  const t = c.getTransform(), k = hypot(t.a, t.b), z = k <= 0.2 ? 0.2 : k <= 0.4 ? 0.4 : k <= 0.8 ? 0.8 : k <= 1.6 ? 1.6 : 3, name = key + z;
  let q = pics.get(name); if (!q) pics.set(name, (q = sheet(w * z, h * z, (g) => { g.scale(z, z); g.translate(-x, -y); draw(g); }))); c.drawImage(q, x, y, w, h);
}
/** The still part of an edge, in four strips, because the middle is empty. */
function edges(c: C, k: Case, key: string, draw: (c: C, seen: (x: number, y: number) => boolean) => void) {
  const m = Math.ceil(10 * k.s), d = Math.round(30 * k.s), e = Math.ceil(16 * k.s), w = Math.ceil(k.w), h = Math.ceil(k.h);
  ([[-m, -m, w + 2 * m, m + d], [-m, h - d, w + 2 * m, m + d], [-m, d, m + e, h - 2 * d], [w - e, d, m + e, h - 2 * d]] as const).forEach(([x, y, a, b], i) => baked(c, `${key}${k.p}${k.shut}${i}|${w}|${h}`, x, y, a, b, (g) => draw(g, (X, Y) => X > x - 2 * m && X < x + a + 2 * m && Y > y - 2 * m && Y < y + b + 2 * m)));
}
const rim = (c: C, k: Case, d: number, width: number, style: string | CanvasGradient) => { c.strokeStyle = style; c.lineWidth = width * k.s; c.lineJoin = 'round'; c.beginPath(); outline(c, k, d * k.s, 4); c.stroke(); };
const P = (d: string) => { let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d))); return p; };
type Ink = string | CanvasGradient;
/** A shape with a dark line all round it. */
const cut = (c: C, d: string, paint: Ink, ink: string, w = 3) => { c.lineJoin = 'round'; c.strokeStyle = ink; c.lineWidth = w * 2; c.stroke(P(d)); c.fillStyle = paint; c.fill(P(d)); };
const pen = (c: C, d: string, style: Ink, w: number) => { c.lineCap = c.lineJoin = 'round'; c.strokeStyle = style; c.lineWidth = w; c.stroke(P(d)); };
const inside = (c: C, d: string, draw: () => void) => { c.save(); c.clip(P(d)); draw(); c.restore(); };
const oval = (c: C, x: number, y: number, a: number, b: number, paint: Ink, turn = 0) => { c.fillStyle = paint; c.beginPath(); c.ellipse(x, y, a, b, turn, 0, TAU); c.fill(); };
/** One pointed lock of hair, from x,y in direction a, bending by b. */
function lock(c: C, x: number, y: number, a: number, l: number, w: number, b = 0.4) {
  const nx = -sin(a) * w, ny = cos(a) * w, mx = x + cos(a - b) * l * 0.55, my = y + sin(a - b) * l * 0.55, tx = x + cos(a) * l, ty = y + sin(a) * l;
  c.moveTo(x + nx, y + ny); c.quadraticCurveTo(mx + nx, my + ny, tx, ty); c.quadraticCurveTo(mx - nx * 0.9, my - ny * 0.9, x - nx, y - ny); c.closePath();
}
/** The rise and fall of a special moment. */
const swell = (p: number, up = 0.2, down = 0.4) => (p < 0 ? 0 : ease(p / up) * (1 - ease((p - 1 + down) / down)));

/** Room above the shut case: on a computer the name of the game begins right over it. */
/** Shut, the hero stands a little right of the middle, clear of the three small lights. */
const heroX = (k: Case) => (k.shut ? k.w * 0.39 : middle(k));
const tall = (k: Case) => k.shut && k.s < 1.3;

/* ---------- Volt Lynx ---------- */
const VI = '#170a30', VOLT = '#2ff0dc', EAR = 'M-27 8 C-31 -16 -19 -42 -3 -62 C-1 -65 3 -65 5 -62 C19 -40 30 -16 27 8 C14 14 -14 14 -27 8 Z';
const ear = (c: C) => {
  // The long tuft first, then the shell of the ear.
  c.beginPath(); lock(c, 0, -52, -PI / 2 - 0.12, 40, 7.5, 0.3); lock(c, 3, -50, -PI / 2 + 0.3, 30, 6, -0.2); c.strokeStyle = VI; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke(); c.fillStyle = line(c, 0, -50, 0, -94, '#2a1458', '#2a1458', VOLT, '#e6fffb'); c.fill();
  cut(c, EAR, line(c, -26, 0, 26, 0, '#9d82f5', '#6a48c4', '#3c2380'), VI);
  inside(c, EAR, () => { c.fillStyle = '#c3b0ff'; c.beginPath(); c.moveTo(-27, 8); c.bezierCurveTo(-31, -16, -19, -42, -3, -63); c.lineTo(1, -58); c.bezierCurveTo(-14, -38, -25, -14, -22, 8); c.fill(); });
  cut(c, 'M-16 9 C-18 -10 -10 -30 1 -45 C12 -28 19 -10 17 9 Z', line(c, 0, -44, 0, 10, '#2c1250', '#8a3a9c', '#e07ac0'), '#2a124e', 1.2);
  c.beginPath(); for (let i = 0; i < 9; i++) lock(c, mix(-17, 17, i / 8), 8, -PI / 2 + (4 - i) * -0.13 + (i < 4 ? 0.2 : -0.2), 20 + 10 * rnd(i + 2), 3.6, (4 - i) * 0.08); c.fillStyle = line(c, 0, -28, 0, 10, '#ffffff', '#cdbcff'); c.strokeStyle = '#4a2c90'; c.lineWidth = 1.6; c.stroke(); c.fill();
};
/** A broken ring with a dot, as on the coat of a big cat. */
const rosette = (c: C, lit: boolean, seed = 0) => { if (lit) glow(c, 0, 0, 17, VOLT, 0.5); c.lineCap = 'round'; c.lineJoin = 'round'; for (const [w, col] of (lit ? [[4.2, VOLT], [1.8, '#eafffc']] : [[6.6, VI], [3.2, '#22a2b4']]) as [number, string][]) { c.strokeStyle = col; for (let i = 0; i < 3; i++) { const a = i * 2.1 + seed * 2.7, r = 6 + 2.2 * rnd(i + seed * 3); c.lineWidth = w * (0.8 + 0.5 * rnd(i * 5 + seed)); c.beginPath(); for (let j = 0; j <= 4; j++) { const b = a + j * (0.26 + 0.1 * rnd(i + seed)), q = r + 1.6 * (rnd(j + i * 7 + seed) - 0.5); c.lineTo(cos(b) * q * 1.15, sin(b) * q * 0.85); } c.stroke(); } } };
const TAIL: Point[] = Array.from({ length: 33 }, (_, i): Point => { const t = i / 32; return [mix(0, 78, sin(t * 1.6)), 24 * sin(t * PI * 0.8) - 74 * t * t]; });
const tailSide = (i: number, o: number): Point => { const [x, y] = TAIL[i], A = TAIL[max(0, i - 1)], B = TAIL[min(32, i + 1)], l = hypot(B[0] - A[0], B[1] - A[1]); return [x + ((B[1] - A[1]) / l) * o, y - ((B[0] - A[0]) / l) * o]; };
const tail = (c: C) => {
  const wide = (i: number) => { const t = i / 32; return (10 + 9 * sin(t * PI * 0.8)) * (1 - clamp((t - 0.55) / 0.45) ** 1.7); }, tufts = () => { c.beginPath(); for (const [i, e] of [[20, 1], [24, 1], [20, -1], [24, -1]]) { const [x, y] = tailSide(i - 3, e * wide(i - 3) * 0.7), [u, v] = tailSide(i, e * (wide(i) + 5)); lock(c, x, y, atan2(v - y, u - x), hypot(u - x, v - y) + 4, 4, -e * 0.3); } };
  const shape = () => { const L: Point[] = [], R: Point[] = []; TAIL.forEach((_, i) => { L.push(tailSide(i, wide(i))); R.push(tailSide(i, -wide(i))); }); poly(c, L.concat(R.reverse())); };
  c.lineJoin = 'round'; c.strokeStyle = VI; c.lineWidth = 6; shape(); c.stroke(); tufts(); c.stroke(); const paint = line(c, 40, 20, 84, -56, '#6a48c4', '#5636aa', '#1b7f98', VOLT, '#eafffc'); c.fillStyle = paint; c.fill(); shape(); c.fill();
  c.save(); shape(); c.clip(); c.fillStyle = line(c, 0, -14, 20, 30, '#a78cff', '#6a48c4', '#371f78'); poly(c, [[-20, -40], tailSide(17, 40), tailSide(20, 0), tailSide(17, -40), [30, 70], [-20, 60]]); c.fill();
  for (const [i, w, col] of [[5, 12, VI], [11, 12, VI], [17, 9, VI], [5, 6, VOLT], [11, 6, VOLT]] as [number, number, string][]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(...tailSide(i, 26)); c.quadraticCurveTo(...tailSide(i + 4, 0), ...tailSide(i, -26)); c.stroke(); }
  c.strokeStyle = '#ffffff58'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); for (let i = 1; i < 26; i++) c.lineTo(...tailSide(i, wide(i) * 0.62)); c.stroke(); c.restore();
};
const furRow = (c: C, n: number, r: number, l: number, w: number, seed: number, tilt: number) => { c.beginPath(); for (let i = 0; i < n; i++) { const a = ((i + 0.7 * rnd(i + seed)) / n) * TAU, side = cos(a) < 0 ? -1 : 1; lock(c, ...at(a, r), a + side * tilt, l * (0.75 + 0.5 * rnd(i + seed + 5)), w, side * 0.35); } };
/** A live spark: a jagged line that is new now and then, and fades in between. */
function spark(c: C, x0: number, y0: number, x1: number, y1: number, seed: number, light: number, w: number, sag = -0.16) {
  if (light <= 0.02) return; const n = 9, l = hypot(x1 - x0, y1 - y0), was = c.globalAlpha; c.beginPath(); for (let i = 0; i <= n; i++) { const f = i / n, o = (rnd(seed * 3.1 + i) - 0.5) * l * 0.26 * sin(f * PI), up = sin(f * PI) * l * sag; c.lineTo(mix(x0, x1, f) + o * 0.4, mix(y0, y1, f) + o + up); }
  c.lineJoin = c.lineCap = 'round'; for (const [k, al, col] of [[5, 0.18, VOLT], [2.2, 0.75, VOLT], [0.9, 1, '#f4fffe']] as const) { c.globalAlpha = was * al * light; c.strokeStyle = col; c.lineWidth = w * k; c.stroke(); } c.globalAlpha = was;
}
const ROS = 15, rosAt = (i: number) => -PI / 2 + ((i + 0.5 + 0.34 * (rnd(i * 3) - 0.5)) / ROS) * TAU, rosR = (i: number) => 108.5 + 5 * (rnd(i + 40) - 0.5), rosZ = (i: number) => 0.72 + 0.42 * rnd(i + 17);
function lynxFrame(c: C, m: Moment) {
  const { s, small } = m, p = special(m, 11, 2.8, 3), L = swell(p, 0.12, 0.45), big = small ? 1.16 : 1, tw = (i: number) => 0.045 * drift(s, 0.9, i) + 0.16 * max(0, sin(s * 0.47 + i * 2.4)) ** 24;
  put(c, 42, 101, 0.3 + 0.09 * drift(s, 1.1, 4) + 0.12 * L, big, () => sprite(c, 'v-tail', -20, -90, 120, 130, tail));
  const tips: Point[] = []; for (const e of [-1, 1]) { const a = -PI / 2 + e * 0.62, r = e * (0.36 + tw(e + 2)) + e * 0.05 * L, [x, y] = at(a, 107), z = small ? 0.96 : 0.86; tips.push([x + sin(r) * 90 * z, y - cos(r) * 90 * z]); c.save(); c.translate(x, y); c.rotate(r); c.scale(e * z, z); sprite(c, 'v-ear', -38, -102, 76, 122, ear); c.restore(); }
  hoop(c, 'v-ring' + small, 136, (g) => {
    g.lineJoin = 'round'; const n = small ? 34 : 58;
    // Cheeks: pale locks sweeping out and down on both sides.
    for (const e of [-1, 1]) { const ruff = () => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = -0.02 + i * 0.15, [x, y] = at(a, 104), t = a + 0.42 + i * 0.05; lock(g, x * e, y, e > 0 ? t : PI - t, 56 - abs(i - 1.6) * 7, 13, e * 0.5); } }; ruff(); g.strokeStyle = VI; g.lineWidth = 6; g.stroke(); g.fillStyle = line(g, e * 108, 6, e * 146, 42, '#7c5ed8', '#d9ccff', '#ffffff'); g.fill(); g.beginPath(); for (let i = 0; i < 5; i++) { const a = 0.05 + i * 0.15, [x, y] = at(a, 108), t = a + 0.46 + i * 0.05; lock(g, x * e, y, e > 0 ? t : PI - t, 32 - abs(i - 1.6) * 4, 3, e * 0.5); } g.fillStyle = '#7c5ed890'; g.fill(); }
    ring(g, 107, 24, VI); furRow(g, n, 111, 19, 7, 1, 0.95); g.strokeStyle = VI; g.lineWidth = 6; g.stroke(); g.fillStyle = '#43278e'; g.fill();
    ring(g, 107, 18, '#5636aa'); furRow(g, n, 108, 15, 6, 20, 1.15); g.fillStyle = '#6d4cc8'; g.fill();
    if (!small) { furRow(g, 62, 104, 13, 4.4, 40, 1.35); g.fillStyle = '#8a6ae4'; g.fill(); furRow(g, 44, 102, 10, 3, 70, 1.45); g.fillStyle = '#b39cff'; g.fill(); }
    for (let i = 0; i < ROS; i += small ? 2 : 1) put(g, ...at(rosAt(i), rosR(i)), rosAt(i) + PI / 2, small ? 1.4 : rosZ(i), () => rosette(g, false, i * 1.3));
    ring(g, 99.4, 5.4, VI); ring(g, 99.2, 3, '#19a7b4'); ring(g, 98.4, 1.1, '#c9fff8');
  }, 166);
  // The charge climbs through the markings, from the tail to both ears.
  for (let i = 0; i < ROS; i += small ? 4 : 1) { const a = rosAt(i), up = (1 - sin(a)) / 2, e = max(0, sin(s * 1.15 - up * 3.4 + 0.3 * rnd(i))) ** 5 * 0.8, q = max(e, p < 0 ? 0 : swell(clamp(p * 1.5 - up * 0.35), 0.15, 0.5)); if (q > 0.03) { c.globalAlpha = q; put(c, ...at(a, rosR(i)), a + PI / 2, small ? 1.4 : rosZ(i), () => sprite(c, 'v-ros' + i, -18, -18, 36, 36, (g) => rosette(g, true, i * 1.3))); c.globalAlpha = 1; } }
  // Sparks between the tips of the ears: a faint one at rest, a bridge in the special moment.
  const [A, B] = tips; for (const [x, y] of tips) glow(c, x, y, Math.min(11 + 12 * L, 171 - Math.abs(y)), VOLT, 0.35 + 0.2 * drift(s, 1.4, x) + 0.4 * L);
  if (L > 0) { const n = floor(s * 3); for (let i = 0; i < (small ? 1 : 2); i++) spark(c, A[0], A[1], B[0], B[1] + i * 3, n + i * 40, L * (i ? 0.5 : 1) * (1 - 0.5 * wrap(s * 3)), small ? 4.5 : 2.2, 0.17); }
  if (!small) for (let i = 0; i < 3; i++) { const e = s / 2.3 + i / 3, n = floor(e), t = e - n, a = rnd(n * 3 + i) * TAU, q = max(0, 1 - t * 2.6); spark(c, ...at(a, 118), ...at(a + 0.2, 134), n * 7 + i, q * 0.9, 1.3); }
}
/** The face, looking out: the middle is between the eyes, about 90 wide. */
const lynxFace = (c: C) => {
  const head = 'M-24 -25 C-10 -30 10 -30 24 -25 C36 -18 40 -6 40 4 L51 10 L41 13 L47 22 L34 21 L34 30 L20 27 C10 34 -10 34 -20 27 L-34 30 L-34 21 L-47 22 L-41 13 L-51 10 L-40 4 C-40 -6 -36 -18 -24 -25 Z';
  cut(c, head, line(c, 0, -28, 0, 32, '#8a6ae4', '#6644bc', '#4a2c96'), VI, 2.4);
  inside(c, head, () => {
    c.beginPath(); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) lock(c, e * (24 + i * 1.5), 4 + i * 4, e > 0 ? 0.35 + i * 0.12 : PI - 0.35 - i * 0.12, 26, 4.5, e * 0.3); c.fillStyle = '#ece4ff'; c.fill();
    c.fillStyle = '#f7f2ff'; c.fill(P('M0 2 C8 8 18 12 17 22 C14 34 -14 34 -17 22 C-18 12 -8 8 0 2 Z')); c.fillStyle = '#a48aff'; c.fill(P('M-6 -30 L6 -30 C4 -14 6 0 5 10 L-5 10 C-6 0 -4 -14 -6 -30 Z'));
    for (const e of [-1, 1]) { c.save(); c.scale(e, 1); pen(c, 'M7 -26 C8 -20 10 -17 13 -14 M15 -25 C17 -20 19 -18 23 -15 M36 4 C31 4 28 6 25 9', VI, 3); pen(c, 'M8 -25 C9 -21 11 -18 13.5 -15.5', VOLT, 1.1); c.restore(); }
  });
  cut(c, 'M-6 11 C-3 9.5 3 9.5 6 11 C5 15 2 17 0 17.5 C-2 17 -5 15 -6 11 Z', line(c, 0, 10, 0, 18, '#ff9ad8', '#a83a90'), VI, 1.1); pen(c, 'M0 17.5 L0 21 M0 21 C-3 25 -8 25 -11 22 M0 21 C3 25 8 25 11 22', VI, 1.6);
};
const lynxEye = (c: C) => { cut(c, 'M-10 2 C-7 -7 4 -9 11 -6 C10 3 2 8 -5 6 C-8 5 -9 4 -10 2 Z', line(c, 0, -7, 0, 7, '#0f8ea0', VOLT, '#e2fffa'), VI, 2); };
/** The head as it sits on the case. `up` is how far the ears stand. */
function lynxHead(c: C, m: Moment, up: number, L: number) {
  const { s } = m, shut = max(max(0, sin(s * 0.9)) ** 160, max(0, sin(s * 0.37 + 2)) ** 260), look = 2.2 * clamp(drift(s, 0.5, 2) * 3, -1, 1);
  for (const e of [-1, 1]) { c.save(); c.translate(e * 25, -19); c.rotate(e * (mix(1.02, 0.3, up) + 0.05 * drift(s, 0.9, e) + 0.14 * max(0, sin(s * 0.47 + e)) ** 24)); const z = mix(0.42, 0.62, up); c.scale(e * z, z); sprite(c, 'v-ear', -38, -102, 76, 122, ear); if (L > 0 && up > 0.5) glow(c, 0, -88, 24, VOLT, L); c.restore(); }
  sprite(c, 'v-face', -56, -34, 112, 72, lynxFace);
  for (const e of [-1, 1]) { c.save(); c.translate(e * 19, -4); glow(c, 0, 0, 16, VOLT, 0.28 + 0.4 * L); c.scale(e, 1 - 0.9 * shut); sprite(c, 'v-eye', -14, -12, 28, 24, lynxEye); c.scale(e, 1); oval(c, look, -0.6, 2.4 - 0.9 * L, 6, VI); oval(c, look - 2.4, -3.4, 1.5, 1.5, '#ffffff'); c.restore(); }
}
const lynxSkinFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k, { s } = m, n = Math.round(w / (31 * z)), at2 = (i: number): Point => [((i % n) + 0.5 + 0.3 * (rnd(i) - 0.5) + (floor(i / n) % 2) * 0.5) * (w / n), (15 + floor(i / n) * 26 + 7 * (rnd(i + 9) - 0.5)) * z];
  baked(c, 'v-skin' + k.p + low, 0, 0, w, h, (g) => {
    fill(g, w, h, '#6a48c4', '#4c2e9c', '#3a2082'); const deep = k.p === 'in' ? h : low * 1.25;
    // Coat: short hairs lying the same way, darker first. Below the strip only the sides show, so it is thinner there.
    for (const [q, col, l] of [[0, '#38207c', 13], [1, '#7a58d6', 12], [2, '#a58cfa', 9]] as const) { g.beginPath(); for (let i = 0, N = (w * deep) / ((q === 2 ? 95 : 42) * z * z); i < N; i++) { const x = rnd(i + q * 900) * w; lock(g, x, rnd(i + q * 900 + 0.5) * deep, PI / 2 + 0.35 * sin(x / (50 * z)), l * z * (0.7 + 0.6 * rnd(i)), 1.5 * z, 0.4); } for (let i = 0, N = h / (3 * z); i < N; i++) for (const e of [0, 1]) lock(g, e ? w - rnd(i + q * 70) * 22 * z : rnd(i + q * 70) * 22 * z, rnd(i + q * 50 + 3) * h, PI / 2 + (e ? -0.3 : 0.3), l * z, 1.6 * z, 0.4); g.globalAlpha = k.p === 'in' ? 0.5 : 0.85; g.fillStyle = col; g.fill(); g.globalAlpha = 1; }
    for (let i = 0; i < n * Math.ceil(h / (26 * z)); i++) put(g, ...at2(i), (rnd(i + 5) - 0.5) * 1.6, z * (0.75 + 0.55 * rnd(i + 2)), () => rosette(g, false, (i % ROS) * 1.3));
    g.fillStyle = line(g, 0, 0, 0, low * 0.4, '#1a0a4080', '#1a0a4000'); g.fillRect(0, 0, w, low * 0.4);
  });
  if (k.p === 'in') return; const p = special(m, 11, 2.8, 3);
  for (let i = 0; i < n * 3; i++) { const [x, y] = at2(i), f = abs(x / w - 0.42), q = max(max(0, sin(s * 0.8 + f * 6 + rnd(i))) ** 7 * 0.75, p < 0 ? 0 : swell(clamp(p * 1.6 - f * 0.9), 0.15, 0.5)); if (q < 0.04 || y > low * 1.1) continue; c.globalAlpha = q; put(c, x, y, (rnd(i + 5) - 0.5) * 1.6, z * (0.75 + 0.55 * rnd(i + 2)), () => sprite(c, 'v-ros' + (i % ROS), -18, -18, 36, 36, (g) => rosette(g, true, (i % ROS) * 1.3))); c.globalAlpha = 1; }
};
const lynxTrim = (c: C, k: Case, m: Moment) => {
  const { s: z, len: LN, w } = k, { s } = m, body = k.p === 'body', p = special(m, 11, 2.8, 3), L = swell(p, 0.12, 0.45);
  edges(c, k, 'v', (g, seen) => {
    rim(g, k, -1.5, 9, VI);
    for (const [q, d, l, wd, step, col] of [[0, 0, 10, 3.6, 5.2, VI], [0, 0, 8.2, 2.7, 5.2, '#5636aa'], [1, -2, 7.4, 2.3, 4.6, '#7d5cd8'], [2, -3.4, 5.6, 1.5, 5.6, '#b8a4ff']] as const) { g.beginPath(); round(k, d * z, step * z, (x, y, a, i) => { if (seen(x, y)) { const e = cos(a) < -0.1 || (abs(cos(a)) <= 0.1 && x < w / 2) ? -1 : 1, dn = abs(sin(a)) > 0.6 ? a + e * (sin(a) < 0 ? 1 : -1) * 1.15 : PI / 2 - e * 0.35; lock(g, x, y, dn, l * z * (0.8 + 0.4 * rnd(i + q * 9)), wd * z, 0.3 * e); } }); g.fillStyle = col; g.fill(); }
    rim(g, k, -6.2, 3, VI); rim(g, k, -6.2, 1.7, '#19a7b4'); rim(g, k, -6.7, 0.6, '#c9fff8');
  });
  for (let j = 0; j < (body ? 3 : 1); j++) for (let i = 0; i < 8; i++) spot(k, j / 3 + ((s * (30 + 6 * j) - i * 5) * z) / LN, -6.2 * z, (x, y) => glow(c, x, y, (5.5 - i * 0.55) * z, i < 2 ? '#d8fffa' : VOLT, 0.75 * (1 - i / 8)));
  if (!body) return;
  put(c, heroX(k), (k.shut ? 27 : 28) * z, 0.02 * drift(s, 0.6, 1), (k.shut ? 0.8 : 0.86) * z, () => { lynxHead(c, m, tall(k) ? 1 : 0, L); if (L > 0 && tall(k)) spark(c, -42, -72, 42, -72, floor(s * 3), L * (1 - 0.5 * wrap(s * 3)), 1.9, 0.12); });
};
/* ---------- Cinder Ram ---------- */
const RI = '#140807', HEAT = ['#ff5a12', '#ffb43a', '#fff0b8'];
/** The horn winds from its thick root in to its point: turns, and size from the middle. */
const hornAt = (t: number): [number, number, number, number] => { const a = 2.75 + t * 7.4, r = 47 * (1 - t) ** 0.72 + 5 + 34 * max(0, 1 - t / 0.14) ** 1.6, w = 17.5 * (1 - t) ** 0.62 + 1.2; return [cos(a) * r, sin(a) * r * 0.94, a, w]; };
const hornPath = (c: C, o = 0) => { const A: Point[] = [], B: Point[] = []; for (let i = 0; i <= 60; i++) { const [x, y, a, w] = hornAt(i / 60), bump = 1 + 0.05 * abs(sin(i * 0.98)); A.push([x + cos(a) * (w * bump + o), y + sin(a) * (w * bump + o)]); B.push([x - cos(a) * (w * 0.9 + o), y - sin(a) * (w * 0.9 + o)]); } poly(c, A.concat(B.reverse())); };
const RIBS = 19, rib = (c: C, i: number) => { const t = ((i + 0.6) / RIBS) ** 1.12 * 0.94, [x, y, a, w] = hornAt(t), [u, v] = hornAt(t + 0.012); c.moveTo(x + cos(a) * w, y + sin(a) * w); c.quadraticCurveTo(u + (u - x) * 2.4, v + (v - y) * 2.4, x - cos(a) * w * 0.85, y - sin(a) * w * 0.85); };
const horn = (c: C) => {
  hornPath(c, 3); c.fillStyle = RI; c.fill();
  // From the point back to the root, each ring lit on its outer shoulder.
  for (let i = 59; i >= 0; i--) { const [x, y, a, w] = hornAt(i / 60), [X, Y, A, W] = hornAt((i + 1.4) / 60), k = i / 60; poly(c, [[x + cos(a) * w, y + sin(a) * w], [X + cos(A) * W, Y + sin(A) * W], [X - cos(A) * W * 0.9, Y - sin(A) * W * 0.9], [x - cos(a) * w * 0.9, y - sin(a) * w * 0.9]]); const lit = 0.5 + 0.5 * cos(a + 2.1), g = c.createLinearGradient(x + cos(a) * w, y + sin(a) * w, x - cos(a) * w * 0.9, y - sin(a) * w * 0.9), T = (d: number) => { const q = clamp(d * (0.55 + 0.6 * lit)); return `rgb(${mix(42, 255, q) | 0},${mix(22, 224, q) - 24 * k | 0},${mix(22, 192, q) - 40 * k | 0})`; }; g.addColorStop(0, T(0.42)); g.addColorStop(0.22, T(0.95)); g.addColorStop(0.55, T(0.42)); g.addColorStop(1, T(0.05)); c.fillStyle = g; c.fill(); }
  c.lineCap = 'round'; for (const [w, col, o] of [[4.6, '#1c0d0c', 0], [1.5, '#c23a0c', 0]] as [number, string, number][]) { c.strokeStyle = col; for (let i = 0; i < RIBS; i++) { c.lineWidth = w * (1.1 - (0.7 * i) / RIBS) + o; c.beginPath(); rib(c, i); c.stroke(); } }
};
/** Heat in the grooves: q says how hot each one is. */
const hornHeat = (c: C, q: (i: number) => number, small: boolean) => { c.lineCap = 'round'; for (let i = 0; i < RIBS; i += small ? 3 : 1) { const h = clamp(q(i)); if (h < 0.04) continue; const w = (small ? 2 : 1.1) - (0.7 * i) / RIBS; c.beginPath(); rib(c, i); if (!small) { c.globalAlpha = h * 0.4; c.strokeStyle = HEAT[0]; c.lineWidth = 7 * w; c.stroke(); } c.globalAlpha = h; c.strokeStyle = HEAT[1]; c.lineWidth = 2.7 * w; c.stroke(); if (!small) { c.strokeStyle = HEAT[2]; c.lineWidth = 1.1 * w; c.stroke(); } } c.globalAlpha = 1; };
/** One curl of wool, wound like a shell. */
function curlock(c: C, x: number, y: number, r: number, a: number, seed: number, deep = 0) {
  put(c, x, y, a, r / 10, () => { c.beginPath(); for (let i = 0; i <= 26; i++) { const b = (i / 26) * TAU, q = 10 * (1 + 0.1 * sin(b * 2 + seed) + 0.16 * max(0, cos(b - 0.6)) ** 6); c.lineTo(cos(b) * q, sin(b) * q); } c.closePath(); c.strokeStyle = RI; c.lineWidth = 4.6; c.lineJoin = 'round'; c.stroke(); const g = c.createLinearGradient(0, -10, 0, 10), T = deep ? ['#6b5048', '#3a2622', '#1f1210'] : ['#a58a7c', '#5e463e', '#2c1c19']; T.forEach((q, i) => g.addColorStop(i / 2, q)); c.save(); c.rotate(-a); c.fillStyle = g; c.rotate(a); c.fill(); c.restore();
    for (const [w, col, o] of [[3, '#1d100e', 0], [1.3, deep ? '#8a6a5e' : '#d8bfae', 1.5]] as const) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 26; i++) { const t = i / 26, b = 0.7 + t * 8.2, q = (8.6 - o) * (1 - t) ** 0.85 + 0.7; c.lineTo(cos(b) * q, sin(b) * q); } c.stroke(); } });
}
const BELL = 'M-19 34 C-15 27 -15 20 -14 12 C-13 2 -7 -3 0 -3 C7 -3 13 2 14 12 C15 20 15 27 19 34 C12 39 -12 39 -19 34 Z';
const bell = (c: C) => { pen(c, 'M0 -13 C-7 -13 -7 -3 0 -3 C7 -3 7 -13 0 -13', RI, 6.5); pen(c, 'M0 -13 C-7 -13 -7 -3 0 -3 C7 -3 7 -13 0 -13', '#d89a4a', 3); oval(c, 0, 37, 7, 6.5, RI); oval(c, 0, 37, 5, 4.6, '#ffb43a'); cut(c, BELL, line(c, -18, 0, 18, 0, '#8a4a1c', '#ffd98a', '#d8893a', '#7a3a16', '#4a200e'), RI); inside(c, BELL, () => { pen(c, 'M-16 23 C-8 27 8 27 16 23', '#5a260e', 3); pen(c, 'M-18 32 C-8 36.5 8 36.5 18 32', '#ffe6a8', 1.6); pen(c, 'M-10 20 C-10 8 -8 4 -4 1', '#fff6d8', 2.4); pen(c, 'M0 5 L4 11 L0 18 L-3 11 Z', '#5a260e', 2.2); }); };
function ramFrame(c: C, m: Moment) {
  const { s, small } = m, p = special(m, 12, 3, 5), L = swell(p, 0.35, 0.45), knock = p < 0 ? 0 : sin(clamp((p - 0.28) / 0.16) * PI);
  put(c, 0, 112, 0.1 * drift(s, 1.7, 2) + (p > 0.36 ? 0.3 * sin((p - 0.36) * 24) * (1 - p) : 0), small ? 1.25 : 1, () => sprite(c, 'r-bell', -24, -20, 48, 68, bell));
  hoop(c, 'r-wool' + small, 134, (g) => {
    g.save(); g.beginPath(); g.rect(-134, -134, 268, 268); g.arc(0, 0, 100, 0, TAU, true); g.clip(); ring(g, 107, 22, RI); const n = small ? 13 : 20; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU + PI / 2; curlock(g, ...at(a, 114), (small ? 17 : 12.4) * (0.9 + 0.32 * rnd(i)), a + (cos(a) < 0 ? 2.4 : 0.6), i, 0); }
    if (!small) for (let i = 0; i < 32; i++) { const a = ((i + 0.2) / 32) * TAU; curlock(g, ...at(a, 104.5), 6.6 + 1.6 * rnd(i + 3), a + (cos(a) < 0 ? 2 : 0.2), i + 60, 1); }
    g.restore();
    ring(g, 99.6, 5.6, RI); ring(g, 99.2, 3.4, '#d8460c'); ring(g, 98.7, 1.5, '#ffc04a');
  });
  for (let i = 0; i < (small ? 0 : 9); i++) { const a = PI * (0.02 + (0.96 * (i + 0.5)) / 9), [x, y] = at(a, 109 + 3 * rnd(i)); glow(c, x, y, 11, HEAT[0], 0.32 + 0.3 * drift(s, 0.7 + 0.3 * rnd(i), i) + 0.35 * L); }
  for (const e of [-1, 1]) {
    c.save(); c.translate(e * (116 - 7 * knock), -80 - 3 * knock); c.rotate(e * (0.02 * drift(s, 0.8, 1) - 0.1 * knock)); const z = small ? 0.96 : 0.88; c.scale(e * z, z); c.rotate(0.62);
    sprite(c, 'r-horn', -112, -70, 182, 140, horn); hornHeat(c, (i) => max(0.5 * max(0, sin(s * 0.9 - i * 0.42 + e * 0.4)) ** 3, p < 0 ? 0 : swell(clamp(p * 1.5 - (i / RIBS) * 0.5), 0.14, 0.5)), small); c.restore();
  }
  // The brow stone where both horns meet.
  put(c, 0, -112 - 2 * knock, 0, small ? 1.25 : 1, () => { sprite(c, 'r-brow', -30, -26, 60, 48, (g) => { cut(g, 'M-25 -8 L-13 -19 L0 -15 L13 -19 L25 -8 L15 8 L0 18 L-15 8 Z', line(g, 0, -19, 0, 18, '#8f7668', '#4a342e', '#241513'), RI); g.fillStyle = '#c4aa9870'; g.fill(P('M-25 -8 L-13 -19 L0 -15 L-6 -6 Z M13 -19 L25 -8 L10 -9 Z')); pen(g, 'M0 -10 L-5 -2 L3 3 L0 12 M-5 -2 L-13 -4 M3 3 L11 -2', '#1c0a08', 5); pen(g, 'M0 -10 L-5 -2 L3 3 L0 12 M-5 -2 L-13 -4 M3 3 L11 -2', '#ff7a1a', 2.4); pen(g, 'M0 -9 L-5 -2 L3 3 L0 11', '#ffe08a', 1); }); glow(c, 0, 0, 24 + 16 * knock, HEAT[1], 0.3 + 0.15 * drift(s, 1.1, 3) + 0.6 * L); });
  if (p > 0.3) for (let i = 0; i < (small ? 5 : 15); i++) { const t = (p - 0.3) / 0.7, a = -PI / 2 + (i / (small ? 4 : 14) - 0.5 + 0.1 * (rnd(i + 30) - 0.5)) * 2.7, q = 18 + 38 * (0.1 + 0.9 * rnd(i)) * (1 - (1 - t) ** 2.4), f = (1 - t) ** 1.2; glow(c, cos(a) * q * 1.5, -118 + sin(a) * q + 16 * t * t, (small ? 7 : 3.6) * f + 1, i % 2 ? HEAT[1] : HEAT[0], f); }
  for (let i = 0; i < (small ? 0 : 6); i++) { const e = s * 0.24 + rnd(i), t = e - floor(e), [x, y] = at(PI * (0.1 + 0.8 * rnd(i + floor(e) * 3)), 114); glow(c, x * (1 + 0.12 * t), y - 26 * t + 6, 2.6 * (1 - t) + 0.8, HEAT[1], sin(t * PI)); }
}
const FACE = 'M-14 -20 C-6 -25 6 -25 14 -20 C20 -14 18 -4 15 4 L11 24 C9 33 -9 33 -11 24 L-15 4 C-18 -4 -20 -14 -14 -20 Z';
const ramFace = (c: C) => {
  for (const e of [-1, 1]) { c.save(); c.scale(e, 1); cut(c, 'M14 -8 C22 -13 33 -9 38 1 C31 6 20 4 14 0 Z', line(c, 14, -8, 34, 4, '#8a6a5c', '#4c342e'), RI, 2.2); pen(c, 'M20 -5 C26 -6 31 -3 34 0', '#d88a6a', 2); c.restore(); }
  cut(c, FACE, line(c, -16, -20, 16, 26, '#a08878', '#5a443c', '#2e1e1b'), RI, 2.4);
  inside(c, FACE, () => { c.fillStyle = '#c9b2a260'; c.fill(P('M-20 -24 L-6 -24 L-8 30 L-20 30 Z')); c.fillStyle = '#1d100ea0'; c.fill(P('M20 -24 L8 -20 L9 30 L20 30 Z')); c.fillStyle = '#2a1a18'; c.fill(P('M-11 22 C-6 18 6 18 11 22 L11 34 L-11 34 Z')); pen(c, 'M-6 24 L-3 26 M6 24 L3 26', '#ff7a1a', 1.8); pen(c, 'M0 -18 L-3 -8 L3 -1 L-2 8 L1 16 M-3 -8 L-8 -12 M3 -1 L8 -4', '#1c0a08', 4.4); pen(c, 'M0 -18 L-3 -8 L3 -1 L-2 8 L1 16 M-3 -8 L-8 -12 M3 -1 L8 -4', '#ff7a1a', 2.1); pen(c, 'M0 -17 L-3 -8 L3 -1 L-2 8', '#ffe08a', 0.9); });
  for (const e of [-1, 1]) { c.save(); c.scale(e, 1); cut(c, 'M6 -7 C9 -11 14 -10 16 -6 C13 -3 9 -3 6 -7 Z', line(c, 0, -10, 0, -3, '#ffd86a', '#ff8a1a'), RI, 1.6); oval(c, 11, -6.6, 1.1, 2.2, RI); pen(c, 'M4 -11 L17 -11', RI, 2.4); c.restore(); }
  for (const [x, y, r, a] of [[-9, -23, 6.5, 2.4], [9, -23, 6.5, 0.6], [0, -26, 7.5, 1.4]]) curlock(c, x, y, r, a, x);
};
function ramHead(c: C, m: Moment, open: boolean, p: number, L: number) {
  const { s } = m, nod = p < 0 ? 0 : sin(clamp((p - 0.28) / 0.16) * PI);
  c.rotate(0.025 * drift(s, 0.6, 3)); c.translate(0, 5 * nod);
  for (const e of [-1, 1]) { c.save(); c.translate(e * (open ? 40 : 40), open ? -6 : -22); const z = open ? 0.42 : 0.6; c.scale(e * z, z); c.rotate(open ? 0.1 : 0.35); sprite(c, 'r-horn', -112, -70, 182, 140, horn); hornHeat(c, (i) => max(0.5 * max(0, sin(s * 0.9 - i * 0.42 + e * 0.4)) ** 3, p < 0 ? 0 : swell(clamp(p * 1.5 - (i / RIBS) * 0.5), 0.14, 0.5)), false); c.restore(); }
  sprite(c, 'r-face', -42, -38, 84, 74, ramFace); for (const e of [-1, 1]) glow(c, e * 11, -7, 8, HEAT[1], 0.35 + 0.15 * drift(s, 0.9, e) + 0.5 * L);
}
const ramSkinFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k, { s } = m, p = special(m, 12, 3, 5), L = swell(p, 0.35, 0.45), n = Math.round(w / (17 * z));
  baked(c, 'r-skin' + k.p + low, 0, 0, w, h, (g) => {
    fill(g, w, h, '#3a1a10', '#241210', '#180c0a'); g.globalAlpha = k.p === 'in' ? 0.55 : 1; const rows = Math.ceil(h / (15 * z));
    for (let j = 0; j < rows; j++) for (let i = -1; i <= n; i++) { const x = (i + 0.5 + (j % 2) * 0.5) * (w / n), y = (8 + j * 15) * z; if (k.p === 'body' && y > low + 12 * z && x > 34 * z && x < w - 34 * z) continue; curlock(g, x + 2 * z * (rnd(i + j * 20) - 0.5), y, (8.6 + 1.6 * rnd(i * 3 + j)) * z, rnd(i + j * 9) * TAU, i + j, (i + j) % 3 ? 1 : 0); }
    g.globalAlpha = 1; g.fillStyle = line(g, 0, 0, 0, low * 0.45, '#120605b0', '#12060500'); g.fillRect(0, 0, w, low * 0.45);
  });
  if (k.p === 'in') return;
  for (let i = 0; i < 9; i++) glow(c, w * wrap((i + 0.5) / 9 + 0.03 * rnd(i)), low * (0.34 + 0.5 * rnd(i + 4)), 17 * z, HEAT[0], 0.3 + 0.26 * drift(s, 0.6 + 0.3 * rnd(i), i) + 0.3 * L);
};
const ramTrim = (c: C, k: Case, m: Moment) => {
  const { s: z, len: LN } = k, { s } = m, body = k.p === 'body', p = special(m, 12, 3, 5), L = swell(p, 0.35, 0.45), step = 13 * z;
  // The edge is one long horn, ribbed all the way round.
  edges(c, k, 'r', (g, seen) => {
    rim(g, k, -0.5, 13, RI); rim(g, k, -0.5, 9.6, '#4a332d'); rim(g, k, 1, 5, '#8a6c5e'); rim(g, k, 2, 2, '#d9c0ae');
    round(k, -0.5 * z, step, (x, y, a) => { if (seen(x, y)) put(g, x, y, a, z, () => { pen(g, 'M4.5 -2 C1 2 -2 2 -5 -1', RI, 3.6); pen(g, 'M4 -1.8 C1 2 -2 2 -4.5 -1', '#b8380c', 1.2); }); });
    rim(g, k, -6.4, 2.6, RI); rim(g, k, -6.4, 1.2, '#e0601a');
  });
  const n = max(8, Math.round(k.len / step)); c.lineCap = 'round';
  for (let j = 0; j < (body ? 3 : 1); j++) { const head = j / 3 + (s * 26 * z) / LN, i0 = floor(head * n), f = head * n - i0; for (let i = 0; i < 9; i++) spot(k, (i0 - i) / n, -0.5 * z, (x, y, a) => put(c, x, y, a, z, () => { const q = i ? 1 - (i + f) / 9 : f; if (q <= 0) return; c.globalAlpha = 0.4 * q; pen(c, 'M4 -1.8 C1 2 -2 2 -4.5 -1', HEAT[0], 5); c.globalAlpha = q; pen(c, 'M4 -1.8 C1 2 -2 2 -4.5 -1', i < 2 ? HEAT[2] : HEAT[1], 1.7); })); } c.globalAlpha = 1;
  if (!body) return;
  put(c, heroX(k), 27 * z, 0, (k.shut ? 0.76 : 0.86) * z, () => ramHead(c, m, !tall(k), p, L));
  if (k.shut && p > 0.3) for (let i = 0; i < 12; i++) { const t = (p - 0.3) / 0.7, a = -PI / 2 + (i / 11 - 0.5) * 2.6, q = (14 + 40 * rnd(i)) * (1 - (1 - t) ** 2.4) * z * (tall(k) ? 1 : 0.3); glow(c, heroX(k) + cos(a) * q * 1.5, -8 * z + sin(a) * q, 4 * z * (1 - t) + 1, HEAT[i % 2], 1 - t); }
};
/* ---------- Reef Crab ---------- */
const CI = '#071430', CORAL: [string, string, string] = ['#ffd2b0', '#ff7a5c', '#c4304e'], SHELL: [string, string, string] = ['#8fe0ff', '#2f86dc', '#173a94'];
const PALM = 'M-9 3 C-27 -7 -33 -29 -21 -45 C-11 -55 13 -55 23 -45 C33 -30 25 -8 9 3 Z', FIXED = 'M0 -44 C10 -54 26 -48 30 -34 C40 -56 32 -82 9 -95 C15 -82 14 -70 5 -58 Z', THUMB = 'M-12 6 C-20 -14 -14 -40 15 -55 C9 -41 8 -30 13 -16 C12 0 0 12 -12 6 Z';
const knobs = (c: C, list: number[][]) => { for (const [x, y, r] of list) { oval(c, x + r * 0.2, y + r * 0.3, r * 1.15, r * 1.15, '#0f2a78a0'); oval(c, x, y, r, r, '#5cb8f4'); oval(c, x - r * 0.3, y - r * 0.35, r * 0.45, r * 0.4, '#e2f8ff'); } };
const palm = (c: C) => {
  cut(c, FIXED, line(c, 6, -50, 34, -60, ...CORAL), CI, 3); pen(c, 'M31 -52 C31 -66 25 -78 17 -86', '#ffe8d4', 2.4); for (const [x, y] of [[8, -64], [11, -72], [12.5, -80]]) oval(c, x, y, 2.6, 2.4, '#fff4e4');
  cut(c, PALM, line(c, -24, -40, 20, 0, ...SHELL), CI, 3); inside(c, PALM, () => { pen(c, 'M-24 -20 C-26 -36 -14 -48 2 -49', '#d4f6ff', 3.4); oval(c, 12, -4, 22, 16, '#12308060', -0.6); knobs(c, [[-8, -34, 4.4], [6, -38, 3.2], [0, -22, 3.6], [-14, -20, 2.8], [12, -24, 3], [2, -9, 2.6]]); });
};
const thumb = (c: C) => { cut(c, THUMB, line(c, -14, -20, 12, -26, ...CORAL), CI, 3); pen(c, 'M-10 -10 C-12 -26 -4 -40 6 -47', '#ffe8d4', 2.4); for (const [x, y] of [[10, -20], [8, -28], [9, -36]]) oval(c, x, y, 2.6, 2.4, '#fff4e4'); oval(c, -4, -1, 3.4, 3.4, CI); oval(c, -4.6, -1.8, 2, 1.8, '#ffb48c'); };
/** A claw standing on its wrist; open: 0 shut to 1 wide. */
const claw = (c: C, open: number) => { put(c, -13, -42, 0.16 - 0.62 * open, 1, () => sprite(c, 'c-thumb', -26, -62, 48, 76, thumb)); sprite(c, 'c-palm', -36, -102, 74, 110, palm); };
const LEG = 'M-4 -9 C10 -16 24 -14 30 -5 C42 -4 52 8 56 26 C46 18 36 12 26 9 C16 12 6 11 -4 8 Z';
const leg = (c: C) => { cut(c, LEG, line(c, 0, 0, 54, 20, SHELL[1], SHELL[1], CORAL[1], CORAL[2]), CI, 2.8); pen(c, 'M0 -5 C10 -11 20 -10 25 -5 M34 1 C42 4 48 11 51 18', '#d4f6ff', 2); pen(c, 'M28 -5 C25 0 25 4 27 9', CI, 2.4); };
const eyeball = (c: C) => { oval(c, 0, 0, 12, 13, CI); oval(c, 0, 0, 9.4, 10.4, line(c, 0, -10, 0, 10, '#ffffff', '#fff0d0', '#f0b48a')); };
/** An eye on its stalk, from its foot at 0,0 up to h. */
function stalk(c: C, h: number, lean: number, look: number, shut: number) {
  c.save(); c.rotate(lean); c.lineCap = 'round'; for (const [w, col] of [[13, CI], [8, CORAL[1]], [3, CORAL[0]]] as [number, string][]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(w === 3 ? -1.6 : 0, 2); c.quadraticCurveTo(-3, -h * 0.5, w === 3 ? -1.6 : 0, -h + 8); c.stroke(); }
  c.translate(0, -h); sprite(c, 'c-eye', -14, -15, 28, 30, eyeball); oval(c, look, 0.5, 4.4, 5.8, CI); oval(c, look - 1.6, -2.2, 1.6, 1.6, '#ffffff'); if (shut > 0.05) { c.beginPath(); c.ellipse(0, 0, 10, 11, 0, 0, TAU); c.clip(); c.fillStyle = CORAL[1]; c.fillRect(-12, -12, 24, 24 * shut); } c.restore();
}
const barnacle = (c: C, x: number, y: number, r: number, a = 0) => put(c, x, y, a, r / 10, () => { cut(c, 'M-12 7 L-6 -8 L6 -8 L12 7 C6 11 -6 11 -12 7 Z', line(c, -10, 0, 10, 0, '#fff6e4', '#d8c4b0', '#8a7484'), CI, 2.4); pen(c, 'M-4 -6 L-6 6 M1 -6 L0 8 M5 -6 L7 6', '#7a6478', 1.4); oval(c, 0, -8, 6.4, 3, CI); oval(c, 0, -7.6, 3.6, 1.5, '#ff9a7c'); });
const seastar = (c: C) => { const d = (z: number) => { c.beginPath(); for (let i = 0; i <= 50; i++) { const a = (i / 50) * TAU, q = z * (9 + 13 * (0.5 + 0.5 * cos(a * 5)) ** 1.5); c.lineTo(cos(a - PI / 2) * q, sin(a - PI / 2) * q); } c.closePath(); }; c.lineJoin = 'round'; d(1); c.strokeStyle = CI; c.lineWidth = 5.5; c.stroke(); c.fillStyle = line(c, -14, -18, 14, 18, '#ffe29a', '#ffae3c', '#e0682a'); c.fill(); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const [x, y] = at((i / 5) * TAU - PI / 2, 2 + j * 4.6); oval(c, x, y, 1.7 - j * 0.24, 1.7 - j * 0.24, '#fff3cc'); } };
/** A bubble with its light on the upper left. */
const bubble = (c: C, x: number, y: number, r: number, a: number) => { if (a <= 0.02 || r < 0.4) return; const was = c.globalAlpha; c.globalAlpha = was * min(1, a); put(c, x, y, 0, r / 10, () => sprite(c, 'c-bub', -12, -12, 24, 24, (g) => { const q = g.createRadialGradient(-2, -2, 3, 0, 0, 10); q.addColorStop(0, '#bff4ff10'); q.addColorStop(0.75, '#8fe8ff50'); q.addColorStop(1, '#e4fcff'); oval(g, 0, 0, 10, 10, q); g.strokeStyle = '#1a5ab080'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 10.4, 0, TAU); g.stroke(); oval(g, -4, -4.5, 3, 1.9, '#ffffff', -0.7); oval(g, 4, 5, 1.4, 1, '#ffffffb0', -0.7); })); c.globalAlpha = was; };
/** How far the big claw stands open: it opens, snaps shut, twice. */
const snap = (p: number) => (p < 0 ? 0 : max(0, ease(p / 0.16) * (1 - ease((p - 0.24) / 0.035)), ease((p - 0.36) / 0.12) * (1 - ease((p - 0.54) / 0.035))));
const SHOTS = [0.265, 0.565];
function crabFrame(c: C, m: Moment) {
  const { s, small } = m, p = special(m, 11, 3, 7), o = snap(p), hit = p < 0 ? 0 : max(...SHOTS.map((q) => (p > q ? max(0, 1 - (p - q) * 9) : 0)));
  for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const a = 0.1 + i * 0.37, [x, y] = at(a, 110); c.save(); c.translate(x * e, y); c.scale(e, 1); c.rotate(a * 0.8 - 0.12 + 0.07 * drift(s, 1.6, i * 2 + e)); const z = small ? 0.98 : 0.86; c.scale(z, z); sprite(c, 'c-leg', -10, -20, 72, 52, leg); c.restore(); }
  const blink = max(0, sin(s * 0.8)) ** 180; if (!small) for (const e of [-1, 1]) { c.save(); c.translate(e * 17, -112); stalk(c, 33 + 2 * drift(s, 0.9, e), e * (0.24 + 0.05 * drift(s, 0.7, e)), 2.6 * clamp(drift(s, 0.45, 3) * 3 + hit * 3, -1, 1), blink); c.restore(); } else for (const e of [-1, 1]) { c.save(); c.translate(e * 20, -108); c.scale(1.35, 1.35); stalk(c, 26, e * 0.28, 1, 0); c.restore(); }
  hoop(c, 'c-shell' + small, 128, (g) => {
    const N = small ? 13 : 26, edge = (d: number) => { g.beginPath(); for (let i = 0; i <= N * 4; i++) { const a = ((i / 4 + 0.5) / N) * TAU, q = [0, 1.5, 6.5, 1][i % 4]; g.lineTo(...at(a, 116.5 + q + d)); } g.closePath(); g.moveTo(100.5, 0); g.arc(0, 0, 100.5, 0, TAU, true); };
    g.lineJoin = 'round'; edge(0); g.strokeStyle = CI; g.lineWidth = 6; g.stroke(); g.fillStyle = line(g, -90, -90, 90, 100, '#8fe0ff', '#3f9cec', '#2468c4', '#173a94'); g.fill('evenodd');
    g.save(); edge(0); g.clip(); ring(g, 120, 4, '#ff8a68'); ring(g, 116.5, 1.6, CI); ring(g, 104, 6, '#1b4aa8a0'); g.restore();
    const M = small ? 9 : 18; for (let i = 0; i < M; i++) { const a = ((i + 0.5) / M) * TAU; g.save(); g.rotate(a); pen(g, 'M100 0 C105 -4 111 -4 117 0', CI, 2.6); if (!small) pen(g, 'M101 2.5 C106 -1.5 111 -1.5 115 2', '#b8ecff90', 1.2); g.restore(); if (!small) { const list: number[][] = []; for (const [d, q, z] of [[0.09, 111, 3.2], [0.2, 108, 2.3], [0.27, 113, 1.9]]) { const [x, y] = at(a + d, q); list.push([x, y, z]); } knobs(g, list); } }
    ring(g, 100.2, 5.6, CI); ring(g, 99.8, 4, '#ffc9a4'); ring(g, 98.6, 1.4, '#fff4e4');
    if (!small) { barnacle(g, ...at(2.28, 113), 9, 0.6); barnacle(g, ...at(2.14, 117), 6.5, 0.3); barnacle(g, ...at(2.4, 109), 5.5, 0.9); }
  });
  put(c, ...at(1.72, 113), 0.3 + 0.07 * drift(s, 0.5, 6), small ? 1.1 : 0.86, () => sprite(c, 'c-star', -27, -27, 54, 54, seastar));
  if (!small) for (let i = 0; i < 4; i++) { const f = wrap(s * 0.05 + i / 4), a = -PI / 2 - 1.1 + 2.2 * f + (i % 2 ? PI : 0); glow(c, ...at(a, 109), 13, '#c4f6ff', 0.4 * sin(f * PI)); }
  // One claw is much the bigger, as on a fiddler crab.
  const wave = 0.05 * drift(s, 0.7, 2), z = small ? 1.02 : 0.92; put(c, -96, -72, -0.66 + 0.06 * drift(s, 0.8, 5), z * 0.62, () => claw(c, 0.3 + 0.25 * drift(s, 1.1, 8)));
  put(c, 88, -66, 0.36 + wave - 0.12 * o + 0.1 * hit, z, () => claw(c, max(o, 0.22 + 0.16 * drift(s, 0.9, 1)) * (hit > 0 ? 0.1 : 1)));
  if (p >= 0) for (const [j, q] of SHOTS.entries()) if (p > q) { const f = min(1, (p - q) / (1 - q)), n = small ? 5 : 11; for (let i = 0; i < n; i++) { const g = clamp(f * (1 + 0.5 * rnd(i))), a = -PI / 2 + 0.2 + (rnd(i + j * 20) - 0.5) * 2.6, d = 34 * (1 - (1 - g) ** 3) * (0.4 + rnd(i + 3)); bubble(c, min(158, 122 + cos(a) * d), -146 + sin(a) * d * 0.55 - 6 * g + 12, (small ? 7 : 2.4 + 4.4 * rnd(i + j)) * (0.5 + 0.5 * g), (1 - g) * 1.6); } if (hit > 0) glow(c, 121, -146, 26, '#ffffff', hit * 0.7); }
  for (let i = 0; i < (small ? 2 : 7); i++) { const e = s * (0.13 + 0.07 * rnd(i)) + rnd(i + 2), n = floor(e), f = e - n, a = PI * (rnd(n * 3 + i) < 0.5 ? 0.86 : 0.14) + 0.4 * (rnd(n + i) - 0.5), [x, y] = at(a, 132); bubble(c, x + 5 * sin(f * 9 + i), y - 78 * f, small ? 7 : 2.4 + 3.4 * rnd(i + n), sin(f * PI) * 1.4); }
}
const DOME = 'M-50 34 C-54 12 -46 -2 -33 -8 L-28 -15 L-19 -12 L-13 -18 L-5 -14 L0 -19 L5 -14 L13 -18 L19 -12 L28 -15 L33 -8 C46 -2 54 12 50 34 Z';
const crabBody = (c: C) => { cut(c, DOME, line(c, -30, -18, 24, 34, ...SHELL), CI, 2.6); inside(c, DOME, () => { pen(c, 'M-46 14 C-44 2 -34 -4 -22 -7 C-8 -10 8 -10 18 -8', '#d4f6ff', 2.6); knobs(c, [[-30, 5, 3.4], [-20, -1, 2.4], [30, 5, 3.4], [20, -1, 2.4], [-38, 14, 2.6], [38, 14, 2.6], [0, -4, 3]]); c.fillStyle = CI; c.fill(P('M-25 34 C-26 16 -12 10 0 10 C12 10 26 16 25 34 Z')); c.fillStyle = line(c, 0, 12, 0, 32, '#ffe0c0', '#ffa884'); c.fill(P('M-22 34 C-23 18 -11 13 0 13 C11 13 23 18 22 34 Z')); pen(c, 'M-11 20 C-7 26 7 26 11 20', CI, 2.4); pen(c, 'M-6 24 L-6 31 M0 25 L0 32 M6 24 L6 31', '#c4506080', 1.6); oval(c, -16, 21, 4, 2.4, '#ff705090'); oval(c, 16, 21, 4, 2.4, '#ff705090'); }); };
/** The crab in the strip. Shut, its eyes and claws come over the top edge. */
function crabHead(c: C, m: Moment, shut: boolean, p: number) {
  const { s } = m, o = snap(p), hit = p < 0 ? 0 : max(...SHOTS.map((q) => (p > q ? max(0, 1 - (p - q) * 9) : 0))), blink = max(0, sin(s * 0.8)) ** 180, look = 2.6 * clamp(drift(s, 0.45, 3) * 3, -1, 1);
  for (const e of [-1, 1]) { c.save(); c.translate(e * 14, -10); const z = shut ? 0.95 : 0.6; c.scale(z, z); stalk(c, shut ? 38 : 20, e * (shut ? 0.2 : 0.42), look, blink); c.restore(); }
  const y = shut ? -10 : 17, x = shut ? 50 : 58; c.lineCap = 'round'; for (const [w, col] of [[13, CI], [8, SHELL[1]], [2.4, SHELL[0]]] as [number, string][]) for (const e of [-1, 1]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(e * 34, 12); c.quadraticCurveTo(e * (x + 4), 16, e * x, y - 3); c.stroke(); }
  sprite(c, 'c-body', -56, -24, 112, 62, crabBody); put(c, -x, y, shut ? -0.34 : -0.12, shut ? 0.42 : 0.34, () => claw(c, 0.3 + 0.25 * drift(s, 1.1, 8))); put(c, x, y, (shut ? 0.3 : 0.14) + 0.12 * hit, shut ? 0.62 : 0.4, () => { c.scale(1, 1); claw(c, max(o, 0.22 + 0.16 * drift(s, 0.9, 1)) * (hit > 0 ? 0.1 : 1)); });
  if (p >= 0) for (const [j, q] of SHOTS.entries()) if (p > q) { const f = (p - q) / (1 - q); for (let i = 0; i < 9; i++) { const g = clamp(f * (1 + 0.5 * rnd(i))), a = -PI / 2 + (rnd(i + j * 20) - 0.5) * 2.6, d = 26 * (1 - (1 - g) ** 3); bubble(c, x + 8 + cos(a) * d, (shut ? -62 : 0) + sin(a) * d * (shut ? 1 : 0.4), 1.6 + 3 * rnd(i + j), (1 - g) * 1.6); } }
}
/** The net of light at the bottom of clear water; its ends meet. */
const net = (k: Case, seed: number, cell: number) => (g: C) => { const nx = Math.round(k.w / cell), ny = Math.ceil((k.low * 1.2) / (cell * 0.7)) + 1, W = k.w / nx, pt = (i: number, j: number): Point => { const q = ((i % nx) + nx) % nx; return [(i + 0.5 * (j % 2) + 0.62 * (rnd(q * 3 + j * 17 + seed) - 0.5)) * W, (j + 0.6 * (rnd(q * 5 + j * 11 + seed + 4) - 0.5)) * cell * 0.7 - cell * 0.3]; }; g.lineCap = 'round'; for (let j = 0; j < ny; j++) for (let i = -1; i <= nx; i++) for (const [a, b] of [[1, 0], [j % 2, 1]]) { const [x, y] = pt(i, j), [u, v] = pt(i + a, j + b); g.strokeStyle = '#d0f8ff'; for (const [w, al] of [[6, 0.1], [3.4, 0.16], [1.7, 0.34]]) { g.globalAlpha = al; g.lineWidth = w * k.s * (0.6 + 0.8 * rnd(i + j * 9 + 50)); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + u) / 2 + 3 * k.s, (y + v) / 2 - 3 * k.s, u, v); g.stroke(); } } };
const crabSkinFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k, { s } = m;
  baked(c, 'c-skin' + k.p + low, 0, 0, w, h, (g) => {
    fill(g, w, h, '#3a9ae8', '#2263be', '#173f96'); g.globalAlpha = k.p === 'in' ? 0.5 : 1;
    // Growth rings of the shell, bowed across the case, with rows of knobs between them.
    const step = 19 * z; for (let j = -2; j < h / step + 3; j++) { const y = j * step, bow = (q: number) => { g.beginPath(); g.moveTo(-5, y + q + 22 * z); g.quadraticCurveTo(w / 2, y + q - 22 * z, w + 5, y + q + 22 * z); }; bow(4 * z); g.strokeStyle = '#0f2f7c70'; g.lineWidth = 7 * z; g.stroke(); bow(0); g.strokeStyle = '#0e2866'; g.lineWidth = 2 * z; g.stroke(); bow(-1.6 * z); g.strokeStyle = '#a4e4ff90'; g.lineWidth = 1.1 * z; g.stroke(); const n = Math.round(w / (15 * z)); for (let i = 0; i <= n; i++) { const f = (i + 0.5 * (j & 1) + 0.3 * (rnd(i + j * 30) - 0.5)) / n, r = (1.6 + 2.2 * rnd(i * 3 + j * 7) ** 2) * z; knobs(g, [[f * w, y + (22 - 88 * f * (1 - f)) * z + 11 * z, r]]); } }
    g.globalAlpha = 1; g.fillStyle = line(g, 0, 0, 0, low * 0.4, '#07143090', '#07143000'); g.fillRect(0, 0, w, low * 0.4);
  });
  if (k.p === 'in') return; c.save(); c.beginPath(); c.rect(0, 0, w, low * 1.08); c.clip(); const H = Math.ceil(low * 1.15);
  for (const i of [0, 1]) { const o = wrap(((i ? -1 : 1) * s * (3 + 2.4 * i) * z) / w) * w; c.globalAlpha = 0.6 + 0.16 * drift(s, 0.6, i); for (const e of [o - w, o]) baked(c, 'c-net' + i + low, e, 0, w, H, net(k, i * 9, (i ? 30 : 23) * z)); } c.restore();
};
const HOOK = 'M9 -7 C2 -9 -6 -5 -11 5 C-5 3 1 3 9 6 Z';
const crabTrim = (c: C, k: Case, m: Moment) => {
  const { s: z, w, h, len: LN } = k, { s } = m, body = k.p === 'body', p = special(m, 11, 3, 7);
  edges(c, k, 'c', (g, seen) => {
    rim(g, k, -1.5, 12, CI); round(k, 0.5 * z, 24 * z, (x, y, a) => { if (seen(x, y)) put(g, x, y, a, z, () => cut(g, 'M-3 -10 C1 -7 3 -4 5.5 0 C3 4 1 7 -3 10 Z', line(g, -1, 0, 6, 0, CORAL[2], CORAL[1], CORAL[0]), CI, 1.6)); });
    rim(g, k, -1.5, 8.4, '#2f86dc'); rim(g, k, 0.2, 3, '#7cd0ff'); rim(g, k, 1, 1, '#e2f8ff'); rim(g, k, -4, 2.6, '#1b4aa8');
    round(k, -1.5 * z, 24 * z, (x, y, a, i) => { if (!seen(x, y)) return; put(g, x, y, a, z, () => { pen(g, 'M4 -12 C1 -10 -2 -10 -4.5 -12', CI, 2); knobs(g, [[-0.4, 0, 2.3], [0.4, -5.6, 1.3 + 0.4 * rnd(i)], [0.4, 5.6, 1.5]]); }); });
    rim(g, k, -6.6, 2.8, CI); rim(g, k, -6.6, 1.5, '#ffc9a4');
    if (body) { const at3 = (x: number, y: number, r: number, a: number) => barnacle(g, x, y, r * z, a); at3(w - 9 * z, h * 0.8, 6.5, 0.4); at3(w - 5 * z, h * 0.8 + 10 * z, 4.6, 0.8); at3(9 * z, h * 0.86, 5.5, -0.5); }
  });
  // Light slides along the wet edge, never at the same pace twice.
  for (let j = 0; j < (body ? 4 : 2); j++) spot(k, j / 4 + (s * (9 + 5 * rnd(j)) * z) / LN + 0.02 * drift(s, 0.4, j), 0, (x, y) => glow(c, x, y, 11 * z, '#d8faff', 0.5));
  if (!body) return;
  // Its legs hold the case from both sides.
  for (const e of [-1, 1]) for (let i = 0; i < (h < 260 * z ? 1 : 3); i++) { c.save(); c.translate(e < 0 ? 1 * z : w - 1 * z, h * (0.42 + 0.12 * i) + 1.5 * z * drift(s, 0.9, i + e * 4)); c.scale(e * z, z); sprite(c, 'c-hook', -16, -14, 30, 26, (g) => { cut(g, HOOK, line(g, 9, 0, -11, 4, SHELL[1], CORAL[1], CORAL[0]), CI, 2); pen(g, 'M6 -4.5 C1 -6 -4 -3 -7 1', '#ffffffb0', 1.2); }); c.restore(); }
  put(c, heroX(k), (tall(k) ? 32 : 28.5) * z, 0.015 * drift(s, 0.7, 2), (k.shut ? 0.74 : 0.8) * z, () => crabHead(c, m, tall(k), p));
};
/* ---------- Fern Chameleon ---------- */
const FI = '#06241c';
/** Its two moods: light, middle and dark of the skin, then the two colors of the bands. */
const MOOD = [['#d8f58a', '#4fc46a', '#0f7a5c', '#ff9d3c', '#ffd873'], ['#ffd0f0', '#e0529a', '#7a2a8c', '#38d8d0', '#d2fff0']];
interface Tube { way: (t: number) => [number, number, number]; w: (t: number) => number; n: number }
const tubeShape = (c: C, b: Tube, o = 0) => { const L: Point[] = [], R: Point[] = []; for (let i = 0; i <= b.n; i++) { const [x, y, a] = b.way(i / b.n), w = b.w(i / b.n) + o; L.push([x + cos(a) * w, y + sin(a) * w]); R.push([x - cos(a) * w, y - sin(a) * w]); } poly(c, L.concat(R.reverse())); };
/** A beaded, banded body along a line. a in the way points to its back, where the crest stands. */
function beaded(c: C, b: Tube, mood: number, bands: number, bead: number, crest: number) {
  const [lit, mid, dark, hot, pale] = MOOD[mood]; c.lineJoin = 'round';
  c.beginPath(); for (let i = 0; i < crest; i++) { const t = (i + 0.5) / crest * 0.62, [x, y, a] = b.way(t), w = b.w(t), q = w * 0.42; c.moveTo(x + cos(a) * w * 0.8 - sin(a) * q * 0.6, y + sin(a) * w * 0.8 + cos(a) * q * 0.6); c.lineTo(x + cos(a - 0.12) * (w + q * 0.8), y + sin(a - 0.12) * (w + q * 0.8)); c.lineTo(x + cos(a) * w * 0.8 + sin(a) * q * 0.6, y + sin(a) * w * 0.8 - cos(a) * q * 0.6); } c.strokeStyle = FI; c.lineWidth = bead * 1.7; c.stroke(); c.fillStyle = hot; c.fill();
  tubeShape(c, b, bead * 0.9); c.fillStyle = FI; c.fill(); tubeShape(c, b); c.fillStyle = mid; c.fill(); c.save(); tubeShape(c, b); c.clip();
  const seg = (t0: number, t1: number, u0: number, u1: number, col: string) => { const A = b.way(t0), B = b.way(t1), w0 = b.w(t0), w1 = b.w(t1); poly(c, [[A[0] + cos(A[2]) * w0 * u0, A[1] + sin(A[2]) * w0 * u0], [B[0] + cos(B[2]) * w1 * u0, B[1] + sin(B[2]) * w1 * u0], [B[0] + cos(B[2]) * w1 * u1, B[1] + sin(B[2]) * w1 * u1], [A[0] + cos(A[2]) * w0 * u1, A[1] + sin(A[2]) * w0 * u1]]); c.fillStyle = col; c.fill(); };
  for (let i = 0; i < b.n; i++) { const t0 = i / b.n, t1 = min(1, (i + 1.5) / b.n); for (const [u0, u1, col] of [[1.1, 0.72, mid], [0.72, 0.2, lit + 'a0'], [-0.25, -0.62, dark + '80'], [-0.62, -1.1, dark]] as const) seg(t0, t1, u0, u1, col); }
  // Bands: broad at the back, forked towards the belly.
  for (let i = 0; i < bands; i++) { const t = (i + 0.6) / bands, [x, y, a] = b.way(t), w = b.w(t), l = w * 0.34, T = (u: number, v: number): Point => [x + cos(a) * w * u - sin(a) * l * v, y + sin(a) * w * u + cos(a) * l * v]; const go = (z: number) => poly(c, [T(1.2, -z), T(0.3, -z * 0.95), T(-0.62, -z * 1.35), T(-0.1, 0), T(-0.75, z * 0.9), T(0.3, z), T(1.2, z)]); go(1.25); c.fillStyle = FI + 'b0'; c.fill(); go(0.92); c.fillStyle = hot; c.fill(); go(0.34); c.fillStyle = pale; c.fill(); }
  // Beads catch the light one by one.
  const N = floor(b.n * 3.4); for (let i = 0; i < N; i++) { const t = rnd(i * 1.3 + 3), [x, y, a] = b.way(t), w = b.w(t), u = rnd(i + 500) * 1.9 - 0.95, r = bead * (0.34 + 0.4 * rnd(i + 900)) * min(1, w / 10); const X = x + cos(a) * w * u, Y = y + sin(a) * w * u; c.fillStyle = FI + '40'; c.beginPath(); c.arc(X + r * 0.3, Y + r * 0.45, r * 1.1, 0, TAU); c.fill(); c.fillStyle = u > 0.05 ? '#ffffff70' : lit + '50'; c.beginPath(); c.arc(X, Y, r * 0.8, 0, TAU); c.fill(); }
  c.restore();
}
const HEADM = 'M-28 13 C-32 2 -31 -8 -44 -27 C-28 -33 -8 -29 4 -19 C16 -16 30 -8 36 0 C39 5 37 9 33 11 C22 18 6 23 -8 23 C-18 23 -26 20 -28 13 Z';
const chamHead = (mood: number) => (c: C) => {
  const [lit, mid, dark, hot, pale] = MOOD[mood]; c.beginPath(); for (let i = 0; i < 5; i++) { const x = -16 + i * 9; c.moveTo(x - 4, 18 - abs(i - 1)); c.lineTo(x - 2, 29 - i * 1.6); c.lineTo(x + 5, 18 - i * 1.4); } c.strokeStyle = FI; c.lineWidth = 4.4; c.lineJoin = 'round'; c.stroke(); c.fillStyle = hot; c.fill();
  cut(c, HEADM, line(c, -10, -28, 4, 24, lit, mid, dark), FI, 2.8);
  inside(c, HEADM, () => {
    c.fillStyle = hot; c.fill(P('M-44 -27 C-28 -33 -8 -29 4 -19 L-2 -15 C-14 -22 -26 -24 -38 -22 Z')); pen(c, 'M-38 -21 C-26 -24 -14 -22 -2 -15 C12 -13 24 -6 33 1', FI, 2.2); pen(c, 'M-41 -26 C-28 -31 -10 -27 2 -19', pale, 1.8);
    pen(c, 'M-34 -14 C-24 -14 -16 -11 -10 -6 M-30 -4 C-22 -5 -16 -3 -11 1', dark, 3.4); pen(c, 'M-34 -14 C-24 -14 -16 -11 -10 -6 M-30 -4 C-22 -5 -16 -3 -11 1', pale, 1.3);
    c.fillStyle = pale + 'd0'; c.fill(P('M38 6 C24 12 6 13 -10 6 C-8 20 -4 26 10 24 L40 14 Z')); for (let i = 0; i < 46; i++) oval(c, -30 + 62 * rnd(i), -20 + 40 * rnd(i + 60), 0.8 + 0.8 * rnd(i + 9), 0.8 + 0.8 * rnd(i + 9), i % 3 ? lit + '90' : dark + '70');
  });
  pen(c, 'M36 4.5 C24 11 6 12 -9 5 C-12 3 -14 1 -14 -1', FI, 2.4); oval(c, 30, -1.5, 1.4, 1, FI, 0.5);
  oval(c, 5, -4, 13.4, 13, FI); oval(c, 5, -4, 11, 10.6, line(c, -4, -14, 12, 8, lit, mid, dark)); for (let i = 0; i < 12; i++) { const [x, y] = at((i / 12) * TAU, 8.6); oval(c, 5 + x, -4 + y, 1.2, 1.2, i % 2 ? hot : pale); } c.strokeStyle = dark; c.lineWidth = 1.2; c.beginPath(); c.arc(5, -4, 6.6, 0, TAU); c.stroke();
};
/** The head, looking along x. Its eye turns by itself; the tongue reaches out by l. */
function chamFace(c: C, s: number, turn: number, l: number, wide = 1) {
  if (l > 1) { c.lineCap = 'round'; for (const [w, col] of [[6.4, FI], [3.4, '#ff6f9c'], [1.1, '#ffd0dc']] as [number, string][]) { c.strokeStyle = col; c.lineWidth = w * wide; c.beginPath(); c.moveTo(30, 6); c.quadraticCurveTo(30 + l * 0.5, 9, 32 + l, 3); c.stroke(); } oval(c, 33 + l, 3, 6.4 * wide, 5.4 * wide, FI); oval(c, 33 + l, 3, 4.2 * wide, 3.4 * wide, '#ff8fb2'); }
  sprite(c, 'f-head0', -50, -38, 94, 72, chamHead(0)); if (turn > 0.02) { const was = c.globalAlpha; c.globalAlpha = was * turn; sprite(c, 'f-head1', -50, -38, 94, 72, chamHead(1)); c.globalAlpha = was; }
  const a = 0.4 + 1.5 * clamp(drift(s, 0.42, 4) * 2.4, -1, 1) - (l > 1 ? 0.4 : 0), [x, y] = at(a, 3); oval(c, 5 + x, -4 + y, 4.2, 4.2, FI); oval(c, 5 + x - 1.2, -5.4 + y, 1.4, 1.4, '#ffffff');
}
const FOOT = 'M-5 -14 C-7 -4 -13 0 -13 7 C-12 14 -4 13 -2 7 L1 7 C2 14 11 14 12 7 C12 0 7 -4 6 -14 Z';
const foot = (c: C, mood: number) => { const [lit, mid, dark, hot] = MOOD[mood]; cut(c, FOOT, line(c, -10, -12, 10, 12, lit, mid, dark), FI, 2.4); pen(c, 'M-9 6 L-8 9 M7 7 L8 9', hot, 2.6); };
/** A fern frond along x, about 62 long, its tip still rolled up. */
const frond = (c: C) => {
  const at2 = (t: number): [number, number, number] => { const a = -0.1 - 0.5 * t; return [t * 50, -13 * t * t, a]; }, leafs = () => { c.beginPath(); for (let i = 0; i < 6; i++) { const t = 0.08 + i * 0.15, [x, y, a] = at2(t), l = 24 * (1 - t * 0.66) * (i ? 1 : 0.8); for (const e of [-1, 1]) lock(c, x, y, a + e * 0.95, l, 5.6 - t * 2.4, e * 0.45); } };
  leafs(); c.strokeStyle = FI; c.lineWidth = 5.5; c.lineJoin = 'round'; c.stroke(); c.fillStyle = line(c, 0, -14, 30, 16, '#7cf0b4', '#2fae86', '#14695e'); c.fill();
  c.beginPath(); for (let i = 0; i < 6; i++) { const t = 0.08 + i * 0.15, [x, y, a] = at2(t), l = 15 * (1 - t * 0.66); for (const e of [-1, 1]) { c.moveTo(x, y); c.lineTo(x + cos(a + e * 0.9) * l, y + sin(a + e * 0.9) * l); } } c.strokeStyle = '#d4ffd8a0'; c.lineWidth = 1.1; c.stroke();
  const stem = () => { c.beginPath(); for (let i = 0; i <= 16; i++) { const [x, y] = at2((i / 16) * 0.98); c.lineTo(x, y); } for (let i = 0; i <= 22; i++) { const t = i / 22, a = PI / 2 - 0.6 - t * 7.4, q = 7.5 * (1 - t * 0.82); c.lineTo(49 - 4.4 + cos(a) * q, -20 + sin(a) * q); } }; c.lineCap = 'round'; stem(); c.strokeStyle = FI; c.lineWidth = 6.4; c.stroke(); stem(); c.strokeStyle = '#c06a9c'; c.lineWidth = 3.2; c.stroke(); stem(); c.strokeStyle = '#ffc2dc'; c.lineWidth = 1; c.stroke();
};
/** The body lies on the hoop from the neck, over the top and down the left, and its tail rolls up outside. */
const REST: Tube = (() => { const a0 = -0.66, a1 = -3.86, share = 0.7, pt = (t: number): Point => { if (t <= share) return at(mix(a0, a1, t / share), 113.5 + 2 * sin((t / share) * PI)); const q = (t - share) / (1 - share), [nx, ny] = at(a1, 1), R = 25 * (1 - 0.8 * q), th = a1 + PI + q * 9.6; return [nx * (113.5 + 25) + cos(th) * R, ny * (113.5 + 25) + sin(th) * R]; }; return { n: 110, w: (t) => t < 0.42 ? 10.5 + 5.5 * sin(clamp(t / 0.42) * PI * 0.62) : mix(15.6, 3.2, ease((t - 0.42) / 0.4)), way: (t) => { const [x, y] = pt(t), [u, v] = pt(min(1, t + 0.004)), [p, q] = pt(max(0, t - 0.004)); return [x, y, atan2(v - q, u - p) + PI / 2]; } }; })();
const lying = (c: C, mood: number) => {
  const [lit, mid, dark] = MOOD[mood], arm = (a: number, e: number, far: boolean) => { const d = e > 0 ? 'M13 -7 C6 -13 -1 -9 0 1' : 'M-13 -7 C-6 -13 1 -9 0 1'; put(c, ...at(a, 111), a + PI / 2, 1, () => { pen(c, d, FI, 14); pen(c, d, far ? dark : line(c, 0, -14, 0, 4, lit, mid), 9); put(c, 0, 5, 0, 0.62, () => foot(c, mood)); }); };
  arm(-1.02, 1, true); arm(-2.86, -1, true); beaded(c, REST, mood, 9, 2.7, 17); arm(-1.4, 1, false); arm(-2.46, -1, false);
};
/** Part of a picture between two angles, for a change of color that travels. */
const wedge = (c: C, a: number, b: number) => { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 190, a, b); c.closePath(); c.clip(); };
function chamFrame(c: C, m: Moment) {
  const { s, small } = m, p = special(m, 11, 3.2, 9);
  const sway = (i: number) => 0.06 * drift(s, 0.7, i); for (const [i, a, z, t] of [[0, 0.62, 0.92, 0.5], [1, 1.12, 1.05, 0.25], [2, 1.62, 0.86, 0.35], [3, 0.2, 0.7, 0.6]]) if (!small || i === 1 || i === 0) put(c, ...at(a, 108), a - t + sway(i), small ? 1.05 : z, () => sprite(c, 'f-frond', -16, -38, 82, 70, frond));
  const base = (g: C) => {
    ring(g, 106, 17, FI); ring(g, 106, 12, line(g, -90, -90, 90, 100, '#a8785c', '#74463e', '#4a2a34')); g.lineCap = 'round'; for (let i = 0; i < (small ? 0 : 64); i++) { const a = rnd(i) * TAU, r = 101.5 + 9.5 * rnd(i + 5); g.strokeStyle = i % 2 ? '#3a1e28a0' : '#d8a88090'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, r, a, a + 0.06 + 0.16 * rnd(i + 9)); g.stroke(); }
    for (const a of small ? [] : [0.02, 0.92, 1.92]) { put(g, ...at(a, 106), a, 1, () => { oval(g, 0, 0, 5, 7, FI); oval(g, 0, 0, 3.4, 5, '#c89070'); oval(g, 0.4, 0.5, 1.6, 2.8, '#4a2a34'); }); } ring(g, 99.6, 3.4, FI); ring(g, 99.3, 1.7, '#7be0a8');
  };
  hoop(c, 'f-body' + small, 160, (g) => { base(g); lying(g, 0); });
  // It changes color from the head to the tail and back.
  const front = p < 0 ? 0 : clamp((p - 0.12) / 0.34), back = p < 0 ? 0 : clamp((p - 0.62) / 0.34), A = (f: number) => -0.5 - f * 3.7, alt = (g: C) => { ring(g, 106, 17, FI + '00'); lying(g, 1); };
  if (p >= 0 && front > 0 && back < 1) for (const [o, al] of small ? [[0, 1]] : [[0.16, 0.35], [0, 0.5], [-0.16, 1]]) { const from = A(front) - o, to = A(back) + o; if (to <= from) continue; c.save(); wedge(c, from, to); c.globalAlpha = al; hoop(c, 'f-alt' + small, 160, alt); c.restore(); }
  // Sunlight falling through leaves wanders over its back.
  if (!small) for (let i = 0; i < 6; i++) { const a = -0.9 - 2.7 * wrap(i / 6 + s * 0.011) + 0.05 * drift(s, 0.5, i); glow(c, ...at(a, 115 + 4 * drift(s, 0.4, i + 5)), 15 + 5 * rnd(i), '#fff6a8', 0.34 * sin(clamp((-0.9 - a) / 2.7) * PI) * (0.75 + 0.4 * drift(s, 0.6, i))); }
  // A firefly hovers in front of its nose, until the tongue takes it.
  const l = p < 0 ? 0 : 34 * ease((p - 0.05) / 0.035) * (1 - ease((p - 0.1) / 0.06)), gone = p >= 0.09 && p < 0.86, z = small ? 1.18 : 1.02, hue = p < 0 ? 0 : ease(clamp(p / 0.16) - 0.3) * (1 - ease((p - 0.62) / 0.1));
  put(c, 101, -66, 0.6 + 0.04 * drift(s, 0.6, 2), z, () => { chamFace(c, s, hue, l, small ? 1.4 : 1); if (!gone) { const q = p >= 0 && p < 0.09 ? 0 : 1, a = p >= 0.86 ? (p - 0.86) / 0.14 : 1, x = 66 + 2.6 * q * drift(s, 1.7, 1), y = 2 + 5 * q * drift(s, 1.2, 5); if (!small) { glow(c, x, y, 13, '#ffe65a', a * (0.6 + 0.3 * drift(s, 1.5, 3))); oval(c, x, y, 2.2 * a, 1.8 * a, '#fffbd0'); } } else if (l > 1) glow(c, 33 + l, 3, 12, '#ffe65a', 0.9); });
}
/** The whole animal from the side, standing on y = 0, about 150 long. */
const STAND: Tube = (() => { const K: Point[] = [[40, -27], [22, -34], [0, -36], [-22, -29], [-40, -16], [-52, -12]], pt = (t: number): Point => { if (t < 0.62) { const q = (t / 0.62) * 5, i = min(4, floor(q)), f = q - i, g = (j: number) => K[clamp(j, 0, 5)], [a, b, d, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)], v = (n: 0 | 1) => 0.5 * (2 * b[n] + (d[n] - a[n]) * f + (2 * a[n] - 5 * b[n] + 4 * d[n] - e[n]) * f * f + (3 * b[n] - a[n] - 3 * d[n] + e[n]) * f ** 3); return [v(0), v(1)]; } const q = (t - 0.62) / 0.38, R = 16 * (1 - 0.8 * q), th = PI / 2 - 0.3 + q * 9; return [-55 + cos(th) * R, -28 + sin(th) * R]; }; return { n: 90, w: (t) => t < 0.4 ? 9 + 7.5 * sin(clamp(t / 0.4) * PI * 0.7) : mix(15, 2.4, ease((t - 0.4) / 0.36)), way: (t) => { const [x, y] = pt(t), [u, v] = pt(min(1, t + 0.004)), [p, q] = pt(max(0, t - 0.004)); return [x, y, atan2(v - q, u - p) + PI / 2]; } }; })();
const standing = (mood: number) => (c: C) => { const [lit, mid, dark] = MOOD[mood], limb = (d: string, x: number, far: boolean) => { pen(c, d, FI, 12); pen(c, d, far ? dark : line(c, 0, -26, 0, -6, lit, mid, dark), 7.4); put(c, x, -8, 0, 0.62, () => foot(c, mood)); }; limb('M18 -20 C10 -16 10 -12 10 -9', 10, true); limb('M-30 -16 C-22 -14 -20 -12 -20 -9', -20, true); beaded(c, STAND, mood, 7, 2.1, 14); limb('M26 -24 C36 -18 32 -12 32 -9', 32, false); limb('M-16 -20 C-4 -17 -4 -12 -4 -9', -4, false); };
function cham(c: C, m: Moment, p: number) {
  const { s } = m, breath = 1 + 0.012 * drift(s, 1.3, 2), step = 1.2 * drift(s, 0.6, 3), front = p < 0 ? 0 : clamp((p - 0.12) / 0.34), back = p < 0 ? 0 : clamp((p - 0.62) / 0.34), X = (f: number) => 62 - f * 146; c.translate(step, 0); c.scale(1, breath);
  sprite(c, 'f-stand0', -80, -62, 136, 66, standing(0));
  if (front > 0 && back < 1) for (const [o, al] of [[7, 0.4], [-3, 1]]) { const a = X(front) - o, b = X(back) + o; if (b <= a) continue; c.save(); c.beginPath(); c.rect(a, -70, b - a, 90); c.clip(); c.globalAlpha = al; sprite(c, 'f-stand1', -80, -62, 136, 66, standing(1)); c.restore(); }
  const l = p < 0 ? 0 : 30 * ease((p - 0.05) / 0.035) * (1 - ease((p - 0.1) / 0.06)), gone = p >= 0.09 && p < 0.86, hue = p < 0 ? 0 : ease(clamp(p / 0.16) - 0.3) * (1 - ease((p - 0.62) / 0.1));
  put(c, 56, -31, 0.06 + 0.05 * drift(s, 0.6, 2), 0.76, () => { chamFace(c, s, hue, l); if (!gone) { const q = p >= 0 && p < 0.09 ? 0 : 1, a = p >= 0.86 ? (p - 0.86) / 0.14 : 1, x = 62 + 3 * q * drift(s, 1.7, 1), y = 2 + 5 * q * drift(s, 1.2, 5); glow(c, x, y, 13, '#ffe65a', a * (0.6 + 0.3 * drift(s, 1.5, 3))); oval(c, x, y, 2.2 * a, 1.8 * a, '#fffbd0'); } });
}
/** Its skin seen close: round beads in bowed rows, with broad bands across. */
const hide = (k: Case, mood: number, deep: number) => (g: C) => {
  const { w, s: z } = k, [lit, mid, dark, hot, pale] = MOOD[mood], step = 8.6 * z, n = Math.ceil(w / step) + 1; g.fillStyle = FI; g.fillRect(0, 0, w, deep);
  for (let j = 0; j * step * 0.84 < deep + step; j++) for (let i = 0; i <= n; i++) { const x = (i + 0.5 * (j % 2)) * step, y = j * step * 0.84 + 2 * z * sin(x / (40 * z)); if (k.p === 'body' && y > k.low + 14 * z && x > 34 * z && x < w - 34 * z) continue; const u = wrap((x - y * 0.55 + 7 * z * sin(y / (13 * z))) / (74 * z)), e = abs(u - 0.5), r = step * (0.5 + 0.06 * rnd(i * 3 + j * 17)), main = e < 0.07 ? pale : e < 0.15 ? hot : e < 0.19 ? dark : rnd(i * 7 + j) > 0.9 ? lit : mid; oval(g, x, y, r, r, main); oval(g, x + r * 0.16, y + r * 0.3, r * 0.8, r * 0.66, dark + '70'); oval(g, x - r * 0.1, y - r * 0.06, r * 0.72, r * 0.7, main); oval(g, x - r * 0.25, y - r * 0.4, r * 0.42, r * 0.22, '#ffffff48'); }
};
const chamSkinFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low } = k, { s } = m, p = special(m, 11, 3.2, 9), H = Math.ceil(low * 1.12);
  baked(c, 'f-skin' + k.p + low, 0, 0, w, h, (g) => { if (k.p === 'in') { fill(g, w, h, '#1f7a5c', '#11523f'); g.globalAlpha = 0.45; } hide(k, 0, h)(g); g.globalAlpha = 1; g.fillStyle = line(g, 0, 0, 0, low * 0.4, '#06241c90', '#06241c00'); g.fillRect(0, 0, w, low * 0.4); });
  if (k.p === 'in') return;
  // The other mood drifts over the strip in a slanting front, and floods it in the special moment.
  const f = p < 0 ? 0 : clamp((p - 0.12) / 0.34), b = p < 0 ? 0 : clamp((p - 0.62) / 0.34), rest = wrap(s / 13) * 1.7 - 0.35, spans = f > 0 && b < 1 ? [[1.15 - f * 1.4, 1.15 - b * 1.4, 1]] : p < 0 ? [[rest - 0.1, rest + 0.1, 0.85]] : [];
  for (const [u, v, al] of spans) for (const [o, q] of [[0.045, 0.3], [0.02, 0.4], [-0.01, 0.8]]) { c.save(); poly(c, [[(u - o) * w + H * 0.5, 0], [(v + o) * w + H * 0.5, 0], [(v + o) * w - H * 0.3, H], [(u - o) * w - H * 0.3, H]]); c.clip(); c.globalAlpha = al * q; baked(c, 'f-mood' + low, 0, 0, w, H, hide(k, 1, H)); c.restore(); }
};
const chamTrim = (c: C, k: Case, m: Moment) => {
  const { s: z, w, h } = k, { s } = m, body = k.p === 'body', p = special(m, 11, 3.2, 9);
  // A branch with a vine wound round it, and a leaf at every other turn.
  edges(c, k, 'f', (g, seen) => {
    rim(g, k, -1, 11.5, FI); rim(g, k, -1, 8.4, '#6b3f38'); rim(g, k, 0.9, 3, '#a87458'); rim(g, k, 1.6, 1, '#dcae88'); rim(g, k, -3.6, 2, '#43242c');
    round(k, 0, 17 * z, (x, y, a, i) => { if (seen(x, y)) put(g, x, y, a + PI / 2, z, () => pen(g, `M${-5 + 3 * rnd(i)} ${1 + 2 * rnd(i + 4)} L${1 + 4 * rnd(i + 2)} ${1.5 + 2 * rnd(i + 4)}`, '#3a1e28b0', 1)); });
    round(k, -1 * z, 26 * z, (x, y, a, i) => { if (!seen(x, y)) return; put(g, x, y, a + PI / 2, z, () => { pen(g, 'M-6 5.5 C-3 3 2 -2 5 -5.5', FI, 7); pen(g, 'M-6 5.5 C-3 3 2 -2 5 -5.5', '#2f9e70', 4.4); pen(g, 'M-6 4.4 C-3 2 1 -2 4 -5.4', '#a4f2ac', 1.3); if (i % 2) { cut(g, 'M4 -4 C8 -9 16 -8 20 -1 C14 4 7 3 4 -4 Z', line(g, 4, -8, 14, 4, '#9af0a8', '#38b482', '#17705e'), FI, 1.7); pen(g, 'M6 -3.5 C10 -4 14 -3 17 -1.4', '#e0ffd8', 1); } }); });
    rim(g, k, -6.8, 2.4, FI); rim(g, k, -6.8, 1.1, '#7be0a8');
  });
  if (!body) return;
  for (const [x, y, a, i] of [[w - 5 * z, h - 8 * z, -1.75, 0], [w - 11 * z, h - 4 * z, -2.9, 1], [5 * z, h * 0.66, -1.42, 2], [w - 4 * z, h * 0.46, -1.7, 3]]) put(c, x, y, a + 0.05 * drift(s, 0.7, i), 0.5 * z, () => { if (i === 2) c.scale(1, -1); sprite(c, 'f-frond', -16, -38, 82, 70, frond); });
  if (!tall(k)) for (const d of [-24, 0, 24]) glow(c, middle(k) + d * z, k.low * 0.55, 30 * z, '#06241c', 0.75);
  put(c, tall(k) ? w * 0.36 : middle(k) - 3 * z, tall(k) ? 1.5 * z : k.low - 5 * z, 0, (tall(k) ? 0.92 : k.shut ? 0.62 : 0.74) * z, () => cham(c, m, p));
};

/* ---------- The sets ---------- */
const set = (id: string, name: string, tint: string, red: string, plate: string, draw: Frame['draw'], face: Skin['face'], trim: Skin['trim']): [Frame, Skin] => [{ id, name, tier: 3, tint, draw }, { id, name, tier: 3, tint, red, plate, face, trim }];
const SETS = [
  set('voltlynx', 'Volt Lynx', VOLT, '#2c1a60', '#d9ccff', lynxFrame, lynxSkinFace, lynxTrim),
  set('cinderram', 'Cinder Ram', '#ff8a2a', '#3a1c14', '#d8b49c', ramFrame, ramSkinFace, ramTrim),
  set('reefcrab', 'Reef Crab', '#5cc8ff', '#143a78', '#ffc9a4', crabFrame, crabSkinFace, crabTrim),
  set('ferncham', 'Fern Chameleon', '#7be08a', '#114a3c', '#ffb878', chamFrame, chamSkinFace, chamTrim),

];
export const MONS_A_FRAMES: Frame[] = SETS.map(([f]) => f);
export const MONS_A_SKINS: Skin[] = SETS.map(([, k]) => k);
