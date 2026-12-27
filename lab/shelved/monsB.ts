/** Four very rare sets, each made of one creature of our own: Lampkin the brass lantern, Lunette the moon moth, Maple the red panda and Old Mossback the sleeping giant. */
import { TAU, at, clamp, drift, ease, line, mix, outline, poly, put, ring, rnd, round, special, spot, wrap, type C, type Case, type Frame, type Moment, type Point, type Skin } from './kit';
const { sin, cos, PI, min, max, floor, hypot, abs } = Math;

/* ---------- Shared ---------- */
const pics = new Map<string, HTMLCanvasElement>(), stills = new Map<string, HTMLCanvasElement>(), spots = new Map<string, HTMLCanvasElement>();
/** Kept in ordinary memory: copied dozens of times a frame, reading back from the graphics card costs more than the drawing. */
const sheet = (w: number, h: number, draw: (c: C) => void) => { const q = document.createElement('canvas'); q.width = max(1, Math.ceil(w)); q.height = max(1, Math.ceil(h)); draw(q.getContext('2d', { willReadFrequently: true })!); return q; };
/** As in the kit, but kept in ordinary memory. */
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
/** Kept at a few fixed sharpnesses, so things that move, turn or breathe are never drawn again. */
function sprite(c: C, key: string, x: number, y: number, w: number, h: number, draw: (c: C) => void) {
  const t = c.getTransform(), k = hypot(t.a, t.b), z = k <= 0.3 ? 0.3 : k <= 0.6 ? 0.6 : k <= 1.2 ? 1.2 : k <= 2.4 ? 2.4 : 4, name = key + z; let q = pics.get(name);
  if (!q) pics.set(name, (q = sheet(w * z, h * z, (g) => { g.scale(z, z); g.translate(-x, -y); draw(g); })));
  c.drawImage(q, x, y, w, h);
}
/** The still part of an edge, in four strips, because the middle is empty and big pictures are slow. */
function edges(c: C, k: Case, key: string, draw: (c: C, seen: (x: number, y: number) => boolean) => void) {
  const m = Math.ceil(11 * k.s), d = Math.round(30 * k.s), e = Math.ceil(16 * k.s), w = Math.ceil(k.w), h = Math.ceil(k.h);
  ([[-m, -m, w + 2 * m, m + d], [-m, h - d, w + 2 * m, m + d], [-m, d, m + e, h - 2 * d], [w - e, d, m + e, h - 2 * d]] as const).forEach(([x, y, a, b], i) => baked(c, `${key}${k.p}${k.shut}${i}|${w}|${h}`, x, y, a, b, (g) => draw(g, (X, Y) => X > x - 2 * m && X < x + a + 2 * m && Y > y - 2 * m && Y < y + b + 2 * m)));
}
const rim = (c: C, k: Case, d: number, width: number, style: string | CanvasGradient) => { c.strokeStyle = style; c.lineWidth = width * k.s; c.lineJoin = 'round'; c.beginPath(); outline(c, k, d * k.s, 4); c.stroke(); };
const oval = (c: C, x: number, y: number, a: number, b: number, col: string | CanvasGradient, turn = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, turn, 0, TAU); c.fill(); };
const stroke = (c: C, col: string, w: number, path: () => void) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); path(); c.stroke(); };
/** Where the top edge of the case is at x. */
const top = (k: Case, x: number) => { let y = 0, far = Infinity; for (const [a, b] of k.line) if (b < k.h / 2 && abs(a - x) < far) { far = abs(a - x); y = b; } return y; };
/** A lock of hair or a blade of moss: thick at the root, thin at the end. */
const lock = (c: C, x: number, y: number, a: number, l: number, w: number, bend = 0) => { const X = cos(a), Y = sin(a), px = -Y * w / 2, py = X * w / 2, ex = x + X * l - Y * bend, ey = y + Y * l + X * bend; c.moveTo(x + px, y + py); c.quadraticCurveTo(x + X * l * 0.55 + px, y + Y * l * 0.55 + py, ex, ey); c.quadraticCurveTo(x + X * l * 0.55 - px, y + Y * l * 0.55 - py, x - px, y - py); c.closePath(); };
/** Closed for a moment now and then. */
const blink = (s: number, seed: number) => { const f = wrap(s / 4.3 + rnd(seed)) * 4.3; return f < 0.16 ? 1 : 0; };

/* ---------- Lampkin: a brass lantern, its eyes two fireflies ---------- */
const INK = '#142238', BRASS = ['#fff0b8', '#e6b04a', '#a8691e', '#5e3512'] as const, WARM = '#ffc94a';
const brass = (g: C, x0: number, y0: number, x1: number, y1: number) => line(g, x0, y0, x1, y1, BRASS[1], BRASS[0], BRASS[1], BRASS[2]);
const shell = (g: C, path: () => void, paint: string | CanvasGradient, lw = 2.4) => { g.lineJoin = 'round'; g.beginPath(); path(); g.strokeStyle = INK; g.lineWidth = lw * 2; g.stroke(); g.fillStyle = paint; g.fill(); };
/** The lantern without its eyes: 0,0 is the middle of the glass, about 60 wide. */
const lantern = (g: C) => {
  for (const q of [-1, 1]) shell(g, () => g.roundRect(q * 17 - 7, 25, 14, 9, 4), brass(g, q * 17 - 7, 0, q * 17 + 7, 0));
  const glass = () => { g.moveTo(-23, -19); g.bezierCurveTo(-32, -6, -31, 12, -24, 22); g.lineTo(24, 22); g.bezierCurveTo(31, 12, 32, -6, 23, -19); g.closePath(); }; shell(g, glass, line(g, 0, -19, 0, 22, '#2a4a78', '#1c3258', '#3a3a5c'));
  g.save(); g.beginPath(); glass(); g.clip(); stroke(g, '#ffffff38', 5, () => { g.moveTo(-23, -10); g.quadraticCurveTo(-27, 2, -22, 14); }); stroke(g, '#ffffff70', 2, () => { g.moveTo(22, -12); g.quadraticCurveTo(26, -4, 25, 4); }); g.restore();
  shell(g, () => g.roundRect(-29, 19, 58, 9, 4), brass(g, -29, 0, 29, 0)); stroke(g, '#fff6d0', 1.4, () => { g.moveTo(-22, 21.5); g.lineTo(8, 21.5); });
  shell(g, () => { g.moveTo(-31, -17); g.quadraticCurveTo(-27, -34, -9, -36); g.lineTo(9, -36); g.quadraticCurveTo(27, -34, 31, -17); g.closePath(); }, brass(g, -31, 0, 31, 0)); stroke(g, BRASS[3] + 'a0', 1.6, () => { for (const x of [-15, 0, 15]) { g.moveTo(x * 0.5, -34); g.quadraticCurveTo(x * 1.1, -28, x * 1.3, -19); } }); stroke(g, '#fff6d0', 2, () => { g.moveTo(-24, -22); g.quadraticCurveTo(-20, -30, -9, -32.5); });
};
/** A brass carrying loop with a wooden grip, its foot at 0,0. */
const loop = (g: C, w: number, h: number) => { for (const [W, col] of [[8, INK], [4.4, BRASS[1]], [1.4, BRASS[0]]] as const) stroke(g, col, W, () => { g.moveTo(-w, 0); g.bezierCurveTo(-w, -h * 1.2, w, -h * 1.2, w, 0); }); shell(g, () => g.roundRect(-w * 0.5, -h * 0.9 - 5, w, 9, 4.5), line(g, 0, -h * 0.9 - 5, 0, -h * 0.9 + 4, '#d88a5a', '#8a4226')); };
/** One firefly that is also an eye. fly from 0 (sitting in the glass) to 1 (out and about). */
function spark(c: C, x: number, y: number, z: number, fly: number, shut: number, look: number, s: number) {
  glow(c, x, y, (15 + 7 * fly) * z, WARM, 0.75); if (fly > 0.05) for (const q of [-1, 1]) oval(c, x + q * 6 * z * fly, y - 4 * z * fly, 6 * z * fly, 2.6 * z * fly, '#fff8dcb0', q * (0.5 + 0.35 * sin(s * 11)));
  const h = 8.4 * (1 - 0.88 * shut) * (1 - 0.35 * fly), w = 6.2 * (1 - 0.2 * fly); oval(c, x, y, w * z, h * z, '#ffd65a'); oval(c, x, y - 0.6 * z, w * 0.72 * z, h * 0.74 * z, '#fffbe0'); if (fly < 0.4 && shut < 0.5) oval(c, x + look * z, y + 0.8 * z, 2.3 * z, 3.6 * z, INK);
}
/** How far out the fireflies are, and how far round they have flown. */
const trip = (p: number) => ({ f: p < 0 ? 0 : ease((p - 0.06) / 0.16) * (1 - ease((p - 0.76) / 0.16)), go: p < 0 ? 0 : ease((p - 0.06) / 0.86) });
const lampMoment = (m: Moment) => special(m, 13, 4.2, 3);
const gaze = (s: number) => 2 * clamp(drift(s, 0.5, 7) * 2.5, -1, 1), lids = (s: number) => max(0, sin(s * 0.8 + 1)) ** 180;
const smile = (c: C, f: number) => { if (f < 0.5) stroke(c, WARM, 2.4, () => { c.moveTo(-5.5, 11); c.quadraticCurveTo(0, 16, 5.5, 11); }); else oval(c, 0, 13, 2.6, 3, WARM); };
const PANES = Array.from({ length: 12 }, (_, i) => PI / 2 + ((i + 0.5) / 12) * TAU).filter((a) => abs(Math.sin(a / 2 - PI / 4)) > 0.3);
function lampFrame(c: C, m: Moment) {
  const { s, small } = m, p = lampMoment(m), { f, go } = trip(p), Y = small ? 119 : 122, Z = small ? 1.12 : 0.86;
  baked(c, 'lamp-ring' + small, -132, -166, 264, 300, (g) => {
    put(g, 0, -116, 0, 1, () => loop(g, 27, 36));
    for (const [r, w, col] of [[110, 28, INK], [110, 23.5, BRASS[2]]] as const) ring(g, r, w, col); g.strokeStyle = line(g, -90, -90, 90, 90, BRASS[0], BRASS[1], BRASS[1], BRASS[2]); g.lineWidth = 20; g.beginPath(); g.arc(0, 0, 110, 0, TAU); g.stroke();
    ring(g, 99.4, 1.4, '#fff6d0'); ring(g, 120, 1.2, '#fff6d0c0');
    for (const a of PANES) put(g, ...at(a, 110), a + PI / 2, 1, () => { shell(g, () => g.roundRect(-18, -6.5, 36, 13, 6.5), line(g, 0, -6, 0, 6, '#16294a', '#2c5080'), 1.4); if (!small) stroke(g, '#ffffff50', 1.4, () => { g.moveTo(-11, -3.4); g.lineTo(3, -3.4); }); });
    if (!small) for (let i = 0; i < 12; i++) { const [x, y] = at(PI / 2 + (i / 12) * TAU, 110); oval(g, x, y, 3.4, 3.4, BRASS[3]); oval(g, x - 0.5, y - 0.6, 2.5, 2.5, BRASS[0]); }
  });
  // Little lights wander behind the windows of the ring; a window glows as one goes by.
  const eyes = [-1, 1].map((q) => { const [x, y] = at(PI / 2 - q * go * TAU, 110); return { q, x: mix(q * 11 * Z, x, f), y: mix(Y - 1, y, f), a: PI / 2 - q * go * TAU }; });
  for (const a of PANES) { let e = 0; for (const [b, k] of [[s * 0.33, 0.7], [2.2 - s * 0.21, 0.6], [eyes[0].a, f], [eyes[1].a, f]]) e += k * max(0, cos(a - b)) ** 30; if (e > 0.04) put(c, ...at(a, 110), a + PI / 2, 1, () => { c.globalAlpha = min(1, e); c.fillStyle = WARM; c.beginPath(); c.roundRect(-17, -5.5, 34, 11, 5.5); c.fill(); c.globalAlpha = 1; if (!small) glow(c, 0, 0, 24, WARM, 0.5 * min(1, e)); }); }
  put(c, 0, Y, 0.035 * drift(s, 0.7, 1) + 0.05 * f * sin(s * 5), Z, () => { sprite(c, 'lamp-body', -38, -44, 76, 84, lantern); glow(c, 0, 2, 26, WARM, 0.35 * (1 - f)); smile(c, f); });
  for (const e of eyes) spark(c, e.x, e.y, Z, f, lids(s), gaze(s), s + e.q);
}
const lampFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k;
  baked(c, 'lamp-face' + k.p + low + k.shut, 0, 0, w, h, (g) => {
    g.fillStyle = line(g, 0, 0, 0, h, '#28507c', '#1d385e', '#15243f'); g.fillRect(0, 0, w, h);
    // Punched tin: stars and dots that let light through.
    const step = 24 * z; for (let y = 0; y * step * 0.6 < h + step; y++) for (let x = 0; x * step < w + step; x++) put(g, (x + (y % 2) / 2) * step, (y + 0.4) * step * 0.6, 0, z, () => { const pts = Array.from({ length: 8 }, (_, i): Point => at((i / 8) * TAU, i % 2 ? 1.9 : 5.4)); g.fillStyle = '#0c1a30'; poly(g, pts); g.fill(); g.translate(0.6, 0.8); g.fillStyle = '#d9a64a90'; poly(g, pts.map(([a, b]): Point => [a * 0.7, b * 0.7])); g.fill(); });
    g.fillStyle = line(g, 0, 0, 0, low, '#0a162a00', '#0a162a80'); g.fillRect(0, 0, w, low);
  });
  if (k.p === 'in') return; const { f } = trip(lampMoment(m)); glow(c, heroX(k), low * 0.55, 66 * z, '#ffb43a', 0.5 * (1 - 0.7 * f));
  for (let i = 0; i < 7; i++) glow(c, w * (0.5 + 0.48 * drift(m.s, 0.16, i * 3)), low * (0.5 + 0.42 * drift(m.s, 0.23, i * 5 + 1)), 6.5 * z, WARM, 0.35 + 0.55 * max(0, sin(m.s * (0.7 + 0.2 * rnd(i)) + i * 2)));
};
/** On a computer the logo sits right above the shut case, so whoever looks over the edge stays low. */
const ducks = (k: Case) => k.shut && k.s >= 1.3;
const heroX = (k: Case) => k.w * (k.shut ? 0.385 : 0.46);
const lampTrim = (c: C, k: Case, m: Moment) => {
  const { s: z } = k, { s } = m, p = lampMoment(m), { f, go } = trip(p);
  edges(c, k, 'lamp-edge', (g, seen) => {
    rim(g, k, -0.8, 13, INK); rim(g, k, -0.8, 10, BRASS[2]); rim(g, k, -0.1, 7.4, BRASS[1]); rim(g, k, 1.5, 1.8, BRASS[0]); rim(g, k, -5, 1, BRASS[3]);
    round(k, -0.6 * z, 30 * z, (x, y, a, i) => { if (seen(x, y)) put(g, x, y, a + PI / 2, z, () => { if (i % 2) { oval(g, 0, 0, 2.8, 2.8, BRASS[3]); oval(g, -0.5, -0.6, 2, 2, BRASS[0]); } else { g.fillStyle = INK; g.beginPath(); g.roundRect(-10, -2.6, 20, 5.2, 2.6); g.fill(); g.fillStyle = '#2c5080'; g.beginPath(); g.roundRect(-9, -1.7, 18, 3.4, 1.7); g.fill(); } }); });
  });
  if (k.p !== 'body') return;
  const x = heroX(k), Z = z * (ducks(k) ? 0.6 : k.shut ? 0.92 : 0.62), Y = top(k, x) + (ducks(k) ? 26 : k.shut ? 6 : 29) * z;
  put(c, x, Y, 0.03 * drift(s, 0.7, 1) + 0.04 * f * sin(s * 5), Z, () => { if (!ducks(k) && k.shut) put(c, 0, -34, 0.14 * drift(s, 0.6, 5), 1, () => sprite(c, 'lamp-loop', -26, -32, 52, 38, (g) => loop(g, 17, 25))); sprite(c, 'lamp-body', -38, -44, 76, 84, lantern); glow(c, 0, 2, 26, WARM, 0.35 * (1 - f)); smile(c, f); });
  // Its eyes go once round the edge, one each way.
  for (const q of [-1, 1]) { let P: Point = [x, Y]; const H: Point = [x + q * 11 * Z, Y - Z]; spot(k, wrap((x / k.w) * 0.2 + q * go), 0, (X, y) => { P = [X, y]; }); spark(c, mix(H[0], P[0], f), mix(H[1], P[1], f), Z, f, lids(s), gaze(s), s + q); }
};

/* ---------- Lunette: a moth of ivory and wine ---------- */
const WINE = '#451432', IVORY = '#f7ead6';
const eyespot = (g: C, x: number, y: number, r: number, turn = 0) => put(g, x, y, turn, r / 10, () => { oval(g, 0, 0, 10.6, 9, WINE); oval(g, 0, 0, 8.8, 7.3, '#f2b05c'); oval(g, 0, 0.4, 7, 5.8, '#7a2548'); oval(g, 0, 0.7, 5.6, 4.6, line(g, 0, -4, 0, 5, '#0f5f68', '#48c7b8')); oval(g, 0, 1, 2.7, 2.8, '#10192c'); stroke(g, '#fff8ea', 1.5, () => g.arc(0, 0.6, 5.7, PI * 1.12, PI * 1.72)); });
/** Fills a wing: pale at the root, a wine border with a thin gold line, veins fanning from the root. */
function wing(g: C, path: () => void, root: Point, tip: Point, size: number, veins: Point[], deep = false) {
  const [rx, ry] = root; g.lineJoin = 'round'; path(); g.strokeStyle = '#2a0b22'; g.lineWidth = 4.4 * size; g.stroke();
  g.save(); path(); g.clip(); g.fillStyle = line(g, rx, ry, tip[0], tip[1], ...(deep ? ['#d98aa0', '#eec2bc', IVORY, '#fff8ec'] : ['#e3a2a6', IVORY, '#fffaf0', '#f0d3bf'])); g.fillRect(-300, -300, 600, 600);
  for (const [x, y] of veins) { stroke(g, '#b0607c70', 1.3 * size, () => { g.moveTo(rx, ry); g.quadraticCurveTo((rx + x) / 2 + 3, (ry + y) / 2 - 5, x, y); }); }
  path(); g.strokeStyle = '#c4768e90'; g.lineWidth = 23 * size; g.stroke(); path(); g.strokeStyle = '#7a2350'; g.lineWidth = 16 * size; g.stroke(); path(); g.strokeStyle = WINE; g.lineWidth = 9 * size; g.stroke(); 
  path(); g.strokeStyle = '#ffd9a8'; g.lineWidth = 2 * size; g.stroke(); g.restore();
}
const bigUpper = (g: C) => { g.beginPath(); g.moveTo(6, -91); g.bezierCurveTo(20, -128, 66, -152, 128, -140); g.bezierCurveTo(140, -137, 143, -127, 134, -118); g.bezierCurveTo(124, -106, 132, -92, 128, -74); g.bezierCurveTo(125, -58, 128, -42, 121, -26); g.bezierCurveTo(115, -14, 102, -12, 90, -14); g.arc(0, 0, 91, -0.155, -PI / 2 + 0.07, true); g.closePath(); };
const bigLower = (g: C) => { g.beginPath(); g.moveTo(90, -22); g.bezierCurveTo(112, -34, 138, -18, 142, 6); g.bezierCurveTo(145, 30, 128, 44, 124, 60); g.bezierCurveTo(118, 88, 104, 106, 92, 122); g.bezierCurveTo(84, 134, 66, 146, 50, 138); g.bezierCurveTo(40, 132, 46, 120, 58, 120); g.bezierCurveTo(72, 118, 78, 100, 76, 52); g.arc(0, 0, 91, 0.6, -0.24, true); g.closePath(); };
const moonPhase = (g: C, x: number, y: number, r: number, f: number) => { oval(g, x, y, r + 1.7, r + 1.7, '#2a0b22'); oval(g, x, y, r + 0.7, r + 0.7, '#e8bd84'); oval(g, x, y, r, r, '#341028'); if (f === 0) return; g.fillStyle = line(g, x - r, y - r, x + r, y + r, '#ffffff', '#fff2d8', '#e8cdc4'); g.beginPath(); if (abs(f) >= 1) g.arc(x, y, r * 0.92, 0, TAU); else { const q = f > 0 ? 1 : -1; g.arc(x, y, r * 0.92, -PI / 2, PI / 2, q < 0); g.ellipse(x, y, r * 0.92 * abs(1 - 2 * abs(f)), r * 0.92, 0, PI / 2, -PI / 2, abs(f) < 0.5 ? q > 0 : q < 0); } g.fill(); };
const PHASES = [0.22, 0.5, 0.78, 1, -0.78, -0.5, -0.22];
const mothBody = (g: C) => {
  // Feathered horns.
  for (const q of [-1, 1]) for (const [col, W] of [['#2a0b22', 4], ['#f2b05c', 1.7]] as const) { stroke(g, col, W, () => { g.moveTo(q * 3, -17); g.bezierCurveTo(q * 6, -30, q * 16, -36, q * 27, -34); }); for (let i = 1; i < 9; i++) { const f = i / 9, x = q * mix(4, 25, f), y = -18 - 17 * sin(f * 1.75), l = 7.5 * sin(f * PI) + 1.5; stroke(g, col, W * 0.62, () => { g.moveTo(x, y); g.lineTo(x + q * l * 0.3, y - l); g.moveTo(x, y); g.lineTo(x + q * l * 0.85, y + l * 0.6); }); } }
  g.fillStyle = '#2a0b22'; g.beginPath(); g.ellipse(0, 8, 9.5, 23, 0, 0, TAU); g.ellipse(0, -8, 14.5, 13.5, 0, 0, TAU); g.fill();
  for (let i = 5; i >= 0; i--) { oval(g, 0, 5 + i * 4.4, 7.8 - i * 0.95, 3.6, i % 2 ? '#8e3560' : '#f6dcc0'); }
  // A thick fur collar, then the head.
  for (let r = 0; r < 3; r++) { g.fillStyle = ['#e0b2a4', '#f7e6d2', '#fffaf0'][r]; g.beginPath(); for (let i = 0; i < 19; i++) { const a = PI * (0.02 + (0.96 * i) / 18); lock(g, cos(a) * 5, -8 + sin(a) * 3, a, 12 - r * 2.8, 5); } g.fill(); }
  oval(g, 0, -12, 9, 7.6, line(g, 0, -20, 0, -5, '#fffaf0', '#eec9b4')); for (const q of [-1, 1]) { oval(g, q * 5, -11.5, 3.5, 4, '#10192c'); oval(g, q * 5 - 1, -13, 1.2, 1.3, '#ffffff'); oval(g, q * 5.4, -10, 1.6, 1.1, '#48c7b8'); }
};
function mothFrame(c: C, m: Moment) {
  const { s, small } = m, p = special(m, 12, 3.8, 5), show = p < 0 ? 0 : sin(p * PI), beatOf = 1 + 0.022 * sin(s * 1.25) + 0.05 * show * sin(p * 14);
  if (!small) glow(c, 0, -30, 165, '#ffe9c8', 0.12 + 0.2 * show);
  if (small) ring(c, 94, 9, '#2a0b22'); else baked(c, 'moth-ring', -106, -106, 212, 212, (g) => { ring(g, 95.5, 14, '#2a0b22'); ring(g, 95.5, 10.4, '#5c1c42'); ring(g, 90, 1.8, '#f0c48a'); ring(g, 101, 1.6, '#f0c48a'); });
  for (const q of [-1, 1]) { c.save(); c.scale(q * beatOf, 1); 
    c.save(); c.rotate(0.012 * sin(s * 1.25 - 0.7)); sprite(c, 'moth-low' + small, 36, -40, 114, 188, (g) => { wing(g, () => bigLower(g), [80, -18], [128, 96], small ? 1.3 : 0.86, small ? [] : [[140, -10], [144, 12], [134, 38], [124, 66], [108, 100], [70, 136]], true); eyespot(g, 116, 16, small ? 16 : 12, 1.3); }); c.restore();
    sprite(c, 'moth-up' + small, 0, -156, 148, 150, (g) => { wing(g, () => bigUpper(g), [8, -96], [130, -90], small ? 1.3 : 0.92, small ? [] : [[60, -146], [94, -148], [134, -134], [132, -104], [130, -76], [126, -48], [116, -18]]); eyespot(g, 98, -98, small ? 20 : 16, 0.75); });
    if (!small && show > 0.02) { glow(c, 98, -98, 30, '#7ff0dc', 0.55 * show); glow(c, 116, 16, 22, '#7ff0dc', 0.5 * ease(show * 1.6 - 0.5)); }
    c.restore(); }
  put(c, 0, -112, 0.03 * drift(s, 0.9, 3), small ? 1.4 : 1.02, () => sprite(c, 'moth-body', -38, -46, 76, 82, mothBody));
  if (small) return;
  // The moon waxes and wanes along the foot of the ring.
  baked(c, 'moth-moons', -70, 62, 140, 60, (g) => PHASES.forEach((f, i) => { const [x, y] = at(PI / 2 + (3 - i) * 0.2, 100); moonPhase(g, x, y, i === 3 ? 8.6 : 6.6 - abs(i - 3) * 0.5, f); }));
  PHASES.forEach((_, i) => { const [x, y] = at(PI / 2 + (3 - i) * 0.2, 100), e = max(0, cos((s / 9 - i / 7) * TAU)) ** 6 * 0.5 + (p < 0 ? 0 : max(0, 1 - abs(p * 1.5 - 0.15 - i * 0.14) * 4)); glow(c, x, y, 19, '#fff0c8', min(0.95, e)); });
  for (let i = 0; i < 10; i++) { const u = wrap(s * (0.09 + 0.05 * rnd(i)) + rnd(i + 4)), q = i % 2 ? 1 : -1; glow(c, q * (70 + 62 * rnd(i + 8)) + 6 * sin(s + i), -90 + 200 * u, 3.4, i % 3 ? '#ffd9a0' : '#9ff0de', 0.75 * sin(u * PI)); }
}
const smallMoth = (c: C, s: number, open: number) => {
  for (const q of [-1, 1]) { c.save(); c.scale(q * open, 1);
    sprite(c, 'moth-half', 0, -34, 66, 74, (g) => {
      const low = () => { g.beginPath(); g.moveTo(4, 2); g.bezierCurveTo(22, 0, 40, 6, 41, 15); g.bezierCurveTo(40, 24, 31, 24, 31, 31); g.bezierCurveTo(31, 38, 23, 38, 22, 31); g.bezierCurveTo(19, 24, 8, 20, 4, 10); g.closePath(); }, up = () => { g.beginPath(); g.moveTo(3, -4); g.bezierCurveTo(14, -24, 36, -32, 58, -28); g.bezierCurveTo(63, -26, 61, -20, 57, -16); g.bezierCurveTo(53, -9, 56, -2, 50, 5); g.bezierCurveTo(42, 11, 18, 9, 4, 5); g.closePath(); };
      wing(g, low, [4, 4], [32, 30], 0.46, [[40, 12], [34, 24], [26, 34]], true); eyespot(g, 28, 14, 5, 0.6); wing(g, up, [4, 0], [56, -14], 0.5, [[34, -28], [58, -24], [54, -8], [48, 6], [26, 9]]); eyespot(g, 40, -11, 7.4, -0.2);
    }); c.restore(); }
  put(c, 0, 1, 0.04 * drift(s, 0.9, 2), 0.62, () => sprite(c, 'moth-body', -38, -46, 76, 82, mothBody));
};
const mothFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k, p = special(m, 12, 3.8, 5), x = heroX(k);
  baked(c, 'moth-face' + k.p + low + k.shut, 0, 0, w, h, (g) => {
    g.fillStyle = line(g, 0, 0, 0, h, '#8a2f5c', '#66204a', '#401030'); g.fillRect(0, 0, w, h);
    // Wing scales: fans of velvet in rows, each catching light at its tip.
    const r = 11 * z; for (let y = 0; y * r * 0.62 < h + r; y++) for (let X = 0; X * r < w + r; X++) { const px = (X + (y % 2) / 2) * r, py = y * r * 0.62; g.fillStyle = `rgba(${rnd(X * 7 + y) > 0.5 ? '255,190,190' : '30,0,24'},${0.05 + 0.09 * rnd(X + y * 13)})`; g.beginPath(); g.ellipse(px, py, r * 0.5, r * 0.6, 0, 0, PI); g.fill(); g.strokeStyle = '#ffc9b828'; g.lineWidth = 0.8 * z; g.beginPath(); g.ellipse(px, py, r * 0.5, r * 0.6, 0, 0.15, PI - 0.15); g.stroke(); }
    if (k.p === 'in') return;
    // Inlaid veins fan out from where the moth sits.
    for (let i = -9; i <= 9; i++) { if (!i) continue; const X = x + i * 26 * z; for (const [d, col, W] of [[1, '#2a0b2280', 2.2], [0, '#e2b084b0', 1.2]] as const) stroke(g, col, W * z, () => { g.moveTo(x, low * 0.3 + d); g.quadraticCurveTo(x + i * 9 * z, low * 0.35 + d, X + i * 9 * z, low + 8 * z + d); }); }
    if (!k.shut) for (const [d, f] of [[-62, 0.35], [-47, 0.7], [47, -0.7], [62, -0.35]]) { if (x + d * z < w * 0.68) moonPhase(g, x + d * z, low * 0.6, 5.4 * z, f); }
    else [0.25, 0.5, 1, -0.5, -0.25].forEach((f, i) => moonPhase(g, x + (i - 2) * 15 * z, low * 0.74 + abs(i - 2) * -1.6 * z, (i === 2 ? 6.4 : 5) * z, f));
  });
  if (k.p === 'in') return;
  glow(c, x, low * 0.35, 70 * z, '#ffd9b8', 0.3 + 0.07 * drift(m.s, 0.7, 1) + (p < 0 ? 0 : 0.35 * sin(p * PI)));
  for (let i = 0; i < 5; i++) { const e = max(0, cos((m.s / 8 - i / 5) * TAU)) ** 8 * 0.5 + (p < 0 ? 0 : max(0, 1 - abs(p * 1.5 - 0.2 - i * 0.18) * 4)); if (k.shut) glow(c, x + (i - 2) * 15 * z, low * 0.74 - abs(i - 2) * 1.6 * z, 14 * z, '#fff0c8', e); else if (i < 4) glow(c, x + [-62, -47, 47, 62][i] * z, low * 0.6, 13 * z, '#fff0c8', e); }
};
const mothTrim = (c: C, k: Case, m: Moment) => {
  const { s: z, len: L } = k, { s } = m, p = special(m, 12, 3.8, 5);
  edges(c, k, 'moth-edge', (g, seen) => {
    // The border of a wing: scallops, a wine band and a pearl in every bow.
    g.fillStyle = '#2a0b22'; g.beginPath(); round(k, 0.6 * z, 15 * z, (x, y, a) => { if (seen(x, y)) { g.moveTo(x, y); g.ellipse(x, y, 5.6 * z, 9 * z, a, 0, TAU); } }); g.fill(); rim(g, k, -1.4, 11.5, '#2a0b22');
    g.fillStyle = IVORY; g.beginPath(); round(k, 0.4 * z, 15 * z, (x, y, a) => { if (seen(x, y)) { g.moveTo(x, y); g.ellipse(x, y, 4.2 * z, 7.4 * z, a, 0, TAU); } }); g.fill(); rim(g, k, -1.2, 7.4, IVORY); rim(g, k, -1.9, 4.8, '#8e3560'); rim(g, k, -5.6, 1.3, '#f0c48a');
    round(k, -0.4 * z, 15 * z, (x, y, a) => { if (seen(x, y)) put(g, x, y, a, z, () => { oval(g, 0, 0, 3.1, 4.6, WINE); oval(g, 0, 0, 2.1, 3.3, '#f2b05c'); oval(g, 0.2, 0, 1.3, 2, '#16747a'); oval(g, 0.6, -0.8, 0.6, 0.7, '#ffffff'); }); });
  });
  for (const q of [0, 0.5]) for (let i = 0; i < 4; i++) spot(k, q + (s * 20 * z - i * 11 * z) / L, 0, (x, y) => glow(c, x, y, (12 - i * 2) * z, '#ffe9c0', 0.42 - i * 0.09));
  if (k.p !== 'body') return;
  const x = heroX(k), y = top(k, x), flap = p < 0 ? 0.93 + 0.07 * sin(s * 1.3) : 0.93 + 0.07 * sin(s * 1.3) - 0.42 * sin(p * PI) * max(0, sin(p * 26));
  put(c, x, y + (ducks(k) ? 17 : k.shut ? 6 - (p < 0 ? 0 : 7 * sin(p * PI)) : 31) * z, 0, z * (ducks(k) ? 0.76 : k.shut ? 0.92 : 0.64), () => smallMoth(c, s, flap));
};

/* ---------- Maple: a red panda and its ringed tail ---------- */
const BARK = '#3a1410', RUST = ['#8e2f14', '#c4501c', '#e87a2c', '#ffab58'], CREAM = ['#b98a5c', '#e9c792', '#fbe8c4', '#fffaec'], SOOT = ['#200c10', '#3c1a1a', '#5a2a24', '#7a4034'];
/** The four seasons its tail goes through. */
const SEASONS = [['#a83a70', '#e068a0', '#ff9cc4', '#ffd6e6'], ['#2c6a34', '#4f9c44', '#86cc58', '#d0f090'], ['#a86a08', '#e09a14', '#ffc83a', '#fff0a0'], ['#2c6090', '#4f98cc', '#8ccdf0', '#e0f8ff']];
/** One cuff of the tail, 28 thick, its hair lying toward the tip (down here). */
const cuff = (g: C, r: string[], edge: boolean) => {
  g.fillStyle = BARK; g.beginPath(); for (let i = 0; i < 9; i++) { const x = -14 + i * 3.5; lock(g, x * 0.93, -6, PI / 2 - x * 0.034, 19 - abs(x) * 0.18, 8); } if (edge) g.fill();
  g.fillStyle = r[1]; g.beginPath(); g.roundRect(-14, -9, 28, 13, 6); g.fill(); const col = [r[1], r[1], r[2], r[2], r[2], r[3]]; for (let q = 0; q < 6; q++) { g.fillStyle = col[q]; g.beginPath(); const n = [9, 8, 7, 6, 5, 3][q]; for (let i = 0; i < n; i++) { const x = n < 2 ? 0 : (-13 + (26 * i) / (n - 1)) * [1, 0.94, 0.8, 0.66, 0.5, 0.3][q] - (q > 3 ? 4 : 0); lock(g, x * 0.93, -7, PI / 2 - x * 0.03, [16, 14.5, 12.5, 10.5, 8, 6][q] + 2 * rnd(i + q * 9), [5.6, 4.4, 3.4, 2.4, 1.8, 1.4][q]); } g.fill(); }
};
/** The brush at the end of the tail. */
const brush = (g: C) => { for (let q = 0; q < 5; q++) { g.fillStyle = [BARK, SOOT[1], SOOT[2], SOOT[3], '#a05a40'][q]; g.beginPath(); const n = [9, 9, 8, 6, 3][q]; for (let i = 0; i < n; i++) { const x = n < 2 ? 0 : (-13 + (26 * i) / (n - 1)) * [1.06, 0.94, 0.8, 0.6, 0.4][q]; lock(g, x, -8, PI / 2 + x * 0.018, [44, 40, 32, 24, 16][q] - abs(x) * 1.1 + 3 * rnd(i + q * 5), [11, 7, 5, 3.6, 2.4][q], -x * 0.5 + 5); } g.fill(); } };
const cuffOf = (c: C, kind: number, edge = 1) => sprite(c, 'cuff' + kind + edge, -20, -12, 40, 30, (g) => cuff(g, kind === 0 ? RUST : kind === 1 ? CREAM : kind === 2 ? SOOT : SEASONS[kind - 3], !!edge));
const LEAF: Point[] = [[0, -16], [3.5, -9], [8, -11.5], [7, -4], [15, -5.5], [12.5, -1], [15.5, 2], [7, 6], [8, 9.5], [1, 8], [0.8, 16], [-0.8, 16], [-1, 8], [-8, 9.5], [-7, 6], [-15.5, 2], [-12.5, -1], [-15, -5.5], [-7, -4], [-8, -11.5], [-3.5, -9]];
const leaf = (g: C, r: string[]) => { g.lineJoin = 'round'; poly(g, LEAF); g.strokeStyle = BARK; g.lineWidth = 3; g.stroke(); g.fillStyle = line(g, -10, -14, 10, 12, r[3], r[2], r[1]); g.fill(); stroke(g, r[0], 1.2, () => { g.moveTo(0, 13); g.lineTo(0, -12); g.moveTo(0, 5); g.lineTo(10, -3); g.moveTo(0, 5); g.lineTo(-10, -3); g.moveTo(0, 1); g.lineTo(5, -7); g.moveTo(0, 1); g.lineTo(-5, -7); }); };
const pandaHead = (g: C, asleep: boolean, small = false) => {
  const fur = (rx: number, ry: number, n: number, l: number, col: string, y = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(0, y, rx, ry, 0, 0, TAU); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = cos(a) * rx * 0.86, Y = y + sin(a) * ry * 0.86; lock(g, x, Y, a + (cos(a) > 0 ? 0.5 : -0.5) * (sin(a) > -0.6 ? 1 : 0.3), l + 2 * rnd(i), 8); } g.fill(); };
  for (const q of [-1, 1]) { g.save(); g.scale(q, 1); const ear = (d: number) => { g.beginPath(); g.moveTo(10 - d, -14); g.bezierCurveTo(12 - d, -30 - d, 24, -38 - d, 32 + d, -33 - d); g.bezierCurveTo(37 + d, -26, 33 + d, -12, 28 + d, -4); g.closePath(); }; g.fillStyle = BARK; ear(2.4); g.fill(); g.fillStyle = CREAM[2]; ear(0); g.fill(); g.fillStyle = '#6a2418'; g.beginPath(); g.moveTo(16, -13); g.bezierCurveTo(18, -24, 25, -30, 29.5, -28); g.bezierCurveTo(32, -22, 29, -12, 26, -7); g.closePath(); g.fill(); g.fillStyle = CREAM[3]; g.beginPath(); for (let i = 0; i < 5; i++) lock(g, 17 + i * 2.4, -9 + i, -1.25 + i * 0.12, 14 - i, 3.4); g.fill(); g.restore(); }
  fur(33, 25, 34, 8, BARK, 1); fur(31.5, 23.5, 34, 7, RUST[1], 1); g.fillStyle = line(g, 0, -24, 0, 22, RUST[3], RUST[2], RUST[1], RUST[0]); g.beginPath(); g.ellipse(0, 0, 31, 23, 0, 0, TAU); g.fill();
  for (let r = 0; r < 3 && !small; r++) { g.fillStyle = [RUST[1], RUST[2], '#ffc07a'][r]; g.beginPath(); for (let i = 0; i < 13; i++) { const x = (i - 6) * 3.7; lock(g, x, -9 - r * 3 - 3 * cos(x * 0.09), -PI / 2 + x * 0.035, 8 - r, 3); } g.fill(); }
  // Cream mask: brows, cheeks and muzzle, parted by a dark tear mark.
  for (const q of [-1, 1]) { g.save(); g.scale(q, 1);
    g.fillStyle = CREAM[3]; g.beginPath(); for (let i = 0; i < 6; i++) lock(g, 22 - i * 1.4, 1 + i * 2.7, 0.15 + i * 0.22, 15 - i * 0.7, 6.4); g.ellipse(21, 7, 7.5, 8.5, -0.3, 0, TAU); g.fill(); oval(g, 11.5, -10.5, 6.4, 3.8, CREAM[3], -0.35); g.fillStyle = CREAM[3]; g.beginPath(); for (let i = 0; i < 4; i++) lock(g, 9 + i * 2.6, -10, -1.7 + i * 0.35, 7.5, 3.6); g.fill();
    g.fillStyle = '#7a2412'; g.beginPath(); g.moveTo(8, 1); g.bezierCurveTo(14, 2, 19, 7, 19.5, 20); g.bezierCurveTo(14, 21, 9, 16, 7, 9); g.closePath(); g.fill(); g.restore(); }
  oval(g, 0, 10.5, 11.5, 8.6, CREAM[2]); oval(g, 0, 8.6, 9.8, 6.4, CREAM[3]);
  for (const q of [-1, 1]) { if (asleep) stroke(g, '#1c0a0c', small ? 3.4 : 2.3, () => { g.moveTo(q * 12 - 4.6, 0); g.quadraticCurveTo(q * 12, 4.6, q * 12 + 4.6, 0); }); else { oval(g, q * 12, 0.4, 5.2, 5.7, '#1c0a0c'); oval(g, q * 12, 1.6, 4, 3.8, '#6a2c14'); oval(g, q * 12, 0.6, 3, 3.6, '#14060a'); oval(g, q * 12 - 1.6, -1.9, 1.8, 1.9, '#ffffff'); oval(g, q * 12 + 1.8, 2.6, 0.9, 0.9, '#ffd9a8'); } }
  g.fillStyle = '#1c0a0c'; g.beginPath(); g.moveTo(-4, 4.6); g.quadraticCurveTo(0, 3, 4, 4.6); g.quadraticCurveTo(3.4, 8, 0, 9); g.quadraticCurveTo(-3.4, 8, -4, 4.6); g.fill(); oval(g, -1.2, 5.2, 1.2, 0.6, '#ffffffa0'); stroke(g, '#4a1a14', 1.5, () => { g.moveTo(0, 9); g.lineTo(0, 11); g.moveTo(-5, 11.5); g.quadraticCurveTo(-2.4, 14.4, 0, 11); g.quadraticCurveTo(2.4, 14.4, 5, 11.5); });
};
const head = (c: C, shut: boolean, small = false) => sprite(c, 'panda' + shut + small, -48, -44, 96, 80, (g) => pandaHead(g, shut, small));
const paw = (g: C) => { const p = (d: number) => { g.beginPath(); g.moveTo(-8 - d, -14); g.bezierCurveTo(-10 - d, 0, -10 - d, 12 + d, 0, 12 + d); g.bezierCurveTo(10 + d, 12 + d, 10 + d, 0, 8 + d, -14); g.closePath(); }; g.fillStyle = '#170709'; p(2); g.fill(); g.fillStyle = line(g, -8, 0, 9, 0, SOOT[3], SOOT[2], SOOT[1]); p(0); g.fill(); g.fillStyle = SOOT[1]; g.beginPath(); for (let i = 0; i < 6; i++) lock(g, -7 + i * 2.8, -12 + (i % 2) * 3, PI / 2, 9, 2.6); g.fill(); for (const x of [-5, 0, 5]) { stroke(g, '#170709', 1.2, () => { g.moveTo(x + 2.4, 5); g.lineTo(x + 2.2, 10); }); g.fillStyle = '#f0dcc0'; g.beginPath(); lock(g, x - 0.4, 9, PI / 2, 5.4, 2.6); g.fill(); } };
/** How far the season's color at part q of the tail has come in, and which season it is. */
const season = (p: number, q: number): [number, number] => { if (p < 0) return [0, 0]; const u = p * 5.2 - q * 1.1; if (u <= 0 || u >= 4.1) return [0, 0]; return [min(3, floor(u)), min(1, u * 3) * (1 - ease((u - 3.6) / 0.5))]; };
function pandaFrame(c: C, m: Moment) {
  const { s, small } = m, p = special(m, 13, 4.6, 8);
  if (small) ring(c, 98, 19, BARK); else baked(c, 'panda-body', -134, -134, 268, 268, (g) => {
    ring(g, 101, 25, BARK); ring(g, 101, 21, RUST[1]);
    // The back and flank, hair by hair, laid from the head on.
    for (let r = 0; r < 5; r++) for (let q = 0; q < 2; q++) { g.fillStyle = [[RUST[0], RUST[1]], [RUST[1], RUST[2]], [RUST[1], RUST[2]], [RUST[0], RUST[1]], [SOOT[1], SOOT[2]]][r][q]; g.beginPath(); for (let i = 0; i < 120; i++) { if ((i % 2) !== q) continue; const a = -PI / 2 - (i / 120) * TAU + 0.02 * rnd(i + r), R = 113 - r * 4.8 + 3 * (rnd(i * 3 + r) - 0.5), [x, y] = at(a, R); lock(g, x, y, a - PI / 2 + (r < 1 ? 0.5 : r > 3 ? -0.1 : 0.12), 12 + 6 * rnd(i + r * 7), 4.6, 1); } g.fill(); }
    g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, 89, 0, TAU); g.fill(); g.restore(); ring(g, 89.8, 2, BARK); ring(g, 91.4, 1.1, '#f2c284');
  });
  // The tail: from the foot of the ring, up the right side, its dark tip swinging free at the top.
  const n = small ? 11 : 18, all: [number, number, number, number, number, number][] = []; for (let i = n; i >= 0; i--) {
    const q = i / n, a = 1.95 - q * 2.55, wag = q ** 3 * (0.13 * sin(s * 1.15) + 0.06 * sin(s * 2.3 + 1)), r = 108 + 15 * q ** 4 + q * q * 2.6 * sin(s * 1.15 - q * 4), [x, y] = at(a + wag, r), k = (0.9 + 0.66 * sin(min(1, q * 1.12) * PI * 0.72)) * 1, stripe = floor(q * 6.99) % 2; if (q > 0.88) continue;
    all.push([x, y, a + wag + PI + 0.5 * q ** 5, k, q, stripe]);
  }
  { const [x, y, a, k] = all[0]; put(c, x, y, a, k, () => sprite(c, 'brush', -22, -12, 44, 64, brush)); }
  for (const [x, y, a, k] of all) put(c, x, y, a, k, () => sprite(c, 'cuff-dark', -20, -12, 40, 34, (g) => { g.fillStyle = g.strokeStyle = BARK; g.lineWidth = 3.4; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 9; i++) { const X = -14 + i * 3.5; lock(g, X * 0.93, -6, PI / 2 - X * 0.034, 18 - abs(X) * 0.18, 8); } g.fill(); g.stroke(); }));
  for (const [x, y, a, k, q, stripe] of all) {
    put(c, x, y, a, k, () => { if (small) c.scale(1, 1.6); if (!small) c.scale(1, 1.25); cuffOf(c, stripe, 0); const [w, e] = season(p, q); if (e > 0.02 && !stripe) { c.globalAlpha = e; cuffOf(c, 3 + w, 0); c.globalAlpha = 1; } });
  }
  if (!small) for (const [i, a] of [2.5, 3.35].entries()) { const [x, y] = at(a, 105); put(c, x, y, a + PI / 2 + PI + 0.05 * sin(s * 1.1 + i), 1.08, () => sprite(c, 'paw', -13, -18, 26, 36, paw)); }
  const up = p < 0 ? 0 : sin(p * PI), hop = -1.6 * abs(sin(p * 22)) * up; put(c, -34, -108 + hop + 1.1 * sin(s * 1.4), -0.27 + 0.05 * drift(s, 0.6, 2) + 0.1 * up, small ? 1.34 : 1.08, () => head(c, !up && blink(s, 5) > 0, small));
  if (small) return;
  for (const [x, y, a] of [[-70, -76, 0.8], [6, -99, -0.12]]) put(c, x, y, a, 0.78, () => sprite(c, 'paw', -13, -18, 26, 36, paw));
  for (let i = 0; i < 6; i++) { const u = wrap(s * (0.075 + 0.03 * rnd(i)) + rnd(i + 3)), q = i % 2 ? 1 : -1, x = q * (112 + 36 * rnd(i + 6)) + 13 * sin(s * 1.1 + i * 2), y = -140 + 285 * u, kind = p >= 0 ? floor(p * 3.99) : -1; c.save(); c.globalAlpha = min(1, 5 * sin(u * PI)); c.translate(x, y); c.rotate(s * 0.7 * q + i); c.scale(0.48 * cos(s * 1.4 + i), 0.48); sprite(c, 'leaf' + (kind < 0 ? 'r' + (i % 2) : kind), -18, -18, 36, 36, (g) => leaf(g, kind < 0 ? (i % 2 ? RUST : SEASONS[2]) : SEASONS[kind])); c.restore(); }
}
const pandaFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k, x = heroX(k);
  baked(c, 'panda-face' + k.p + low + k.shut, 0, 0, w, h, (g) => {
    g.fillStyle = line(g, 0, 0, 0, h, '#c4501c', '#a83e16', '#7a2812'); g.fillRect(0, 0, w, h);
    // Brushed fur, parted under the head; behind words it only needs to be a tone.
    const step = 8 * z; for (let y = -1; y * step < h + step; y++) for (let q = 0; q < 3; q++) { g.fillStyle = [`rgba(94,28,10,.55)`, `rgba(224,108,40,.62)`, `rgba(255,170,90,.4)`][q]; g.beginPath(); for (let i = 0; i * 7 * z < w + 9 * z; i++) { const j = i * 3 + y * 71 + q * 17, X = (i + rnd(j)) * 7 * z, Y = (y + rnd(j + 5)) * step, a = PI / 2 - clamp((X - x) / (w * 0.6), -1, 1) * 0.7 + 0.7 * (rnd(j + 9) - 0.5); lock(g, X, Y, a, (8 + 5 * rnd(j + 2)) * z, (5.4 - q * 1.3) * z, 2 * z * (rnd(j + 4) - 0.5)); } g.fill(); }
    g.fillStyle = line(g, 0, 0, 0, low, '#5a1c0c80', '#5a1c0c00'); g.fillRect(0, 0, w, low);
    if (k.p === 'in') return;
    // Four enamel leaves on a cord, one for each season.
    const xs = leavesAt(k); stroke(g, '#2a0e0a', 2.6 * z, () => { g.moveTo(-4, low * 0.86); g.quadraticCurveTo(w / 2, low * 1.0, w + 4, low * 0.86); }); stroke(g, '#f2c284', 1.2 * z, () => { g.moveTo(-4, low * 0.86); g.quadraticCurveTo(w / 2, low * 1.0, w + 4, low * 0.86); });
    xs.forEach((X, i) => put(g, X, low * 0.68, (i - 1.5) * 0.12, 0.62 * z, () => leaf(g, SEASONS[i])));
  });
  if (k.p === 'in') return; const p = special(m, 13, 4.6, 8); leavesAt(k).forEach((X, i) => glow(c, X, low * 0.68, 15 * z, SEASONS[i][3], max(0, cos((m.s / 10 - i / 4) * TAU)) ** 8 * 0.4 + (p < 0 ? 0 : 0.8 * max(0, 1 - abs(p * 4.4 - 0.6 - i) * 1.2))));
};
const leavesAt = (k: Case) => { const x = heroX(k), d = k.shut ? [-24, -8, 8, 24] : [-52, -36, 36, 52]; return d.map((q) => x + q * k.s); };
const pandaTrim = (c: C, k: Case, m: Moment) => {
  const { s: z } = k, { s } = m, p = special(m, 13, 4.6, 8), step = 5.2 * z;
  // The tail goes all the way round the case.
  edges(c, k, 'panda-edge', (g, seen) => { rim(g, k, -0.6, 14.4, BARK); round(k, -0.7 * z, step, (x, y, a, i, n) => { if (seen(x, y)) put(g, x, y, a + PI, 0.44 * z, () => { g.scale(1, 1.25); cuffOf(g, floor((i / n) * 2 * Math.round(n / 14)) % 2, 0); }); }); rim(g, k, -6.8, 1.6, BARK); });
  if (p >= 0) { const n = max(8, Math.round(k.len / step)); round(k, -0.9 * z, step, (x, y, a, i) => { if (floor((i / n) * 2 * Math.round(n / 14)) % 2) return; const [q, e] = season(p, i / n); if (e > 0.04) { c.globalAlpha = e * 0.9; put(c, x, y, a + PI, 0.44 * z, () => { c.scale(1, 1.25); cuffOf(c, 3 + q, 0); }); c.globalAlpha = 1; } }); }
  if (k.p !== 'body') return;
  const x = heroX(k), y = top(k, x), up = p < 0 ? 0 : sin(p * PI), Z = z * (ducks(k) ? 0.72 : k.shut ? 0.86 : 0.7);
  put(c, x, y + (ducks(k) ? 14 : k.shut ? -1 - 3 * up : 27) * z + 0.8 * z * sin(s * 1.4), 0.06 * drift(s, 0.5, 2) + 0.05 * up * sin(p * 25), Z, () => head(c, !up && blink(s, 5) > 0));
  if (k.shut) for (const q of [-1, 1]) put(c, x + q * 38 * z, y + 1 * z, -q * 0.12, 0.7 * z, () => sprite(c, 'paw', -13, -18, 26, 36, paw));
};

/* ---------- Old Mossback: stone, moss and a long sleep ---------- */
const NIGHT = '#1b2530', MOSS = ['#1d4a30', '#2f7038', '#57a040', '#94cc50', '#d4ee80'], ROCK = ['#4a5468', '#6c788c', '#98a4b0', '#c8d0d0', '#eef0e4'];
/** A stone with a bevel: light from the upper left, chips and lichen. */
function stone(g: C, pts: Point[], seed: number, z = 1, warm = false) {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length, r = max(...pts.map(([x, y]) => hypot(x - cx, y - cy))), inn = (f: number, d: number) => pts.map(([x, y]): Point => [cx + (x - cx) * f - d, cy + (y - cy) * f - d]);
  g.lineJoin = 'round'; poly(g, pts); g.strokeStyle = NIGHT; g.lineWidth = 3 * z; g.stroke(); g.fillStyle = line(g, cx - r, cy - r, cx + r, cy + r, ROCK[3], ROCK[1], ROCK[0]); g.fill();
  g.save(); poly(g, pts); g.clip(); poly(g, inn(0.76, 0.6 * z)); g.fillStyle = line(g, cx - r, cy - r, cx + r, cy + r, warm ? '#d4d2c4' : ROCK[3], ROCK[2], ROCK[1]); g.fill();
  for (let i = 0; i < 5; i++) { const [x, y] = at(rnd(seed + i) * TAU, r * 0.62 * rnd(seed + i + 4)); oval(g, cx + x, cy + y, (0.7 + 1.4 * rnd(i + seed + 8)) * z, 0.8 * z, i % 2 ? '#ffffff60' : '#3a445870'); } g.restore();
}
/** A pelt of moss along a line: hanging blades, darkest below, the lightest on top. n points outward. */
function pelt(g: C, at_: (u: number) => [number, number, number], n: number, l: number, w: number, seed: number) {
  for (let r = 0; r < 5; r++) { g.fillStyle = r ? MOSS[r - 1] : '#102a20'; g.beginPath(); for (let i = 0; i < n; i++) { const [x, y, a] = at_((i + 0.5 * (r % 2)) / n), len = l * (r ? 1.02 - r * 0.17 : 1.16) * (0.62 + 0.5 * rnd(i * 1.3 + seed) + 0.35 * max(0, sin(i * 0.8 + seed))); lock(g, x, y, a + 0.4 * (rnd(i + r * 31) - 0.5), len, w * (r ? 1.1 - r * 0.14 : 1.7)); } g.fill(); }
}
const toad = (g: C, h: number, r: number) => { g.fillStyle = NIGHT; g.beginPath(); g.roundRect(-r * 0.32 - 1.4, -h, r * 0.64 + 2.8, h + 2, 2); g.fill(); g.fillStyle = line(g, -r * 0.3, 0, r * 0.3, 0, '#fff6e0', '#e8d0b0', '#a88a80'); g.beginPath(); g.roundRect(-r * 0.32, -h, r * 0.64, h + 1, 2); g.fill(); const cap = (d: number) => { g.beginPath(); g.moveTo(-r - d, -h + d); g.bezierCurveTo(-r - d, -h - r * 1.35 - d, r + d, -h - r * 1.35 - d, r + d, -h + d); g.quadraticCurveTo(0, -h + r * 0.34 + d, -r - d, -h + d); g.closePath(); }; g.fillStyle = NIGHT; cap(1.5); g.fill(); g.fillStyle = line(g, -r, -h - r, r, -h, '#ffa07a', '#ee5a48', '#a82a40'); cap(0); g.fill(); for (const [x, y, q] of [[-0.45, -0.45, 0.2], [0.15, -0.72, 0.17], [0.5, -0.3, 0.15], [-0.05, -0.2, 0.12]]) oval(g, x * r, -h + y * r, q * r * 1.2, q * r, '#fff4dc'); };
const pine = (g: C, h: number) => { g.fillStyle = '#5a3626'; g.fillRect(-1.6, -h * 0.24, 3.2, h * 0.26); for (let i = 0; i < 3; i++) { const y = -h * (0.14 + i * 0.24), w = h * (0.34 - i * 0.075), t = y - h * 0.4; g.lineJoin = 'round'; poly(g, [[0, t], [w, y], [w * 0.4, y + 2], [0, y + 3.4], [-w * 0.4, y + 2], [-w, y]]); g.strokeStyle = '#0f2a22'; g.lineWidth = 2.6; g.stroke(); g.fillStyle = line(g, -w, 0, w, 0, '#7cc864', '#2f8450', '#175240'); g.fill(); } };
/** The sleeping face, 92 wide: heavy brow, mossy hair, a big pebble for a nose. */
const giant = (g: C, small: boolean) => {
  const skull = (d: number) => { g.beginPath(); g.moveTo(-44 - d, 20 + d); g.bezierCurveTo(-50 - d, -4, -38 - d, -27 - d, -14, -30 - d); g.lineTo(16, -31 - d); g.bezierCurveTo(38 + d, -27 - d, 50 + d, -4, 44 + d, 20 + d); g.bezierCurveTo(30, 29 + d, -30, 29 + d, -44 - d, 20 + d); g.closePath(); };
  g.fillStyle = NIGHT; skull(small ? 4 : 2.4); g.fill(); skull(0); g.fillStyle = line(g, -30, -30, 34, 28, ROCK[4], ROCK[3], ROCK[2], ROCK[1]); g.fill(); g.save(); skull(0); g.clip();
  // Broad facets, so it reads as rock and not as dough.
  g.fillStyle = '#5a667c60'; poly(g, [[50, -30], [30, -12], [36, 8], [20, 30], [60, 30]]); g.fill(); g.fillStyle = '#ffffff50'; poly(g, [[-50, 6], [-34, -10], [-12, -14], [-20, -34], [-60, -30]]); g.fill(); g.fillStyle = '#5a667c40'; poly(g, [[-46, 14], [-24, 17], [-14, 32], [-50, 32]]); g.fill();
  if (!small) { stroke(g, '#4a546890', 1.5, () => { g.moveTo(34, -20); g.lineTo(29, -11); g.lineTo(33, -5); g.lineTo(29, 1); g.moveTo(-39, 5); g.lineTo(-33, 9); g.lineTo(-35, 15); }); oval(g, -31, 13, 7, 3.6, '#e88a7c70'); oval(g, 31, 13, 7, 3.6, '#e88a7c70'); } g.restore();
  for (const q of [-1, 1]) { g.save(); g.scale(q, 1); g.fillStyle = '#6a748890'; g.beginPath(); g.moveTo(7, -3); g.quadraticCurveTo(20, -12, 33, -2); g.lineTo(31, 6); g.lineTo(9, 5); g.fill(); g.fillStyle = q > 0 ? ROCK[2] : ROCK[3]; g.beginPath(); g.moveTo(6, -5); g.quadraticCurveTo(20, -15, 34, -4); g.lineTo(33, 1); g.quadraticCurveTo(20, -7, 7, 0); g.fill(); stroke(g, NIGHT, small ? 4.6 : 2.8, () => { g.moveTo(11, 4); g.quadraticCurveTo(20, 10.5, 29, 4); }); if (!small) stroke(g, NIGHT, 1.7, () => { g.moveTo(14, 6.6); g.lineTo(12, 9.6); g.moveTo(20, 8); g.lineTo(20, 11.6); g.moveTo(26, 6.6); g.lineTo(28, 9.6); }); g.restore(); }
  oval(g, 0, 9, 9.6, 7.4, NIGHT); oval(g, 0, 8.6, 8, 5.9, line(g, -6, 3, 6, 14, ROCK[4], ROCK[3], ROCK[1])); oval(g, -3, 6, 2.4, 1.4, '#ffffff');
};
const hair = (g: C) => { pelt(g, (u) => { const a = PI * (1.06 + 0.88 * u); return [cos(a) * 43, 0 + sin(a) * 30, PI / 2 + (0.5 - u) * 1.5]; }, 34, 19, 6, 3); g.fillStyle = MOSS[2]; g.beginPath(); for (let i = 0; i < 40; i++) { const a = PI * (1.05 + (0.9 * i) / 39); lock(g, cos(a) * 41, sin(a) * 28, a + 0.4 * (rnd(i) - 0.5), 6 + 5 * rnd(i + 4), 5); } g.fill(); g.fillStyle = MOSS[3]; g.beginPath(); for (let i = 0; i < 26; i++) { const a = PI * (1.12 + (0.7 * i) / 25); lock(g, cos(a) * 38, sin(a) * 26, a + 0.6 * (rnd(i + 8) - 0.5), 6 + 4 * rnd(i + 2), 3); } g.fill(); };
const daisy = (c: C, x: number, y: number, r: number, open: number) => { if (open <= 0.02) return; c.fillStyle = '#fffaf0'; c.beginPath(); for (let i = 0; i < 6; i++) { const [a, b] = at((i / 6) * TAU, r * open * 0.6); c.moveTo(x + a, y + b); c.arc(x + a, y + b, r * open * 0.44, 0, TAU); } c.fill(); oval(c, x, y, r * open * 0.38, r * open * 0.38, '#ffc23a'); };
/** The giant with all that grows on it. Its mouth opens for a yawn. */
function sleeper(c: C, s: number, yawn: number, small: boolean) {
  const br = sin(s * 0.95), H = -28 - br * 1.2; c.save(); c.scale(1 + 0.008 * br, 1);
  if (!small) { for (const [i, [x, y, h, a]] of ([[-24, 6, 23, -0.22], [-9, 3, 29, -0.04]] as const).entries()) put(c, x, H + y, a + 0.03 * sin(s * 1.1 + i), 1, () => sprite(c, 'pine' + i, -18, -42, 36, 48, (g) => pine(g, h))); put(c, 17, H + 3, 0.12 + 0.02 * sin(s), 1, () => sprite(c, 'toad', -16, -28, 32, 34, (g) => toad(g, 9, 11))); put(c, 32, H + 11, 0.4, 0.66, () => sprite(c, 'toad', -16, -28, 32, 34, (g) => toad(g, 9, 11))); }
  else { put(c, -16, H + 6, -0.12, 1.3, () => sprite(c, 'pine1', -18, -42, 36, 48, (g) => pine(g, 30))); put(c, 20, H + 10, 0.15, 1.05, () => sprite(c, 'toad', -16, -28, 32, 34, (g) => toad(g, 9, 11))); }
  c.save(); c.translate(0, 24); c.scale(1, 1 + 0.022 * br + 0.07 * yawn); c.translate(0, -24); sprite(c, 'giant' + small, -54, -40, 108, 74, (g) => { giant(g, small); hair(g); });
  if (!small) for (let i = 0; i < 6; i++) daisy(c, -34 + i * 13.5, -21 - 7 * sin((i + 0.6) * 0.5) + 3 * rnd(i), 3.8, i % 3 === 1 ? 1 : ease(yawn * 2 - i * 0.12)); c.restore();
  const M = 1.6 + 0.7 * max(0, br) + 6.4 * yawn; oval(c, 0, 20 + 0.6 * yawn, 4 + 5 * yawn + 0.8 * br, M + 1, NIGHT); if (yawn > 0.15) { oval(c, 0, 20 + M * 0.55, 6 * yawn, 3 * yawn, '#d86a6a'); }
  c.restore();
}
const yawnOf = (p: number) => (p < 0 ? 0 : ease(p / 0.25) * (1 - ease((p - 0.6) / 0.25)));
/** Warm breath, going up in rings of dandelion seed. */
const seeds = (c: C, s: number, x: number, y: number, n: number, z: number, go: number) => { for (let i = 0; i < n; i++) { const u = wrap(s * (0.13 + 0.04 * rnd(i)) + i / n), X = x + (24 * u * (1 + go) + 7 * sin(s * 0.9 + i * 2)) * z * (i % 3 ? 1 : -0.7), Y = y - 52 * u * z; c.save(); c.globalAlpha = sin(u * PI) * 0.95; c.translate(X, Y); c.rotate(0.5 * sin(s + i)); c.scale(z, z); stroke(c, '#fffbe8', 0.9, () => { c.moveTo(0, 5); c.lineTo(0, 0); for (let q = -2; q <= 2; q++) { c.moveTo(0, 0); c.lineTo(q * 1.8, -4 + abs(q) * 0.8); } }); c.restore(); } };
const hand = (g: C) => { for (const [i, x] of [-13, -4.5, 4.5, 13].entries()) { const h = [10, 13, 13, 10][i]; stone(g, [[x - 4.4, -9], [x + 4.4, -9], [x + 4.6, h - 3], [x + 2, h], [x - 2.4, h], [x - 4.6, h - 3]], i * 7, 0.85); } stone(g, [[-18, -16], [-8, -22], [9, -22], [18, -15], [18, -5], [-18, -5]], 40, 0.95); };
function mossFrame(c: C, m: Moment) {
  const { s, small } = m, p = special(m, 13, 4.4, 11), yawn = yawnOf(p), br = sin(s * 0.95);
  baked(c, 'moss-ring' + small, -136, -136, 272, 272, (g) => {
    ring(g, 102, small ? 29 : 26, NIGHT); const n = small ? 11 : 19; for (let i = 0; i < n; i++) { const a0 = (i / n) * TAU + 0.02, a1 = ((i + 1) / n) * TAU - 0.02, o = 113 + 4 * rnd(i * 5 + 1), mid = (a0 + a1) / 2; stone(g, [at(a0, 92), at(mid, 91.6), at(a1, 92), at(a1 + 0.01 * rnd(i), 103), at(a1 - 0.035, o), at(mid, o + 1.5), at(a0 + 0.03, o - 1), at(a0, 104)], i * 11, small ? 1.4 : 0.9, i % 3 === 0); }
    if (!small) { pelt(g, (u) => { const a = PI * (0.97 + 1.06 * u), [x, y] = at(a, 115); return [x, y, a + PI + (u < 0.5 ? -1 : 1) * 0.75]; }, 92, 17, 6.4, 5); g.fillStyle = MOSS[2]; g.beginPath(); for (let i = 0; i < 120; i++) { const a = PI * (0.96 + (1.08 * i) / 119), [x, y] = at(a, 113); lock(g, x, y, a + 0.7 * (rnd(i) - 0.5), 6 + 6 * rnd(i + 3), 4); } g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, 89, 0, TAU); g.fill(); g.restore(); ring(g, 90, 2.2, NIGHT); ring(g, 91.6, 0.9, '#e8ecd8a0'); for (const [a, z] of [[2.62, 1], [2.45, 0.7], [0.42, 0.85]]) { const [x, y] = at(a, 114); put(g, x, y, a + PI / 2 - (a > 1.5 ? -0.5 : 0.5), z, () => toad(g, 9, 10)); } } else pelt(g, (u) => { const a = PI * (1.08 + 0.84 * u), [x, y] = at(a, 116); return [x, y, a + PI]; }, 30, 17, 14, 5);
  });
  if (!small) for (const q of [-1, 1]) { const [x, y] = at(PI / 2 - q * 0.36, 107 + 0.7 * br); put(c, x, y, -q * 0.36 - q * 0.08 * yawn, 0.98, () => sprite(c, 'hand', -24, -28, 48, 46, hand)); }
  put(c, 0, small ? -110 : -111, 0.018 * sin(s * 0.47), small ? 1.42 : 1.02, () => sleeper(c, s, yawn, small)); if (!small) seeds(c, s, 40, -112, 6, 1, yawn);
}
const mossFace = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k; baked(c, 'moss-face' + k.p + low + k.shut, 0, 0, w, h, (g) => {
    g.fillStyle = NIGHT; g.fillRect(0, 0, w, h); const bw = 38 * z, bh = 21 * z;
    for (let y = 0; y * bh < h; y++) for (let x = -1; x * bw < w + bw; x++) { const X = (x + (y % 2) / 2) * bw + 9 * z * (rnd(y * 5) - 0.5), Y = y * bh, j = (a: number) => 3.4 * z * (rnd(x * 13 + y * 7 + a) - 0.5), W = bw - 2 * z, H = bh - 2 * z; stone(g, [[X + 4 * z, Y + j(1)], [X + W * 0.6, Y + j(2) * 0.5], [X + W - 3 * z, Y + 1 * z], [X + W, Y + H * 0.5], [X + W - 4 * z, Y + H + j(3) * 0.4], [X + W * 0.3, Y + H], [X + 2 * z, Y + H - 2 * z], [X + j(4) * 0.3, Y + H * 0.4]], x * 5 + y * 17, z * 0.8, rnd(x + y * 3) > 0.6); }
    g.fillStyle = line(g, 0, 0, 0, h, '#2b4a4030', '#1e383880'); g.fillRect(0, 0, w, h); if (k.p === 'in') return;
    for (let i = 0; i < 9; i++) { const X = rnd(i + 2) * w, Y = low * (0.7 + 0.3 * rnd(i + 5)); g.fillStyle = i % 2 ? MOSS[2] : MOSS[1]; g.beginPath(); for (let q = 0; q < 7; q++) lock(g, X + (q - 3) * 2 * z, Y, -PI / 2 + (q - 3) * 0.25, (7 + 3 * rnd(q + i)) * z, 2.6 * z); g.fill(); }
    pelt(g, (u) => [u * w, -2 * z, PI / 2], Math.round(w / (5.4 * z)), low * 0.42, 7 * z, 9);
  });
  if (k.p !== 'in') for (let i = 0; i < 5; i++) { const x = w * wrap(rnd(i) + 0.05 * drift(m.s, 0.3, i)), y = low * (0.55 + 0.3 * drift(m.s, 0.4, i + 4)); glow(c, x, y, 7 * z, '#eaff9a', 0.35 + 0.35 * drift(m.s, 0.9, i + 8)); }
};
const mossTrim = (c: C, k: Case, m: Moment) => {
  const { s: z, w, h } = k, { s } = m, p = special(m, 13, 4.4, 11), yawn = yawnOf(p);
  edges(c, k, 'moss-edge', (g, seen) => {
    rim(g, k, -1, 13, NIGHT); round(k, -0.8 * z, 21 * z, (x, y, a, i) => { if (seen(x, y)) put(g, x, y, a + PI / 2, z, () => { const l = 9 + 0.6 * rnd(i), t = 4.6 + 1.4 * rnd(i + 3); stone(g, [[-l, -3.4], [-l + 2.4, -t], [1, -t - 0.6], [l - 2, -t + 0.5], [l, -2.6], [l, 3], [l - 2, 4.8], [-l + 2, 4.8], [-l, 3]], i * 9, 0.7, i % 3 === 0); }); });
    // Moss lies on whatever faces up, and creeps down the sides.
    const all: [number, number, number][] = []; round(k, 3.4 * z, 4.6 * z, (x, y, a, i) => { if (seen(x, y) && (sin(a) < -0.6 || (y < h * 0.4 && rnd(i) > 0.4) || (rnd(floor(i / 7) + 2) > 0.72))) all.push([x, y, sin(a) < -0.6 ? PI / 2 : a + PI - (cos(a) > 0 ? 0.9 : -0.9)]); }); if (all.length) pelt(g, (u) => all[min(all.length - 1, floor(u * all.length))], all.length, 9 * z, 5 * z, 4);
  });
  const plant = (x: number, y: number, a: number, q: number, seed: number) => put(c, x, y, a + 0.05 * sin(s * 0.9 + seed), q * z, () => sprite(c, 'toad', -16, -28, 32, 34, (g) => toad(g, 9, 11)));
  if (k.p !== 'body') { plant(5 * z, h * 0.985, -0.35, 0.42, 1); return; }
  const x = heroX(k), y = top(k, x), Z = z * (ducks(k) ? 0.7 : k.shut ? 0.88 : 0.68);
  if (k.shut && !ducks(k)) { plant(w * 0.75, top(k, w * 0.75) - z, 0.08, 0.72, 3); plant(w * 0.79, top(k, w * 0.79), 0.3, 0.48, 4); plant(w * 0.12, top(k, w * 0.12) + z, -0.2, 0.55, 5); }
  put(c, x, y + (ducks(k) ? 20 : k.shut ? 0 : 33) * z, 0, Z, () => sleeper(c, s, yawn, false));
  if (k.shut) for (const q of [-1, 1]) put(c, x + q * 47 * z, y + 5 * z, -q * 0.05, 0.62 * z, () => sprite(c, 'hand', -24, -28, 48, 46, hand));
  seeds(c, s, x + 30 * z, y + (k.shut ? 0 : 30) * z, 4, z * (k.shut ? 0.8 : 0.5), yawn);
};

const set = (id: string, name: string, tint: string, red: string, plate: string, draw: Frame['draw'], face: Skin['face'], trim: Skin['trim']): [Frame, Skin] => [{ id, name, tier: 3, tint, draw }, { id, name, tier: 3, tint, red, plate, face, trim }];
const SETS = [set('lampkin', 'Lampkin', '#ffd46a', '#1a2c48', '#f3e2c6', lampFrame, lampFace, lampTrim), set('lunette', 'Lunette', '#ffd9a8', '#4a1636', '#f7ead6', mothFrame, mothFace, mothTrim), set('maple', 'Maple', '#ff9a4a', '#64220f', '#fbe8c4', pandaFrame, pandaFace, pandaTrim), set('mossback', 'Old Mossback', '#b4e060', '#26383a', '#dfe4d0', mossFrame, mossFace, mossTrim)];
export const MONS_B_FRAMES: Frame[] = SETS.map(([f]) => f);
export const MONS_B_SKINS: Skin[] = SETS.map(([, k]) => k);
