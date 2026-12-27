/** Ten rare skins, each its own material: five stones cut five ways, four metals worked four ways, and volcanic glass. */
import { TAU, baked, clamp, drift, ease, glint, glow, line, middle, mix, outline, poly, put, rgb, rnd, round, shade, special, spot, stretch, wrap, type C, type Case, type Point, type Rgb, type Skin } from './kit';
const { sin, cos, PI, hypot, max, min, floor, abs, atan2, exp } = Math;

/* ---------- Shared tools ---------- */
const ramp = (...q: string[]): Rgb[] => q.map(rgb);
const name = (k: Case, id: string) => `gem-${id}|${k.p}|${k.shut}|${k.low | 0}|${k.s.toFixed(2)}|${k.w | 0}|${k.h | 0}`;
/** Shapes worked out once for each case. */
const kept = new Map<string, unknown>();
function made<T>(k: Case, id: string, go: () => T): T { const n = name(k, id); let q = kept.get(n) as T | undefined; if (!q) { if (kept.size > 120) kept.clear(); q = go(); kept.set(n, q); } return q; }
const cuts = new Map<string, HTMLCanvasElement[]>();
/** Like baked, for a few parts [x, y, w, h] of one picture. They are kept together, so a page full of skins doesn't push them out one by one. */
function pieces(c: C, id: string, parts: number[][], draw: (c: C) => void) {
  const z = c.getTransform(), k = min(3, max(0.2, hypot(z.a, z.b))), n = `${id}|${k.toFixed(2)}`; let q = cuts.get(n);
  if (q) cuts.delete(n); else q = parts.map(([x, y, w, h]) => { const el = document.createElement('canvas'); el.width = max(1, Math.ceil(w * k)); el.height = max(1, Math.ceil(h * k)); const g = el.getContext('2d')!; g.scale(k, k); g.translate(-x, -y); draw(g); return el; });
  cuts.set(n, q); if (cuts.size > 200) cuts.delete(cuts.keys().next().value!);
  // Each part keeps its true size: rounding it to the pixel would show as a seam.
  parts.forEach(([x, y], i) => c.drawImage(q[i], x, y, q[i].width / k, q[i].height / k));
}
/** The still surface. With the screen lying on it, only what is round the screen gets copied. */
function still(c: C, k: Case, id: string, draw: (c: C) => void) {
  const { w, h, s } = k, n = name(k, id), a = Math.ceil(k.low + 7 * s), b = Math.ceil(44 * s), e = Math.ceil(19 * s);
  if (k.p === 'in' || k.shut || h < a + b + 10) { baked(c, n, 0, 0, w, h, draw); return; }
  pieces(c, n, [[0, 0, w, a], [0, h - b, w, b], [0, a, e, h - a - b], [w - e, a, e, h - a - b]], draw);
}
/** The still part of an edge, kept as four strips: the middle is empty and would only cost time. */
function edge(c: C, k: Case, id: string, draw: (c: C) => void) {
  const { w, h, s } = k, o = 14 * s, a = Math.round(min(44 * s, h * 0.3)), b = Math.round(24 * s), n = name(k, id + '-edge');
  pieces(c, n, [[-o, -o, w + o * 2, a + o], [-o, h - a, w + o * 2, a + o], [-o, a, b + o, h - a * 2], [w - b, a, b + o, h - a * 2]], draw);
}
/** The surface that is really in sight: the strip and the narrow sides. */
const open = (c: C, k: Case) => { const e = 15 * k.s, y = k.low + 3 * k.s; c.beginPath(); c.rect(0, 0, k.w, y); c.rect(0, y, e, k.h - y); c.rect(k.w - e, y, e, k.h - y); c.rect(e, k.h - e, k.w - e * 2, e); c.rect(e, k.h - e * 2, e, e); };
const inSight = (k: Case, x: number, y: number, r = 0) => x > -r && x < k.w + r && y > -r && y < k.h + r && (y < k.low + 4 * k.s + r || x < 15 * k.s + r || x > k.w - 15 * k.s - r || y > k.h - 15 * k.s - r);
const rim = (c: C, k: Case, d: number, wide: number, style: string | CanvasGradient) => { c.strokeStyle = style; c.lineWidth = wide * k.s; c.lineJoin = 'round'; c.beginPath(); outline(c, k, d * k.s, 4); c.stroke(); };
/** Colors from the lit corner to the far one. */
const slant = (c: C, k: Case, ...q: string[]) => line(c, 0, 0, k.w * 0.8, k.h, ...q);
/** A reflection lying on the edge, fading at both ends. */
function run(c: C, k: Case, u: number, long: number, d: number, wide: number, color: string, alpha: number) {
  const share = (long * k.s) / k.len; c.strokeStyle = color; c.lineCap = 'round'; const was = c.globalAlpha;
  for (let i = 0; i < 4; i++) { const q = share * (1 - i * 0.24); c.globalAlpha = was * alpha * 0.34; c.lineWidth = wide * k.s * (0.55 + i * 0.15); c.beginPath(); stretch(c, k, u - q / 2, u + q / 2, d * k.s, 9); c.stroke(); }
  c.globalAlpha = was; c.lineCap = 'butt';
}
/** How near a share of the edge is to a light at another share: 1 at the light, 0 further off than `reach`. */
const near = (u: number, v: number, reach: number) => { const d = abs(wrap(u - v + 0.5) - 0.5); return d < reach ? (1 - d / reach) ** 2 : 0; };

/** The cells round a set of points. Each corner also names the cell on the other side of the edge that starts there. */
const cellsOf = (seeds: Point[], g: number) => seeds.map(([x, y], a) => {
  let p: [number, number, number][] = [[x - g * 2, y - g * 2, -1], [x + g * 2, y - g * 2, -1], [x + g * 2, y + g * 2, -1], [x - g * 2, y + g * 2, -1]];
  seeds.forEach(([X, Y], b) => { if (a === b || hypot(X - x, Y - y) > g * 3) return; const mx = (x + X) / 2, my = (y + Y) / 2, side = (q: number[]) => (q[0] - mx) * (X - x) + (q[1] - my) * (Y - y), out: typeof p = []; p.forEach((q, i) => { const r = p[(i + 1) % p.length], d = side(q), e = side(r), f = d / (d - e), cutAt = (tag: number): [number, number, number] => [mix(q[0], r[0], f), mix(q[1], r[1], f), tag]; if (d <= 0) { out.push(q); if (e > 0) out.push(cutAt(b)); } else if (e <= 0) out.push(cutAt(q[2])); }); p = out; });
  return p;
});

interface Facet { p: Point[]; x: number; y: number; nx: number; ny: number }
const facet = (p: Point[], nx: number, ny: number): Facet => ({ p, x: p.reduce((a, q) => a + q[0], 0) / p.length, y: p.reduce((a, q) => a + q[1], 0) / p.length, nx, ny });
/** Fills many shapes, each at its own strength from 0 to 1. Shapes of about the same strength share one path, which is far quicker. */
function bright(c: C, all: { p: Point[]; a: number }[], color: string, alpha: number, steps = 10) {
  const was = c.globalAlpha, levels: Point[][][] = Array.from({ length: steps + 1 }, () => []); for (const q of all) levels[Math.round(clamp(q.a) * steps)].push(q.p);
  c.fillStyle = color; levels.forEach((ps, i) => { if (!i || !ps.length) return; c.globalAlpha = was * alpha * (i / steps); c.beginPath(); for (const p of ps) { p.forEach(([x, y], n) => (n ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); } c.fill(); }); c.globalAlpha = was;
}
/** Lights the facets that face the light. Its angle differs a little over the case, so light walks from one facet to the next. */
function lit(c: C, k: Case, all: Facet[], lx: number, ly: number, bend: number, reach: number, color: string, alpha: number) {
  const on: { p: Point[]; a: number }[] = [];
  for (const f of all) { const a = f.nx - lx - (f.x / k.w - 0.5) * bend, b = f.ny - ly - (f.y / k.w - 0.4) * bend * 0.8, q = (a * a + b * b) / reach; if (q < 0.8) on.push({ p: f.p, a: (1 - q) ** 2 }); }
  bright(c, on, color, alpha);
}
/** A cut face as light comes through it: a slope of tone, the reflection of the facet behind it, and a crisp ridge. */
function cut(c: C, f: Facet, tone: number, r: Rgb[], i: number, ridge: string, s: number, ghost = 0.5) {
  const a = rnd(i) * TAU, z = hypot(f.p[0][0] - f.x, f.p[0][1] - f.y), x = cos(a) * z * 0.8, y = sin(a) * z * 0.8;
  c.fillStyle = line(c, f.x - x, f.y - y, f.x + x, f.y + y, shade(r, tone + 0.13), shade(r, tone - 0.12)); poly(c, f.p); c.fill(); c.strokeStyle = shade(r, tone); c.lineWidth = 0.6; c.stroke();
  const b = 0.3 + 0.3 * rnd(i + 50); c.globalAlpha = ghost; c.fillStyle = shade(r, tone + (rnd(i + 9) > 0.5 ? 0.17 : -0.16)); poly(c, f.p.map(([px, py], n): Point => { const [qx, qy] = f.p[(n + 1) % f.p.length]; return [mix(mix(px, qx, b), f.x, 0.16), mix(mix(py, qy, b), f.y, 0.16)]; })); c.fill(); c.globalAlpha = 1;
  c.strokeStyle = ridge; c.lineWidth = 0.7 * s; poly(c, f.p); c.stroke();
}

/* ---------- Ruby: a rose cut, hexagons that rise to a point ---------- */
const RUBY = ramp('#1c0007', '#560416', '#9c0a28', '#dc1c42', '#ff6a78', '#ffc4c0');
const rubies = (k: Case) => made(k, 'ruby', () => {
  const R = 31 * k.s, all: Facet[] = [], cx = middle(k), cy = k.low * 0.48, dx = R * 1.5, dy = R * 0.866;
  for (let i = -floor(cx / dx) - 1; i * dx + cx < k.w + R; i++) for (let j = -3; j * dy + cy < k.h + R; j++) {
    if ((i + j) & 1) continue; const x = cx + i * dx, y = cy + j * dy, V = (n: number): Point => [x + cos((n * PI) / 3) * R, y + sin((n * PI) / 3) * R], M = (n: number): Point => [x + cos((n * PI) / 3 + PI / 6) * R * 0.52, y + sin((n * PI) / 3 + PI / 6) * R * 0.52];
    for (let n = 0; n < 6; n++) { const seed = i * 31 + j * 57 + n * 7, a = (n * PI) / 3, t = (q: number, z: number): [number, number] => [cos(q) * z + (rnd(seed) - 0.5) * 0.26, sin(q) * z + (rnd(seed + 3) - 0.5) * 0.26]; all.push(facet([[x, y], M(n - 1), M(n)], ...t(a, 0.3)), facet([M(n - 1), V(n), M(n)], ...t(a, 0.66)), facet([M(n), V(n), V(n + 1)], ...t(a + PI / 6, 0.92))); }
  }
  return all;
});
const ruby: Skin = {
  id: 'ruby', name: 'Ruby', tier: 2, tint: '#ff3a5c', red: '#6a0a1e', plate: '#e9c98c',
  face(c, k, m) {
    const all = rubies(k);
    still(c, k, 'ruby', (c) => { all.forEach((f, i) => cut(c, f, 0.36 - (f.nx * 0.5 + f.ny * 0.62) * 0.36 + (rnd(i + 2) - 0.5) * 0.2, RUBY, i, '#ff9aa038', k.s)); c.fillStyle = line(c, 0, 0, 0, k.h, '#30000a00', '#30000a50'); c.fillRect(0, 0, k.w, k.h); });
    if (k.p === 'in') return;
    const seen = made(k, 'ruby-seen', () => all.filter((f) => inSight(k, f.x, f.y, 8 * k.s))), a = m.s * 0.23 + drift(m.s, 0.13, 2) * 0.8;
    lit(c, k, seen, cos(a) * 0.6, sin(a) * 0.6, 0.9, 0.11, '#ff8088', 0.85); lit(c, k, seen, cos(-a * 0.7 + 2) * 0.75, sin(-a * 0.7 + 2) * 0.75, -0.6, 0.05, '#ff2a50', 0.8);
    const p = special(m, 13, 2.6, 1); if (p >= 0) lit(c, k, seen, mix(-2.4, 2.4, p), -0.2, 2.4, 0.16, '#ffe0d8', 0.9);
  },
  trim(c, k, m) {
    const { s } = k, n = max(8, Math.round(k.len / (58 * s)));
    edge(c, k, 'ruby', (c) => {
      rim(c, k, -3.2, 6, '#2a000890'); rim(c, k, -0.6, 4.4, '#5c3710'); rim(c, k, -0.4, 3.2, slant(c, k, '#ffe9b8', '#d8a552', '#8a5a1e', '#e0b060')); rim(c, k, 0.3, 0.9, '#fff4d0c0');
      for (let i = 0; i < n; i++) spot(k, i / n, 0, (x, y, a) => put(c, x, y, a + PI, s, () => { c.fillStyle = '#20000680'; c.beginPath(); c.ellipse(3.4, 1, 6.4, 4, 0, 0, TAU); c.fill(); c.fillStyle = line(c, 0, -3.4, 0, 3.4, '#fff0c4', '#dda94f', '#7c4c14'); c.strokeStyle = '#4a2a08'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-1.6, -3.2); c.lineTo(3.4, -2.7); c.arc(4.2, 0, 2.7, -PI / 2, PI / 2); c.lineTo(-1.6, 3.2); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fffbe6'; c.beginPath(); c.ellipse(4.2, -0.9, 1.6, 0.9, 0.2, 0, TAU); c.fill(); }));
    });
    const v = wrap(m.s / 17); for (let i = 0; i < n; i++) { const q = near(i / n, v, 0.07); if (q > 0.05) spot(k, i / n, -3 * s, (x, y) => glow(c, x, y, 8 * s, '#fff0c4', q)); }
    run(c, k, v, 70, -0.4, 1.8, '#fff6d8', 0.9);
  },
};

/* ---------- Sapphire: a scissor cut, broad cushions crossed corner to corner, with a soft star deep inside ---------- */
const hexagon = (c: C, x: number, y: number, r: number, a: number, flat = 1) => { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + cos(a + (i * PI) / 3) * r, y + sin(a + (i * PI) / 3) * r * flat); c.closePath(); };
const SAPPHIRE = ramp('#020828', '#0a1f74', '#1644c0', '#4a88f6', '#b4d4ff');
/** Where the cushions lie: middle x, middle y, half wide, half high. */
const cushions = (k: Case) => { const all: number[][] = [], W = 88 * k.s, H = k.low, x = middle(k); for (let j = 0; j * H < k.h; j++) for (let i = -Math.ceil(x / W); x + (i - 0.5) * W < k.w; i++) all.push([x + i * W, (j + 0.5) * H, W / 2, H / 2]); return all; };
const scissors = (k: Case) => made(k, 'sapphire', () => {
  const all: Facet[] = [], s = k.s;
  for (const [n, [x, y, a, b]] of cushions(k).entries()) {
    const at = (d: number): Point[] => [[x - a + d, y - b + d], [x + a - d, y - b + d], [x + a - d, y + b - d], [x - a + d, y + b - d]];
    for (const [r, [d, e]] of [[0, 6 * s], [6 * s, 13 * s]].entries()) { const o = at(d), i = at(e); for (let q = 0; q < 4; q++) { const u = -PI / 2 + (q * PI) / 2, z = r ? 0.66 : 0.95; all.push(facet([o[q], o[(q + 1) % 4], i[(q + 1) % 4], i[q]], cos(u) * z + (rnd(n * 9 + q) - 0.5) * 0.2, sin(u) * z)); } }
    const i = at(13 * s); for (let q = 0; q < 4; q++) { const u = -PI / 2 + (q * PI) / 2; all.push(facet([i[q], i[(q + 1) % 4], [x, y]], cos(u) * 0.36 + (rnd(n * 9 + q + 5) - 0.5) * 0.2, sin(u) * 0.36)); }
  }
  return all;
});
const sapphire: Skin = {
  id: 'sapphire', name: 'Sapphire', tier: 2, tint: '#5a94ff', red: '#12266e', plate: '#dfe7f2',
  face(c, k, m) {
    const { w, h, low, s } = k, all = scissors(k);
    still(c, k, 'sapphire', (c) => { all.forEach((f, i) => cut(c, f, 0.36 - f.nx * 0.18 - f.ny * 0.3 + (rnd(i + 4) - 0.5) * 0.1, SAPPHIRE, i, '#a8ccff48', s, 0.3)); });
    if (k.p === 'in') return;
    const dx = drift(m.s, 0.23, 1), dy = drift(m.s, 0.18, 4), x = middle(k) + dx * w * 0.13, y = low * 0.5 + dy * low * 0.1, q = special(m, 14, 4, 2);
    glow(c, x, y, 70 * s, '#2f7cff', 0.7); glow(c, w * (0.5 + 0.5 * drift(m.s, 0.11, 3)), h * (0.6 + 0.4 * drift(m.s, 0.09, 6)), 80 * s, '#2a6cff', 0.5);
    // The star is a bloom of light on fine needles in the stone: broad, blue and without a hard edge.
    const on = c.globalAlpha; c.globalAlpha = on * min(1, 0.72 + 0.1 * drift(m.s, 0.4, 5) + (q >= 0 ? 0.28 * sin(q * PI) : 0)); put(c, x, y, 0.3 + dx * 0.1, 1, () => baked(c, name(k, 'sapphire-star'), -64 * s, -64 * s, 128 * s, 128 * s, (c) => { for (let i = 0; i < 3; i++) { c.save(); c.rotate((i * PI) / 3); c.scale(1, 0.1); glow(c, 0, 0, 62 * s, '#a0c8ff', 0.95); c.restore(); } glow(c, 0, 0, 20 * s, '#8cbcff', 0.6); })); c.globalAlpha = on;
    // The far side of the stone, seen through the near one: it slides against it, so one sees how deep it is.
    c.save(); c.translate(-dx * 6 * s, -dy * 4 * s); still(c, k, 'sapphire-deep', (c) => { for (const [n, [x, y, a, b]] of cushions(k).entries()) { const p: Point[] = [[x, y - b * 0.66], [x + a * 0.74, y], [x, y + b * 0.66], [x - a * 0.74, y]]; p.forEach((q, i) => { const r = p[(i + 1) % 4]; c.fillStyle = (i + n) % 2 ? '#7db2ff3c' : '#02083048'; poly(c, [q, r, [x + a * 0.12, y - b * 0.1]]); c.fill(); }); } }); c.restore();
    const seen = made(k, 'sapphire-seen', () => all.filter((f) => f.p.some(([x, y]) => inSight(k, x, y)))), a = m.s * 0.21 + drift(m.s, 0.15, 6);
    lit(c, k, seen, cos(a) * 0.75, sin(a) * 0.75, 0.8, 0.2, '#a4ccff', 0.7); lit(c, k, seen, cos(2 - a * 0.7) * 0.4, sin(2 - a * 0.7) * 0.4, -0.7, 0.08, '#5a9cff', 0.55);
  },
  trim(c, k, m) {
    const { s } = k, n = Math.round(k.len / (25 * s)), z = k.len / n / s, half = z / 2 - 3.4, o = -1.4 * s, bent = made(k, 'sapphire-bent', () => Array.from({ length: n }, (_, i) => { const a: number[] = []; for (const e of [-0.4, 0.4]) spot(k, (i + e) / n, 0, (_, __, q) => a.push(q)); return abs(sin(a[1] - a[0])) > 0.12; }));
    edge(c, k, 'sapphire', (c) => {
      rim(c, k, -4.4, 8, '#020a3490'); rim(c, k, -1.4, 10.4, '#2c3850'); rim(c, k, -1.4, 9.4, slant(c, k, '#ffffff', '#b4c1d4', '#6c7a94', '#dfe7f2')); rim(c, k, -1.4, 7, '#0c1838');
      for (let i = 0; i < n; i++) {
        spot(k, i / n, o, (x, y, a) => put(c, x, y, a, s, () => { if (bent[i]) { c.fillStyle = '#e8eef6'; c.beginPath(); c.arc(0, 0, 5.4, 0, TAU); c.fill(); c.fillStyle = '#0a1f74'; c.beginPath(); c.arc(0, 0, 4.3, 0, TAU); c.fill(); for (let e = 0; e < 8; e++) { c.fillStyle = shade(SAPPHIRE, 0.5 + 0.34 * cos((e / 8) * TAU + a + 2.2)); poly(c, [[cos((e / 8) * TAU) * 4.1, sin((e / 8) * TAU) * 4.1], [cos(((e + 1) / 8) * TAU) * 4.1, sin(((e + 1) / 8) * TAU) * 4.1], [0, 0]]); c.fill(); } return; } const l = half, up = 0.5 - 0.5 * sin(a + 0.7), face = (p: Point[], t: number) => { c.fillStyle = shade(SAPPHIRE, t); poly(c, p); c.fill(); }; face([[3.7, -l], [3.7, l], [1.3, l - 2.6], [1.3, 2.6 - l]], 0.55 + 0.4 * up); face([[-3.7, -l], [-3.7, l], [-1.3, l - 2.6], [-1.3, 2.6 - l]], 0.6 - 0.35 * up); face([[3.7, -l], [-3.7, -l], [-1.3, 2.6 - l], [1.3, 2.6 - l]], 0.7); face([[3.7, l], [-3.7, l], [-1.3, l - 2.6], [1.3, l - 2.6]], 0.32); face([[1.3, 2.6 - l], [1.3, l - 2.6], [-1.3, l - 2.6], [-1.3, 2.6 - l]], 0.5); face([[1.3, 2.6 - l], [1.3, 0], [-1.3, 2.6 - l]], 0.86); }));
        spot(k, (i + 0.5) / n, o, (x, y, a) => put(c, x, y, a, s, () => { c.fillStyle = line(c, 0, -3, 0, 3, '#ffffff', '#b9c5d6', '#5f6d86'); c.strokeStyle = '#34415a'; c.lineWidth = 0.6; c.beginPath(); c.roundRect(-5.8, -2.3, 11.6, 4.6, 2.2); c.fill(); c.stroke(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(3.4, -0.6, 0.9, 0, TAU); c.arc(-3.4, -0.6, 0.9, 0, TAU); c.fill(); }));
      }
    });
    c.fillStyle = '#d8e9ff'; const was = c.globalAlpha; for (const [pace, seed] of [[23, 0], [-31, 0.4]]) { const v = wrap(m.s / pace + seed), i0 = floor(v * n); for (let j = -2; j <= 3; j++) { const q = near((i0 + j) / n, v, 2.6 / n); if (q > 0.03 && !bent[(((i0 + j) % n) + n) % n]) { c.globalAlpha = was * q * 0.85; spot(k, (i0 + j) / n, o, (x, y, a) => put(c, x, y, a, s, () => { poly(c, [[3.7, -half], [3.7, half], [-1.3, half - 2.6], [-1.3, 2.6 - half]]); c.fill(); })); } } } c.globalAlpha = was;
  },
};

/* ---------- Emerald: a step cut, long terraces going down to a table ---------- */
const EMERALD = ramp('#00160d', '#013a22', '#046a3e', '#12a363', '#6fe3a4', '#dcffe6');
interface Step extends Facet { flat: boolean; n: number }
const steps = (k: Case) => made(k, 'emerald', () => {
  const { w, h, low, s } = k, all: Step[] = [];
  const stone = (x0: number, y0: number, x1: number, y1: number, wide: number[], tip: number) => {
    let d = 0; const at = (q: number): Point[] => { const t = max(1, tip - q * 0.42), a = x0 + q, b = y0 + q, e = x1 - q, f = y1 - q; return [[a + t, b], [e - t, b], [e, b + t], [e, f - t], [e - t, f], [a + t, f], [a, f - t], [a, b + t]]; };
    wide.forEach((z, n) => { const o = at(d), i = at(d + z), tilt = 0.95 - (n / wide.length) * 0.7; d += z; o.forEach((q, j) => { const e = -PI / 2 + (j * PI) / 4; all.push({ ...facet([q, o[(j + 1) % 8], i[(j + 1) % 8], i[j]], cos(e) * tilt, sin(e) * tilt), flat: false, n }); }); });
    all.push({ ...facet(at(d), 0, 0), flat: true, n: wide.length });
  };
  stone(0, 0, w, h, [5, 5, 6].map((q) => q * s), 14 * s);
  stone(5 * s, 5 * s, w - 5 * s, low - 1 * s, [4.5, 5, 5.5, 5].map((q) => q * s), 13 * s);
  return all;
});
const emerald: Skin = {
  id: 'emerald', name: 'Emerald', tier: 2, tint: '#3fe08a', red: '#0b4a2e', plate: '#e9c98c',
  face(c, k, m) {
    const { w, h, low, s } = k, all = steps(k);
    still(c, k, 'emerald', (c) => all.forEach((f, i) => {
      const tone = f.flat ? 0.4 : 0.44 - f.ny * 0.34 - f.nx * 0.16 + (f.n % 2 ? 0.13 : -0.08), long = abs(f.nx) < 0.1;
      c.fillStyle = f.flat ? line(c, 0, f.y - low / 4, w, f.y + low / 4, shade(EMERALD, 0.62), shade(EMERALD, 0.26), shade(EMERALD, 0.5), shade(EMERALD, 0.2)) : line(c, long ? 0 : f.x, long ? f.y : 0, long ? w : f.x, long ? f.y : h, shade(EMERALD, tone + 0.16), shade(EMERALD, tone - 0.06), shade(EMERALD, tone + 0.1), shade(EMERALD, tone - 0.12)); poly(c, f.p); c.fill();
      if (f.flat) { c.save(); poly(c, f.p); c.clip(); for (let n = 0; n < 16; n++) { const x = rnd(i + n) * w, y = f.p[0][1] + rnd(i + n * 3) * (f.p[4][1] - f.p[0][1]); c.save(); c.translate(x, y); c.rotate(-0.5); c.scale(1, 0.3); glow(c, 0, 0, (8 + 12 * rnd(n + 2)) * s, n % 2 ? '#7fffb8' : '#00301a', 0.4); c.restore(); } c.restore(); }
      c.strokeStyle = f.ny > 0.1 || f.nx > 0.3 ? '#00140ab0' : '#a4ffd090'; c.lineWidth = 0.7 * s; c.beginPath(); c.moveTo(...f.p[0]); c.lineTo(...f.p[1]); c.stroke();
    }));
    if (k.p === 'in') return;
    const seen = made(k, 'emerald-seen', () => all.filter((f) => !f.flat)), mid = all[all.length - 1];
    // Light lies along a terrace as a long bar; every terrace has its own pace, the deep ones slower.
    const bar = (f: Step, x0: number, y0: number, x1: number, y1: number, col: string, a: number) => { c.globalAlpha = a; c.fillStyle = line(c, x0, y0, x1, y1, col + '00', col + '70', col, col + '70', col + '00'); poly(c, f.p); c.fill(); c.globalAlpha = 1; }, mx = w * (0.46 + 0.2 * drift(m.s, 0.19, 2)); bar(mid, mx - 70 * s, 0, mx + 70 * s, 20 * s, '#5affa8', 0.6 + 0.14 * drift(m.s, 0.5, 1));
    const p = special(m, 12, 3, 5);
    for (const f of seen) { const long = abs(f.nx) < 0.1, tall = abs(f.ny) < 0.1, j = f.n + (f.y > low ? 9 : 0); if (!long && !tall) continue; const v = 0.5 + 0.62 * drift(m.s, 0.3 - f.n * 0.045, j + (f.nx > 0 || f.ny > 0 ? 3 : 0)), a = 0.62 + (p >= 0 ? 0.5 * exp(-(((p * 1.6 - 0.3 - f.n * 0.14) / 0.12) ** 2)) : 0); const z = 60 * s; long ? bar(f, w * v - z, 0, w * v + z, 0, '#e0fff0', a) : bar(f, 0, h * v - z, 0, h * v + z, '#e0fff0', a); }
    lit(c, k, seen.filter((f) => abs(f.nx) > 0.1 && abs(f.ny) > 0.1), drift(m.s, 0.3, 1), drift(m.s, 0.24, 5), 0.6, 0.4, '#8affc0', 0.5);
  },
  trim(c, k, m) {
    const { s } = k, n = max(6, 2 * Math.round(k.len / (190 * s)));
    edge(c, k, 'emerald', (c) => {
      rim(c, k, -0.2, 3, '#4a2e08'); rim(c, k, 0, 1.9, slant(c, k, '#fff0c0', '#cf9a45', '#80561a', '#e8c070')); rim(c, k, -2.8, 1.5, '#00180dc0'); rim(c, k, -4.4, 1, slant(c, k, '#c4ffdcd0', '#2fae7060', '#0a5a3440', '#5fd89a90'));
      for (let i = 0; i < n; i++) for (const o of [-5, 0, 5]) spot(k, (i + 0.5) / n + (o * s) / k.len, 0, (x, y, a) => abs(sin(a * 2)) < 0.08 && put(c, x, y, a, s, () => { const t = o ? 5 : 7.4; c.fillStyle = '#00140a90'; c.fillRect(-t - 0.6, -1.1, t + 2.6, 3.9); c.fillStyle = line(c, 0, -1.7, 0, 1.7, '#fff3cc', '#d6a24c', '#86591a'); c.fillRect(-t, -1.7, t + 1.6, 3.4); }));
    });
    const v = wrap(-m.s / 27); run(c, k, v, 90, 0, 1.3, '#fffbe0', 1); run(c, k, v + 0.47, 60, -4.4, 1.2, '#dcffe8', 0.8);
  },
};

/* ---------- Amethyst: a geode, crystals growing in from the edge ---------- */
const AMETHYST = ramp('#14043a', '#371078', '#6a2cc0', '#a066ee', '#d8b4ff', '#fbf0ff');
interface Crystal { x: number; y: number; a: number; long: number; wide: number; seed: number }
/** A six-sided crystal from its root along x: three sides in sight and a point cut off-centre. */
function crystal(c: C, q: Crystal, s: number, low = 0) {
  put(c, q.x, q.y, q.a, 1, () => {
    const { long: l, wide: w, seed } = q, t = 0.2 + rnd(seed) * 0.12, r1 = -w * (0.18 + 0.2 * rnd(seed + 1)), r2 = w * (0.2 + 0.16 * rnd(seed + 2)), n = l - w * (1.1 + 0.5 * rnd(seed + 3)), py = w * (rnd(seed + 4) - 0.5) * 0.5, up = cos(q.a) > 0 ? 1 : -1;
    const side = (pts: Point[], tone: number) => { c.fillStyle = line(c, 0, 0, l, 0, shade(AMETHYST, tone - 0.24 - low), shade(AMETHYST, tone - 0.02 - low), shade(AMETHYST, tone + 0.14 - low)); poly(c, pts); c.fill(); c.strokeStyle = '#ecd8ff50'; c.lineWidth = 0.5 * s; c.stroke(); };
    side([[0, -w], [n, -w], [n + w * t, r1], [0, r1]], up > 0 ? 0.72 : 0.3); side([[0, r1], [n + w * t, r1], [n + w * t, r2], [0, r2]], 0.5); side([[0, r2], [n + w * t, r2], [n, w], [0, w]], up > 0 ? 0.26 : 0.68);
    side([[n, -w], [l, py], [n + w * t, r1]], up > 0 ? 0.92 : 0.44); side([[n + w * t, r1], [l, py], [n + w * t, r2]], 0.74); side([[n + w * t, r2], [l, py], [n, w]], up > 0 ? 0.36 : 0.86);
  });
}
const cluster = (k: Case) => made(k, 'amethyst', () => {
  const { w, h, low, s } = k, all: Crystal[] = [];
  for (let x = -4 * s, i = 0; x < w; i++) { const g = 0.5 + 0.5 * sin(x / (23 * s) + 1); all.push({ x, y: -3 * s, a: PI / 2 + (rnd(i) - 0.5) * 0.9, long: (14 + 26 * g * (0.5 + 0.5 * rnd(i + 5))) * s, wide: (3 + 3.6 * g * rnd(i + 8) + 1) * s, seed: i }); x += (5 + 5 * rnd(i + 30)) * s; }
  for (let x = 6 * s, i = 100; x < w; i++) { all.push({ x, y: low + 5 * s, a: -PI / 2 + (rnd(i) - 0.5) * 1, long: (8 + 17 * rnd(i + 5) * (0.5 + 0.5 * sin(x / (31 * s)))) * s + 4 * s, wide: (2.6 + 2.6 * rnd(i + 8)) * s, seed: i }); x += (6 + 7 * rnd(i + 30)) * s; }
  for (let y = low, i = 200; y < h; i++) { all.push({ x: -3 * s, y, a: (rnd(i) - 0.5) * 1.1, long: (11 + 9 * rnd(i + 5)) * s, wide: (3 + 2.6 * rnd(i + 8)) * s, seed: i }, { x: w + 3 * s, y: y + 5 * s, a: PI + (rnd(i + 60) - 0.5) * 1.1, long: (11 + 9 * rnd(i + 65)) * s, wide: (3 + 2.6 * rnd(i + 68)) * s, seed: i + 60 }); y += (7 + 6 * rnd(i + 30)) * s; }
  for (let x = 0, i = 400; x < w; i++) { all.push({ x, y: h + 3 * s, a: -PI / 2 + (rnd(i) - 0.5), long: (10 + 11 * rnd(i + 5)) * s, wide: (3 + 2.6 * rnd(i + 8)) * s, seed: i }); x += (7 + 6 * rnd(i + 30)) * s; }
  return all.sort((a, b) => a.long - b.long);
});
const shards = (k: Case) => made(k, 'amethyst-rim', () => { const all: Crystal[] = []; round(k, 0, 8 * k.s, (x, y, a, i, n) => { const g = 0.5 + 0.5 * sin((i / n) * TAU * 9 + 2.2 * sin((i / n) * TAU * 3)); if (g < 0.66) return; const side = rnd(i + 70) > 0.5 ? 1 : -1; all.push({ x: x - cos(a) * 3 * k.s, y: y - sin(a) * 3 * k.s, a: a + side * (1 + 0.35 * rnd(i + 3)), long: (9 + 8 * (g - 0.6) * 2.5 * rnd(i + 4)) * k.s, wide: (2 + 2 * g * rnd(i + 8)) * k.s, seed: i }); }); return all; });
const amethyst: Skin = {
  id: 'amethyst', name: 'Amethyst', tier: 2, tint: '#b57aff', red: '#3c1674', plate: '#e3daf2',
  face(c, k, m) {
    const { w, h, low, s } = k, all = cluster(k);
    still(c, k, 'amethyst', (c) => { c.fillStyle = line(c, 0, 0, 0, h, '#1c0648', '#2c0d62', '#1a0544'); c.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) glow(c, rnd(i) * w, low * (0.3 + 0.5 * rnd(i + 4)), 34 * s, '#7a3ae0', 0.4); all.forEach((q) => crystal(c, q, s, max(0, 0.2 - q.long / (110 * s)))); });
    if (k.p === 'in') return;
    // The light is inside: it climbs slowly from the root to the tip, in each crystal at its own time.
    const big = made(k, 'amethyst-big', () => all.filter((q, i) => inSight(k, q.x, q.y, 6 * s) && (q.long > 30 * s || i % 11 === 0))), p = special(m, 15, 4, 3);
    for (const q of big) { const t = wrap(m.s / (6 + 5 * rnd(q.seed + 9)) + rnd(q.seed + 7)), wave = p >= 0 ? ease(max(0, 1 - abs(q.x / w - p * 1.5 + 0.25) * 5)) : 0, a = sin(t * PI) ** 2 * 0.95, z = q.long * (0.15 + 0.6 * t); glow(c, q.x + cos(q.a) * z, q.y + sin(q.a) * z, q.wide * 2.1, '#f0c4ff', a); if (wave > 0.02) { const e = q.wide * 0.35, l = q.long; c.globalAlpha = wave * 0.7; c.fillStyle = '#f6dcff'; put(c, q.x, q.y, q.a, 1, () => { poly(c, [[l * 0.25, -e], [l * 0.8, -e], [l * 0.95, 0], [l * 0.8, e], [l * 0.25, e]]); c.fill(); }); c.globalAlpha = 1; } }
  },
  trim(c, k, m) {
    const { s } = k, all = shards(k);
    edge(c, k, 'amethyst', (c) => { rim(c, k, -2.4, 5, '#12033a90'); rim(c, k, -0.4, 2.6, slant(c, k, '#e9d6ff', '#8a4fd8', '#4a1f96', '#b58af0')); rim(c, k, 0.5, 0.8, '#ffffffa0'); all.forEach((q) => crystal(c, q, s)); });
    all.forEach((q, i) => { if (i % 4) return; const a = glint(m.s, 7 + 5 * rnd(i), i); if (a > 0.03) glow(c, q.x + cos(q.a) * q.long * 0.75, q.y + sin(q.a) * q.long * 0.75, 5.5 * s, '#f0d4ff', a); });
  },
};

/* ---------- Topaz: a brilliant seen from above, its facets fanning out over the whole case ---------- */
const TOPAZ = ramp('#2e1000', '#702c02', '#b85806', '#f08c12', '#ffc244', '#fff0b8');
const fan = (k: Case) => made(k, 'topaz', () => {
  const { w, h, low } = k, N = 16, x = middle(k), y = low * 0.5, all: Facet[] = [], P = (n: number, half: number, r: number): Point => [x + cos(((n + half / 2) / N) * TAU) * r, y + sin(((n + half / 2) / N) * TAU) * r];
  let r = low * 0.2; all.push(facet(Array.from({ length: N }, (_, n) => P(n, 0, r)), 0, 0));
  for (let g = 0; r < hypot(w, h); g++) { const R = r * (g ? 1.62 : 1.75), o = g % 2, tilt = 0.45 + 0.35 * ((g * 0.37) % 1); for (let n = 0; n < N; n++) { const a = ((n + o / 2) / N) * TAU, e = PI / N, j = (rnd(n + g * 40) - 0.5) * 0.2; all.push(facet([P(n, o, r), P(n, o + 1, R), P(n + 1, o, r)], cos(a + e) * (tilt + j), sin(a + e) * (tilt + j)), facet([P(n, o, r), P(n, o + 1, R), P(n - 1, o + 1, R)], cos(a) * (0.95 + j), sin(a) * (0.95 + j))); } r = R; }
  return all.filter((f) => f.p.some(([a, b]) => a > -9 && a < w + 9 && b > -9 && b < h + 9) || f.p.length === 3);
});
const topaz: Skin = {
  id: 'topaz', name: 'Topaz', tier: 2, tint: '#ffb52e', red: '#6e3f06', plate: '#f0d9a8',
  face(c, k, m) {
    const { w, h, low, s } = k, all = fan(k), x = middle(k), y = low * 0.5;
    still(c, k, 'topaz', (c) => { all.forEach((f, i) => cut(c, f, i ? 0.46 - (f.nx * 0.36 + f.ny * 0.5) * 0.72 + (i % 2 ? 0.1 : -0.1) + (rnd(i) - 0.5) * 0.2 : 0.62, TOPAZ, i, '#fff0b070', s, 0.35)); c.fillStyle = line(c, 0, 0, w, h, '#ffd87000', '#3a180040'); c.fillRect(0, 0, w, h); });
    if (k.p === 'in') return;
    // Light goes round the stone like the hand of a clock that changes its mind.
    const seen = made(k, 'topaz-seen', () => all.filter((f) => f.p.some(([x, y]) => inSight(k, x, y)) || inSight(k, f.x, f.y))), a = m.s * 0.34 + drift(m.s, 0.2, 3) * 1.4;
    lit(c, k, seen, cos(a) * 0.72, sin(a) * 0.72, 0, 0.17, '#ffe69a', 0.85); lit(c, k, seen, cos(a * 0.6 + 2.4) * 0.95, sin(a * 0.6 + 2.4) * 0.95, 0, 0.12, '#ffc860', 0.8); lit(c, k, seen, -cos(a) * 0.75, -sin(a) * 0.75, 0, 0.2, '#4a1a00', 0.6);
    const p = special(m, 13, 2.4, 7); if (p >= 0) { const b = p * TAU - 2; lit(c, k, seen, cos(b) * 0.8, sin(b) * 0.8, 0, 0.2, '#fffbe0', sin(p * PI)); }
    glow(c, x, y, low * 0.3, '#fff2b8', 0.35 + 0.2 * drift(m.s, 0.45, 2));
  },
  trim(c, k, m) {
    const { s } = k, n = 2 * Math.round(k.len / (24 * s)), tri = (i: number): Point[] => { const q: Point[] = [], o = i % 2; for (const [u, d] of [[-1, o ? 1 : -6.5], [1, o ? 1 : -6.5], [0, o ? -6.5 : 1]]) spot(k, (i + u) / n, d * s, (x, y) => q.push([x, y])); return q; };
    const all = made(k, 'topaz-rim', () => Array.from({ length: n }, (_, i) => tri(i)));
    edge(c, k, 'topaz', (c) => { rim(c, k, -3.4, 8.6, '#a8540a'); all.forEach((p, i) => { spot(k, i / n, 0, (_, __, a) => { c.fillStyle = shade(TOPAZ, 0.5 - 0.26 * sin(a + 0.6) + (i % 2 ? 0.16 : -0.16)); }); poly(c, p); c.fill(); c.strokeStyle = '#fff0b880'; c.lineWidth = 0.5 * s; c.stroke(); }); rim(c, k, 0.8, 1.2, slant(c, k, '#fff8d8', '#e8b95c', '#a06a18', '#ffe09a')); });
    const on: { p: Point[]; a: number }[] = []; for (const [pace, o] of [[19, 0], [-29, 0.55]]) { const v = wrap(m.s / pace + o), i0 = floor(v * n); for (let j = -4; j <= 4; j++) { const i = (((i0 + j) % n) + n) % n; on.push({ p: all[i], a: near(i / n, v, 4.4 / n) * (i % 2 ? 1 : 0.55) }); } } bright(c, on, '#fff4c0', 1);
  },
};

/* ---------- Rose gold: satin like a watch dial, one engraved line, a rim of tiny beads ---------- */
function flourish(c: C, s: number) {
  const curl = (x: number) => { for (const y of [1, -1]) { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(x * 8, -y * 13, x * 24, -y * 11, x * 25, -y * 3); c.bezierCurveTo(x * 25.5, y * 2.6, x * 18, y * 2.4, x * 18.6, -y * 2); c.stroke(); } c.beginPath(); c.moveTo(x * 26, 0); c.bezierCurveTo(x * 36, -7, x * 44, 5, x * 58, 0); c.stroke(); c.beginPath(); c.ellipse(x * 34, -4.4, 4, 1.5, x * 0.5, 0, TAU); c.ellipse(x * 43, 4, 4, 1.5, x * 0.4, 0, TAU); c.fill(); };
  c.lineCap = 'round'; for (const [o, col] of [[0.8, '#ffe6da'], [0, '#6e3034']] as const) put(c, 0, o * s, 0, s, () => { c.strokeStyle = c.fillStyle = col; c.lineWidth = 1.25; curl(1); curl(-1); c.beginPath(); c.moveTo(0, -7.5); c.lineTo(4, 0); c.lineTo(0, 7.5); c.lineTo(-4, 0); c.fill(); }); c.lineCap = 'butt';
}
const rosegold: Skin = {
  id: 'rosegold', name: 'Rose Gold', tier: 2, tint: '#ffb8a8', red: '#7d4248', plate: '#f0cdbf',
  face(c, k, m) {
    const { w, h, low, s } = k, x = middle(k), y = low * (k.shut ? 0.6 : 0.5), far = hypot(w, h);
    still(c, k, 'rosegold', (c) => {
      c.fillStyle = line(c, 0, 0, w * 0.5, h, '#efb9a8', '#d99488', '#c17a74', '#dc9c90', '#b06a68'); c.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { const a = rnd(i) * TAU, r = rnd(i + 2000) * far * 0.5; c.strokeStyle = i % 2 ? '#fff0e6' : '#7a3436'; c.globalAlpha = 0.05 + 0.1 * rnd(i + 700); c.lineWidth = (0.4 + 0.6 * rnd(i + 90)) * s; c.beginPath(); c.moveTo(x + cos(a) * r, y + sin(a) * r); c.lineTo(x + cos(a) * (r + far * 0.4), y + sin(a) * (r + far * 0.4)); c.stroke(); } c.globalAlpha = 1;
    });
    if (k.p === 'in') return;
    // Two soft fans of light turn about the middle, as on brushed dials.
    const p = special(m, 14, 4, 9), a = m.s * 0.17 + drift(m.s, 0.21, 2) * 0.5, g = c.createConicGradient(a, x, y); for (const [o, q] of [[0, '#fff2e8e0'], [0.05, '#fff2e870'], [0.12, '#fff2e800'], [0.17, '#74303600'], [0.27, '#743036a0'], [0.36, '#74303600'], [0.4, '#fff2e800'], [0.46, '#fff2e860'], [0.5, '#fff2e8c0'], [0.54, '#fff2e860'], [0.61, '#fff2e800'], [0.66, '#74303600'], [0.76, '#743036a0'], [0.84, '#74303600'], [0.89, '#fff2e800'], [0.95, '#fff2e870'], [1, '#fff2e8e0']] as const) g.addColorStop(o, q); c.fillStyle = g; open(c, k); c.fill();
    baked(c, name(k, 'rosegold-line'), x - 64 * s, 4 * s, 128 * s, low - 8 * s, (c) => { c.translate(x, y); flourish(c, s * (k.shut ? 0.94 : 1)); });
    if (p >= 0) for (const q of [1, -1]) { const u = ease(p) * 62 * s * q; glow(c, x + u, y + sin(p * 14) * 5 * s, 10 * s, '#fff4e8', sin(p * PI)); }
  },
  trim(c, k, m) {
    const { s } = k;
    edge(c, k, 'rosegold', (c) => {
      rim(c, k, -1.6, 6.4, '#74363a'); rim(c, k, -1, 5, slant(c, k, '#f6cabb', '#d08a80', '#a05a5a', '#e0a294')); rim(c, k, 0, 2, slant(c, k, '#fff6ee', '#f4c8b8', '#c88478', '#ffe4d6'));
      round(k, -5.6 * s, 3.9 * s, (x, y) => { c.fillStyle = '#6a2e34'; c.beginPath(); c.arc(x, y, 1.9 * s, 0, TAU); c.fill(); c.fillStyle = '#eab0a0'; c.beginPath(); c.arc(x, y, 1.45 * s, 0, TAU); c.fill(); c.fillStyle = '#fff4ea'; c.beginPath(); c.arc(x - 0.4 * s, y - 0.5 * s, 0.6 * s, 0, TAU); c.fill(); });
    });
    run(c, k, wrap(0.1 + m.s / 41), 150, -0.4, 2.6, '#fffaf4', 0.9); run(c, k, wrap(0.62 + m.s / 53), 110, -0.4, 2.2, '#fff0e4', 0.7);
  },
};

/* ---------- Bronze: hammered by hand, old, riveted ---------- */
interface Dent { p: Point[]; x: number; y: number; r: number }
const dents = (k: Case) => made(k, 'bronze', (): Dent[] => { const g = 17 * k.s, seeds: Point[] = []; for (let j = -1; j * g < k.h + g; j++) for (let i = -1; i * g < k.w + g; i++) { const n = j * 71 + i; seeds.push([(i + 0.5 + (j & 1) / 2 + (rnd(n) - 0.5) * 0.75) * g, (j + 0.5 + (rnd(n + 9) - 0.5) * 0.75) * g]); } return cellsOf(seeds, g).map((p, i) => ({ p: p.map(([x, y]): Point => [x, y]), x: seeds[i][0], y: seeds[i][1], r: g * 0.6 })); });
const BRONZE = ramp('#2a1406', '#5c3413', '#94602a', '#c98d48', '#f2c883');
const shield = (c: C, s: number) => {
  const ringOf = (r: number, wide: number) => { for (const [o, col] of [[0.8, '#f4cf90'], [0, '#2c1405']] as const) { c.strokeStyle = col; c.lineWidth = wide * s; c.beginPath(); c.arc(0, o * s, r * s, 0, TAU); c.stroke(); } };
  c.fillStyle = line(c, -14 * s, -18 * s, 14 * s, 18 * s, '#d9a05a', '#9a6229', '#5e3513'); c.beginPath(); c.arc(0, 0, 20 * s, 0, TAU); c.fill(); ringOf(20, 1.3); ringOf(16.8, 0.8); ringOf(8.6, 1);
  for (let i = 0; i < 16; i++) for (const [o, col] of [[0.7, '#f0c888'], [0, '#331807']] as const) put(c, 0, o * s, (i / 16) * TAU, s, () => { c.fillStyle = col; poly(c, i % 2 ? [[10.2, 0], [12.6, -1.1], [15, 0], [12.6, 1.1]] : [[9.8, -1.9], [15.6, 0], [9.8, 1.9]]); c.fill(); });
  c.fillStyle = '#2c1405'; c.beginPath(); c.arc(0.5 * s, 0.9 * s, 6.4 * s, 0, TAU); c.fill(); const g = c.createRadialGradient(-2 * s, -2.4 * s, 0, 0, 0, 6.4 * s); g.addColorStop(0, '#ffe2a8'); g.addColorStop(0.4, '#c98d48'); g.addColorStop(1, '#5a3010'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 5.8 * s, 0, TAU); c.fill();
};
const bronze: Skin = {
  id: 'bronze', name: 'Bronze', tier: 2, tint: '#e0a050', red: '#4e2e14', plate: '#c89a62',
  face(c, k, m) {
    const { w, h, low, s } = k, all = dents(k), x = middle(k), y = low * 0.47;
    still(c, k, 'bronze', (c) => {
      c.fillStyle = line(c, 0, 0, w * 0.6, h, '#a56c30', '#7c4a1c', '#8f5a26', '#5c3412'); c.fillRect(0, 0, w, h);
      c.fillStyle = line(c, 0, 0, w * 0.6, h, '#c98e4c', '#a56c34', '#b87c40', '#824e22'); c.fillRect(0, 0, w, h); // The ridges between the blows, then each blow as a shallow dish.
      all.forEach((q, i) => { const t = 0.36 + rnd(i) * 0.16, o = q.r * 0.8; c.fillStyle = line(c, q.x - o * 0.7, q.y - o, q.x + o * 0.7, q.y + o, shade(BRONZE, t - 0.24), shade(BRONZE, t - 0.02), shade(BRONZE, t + 0.16)); poly(c, q.p.map(([X, Y]): Point => [mix(q.x, X, 0.985), mix(q.y, Y, 0.985)])); c.fill(); glow(c, q.x + q.r * 0.26, q.y + q.r * 0.34, q.r * 0.62, '#f6c078', 0.3 + 0.35 * rnd(i + 8)); });
      // Verdigris sits where hands never rub: corners, edges, between the dents.
      const old = (px: number, py: number, r: number, n: number) => { glow(c, px, py, r, '#3f9c84', 0.42); for (let i = 0; i < 26; i++) { const a = rnd(n + i) * TAU, d = r * 0.8 * rnd(n + i + 40) ** 0.7; c.fillStyle = i % 3 ? '#5fc0a088' : '#a0e0c470'; c.beginPath(); c.ellipse(px + cos(a) * d, py + sin(a) * d, (0.5 + 1.5 * rnd(i + n)) * s, (0.4 + rnd(i)) * s, a, 0, TAU); c.fill(); } };
      old(w * 0.24, low * 0.95, 24 * s, 1); old(w * 0.64, 0, 22 * s, 50); old(w, low * 0.9, 24 * s, 90); old(0, h * 0.55, 26 * s, 130); old(w, h * 0.72, 22 * s, 170); old(w * 0.12, h, 30 * s, 210); old(w * 0.7, h, 24 * s, 250);
      if (k.p === 'body') { c.save(); c.translate(x, y); glow(c, 1 * s, 3 * s, 29 * s, '#1c0a02', 0.8); shield(c, s); c.restore(); }
    });
    if (k.p === 'in') return;
    // Two lamps, one going to and fro over the strip and one round the case. Of each dent the far lip shines and the near lip falls dark.
    const seen = made(k, 'bronze-seen', () => all.filter((q) => inSight(k, q.x, q.y) && hypot(q.x - x, q.y - y) > 24 * s)), p = special(m, 13, 3, 4), lamps: Point[] = [[w * (0.5 + 0.6 * drift(m.s, 0.36, 1)), low * (0.5 + 0.4 * drift(m.s, 0.27, 7))]], R = 80 * s, on: { p: Point[]; a: number }[] = [], off: typeof on = [];
    spot(k, wrap(0.55 + m.s / 34), -8 * s, (x, y) => lamps.push([x, y])); if (p >= 0) lamps.push([w * (p * 1.5 - 0.25), low * 0.5]);
    for (const [lx, ly] of lamps) { glow(c, lx, ly, 50 * s, '#ffb450', 0.36); for (const q of seen) { const d = hypot(q.x - lx, q.y - ly) / R; if (d > 0.85) continue; const b = atan2(q.y - ly, q.x - lx), z = q.r * 0.4, part = (o: number, e: number) => q.p.map(([X, Y]): Point => [mix(q.x, X, e) + cos(b) * o, mix(q.y, Y, e) + sin(b) * o]); on.push({ a: 1 - d, p: part(z, 0.5) }); if (d < 0.5) off.push({ a: 1 - d, p: part(-z, 0.55) }); } }
    bright(c, off, '#3a1804', 0.5, 6); bright(c, on, '#ffd890', 0.72, 8);
    glow(c, x + 7 * s * drift(m.s, 0.31, 3) - 2 * s, y - 2 * s, 9 * s, '#ffe8b8', 0.55);
  },
  trim(c, k, m) {
    const { s } = k, n = max(8, Math.round(k.len / (46 * s)));
    edge(c, k, 'bronze', (c) => {
      rim(c, k, -4, 8.6, '#1e0c02b0'); rim(c, k, -2.4, 8, slant(c, k, '#e8b670', '#a56c30', '#5e3412', '#a87238')); rim(c, k, 1, 1, '#ffe0a0b0'); rim(c, k, -6, 0.9, '#2a1204');
      round(k, -2.4 * s, 5.2 * s, (x, y, a, i) => put(c, x, y, a, s, () => { c.fillStyle = '#2e1506c0'; c.fillRect(-1.9, -0.6, 3.8, 1.2); c.fillStyle = '#f8d09060'; c.fillRect(-1.9, 0.6, 3.8, 0.6); if (rnd(i + 5) > 0.76) glow(c, -2, 0, 6, '#4fb498', 0.5); }));
      for (let i = 0; i < n; i++) spot(k, (i + 0.5) / n, -2.4 * s, (x, y) => { c.fillStyle = '#1e0c02'; c.beginPath(); c.arc(x + 0.5 * s, y + 0.8 * s, 4.7 * s, 0, TAU); c.fill(); if (i % 3 === 0) glow(c, x, y, 8 * s, '#4fb498', 0.8); const g = c.createRadialGradient(x - 1.4 * s, y - 1.7 * s, 0, x, y, 4.3 * s); g.addColorStop(0, '#ffeabc'); g.addColorStop(0.35, '#d59a50'); g.addColorStop(1, '#5e3412'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 4 * s, 0, TAU); c.fill(); });
    });
    const v = wrap(0.3 - m.s / 25); for (let i = 0; i < n; i++) { const q = near((i + 0.5) / n, v, 0.07); if (q > 0.05) spot(k, (i + 0.5) / n, -2.4 * s, (x, y) => glow(c, x - s, y - 1.3 * s, 5 * s, '#fff0c4', q)); }
  },
};

/* ---------- Titanium: machined plate, grooves, screws ---------- */
/** Panels of the plate: left, top, wide, high. The grain of each runs along it. */
const panels = (k: Case): number[][] => { const { w, h, low, s } = k, a = low * 0.36, x = middle(k); return [[0, 0, w, a], [0, a, x - 40 * s, low - a], [x - 40 * s, a, 80 * s, low - a], [x + 40 * s, a, w - x - 40 * s, low - a], [0, low, w, (h - low) * 0.42], [0, low + (h - low) * 0.42, w, (h - low) * 0.58]]; };
function screw(c: C, x: number, y: number, r: number, turn: number) {
  c.fillStyle = '#10161b'; c.beginPath(); c.arc(x, y, r * 1.28, 0, TAU); c.fill(); c.fillStyle = line(c, x - r, y - r, x + r, y + r, '#f4f8fb', '#9aa7b2', '#56626d'); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.fillStyle = '#1a2229'; hexagon(c, x, y, r * 0.55, turn); c.fill(); c.strokeStyle = '#ffffffa0'; c.lineWidth = r * 0.12; c.beginPath(); c.arc(x, y, r * 0.56, 0.4, 1.9); c.stroke();
}
const titanium: Skin = {
  id: 'titanium', name: 'Titanium', tier: 2, tint: '#b8d4e8', red: '#3a434c', plate: '#b9c4cd',
  face(c, k, m) {
    const { w, h, low, s } = k, all = panels(k), x = middle(k);
    still(c, k, 'titanium', (c) => {
      all.forEach(([px, py, pw, ph], n) => {
        c.save(); c.beginPath(); c.rect(px, py, pw, ph); c.clip(); const t = [0, 14, -12, 8, 4, -8][n], tone = (q: number) => `rgb(${q + t},${q + 9 + t},${q + 18 + t})`; c.fillStyle = line(c, px, 0, px + pw, ph * 0.3, tone(126), tone(158), tone(112), tone(140), tone(104)); c.fillRect(px, py, pw, ph);
        for (let i = 0; i < ph * 2.4 / s; i++) { const y = py + rnd(i + n * 500) * ph, l = pw * (0.2 + 0.7 * rnd(i + 77)), o = px + (pw + l) * rnd(i + 33) - l; c.fillStyle = i % 2 ? '#ffffff' : '#101a22'; c.globalAlpha = 0.05 + 0.13 * rnd(i + 11); c.fillRect(o, y, l, (0.35 + 0.5 * rnd(i + 5)) * s); } c.globalAlpha = 1; c.restore();
        c.fillStyle = '#141b21'; c.fillRect(px, py + ph - 1.3 * s, pw, 1.3 * s); c.fillRect(px + pw - 1.3 * s, py, 1.3 * s, ph); c.fillStyle = '#eef6fc90'; c.fillRect(px, py, pw, 0.7 * s); c.fillRect(px, py, 0.7 * s, ph);
      });
      // Three slots milled through the middle panel.
      if (k.p === 'body') for (let i = 0; i < 3; i++) { const y = low * 0.36 + (6 + i * 7.6) * s; c.fillStyle = '#e8f2fa'; c.beginPath(); c.roundRect(x - 26 * s, y + 0.9 * s, 52 * s, 3.8 * s, 2 * s); c.fill(); c.fillStyle = line(c, 0, y, 0, y + 4 * s, '#0a0f13', '#2a343d'); c.beginPath(); c.roundRect(x - 26 * s, y, 52 * s, 3.8 * s, 2 * s); c.fill(); }
      c.fillStyle = '#1a232ab0'; for (let i = 0; i < 19; i++) c.fillRect(x + (i - 9) * 4 * s, low * 0.36 - (i % 3 ? 4.6 : 7.6) * s, 0.8 * s, (i % 3 ? 3 : 6) * s);
    });
    if (k.p === 'in') return;
    // Light on grain stretches across it, and breaks at every groove because no two panels lie quite level.
    const p = special(m, 14, 2.8, 6), e = 15 * s, bar = (cx: number, x0: number, y: number, x1: number, h: number, wide: number, col: string, a: number) => { if (cx + wide < x0 || cx - wide > x1) return; c.globalAlpha = a; c.fillStyle = line(c, cx - wide, 0, cx + wide, wide * 0.18, col + '00', col + '60', col, col + '60', col + '00'); c.fillRect(max(x0, cx - wide), y, min(x1, cx + wide) - max(x0, cx - wide), h); };
    all.forEach(([px, py, pw, ph], n) => { const cx = w * (0.48 + 0.6 * drift(m.s, 0.2, 1)) + (n * 37 % 50 - 22) * s, cy = w * (0.55 - 0.6 * drift(m.s, 0.14, 5)) - (n * 23 % 40 - 20) * s; for (const [x0, x1, y, h] of n < 4 ? [[px, px + pw, py, ph]] : [[0, e, py, ph], [w - e, w, py, ph]]) { bar(cx, x0, y, x1, h, 42 * s, '#f2faff', 0.72); bar(cy, x0, y, x1, h, 26 * s, '#a8d4f4', 0.6); if (p >= 0) bar(w * (p * 1.5 - 0.25) + n * 9 * s, x0, y, x1, h, 15 * s, '#ffffff', 0.85 * sin(p * PI)); } });
    c.globalAlpha = 0.45; c.fillStyle = '#dcefff'; c.fillRect(w * (0.36 + 0.3 * drift(m.s, 0.2, 1)), h - 9 * s, w * 0.24, 1.2 * s); c.globalAlpha = 1;
  },
  trim(c, k, m) {
    const { s, w, h } = k, n = max(6, 2 * Math.round(k.len / (230 * s)));
    edge(c, k, 'titanium', (c) => {
      rim(c, k, -2, 6.4, '#1a2229'); rim(c, k, -0.6, 3.4, slant(c, k, '#dfe9f1', '#93a1ad', '#5a6772', '#aab8c4')); rim(c, k, 0.7, 1, '#ffffffd0'); rim(c, k, -4.4, 1.1, slant(c, k, '#aebbc6', '#6a7782', '#c4d0da'));
      for (let i = 0; i < n; i++) for (const o of [-1, 0, 1]) spot(k, (i + 0.25) / n + (o * 3.6 * s) / k.len, -0.8 * s, (x, y, a) => put(c, x, y, a, s, () => { c.fillStyle = '#0e1418'; c.fillRect(-2.2, -0.8, 5, 1.6); c.fillStyle = '#f0f8ff'; c.fillRect(-2.2, 0.8, 5, 0.5); }));
      const o = 8.2 * s; if (k.p === 'body') { screw(c, o, h - o, 3.7 * s, 0.3); screw(c, w - o, h - o, 3.7 * s, 0.9); screw(c, w - o * 0.95, o * 0.95, 3 * s, 0.6); }
    });
    const v = 0.5 + 0.5 * drift(m.s, 0.16, 3); run(c, k, v, 46, -0.4, 2, '#ffffff', 1); run(c, k, v + 0.5, 46, -0.4, 2, '#d4ecff', 1);
  },
};

/* ---------- Turquoise: a slab of stone, its web of veins filled with gold dust, held by a twisted wire ---------- */
interface Vein { p: Point[]; wide: number; x: number; y: number; gold: boolean }
const stone = (k: Case) => made(k, 'turquoise', () => {
  const { w, h, s } = k, g = 34 * s, warp = (x: number, y: number): Point => [x + (4 * sin(y / (9 * s)) + 2.4 * sin((x + y) / (4.6 * s))) * s, y + (4 * sin(x / (11 * s) + 2) + 2.2 * sin((x - y) / (5.2 * s))) * s], seeds: Point[] = [], cells: Point[][] = [], veins: Vein[] = [];
  for (let j = -1; j * g < h + g; j++) for (let i = -1; i * g < w + g; i++) { const n = j * 53 + i * 7 + 200; seeds.push([(i + 0.5 + (rnd(n) - 0.5) * 1.1) * g, (j + 0.5 + (rnd(n + 4) - 0.5) * 1.1) * g]); if (rnd(n + 8) > 0.62) seeds.push([(i + rnd(n + 1)) * g, (j + rnd(n + 2)) * g]); }
  cellsOf(seeds, g).forEach((p, a) => {
    cells.push(p.map((q) => warp(q[0], q[1])));
    p.forEach((q, i) => { const b = q[2], r = p[(i + 1) % p.length]; if (b < a) return; const t = rnd(a * 13 + b * 7); if (t < 0.06) return; const n = max(2, floor(hypot(r[0] - q[0], r[1] - q[1]) / (3 * s))), pts = Array.from({ length: n + 1 }, (_, i) => warp(mix(q[0], r[0], i / n), mix(q[1], r[1], i / n))), [mx, my] = pts[n >> 1]; veins.push({ p: pts, wide: (t > 0.82 ? 3 : t > 0.5 ? 1.7 : 0.8) * s, x: mx, y: my, gold: t > 0.45 }); });
  });
  return { cells, veins };
});
const wire = (c: C, p: Point[]) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
const turquoise: Skin = {
  id: 'turquoise', name: 'Turquoise', tier: 2, tint: '#4fe0d8', red: '#0c5a5e', plate: '#d8c49a',
  face(c, k, m) {
    const { w, h, low, s } = k, { cells, veins } = stone(k);
    still(c, k, 'turquoise', (c) => {
      c.fillStyle = '#1fa3a4'; c.fillRect(0, 0, w, h); cells.forEach((p, i) => { c.fillStyle = shade(ramp('#1a989c', '#26a9aa', '#38b8b4'), rnd(i + 3)); poly(c, p); c.fill(); });
      for (let i = 0; i < 150; i++) glow(c, rnd(i) * w, rnd(i + 200) * h, (8 + 26 * rnd(i + 5)) * s, ['#6fe0d2', '#0c7a88', '#38b8b4'][i % 3], 0.4);
      for (const v of veins) { glow(c, v.x, v.y, v.wide * 5, '#0a4a50', 0.4); c.strokeStyle = '#06505a80'; c.lineWidth = v.wide + 1.8 * s; c.lineCap = c.lineJoin = 'round'; wire(c, v.p); c.stroke(); }
      for (const v of veins) { c.strokeStyle = '#33200f'; for (let i = 0; i < v.p.length - 1; i++) { c.lineWidth = v.wide * (0.55 + 0.9 * rnd(i + v.x)); wire(c, [v.p[i], v.p[i + 1]]); c.stroke(); } if (v.gold) { c.fillStyle = '#d9ab58'; for (const [i, [x, y]] of v.p.entries()) if (rnd(i + v.y) > 0.4) { c.beginPath(); c.arc(x + (rnd(i) - 0.5) * v.wide, y + (rnd(i + 2) - 0.5) * v.wide, (0.35 + 0.5 * rnd(i + 7)) * s, 0, TAU); c.fill(); } } }
      for (let i = 0; i < 260; i++) { c.fillStyle = i % 3 ? '#0a5a6460' : '#4a301870'; c.beginPath(); c.arc(rnd(i + 11) * w, rnd(i + 400) * h, (0.3 + 0.7 * rnd(i)) * s, 0, TAU); c.fill(); } c.lineCap = 'butt';
    });
    if (k.p === 'in') return;
    // A soft polish that hardly moves, and gold in the veins that wakes where the light passes.
    c.save(); c.translate(w * (0.45 + 0.35 * drift(m.s, 0.12, 1)), low * 0.3); c.rotate(-0.12); c.scale(3, 0.62); glow(c, 0, 0, 34 * s, '#e4fffa', 0.42); c.restore();
    const seen = made(k, 'turquoise-seen', () => veins.filter((v) => v.gold && inSight(k, v.x, v.y, 4 * s))), lx = w * (0.5 + 0.55 * drift(m.s, 0.24, 4)), ly = h * (0.3 + 0.5 * drift(m.s, 0.19, 9)), p = special(m, 14, 3.6, 8), cx = middle(k);
    c.strokeStyle = '#ffd98a'; for (const v of seen) { const d = hypot(v.x - lx, v.y - ly) / (80 * s), e = p >= 0 ? max(0, 1 - abs(hypot(v.x - cx, v.y - low / 2) - ease(p) * w * 1.1) / (36 * s)) : 0, a = max(d < 1 ? (1 - d) * 0.8 : 0, e); if (a < 0.03) continue; c.globalAlpha = a; c.lineWidth = v.wide * 0.6; wire(c, v.p); c.stroke(); } c.globalAlpha = 1;
  },
  trim(c, k, m) {
    const { s } = k;
    edge(c, k, 'turquoise', (c) => {
      rim(c, k, -4, 7, '#043c4490'); rim(c, k, -1.4, 7, '#3e2a10'); rim(c, k, -5, 1.2, slant(c, k, '#fff0c8', '#c8a868', '#80602c', '#e4c890'));
      round(k, -1.1 * s, 5 * s, (x, y, a) => put(c, x, y, a + 0.62, s, () => { const t = 0.5 - 0.5 * sin(a + 0.6); c.fillStyle = line(c, 0, -2, 0, 2.2, shade(ramp('#e2c88c', '#fff8dc'), t), shade(ramp('#a88240', '#e2c284'), t), '#6a4c1c'); c.beginPath(); c.ellipse(0, 0, 3.9, 1.9, 0, 0, TAU); c.fill(); }));
    });
    const v = wrap(m.s / 33); round(k, -1.6 * s, 5 * s, (x, y, a, i, n) => { const q = near(i / n, v, 0.05) + near(i / n, v + 0.43, 0.035); if (q > 0.03) put(c, x, y, a + 0.62, s, () => { c.globalAlpha = min(1, q); c.fillStyle = '#fffbe8'; c.beginPath(); c.ellipse(0, -0.5, 2.8, 0.9, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }); });
  },
};

/* ---------- Obsidian: volcanic glass, broken in shells ---------- */
interface Shell { x: number; y: number; r: number; a: number; n: number }
/** Few blows, each struck from another side and none in the middle of anything. */
const shells = (k: Case) => made(k, 'obsidian', (): Shell[] => { const { w, h, low, s } = k, x = middle(k); return [
  { x: w + 20 * s, y: -34 * s, r: 128 * s, a: 2.5, n: 4 }, { x: x - 78 * s, y: low + 46 * s, r: 132 * s, a: -0.95, n: 4 }, { x: x + 40 * s, y: -30 * s, r: 74 * s, a: 1.2, n: 3 }, { x: w + 46 * s, y: h * 0.52, r: 116 * s, a: 2.8, n: 4 }, { x: -52 * s, y: h * 0.5, r: 120 * s, a: 0.5, n: 4 }, { x: w * 0.2, y: h + 48 * s, r: 118 * s, a: -1, n: 4 }, { x: w * 0.86, y: h + 40 * s, r: 104 * s, a: -2, n: 3 }]; });
/** The lip of one step in the break: uneven, and each a little off from the one before. */
const ripple = (c: C, q: Shell, i: number, t0: number, t1: number) => { const e = i * 7 + q.n + q.r, r = q.r * ((i / q.n) ** 0.7 + (i < q.n ? (rnd(e) - 0.5) * 0.12 : 0)), ox = (rnd(e + 1) - 0.5) * r * 0.24, oy = (rnd(e + 2) - 0.5) * r * 0.24; c.beginPath(); for (let j = 0; j <= 20; j++) { const t = mix(t0, t1, j / 20), a = q.a + t * 1.6, z = r * (1 - 0.14 * t * t + 0.07 * sin(t * 2.6 + i * 1.9 + q.n) + 0.025 * sin(t * 7 + i * 3)); c.lineTo(q.x + ox + cos(a) * z, q.y + oy + sin(a) * z); } };
interface Chip { u: number; bed: Point[]; face: Point[]; t: number }
const GLASS = ramp('#0c0c12', '#3c3e4e', '#8f94ac', '#e8ecfa');
const cracks = (k: Case) => made(k, 'obsidian-cracks', () => {
  const { w, h, low, s } = k, all: { p: Point[]; from: number }[] = [], grow = (x: number, y: number, a: number, n: number, seed: number, from: number) => { const p: Point[] = [[x, y]]; for (let i = 0; i < n; i++) { a += (rnd(seed + i) - 0.5) * 0.4 + (i % 2 ? 0.35 : -0.35); x += cos(a) * (5 + 6 * rnd(seed + i + 9)) * s; y += sin(a) * (5 + 6 * rnd(seed + i + 9)) * s; p.push([x, y]); if (from < 3 && i > 0 && rnd(seed + i + 21) > 0.6) grow(x, y, a + (rnd(seed + i) > 0.5 ? 0.9 : -0.9), 3, seed + i + 40, from + i); } all.push({ p, from }); };
  grow(middle(k) + 30 * s, low + 3 * s, -2.62, 11, 5, 0); grow(w - 2 * s, h * 0.45, 1.9, 6, 31, 0); grow(2 * s, h * 0.6, 1.2, 7, 62, 0); grow(w * 0.56, h, -0.3, 6, 87, 0); return all;
});
const obsidian: Skin = {
  id: 'obsidian', name: 'Obsidian', tier: 2, tint: '#ff8a4a', red: '#15141b', plate: '#55525f',
  face(c, k, m) {
    const { w, h, s } = k, all = shells(k), split = cracks(k);
    still(c, k, 'obsidian', (c) => {
      c.fillStyle = line(c, 0, 0, w * 0.4, h, '#23222c', '#0b0a10', '#16151d', '#07060a'); c.fillRect(0, 0, w, h);
      for (const q of all) for (let i = q.n; i > 0; i--) {
        // Each step is a shallow bowl: black in its hollow, grey glass toward the lip, and lit on one flank only.
        const e = i * 5 + q.r, r = q.r * (i / q.n) ** 0.7, b = q.a + (rnd(e) - 0.5) * 1.5, X = q.x + cos(b) * r, Y = q.y + sin(b) * r; c.save(); ripple(c, q, i, -1, 1); c.closePath(); c.fillStyle = i % 2 ? '#0d0d13' : '#13131b'; c.fill(); c.clip(); glow(c, X, Y, r * (0.45 + 0.3 * rnd(e + 2)), ['#5c5f76', '#3e4052', '#6e728c'][i % 3], 0.95); glow(c, X - cos(b) * r * 0.34, Y - sin(b) * r * 0.34, r * 0.34, '#050508', 0.9); c.restore();
        c.strokeStyle = '#000000a0'; c.lineWidth = 1.6 * s; ripple(c, q, i, -1, 1); c.stroke(); const o = clamp((b - q.a) / 1.6, -0.6, 0.6); for (const [z, a] of [[0.4, 0.3], [0.24, 0.45]]) { c.globalAlpha = a; c.strokeStyle = '#c4cae0'; c.lineWidth = 0.9 * s; ripple(c, q, i, o - z, o + z); c.stroke(); } c.globalAlpha = 1;
      }
      c.lineJoin = 'miter'; for (const q of split) { c.strokeStyle = '#000'; c.lineWidth = 2.6 * s; wire(c, q.p); c.stroke(); c.strokeStyle = '#8a3010'; c.lineWidth = 1 * s; c.stroke(); }
    });
    if (k.p === 'in') return;
    // Glass reflects sharply: a ripple is either lit or it is not.
    const p = special(m, 15, 4.5, 11); c.strokeStyle = '#dfe5f8'; all.slice(0, 5).forEach((q, j) => { const v = (0.5 + 0.5 * drift(m.s, 0.21, j * 1.7)) * q.n, t = drift(m.s, 0.24, j + 5) * 0.7; for (let i = 1; i <= q.n; i++) { const a = 1 - abs(i - v) / 1.4; if (a > 0.06) for (const [z, e] of [[0.26, 0.4], [0.13, 0.5]]) { c.globalAlpha = a * e; c.lineWidth = 1.6 * s; ripple(c, q, i, t - z, t + z); c.stroke(); } } });
    for (const j of [0, 1]) { const a = 0.6 + 0.25 * drift(m.s, 0.5, j * 2.6) + (p >= 0 ? 0.4 * sin(p * PI) ** 2 : 0); c.globalAlpha = clamp(a); still(c, k, 'obsidian-fire' + j, (c) => split.forEach((q, n) => { if ((n + q.from) % 2 !== j) return; for (const [x, y] of q.p) glow(c, x, y, 10 * s, '#ff4a10', 0.4); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#ff7a30'; c.lineWidth = 1.9 * s; wire(c, q.p); c.stroke(); c.strokeStyle = '#ffd8a0'; c.lineWidth = 0.7 * s; c.stroke(); })); } c.globalAlpha = 1;
  },
  trim(c, k, m) {
    // Knapped: a few flat flakes struck off, each a bed and one steeper facet, with whole glass between them.
    const { s } = k, chips = made(k, 'obsidian-chips', () => { const all: Chip[] = []; let at = 14 * s, i = 0; while (at < k.len - 40 * s) { const z = (24 + 26 * rnd(i)) * s, d = (4.4 + 3 * rnd(i + 6)) * s, u = (at + z / 2) / k.len, P = (f: number, o: number): Point => { let q: Point = [0, 0]; spot(k, (at + z * f) / k.len, 0.9 * s - o * d, (x, y) => { q = [x, y]; }); return q; }, j = 0.3 + 0.35 * rnd(i + 12); let t = 0; spot(k, u, 0, (_, __, a) => { t = (0.5 - 0.5 * sin(a + 0.7)) * 0.6 + 0.4 * rnd(i + 3); }); all.push({ u, t, bed: [P(0, 0), P(j * 0.45, 0.62), P(j, 1), P(j + 0.25, 0.86), P(0.88, 0.4), P(1, 0), P(0.75, 0), P(0.5, 0), P(0.25, 0)], face: [P(j * 0.45, 0.62), P(j, 1), P(j + 0.25, 0.86), P(j + 0.12, 0.42), P(j * 0.7, 0.3)] }); at += z + (8 + 34 * rnd(i + 20)) * s; i++; } return all; });
    edge(c, k, 'obsidian', (c) => {
      rim(c, k, -1, 4, '#09090d'); rim(c, k, 0.2, 1.3, slant(c, k, '#7a7e94', '#34363f', '#1c1d26', '#4c4f60'));
      for (const q of chips) { c.fillStyle = shade(GLASS, 0.2 + 0.36 * q.t); poly(c, q.bed); c.fill(); c.fillStyle = shade(GLASS, 0.06 + 0.2 * q.t); poly(c, q.face); c.fill(); c.strokeStyle = shade(GLASS, 0.66, 0.25 + 0.3 * q.t); c.lineWidth = 0.7 * s; wire(c, q.bed.slice(1, 5)); c.stroke(); }
    });
    const v = wrap(-m.s / 29), v2 = wrap(m.s / 37 + 0.3); bright(c, chips.map((q) => ({ p: q.bed, a: max(near(q.u, v, 0.07), near(q.u, v2, 0.05)) })), '#a4a9c0', 0.6);
  },
};

export const GEMS: Skin[] = [ruby, sapphire, emerald, amethyst, topaz, rosegold, bronze, titanium, turquoise, obsidian];
