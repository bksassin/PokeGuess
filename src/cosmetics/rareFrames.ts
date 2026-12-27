/** The ten rare frames. Compact rings, each its own object: other shape, other material, other way of catching light. */
import { TAU, at, baked, band, blob, conic, drift, ease, glint, glow, line, mix, poly, put, rgb, ring, rnd, shade, special, star, wrap, type C, type Frame, type Point, type Rgb } from './kit';
const { sin, cos, abs, max, min, PI, floor } = Math;

/** Everything still, drawn once. */
const still = (c: C, key: string, draw: (c: C) => void) => baked(c, `rare:${key}`, -132, -132, 264, 264, draw);
const ramp = (...hex: string[]): Rgb[] => hex.map(rgb);
/** A ring lit by its angle: how a rounded or beveled edge shows a light. */
function lit(c: C, inner: number, outer: number, n: number, colors: Rgb[], bright: (a: number) => number, alpha = 1) {
  const g = c.createConicGradient(0, 0, 0); for (let i = 0; i <= n; i++) g.addColorStop(i / n, shade(colors, bright((i / n) * TAU), alpha));
  c.fillStyle = g; band(c, inner, outer); c.fill();
}
/** How much a thing at angle a faces a light at angle l. */
const facing = (a: number, l: number, sharp: number) => max(0, cos(a - l)) ** sharp;
const arcs = (c: C, r: number, width: number, style: string, list: [number, number][]) => { c.strokeStyle = style; c.lineWidth = width; for (const [a, b] of list) { c.beginPath(); c.arc(0, 0, r, a, b); c.stroke(); } };

/* ---------- Psychic: two strands of thought, plaited round the ring ---------- */
const psychic: Frame = { id: 'psychic', name: 'Psychic', tier: 2, tint: '#ff8af5', draw(c, m) {
  still(c, 'psychic', (g) => { ring(g, 109, 21, '#1c0a48'); ring(g, 109, 17, conic(g, 0.6, '#3a1590', '#5a22c0', '#2a0f72', '#5a22c0', '#3a1590')); ring(g, 100, 2.4, '#d9a8ff'); ring(g, 118.500, 1.600, '#8a5bff'); for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU; g.strokeStyle = '#0f053060'; g.lineWidth = 1; g.beginPath(); g.moveTo(...at(a, 101)); g.lineTo(...at(a + 0.05, 118)); g.stroke(); } });
  const n = 9, turn = m.s * 0.22, strand = (q: number, a: number) => 109.500 + 6.200 * sin(a * n + turn * n + q * PI), step = m.small ? 0.07 : 0.035;
  // Pieces in front are drawn last, so the strands really cross over and under.
  for (const front of [false, true]) for (const q of [0, 1]) for (const [width, col] of [[7.400, '#1c0a48'], [4.800, q ? '#ff7ae8' : '#9a7bff'], [1.600, q ? '#ffe0fb' : '#e2d8ff']] as const) {
    if (m.small && width < 2) continue;
    c.strokeStyle = col; c.lineWidth = width; c.lineCap = 'butt'; c.beginPath(); let on = false;
    for (let a = 0; a <= TAU + step; a += step) { const up = cos(a * n + turn * n + q * PI) > 0; if (up !== front) { on = false; continue; } const p = at(a, strand(q, a)); if (on) c.lineTo(...p); else c.moveTo(...at(a - step, strand(q, a - step))), c.lineTo(...p); on = true; } c.stroke();
  }
  for (let i = 0; i < 3; i++) { const dir = i === 1 ? -1 : 1, a = dir * m.s * [0.55, 0.4, 0.31][i] + i * 2.200; for (let q = m.small ? 0 : 5; q >= 0; q--) { const p = at(a - dir * q * 0.055, 118 + 3 * sin(m.s * 1.300 + i * 2)); glow(c, ...p, (13 - q * 1.700) * (0.9 + 0.12 * drift(m.s, 1.700, i)), i === 1 ? '#b48aff' : '#ff6ad8', 0.9 - q * 0.14); if (!q) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(...p, 3.600, 0, TAU); c.fill(); } } }
  const p = special(m, 9, 1.600, 3); if (p >= 0) { c.globalAlpha = (1 - p) ** 1.500; ring(c, 109 + 17 * ease(p), 3 * (1 - p) + 0.6, '#ffb8f8'); ring(c, 109 + 9 * ease(p), 5 * (1 - p), '#a05cff'); c.globalAlpha = 1; }
} };

/* ---------- Silver: a jeweler's ring, bevel, channel and beads ---------- */
const STEEL = ramp('#39434d', '#6d7a87', '#a9b5c0', '#e6edf2', '#ffffff');
const silver: Frame = { id: 'silver', name: 'Silver', tier: 2, tint: '#ffffff', draw(c, m) {
  const l = -PI / 2 - 0.5 + 0.9 * drift(m.s, 0.33, 1), sky = (a: number, off: number) => 0.3 + 0.24 * sin(2 * (a - l) + off) + 0.62 * facing(a, l, 14) + 0.34 * facing(a, l + PI * 0.92, 30) + 0.12 * sin(5 * a + l * 2 + off);
  ring(c, 110, 24, '#2b333b'); lit(c, 113.500, 121, 48, STEEL, (a) => sky(a, 0)); lit(c, 99.500, 104, 48, STEEL, (a) => sky(a + PI, 1)); lit(c, 104, 113.500, 40, ramp('#2f3943', '#5d6975', '#8f9ca8', '#cdd7df'), (a) => 0.2 + 0.6 * (sky(a + PI, 2.400) - 0.2));
  still(c, 'silver', (g) => { ring(g, 104, 1, '#20272e'); ring(g, 113.500, 1, '#f4f8fa'); ring(g, 121, 1, '#20272e'); const n = 60; for (let i = 0; i < n; i++) { if (i % 15 === 0) continue; const p = at((i / n) * TAU - PI / 2, 108.700); g.fillStyle = '#262e36'; g.beginPath(); g.arc(p[0], p[1] + 0.6, 3.300, 0, TAU); g.fill(); g.fillStyle = line(g, p[0] - 2.600, p[1] - 2.600, p[0] + 2.600, p[1] + 2.600, '#ffffff', '#b8c4ce', '#55616d'); g.beginPath(); g.arc(...p, 2.700, 0, TAU); g.fill(); }
    for (let i = 0; i < 4; i++) put(g, ...at(i * PI / 2 - PI / 2, 110.500), i * PI / 2, 1, () => { g.fillStyle = '#232b33'; g.beginPath(); g.moveTo(0, -14.500); g.lineTo(9, 0); g.lineTo(0, 13); g.lineTo(-9, 0); g.fill(); for (const [pts, col] of [[[[0, -12.500], [7.400, 0], [0, 0]], '#cfd9e1'], [[[0, -12.500], [-7.400, 0], [0, 0]], '#ffffff'], [[[0, 11], [7.400, 0], [0, 0]], '#66727e'], [[[0, 11], [-7.400, 0], [0, 0]], '#a3b0bb']] as [Point[], string][]) { g.fillStyle = col; poly(g, pts); g.fill(); } }); });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 - PI / 2, f = facing(a, l, 6); if (f > 0.25) glow(c, ...at(a, 107), 15 * f, '#ffffff', f * 0.85); }
  const p = special(m, 8, 1.500, 5); if (p >= 0) { const a = -PI * 0.9 + ease(p) * PI * 1.500; for (const [r, w] of [[117, 7], [102, 4.500]]) { c.globalAlpha = sin(p * PI); arcs(c, r, w * 0.7, '#ffffff', [[a - 0.16, a + 0.16]]); c.globalAlpha = sin(p * PI) * 0.4; arcs(c, r, w, '#ffffff', [[a - 0.36, a + 0.36]]); } c.globalAlpha = 1; }
} };

/* ---------- Frost: a rim of frosted glass that has grown short crystals ---------- */
const SHARDS = Array.from({ length: 38 }, (_, i) => ({ a: ((i + (rnd(i) - 0.5) * 0.6) / 38) * TAU, h: 10 + 10 * rnd(i + 7), w: 10 + 6 * rnd(i + 3), lean: (rnd(i + 11) - 0.5) * 0.5 }));
const frost: Frame = { id: 'frost', name: 'Frost', tier: 2, tint: '#bfeaff', draw(c, m) {
  still(c, 'frost', (g) => {
    for (const { a, h, w, lean } of SHARDS) put(g, ...at(a, 111), a + PI / 2 + lean, 1, () => { g.globalAlpha = 0.94; g.fillStyle = line(g, 0, 4, 0, -h, '#4ea6e4', '#f2fcff'); g.beginPath(); g.moveTo(-w / 2, 5); g.lineTo(-w * 0.32, -h * 0.55); g.lineTo(0, -h); g.lineTo(0, 5); g.fill(); g.fillStyle = line(g, 0, 4, 0, -h, '#1a5fa8', '#6cbcf0'); g.beginPath(); g.moveTo(w / 2, 5); g.lineTo(w * 0.36, -h * 0.45); g.lineTo(0, -h); g.lineTo(0, 5); g.fill(); g.strokeStyle = '#123f74'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-w / 2, 5); g.lineTo(-w * 0.32, -h * 0.55); g.lineTo(0, -h); g.lineTo(w * 0.36, -h * 0.45); g.lineTo(w / 2, 5); g.stroke(); });
    ring(g, 107, 14.500, '#2a74ae'); ring(g, 107, 13, conic(g, 0.3, '#8ed2f6', '#3f98d8', '#c4ecff', '#4ea6e0', '#a4dcfa', '#3488cc', '#8ed2f6'));
    // Ferns of frost, grown from both rims.
    g.save(); band(g, 101, 113.500); g.clip(); g.lineCap = 'round'; for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU + rnd(i) * 0.1, out = i % 2, r0 = out ? 113.500 : 101, d = out ? -1 : 1, h = 8 + 6 * rnd(i + 2), bend = (rnd(i + 5) - 0.5) * 0.12; g.strokeStyle = '#ffffff'; g.globalAlpha = 0.9; g.lineWidth = 1; g.beginPath(); g.moveTo(...at(a, r0)); g.lineTo(...at(a + bend, r0 + d * h)); for (let q = 1; q < 5; q++) for (const e of [-1, 1]) { const t = q / 5, p = at(a + bend * t, r0 + d * h * t); g.moveTo(...p); g.lineTo(...at(a + bend * t + e * 0.035 * (1.200 - t), r0 + d * (h * t + 3 * (1.100 - t)))); } g.stroke(); } g.restore();
    ring(g, 100.500, 2.200, '#ffffff'); ring(g, 113.800, 1.200, '#eafaff');
  });
  // The light wanders, and only the crystals that face it answer.
  const l = -PI / 2 + 2.200 * drift(m.s, 0.21, 4); for (let i = 0; i < SHARDS.length; i++) { const { a, h, w, lean } = SHARDS[i], f = facing(a + (rnd(i + 20) - 0.5) * 1.400, l, 22); if (f < 0.12) continue; put(c, ...at(a, 111), a + PI / 2 + lean, 1, () => { c.globalAlpha = f; c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-w / 2, 3); c.lineTo(-w * 0.32, -h * 0.55); c.lineTo(0, -h); c.lineTo(0, 3); c.fill(); }); }
  for (const r of [104, 110.500]) { c.globalAlpha = 0.6; arcs(c, r, 1.800, '#ffffff', [[l - 0.5, l + 0.3], [l + 0.42, l + 0.5]]); } c.globalAlpha = 1;
  if (!m.small) for (let i = 0; i < 4; i++) { const p = wrap(m.s / (7 + 2 * i) + rnd(i)), side = i % 2 ? 1 : -1, a0 = -PI / 2 + side * mix(0.25, 2.500, p), fall = 135 + 6 * rnd(i + 2) + 3 * sin(m.s * 0.7 + i), x = cos(a0) * fall, y = sin(a0) * fall; c.globalAlpha = sin(p * PI) ** 0.6; put(c, x, y, m.s * 0.4 * side, 1, () => { c.strokeStyle = '#ffffff'; c.lineWidth = 1.300; c.lineCap = 'round'; const z = 4.500 + 2 * rnd(i + 6); c.beginPath(); for (let q = 0; q < 6; q++) { const b = (q / 6) * TAU; c.moveTo(0, 0); c.lineTo(...at(b, z)); for (const e of [-0.6, 0.6]) { c.moveTo(...at(b, z * 0.55)); const u = at(b, z * 0.55), v = at(b + e, z * 0.35); c.lineTo(u[0] + v[0], u[1] + v[1]); } } c.stroke(); }); c.globalAlpha = 1; }
  const p = special(m, 7, 1.100, 2); if (p >= 0) { const q = SHARDS[floor(rnd(floor(m.s / 7) + 0.5) * SHARDS.length)]; star(c, ...at(q.a, 112 + q.h), 15 * sin(p * PI), '#ffffff', sin(p * PI)); }
} };

/* ---------- Toxic: a glass tube with two liquids that won't mix ---------- */
const toxic: Frame = { id: 'toxic', name: 'Toxic', tier: 2, tint: '#c8ff4a', draw(c, m) {
  const R = 110, slosh = 0.1 * drift(m.s, 1.100, 2), kick = special(m, 10, 2.400, 8), tip = slosh + (kick >= 0 ? 0.32 * sin(kick * TAU * 1.500) * (1 - kick) : 0);
  ring(c, R, 24, '#150a24'); ring(c, R, 19, line(c, 0, -120, 0, 20, '#4a1a86', '#8a35d8', '#5a1fa0'));
  // Acid lies at the bottom and stays level as it slops from side to side.
  const top = (side: number) => 8 + side * tip * 60; c.save(); band(c, R - 9.500, R + 9.500); c.clip();
  c.fillStyle = line(c, 0, 0, 0, 122, '#d4ff4a', '#8fe01f', '#4a9a0c'); c.beginPath(); c.moveTo(-130, 130); for (const side of [-1, 1]) for (let i = 0; i <= 8; i++) { const x = side * (side < 0 ? 122 - i * 3 : 98 + i * 3); c.lineTo(x, top(side) + 2.200 * sin(x * 0.5 + m.s * 2.300)); } c.lineTo(130, 130); c.fill();
  c.fillStyle = '#f2ffb0'; for (const side of [-1, 1]) { c.beginPath(); for (let i = 0; i <= 8; i++) { const x = side * (98 + i * 3); c.lineTo(x, top(side) + 2.200 * sin(x * 0.5 + m.s * 2.300)); } for (let i = 8; i >= 0; i--) { const x = side * (98 + i * 3); c.lineTo(x, top(side) + 3 + 2.200 * sin(x * 0.5 + m.s * 2.300)); } c.fill(); }
  // Bubbles climb the tube through the acid; blobs of it wander in the violet.
  const n = m.small ? 6 : 16; for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, p = wrap(m.s / (3.500 + 3 * rnd(i)) + rnd(i + 4)), a = PI / 2 - side * mix(0.05, 1.520, p), r = R + (rnd(i + 8) - 0.5) * 9 + sin(m.s * 2 + i) * 1.200, z = (1.500 + 2.600 * rnd(i + 2)) * min(1, p * 5, (1 - p) * 9), q = at(a, r); c.fillStyle = '#f4ffc060'; c.strokeStyle = '#f8ffd8'; c.lineWidth = 0.9; c.beginPath(); c.arc(...q, max(0.1, z), 0, TAU); c.fill(); c.stroke(); }
  for (let i = 0; i < (m.small ? 2 : 5); i++) { const p = at(-PI / 2 + 1.250 * drift(m.s, 0.17, i * 3), R + 3 * drift(m.s, 0.5, i)), z = 3 + 2.600 * rnd(i + 5); glow(c, ...p, z * 2.600, '#a8ff2a', 0.5); c.fillStyle = '#c4f83a'; c.beginPath(); c.ellipse(...p, z, z * (0.85 + 0.15 * sin(m.s * 1.700 + i)), i, 0, TAU); c.fill(); }
  c.restore();
  still(c, 'toxic', (g) => { ring(g, R + 9.700, 1.800, '#0e0618'); ring(g, R - 9.700, 1.800, '#0e0618'); g.lineCap = 'round'; for (const [r, w, col, list] of [[R + 6, 3, '#ffffffb8', [[-2.500, -1.750], [-1.640, -1.540]]], [R - 7, 1.600, '#ffffff70', [[-0.7, 0.5], [2.300, 3.100]]], [R + 7, 1.600, '#ffffff66', [[0.4, 1.200]]]] as [number, number, string, [number, number][]][]) arcs(g, r, w, col, list);
    // Steel couplings with a hazard mark.
    for (let i = 0; i < 4; i++) put(g, ...at(PI / 4 + i * PI / 2, R), PI / 4 + i * PI / 2, 1, () => { g.fillStyle = '#12161a'; g.beginPath(); g.roundRect(-14, -9, 28, 18, 3); g.fill(); g.fillStyle = line(g, 0, -8, 0, 8, '#e6edf0', '#8c99a3', '#49545d'); g.beginPath(); g.roundRect(-12.500, -7.500, 25, 15, 2.500); g.fill(); g.fillStyle = '#d8f03a'; g.fillRect(-12.500, -3.200, 25, 6.400); g.fillStyle = '#1c2024'; for (let q = -3; q < 3; q++) { g.beginPath(); g.moveTo(q * 4.600, 3.200); g.lineTo(q * 4.600 + 2.500, 3.200); g.lineTo(q * 4.600 + 4.700, -3.200); g.lineTo(q * 4.600 + 2.200, -3.200); g.fill(); } }); });
} };

/* ---------- Candy: twisted sugar, thick and glossy ---------- */
const candy: Frame = { id: 'candy', name: 'Candy', tier: 2, tint: '#ff8fc8', draw(c, m) {
  still(c, 'candy', (g) => {
    ring(g, 110, 25, '#8c1452'); g.save(); band(g, 98.500, 121.500); g.clip(); ring(g, 110, 24, '#fff6fb'); const n = 16;
    for (let i = 0; i < n; i++) for (const [from, to, col] of [[0, 0.46, '#ff4f9f'], [0.58, 0.68, '#5fd8f0'], [0.78, 0.86, '#ff9fcb']] as const) { g.fillStyle = col; g.beginPath(); for (const [e, back] of [[from, false], [to, true]] as const) for (let q = 0; q <= 8; q++) { const t = back ? 1 - q / 8 : q / 8, bow = sin((t - 0.5) * PI) * 0.17; g.lineTo(...at(((i + e) / n) * TAU + bow, 98 + 24 * t)); } g.fill(); }
    // Round like a rope: dark at both sides, light on top.
    for (const [r, w, al] of [[99.500, 4, 0.5], [101.500, 5, 0.24], [120.500, 4, 0.55], [118.500, 5, 0.26]]) { g.globalAlpha = al; ring(g, r, w, '#8a0f58'); } g.globalAlpha = 0.22; ring(g, 112, 7, '#ffffff'); g.globalAlpha = 0.5; ring(g, 113, 2.600, '#ffffff'); g.restore();
    // A wrapped sweet at the foot.
    put(g, 0, 113, 0, 1, () => { for (const e of [-1, 1]) { g.save(); g.scale(e, 1); g.fillStyle = '#8c1452'; g.beginPath(); g.moveTo(9, 0); g.lineTo(27, -11.500); g.lineTo(24, 0); g.lineTo(27, 11.500); g.fill(); g.fillStyle = line(g, 9, 0, 26, 0, '#e8388a', '#ffb4d8'); g.beginPath(); g.moveTo(10, 0); g.lineTo(25, -9); g.lineTo(22.500, 0); g.lineTo(25, 9); g.fill(); g.strokeStyle = '#ffffffa0'; g.lineWidth = 1; g.beginPath(); g.moveTo(11, 0); g.lineTo(23, -4); g.moveTo(11, 0); g.lineTo(23, 4); g.stroke(); g.restore(); } g.fillStyle = '#8c1452'; g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, 12.300, 0, TAU); g.fill(); for (let i = 0; i < 6; i++) { g.fillStyle = '#3fc8e8'; g.beginPath(); g.moveTo(0, 0); for (let q = 0; q <= 6; q++) g.lineTo(...at((i / 6) * TAU + (q / 6) * 0.9, (q / 6) * 12.300)); for (let q = 6; q >= 0; q--) g.lineTo(...at((i / 6) * TAU + 0.5 + (q / 6) * 0.9, (q / 6) * 12.300)); g.fill(); } g.fillStyle = '#ffffffd0'; g.beginPath(); g.ellipse(-4, -6, 5, 2.600, -0.5, 0, TAU); g.fill(); });
  });
  // Two window reflections slide along the sugar, at their own pace.
  c.lineCap = 'round'; for (const [r, w, len, pace, seed] of [[114.500, 4.600, 0.5, 0.27, 1], [114.500, 4, 0.14, 0.27, 1.300], [104, 2.400, 0.34, 0.19, 6]]) { const a = -PI / 2 + 1.500 * drift(m.s, pace, seed); c.globalAlpha = r > 110 ? 0.92 : 0.6; arcs(c, r, w, '#ffffff', [[a - len, a + len * 0.2]]); } c.globalAlpha = 1;
  const p = special(m, 8, 1.300, 4); if (p >= 0) { const a = -PI + ease(p) * PI * 2; c.globalAlpha = sin(p * PI) * 0.8; arcs(c, 110, 15, '#ffffff', [[a, a + 0.05], [a + 0.12, a + 0.3]]); c.globalAlpha = 1; }
} };

/* ---------- Tide: a crown of curling waves over clear water ---------- */
const crest = (g: C) => { g.beginPath(); g.moveTo(-23, 6); g.bezierCurveTo(-14, 2, -13, -15, 2, -16.500); g.bezierCurveTo(12, -17, 17, -9, 13, -4); g.bezierCurveTo(11, -8.500, 5, -9.500, 3, -4.500); g.bezierCurveTo(1.500, 1, 9, 5, 23, 6); g.closePath(); };
const tide: Frame = { id: 'tide', name: 'Tide', tier: 2, tint: '#6ad2ff', draw(c, m) {
  still(c, 'tide', (g) => { ring(g, 108, 19, '#06386f'); ring(g, 107.500, 16, conic(g, -PI / 2, '#5cc8f4', '#1d86d0', '#0c549e', '#0a4488', '#0c549e', '#1d86d0', '#5cc8f4')); });
  // Light caught in the water: thin nets that shift against each other.
  c.save(); band(c, 100, 115.500); c.clip(); c.lineWidth = 1.500; for (const [col, k, pace] of [['#a8ecff', 13, 0.5], ['#e2fbff', 17, -0.36]] as const) { c.globalAlpha = 0.6; c.strokeStyle = col; c.beginPath(); blob(c, (a) => 107.500 + 5.500 * sin(a * k + m.s * pace * 3) * cos(a * 5 - m.s * pace * 2), m.small ? 90 : 170); c.stroke(); } c.restore(); c.globalAlpha = 1;
  const n = 11; for (let i = 0; i < n; i++) { const lift = drift(m.s, 0.9, i * 1.700), a = ((i + 0.12 * lift) / n) * TAU - PI / 2; put(c, ...at(a, 114.500 + 1.300 * lift), a + PI / 2 + 0.05 * lift, 1, () => { const key = `rare:crest`; baked(c, key, -26, -20, 52, 30, (g) => { g.lineJoin = 'round'; g.strokeStyle = '#06386f'; g.lineWidth = 3; crest(g); g.stroke(); g.fillStyle = line(g, 0, -17, 0, 7, '#8fe6ff', '#2f9fe4', '#1468b4'); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 2.600; g.lineCap = 'round'; g.beginPath(); g.moveTo(-15, -2); g.bezierCurveTo(-11, -12, -5, -15.500, 2, -15.500); g.bezierCurveTo(10, -15.500, 14.500, -10, 12.500, -6); g.stroke(); g.fillStyle = '#ffffff'; for (const [x, y, r] of [[13, -4, 2.200], [9, -7.500, 1.700], [16.500, -8, 1.400]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.strokeStyle = '#d0f6ff'; g.lineWidth = 1.100; g.beginPath(); g.moveTo(-10, 0); g.bezierCurveTo(-6, -9, -2, -11, 3, -11.500); g.stroke(); }); }); if (!m.small && lift > 0.45) { const q = at(a + 0.13, 124 + 6 * lift); c.fillStyle = '#dff8ff'; c.beginPath(); c.arc(...q, 1.800 * (lift - 0.4), 0, TAU); c.fill(); } }
  ring(c, 100, 2.400, '#e2fbff');
  const p = special(m, 9, 2.200, 6); if (p >= 0) for (let i = 0; i < 7; i++) { const q = i - 3, t = min(1, max(0, p * 1.500 - rnd(i + 1) * 0.5)), x = q * (9 + 7 * rnd(i + 8)) * (0.35 + t), y = -116 - sin(t * PI) * (8 + 17 * rnd(i + 3)) + (abs(q) * 4 + 14) * t * t; c.globalAlpha = min(1, (1 - t) * 4); c.fillStyle = '#6ad2ff'; c.strokeStyle = '#f2fdff'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 2 + 1.800 * rnd(i + 6), 0, TAU); c.fill(); c.stroke(); } c.globalAlpha = 1;
} };

/* ---------- Dusk: one evening sky, bent into a ring ---------- */
const dusk: Frame = { id: 'dusk', name: 'Dusk', tier: 2, tint: '#ffb05a', draw(c, m) {
  still(c, 'dusk', (g) => { ring(g, 110, 25, '#1a0f30'); g.save(); band(g, 99.500, 120.500); g.clip(); g.fillStyle = line(g, 0, -121, 0, 121, '#0d1036', '#231a5c', '#5a2a80', '#b8406e', '#f0703f', '#ffc25a'); g.fillRect(-125, -125, 250, 250); g.restore(); });
  c.save(); band(c, 99.500, 120.500); c.clip();
  // The sun rests on the horizon at the foot, breathing slowly.
  glow(c, 0, 108, 46 + 4 * drift(m.s, 0.5), '#ffd87a', 0.6);
  for (let i = 0; i < (m.small ? 3 : 7); i++) { const y = [92, 74, 58, 101, 40, 84, 66][i], x = wrap(m.s / (46 + 13 * rnd(i)) + rnd(i + 3)) * 300 - 150, l = 26 + 26 * rnd(i + 5); c.globalAlpha = 0.5; c.fillStyle = i % 2 ? '#ffb48a' : '#8a3a78'; c.beginPath(); c.ellipse(x, y, l, 2.600, 0, 0, TAU); c.fill(); } c.globalAlpha = 1; c.restore();
  still(c, 'dusk2', (g) => { g.save(); band(g, 99.500, 120.500); g.clip(); g.fillStyle = '#fff2c0'; g.beginPath(); g.arc(0, 109, 9.800, 0, TAU); g.fill(); g.fillStyle = '#3a1440'; g.beginPath(); g.moveTo(-125, 125); for (let x = -84; x <= 84; x += 2) g.lineTo(x, Math.sqrt(Math.max(0, 121 ** 2 - x * x)) - 5 - min(1, (x / 34) ** 2) * (3 + 6 * abs(sin(x * 0.071 + 0.4)) + 2.500 * abs(sin(x * 0.21)))); g.lineTo(125, 125); g.fill(); g.restore();
    ring(g, 99.500, 2.200, '#ffd9a0'); ring(g, 120.800, 1.500, '#ffb87a');
    // The moon and the setting sun are bigger than the ring.
    put(g, ...at(-2.150, 113), 0.5, 1, () => { glow(g, 0, 0, 26, '#fff0c0', 0.5); g.fillStyle = '#fff4d0'; g.strokeStyle = '#17123e'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); g.arc(0, 0, 14, 1.002, -1.002); g.arc(6.500, 0, 11.900, -1.480, 1.480, true); g.closePath(); g.stroke(); g.fill(); });
    for (let i = 0; i < 9; i++) put(g, 0, 114, PI + (i / 8) * PI, 1, () => { g.fillStyle = i % 2 ? '#ffb43a' : '#ffd86a'; g.beginPath(); g.moveTo(16, -3); g.lineTo(i % 2 ? 23 : 27, 0); g.lineTo(16, 3); g.fill(); });
    g.fillStyle = '#7a2a3a'; g.beginPath(); g.arc(0, 114, 16.500, 0, TAU); g.fill(); g.fillStyle = line(g, 0, 98, 0, 129, '#fffbd8', '#ffd45a', '#ff8a3a'); g.beginPath(); g.arc(0, 114, 14.800, 0, TAU); g.fill(); g.fillStyle = '#f0603a'; for (const [y, w] of [[117, 14.200], [121, 12.600], [125, 9.300]]) g.fillRect(-w, y, w * 2, 1.400);
    });
  // Evening clouds sail slowly across the edge.
  for (const [i, x, y, z] of [[0, -112, 40, 1], [1, 112, 58, 1.150], [2, 118, -6, 0.75]]) put(c, x + 5 * drift(m.s, 0.23, i * 2), y, 0, z, () => baked(c, 'rare:duskcloud', -30, -20, 60, 34, (g) => { const shape = () => { g.beginPath(); g.moveTo(-24, 8); g.bezierCurveTo(-31, 7, -28, -3, -19, -2); g.bezierCurveTo(-17, -12, -3, -15, 2, -7); g.bezierCurveTo(8, -13, 18, -8, 17, -1); g.bezierCurveTo(27, -2, 29, 8, 21, 8); g.closePath(); }; g.lineJoin = 'round'; shape(); g.strokeStyle = '#3a1448'; g.lineWidth = 3; g.stroke(); g.fillStyle = line(g, 0, -14, 0, 9, '#ffc8a0', '#f0788a', '#9a3f86'); g.fill(); g.strokeStyle = '#ffe8c8'; g.lineWidth = 1.500; g.lineCap = 'round'; g.beginPath(); g.moveTo(-18, -3); g.bezierCurveTo(-15, -11, -3, -13, 1, -6); g.stroke(); }));
  for (let i = 0; i < (m.small ? 7 : 17); i++) { const a = -PI / 2 + (i % 2 ? 1 : -1) * 1.350 * rnd(i + 2) ** 0.8; if (abs(a + 2.150) < 0.24) continue; const f = 0.45 + 0.55 * glint(m.s, 5 + 4 * rnd(i), i); star(c, ...at(a, 102.500 + 15 * rnd(i + 9)), (1.900 + 2.600 * rnd(i + 5)) * (0.75 + 0.5 * f), i % 4 ? '#ffffff' : '#ffd9a0', f); }
  if (!m.small) for (let i = 0; i < 6; i++) { const p = wrap(m.s / (8 + 4 * rnd(i)) + rnd(i)), a = PI / 2 + (i % 2 ? -1 : 1) * mix(0.3, 1.700, p); glow(c, ...at(a, 110 + 6 * drift(m.s, 0.8, i)), 4.500, '#ffd88a', sin(p * PI) * 0.9); }
  // A few birds fly home across the sun.
  const p = special(m, 11, 4, 1); if (p >= 0) for (let i = 0; i < 4; i++) { const x = mix(-46, 46, p) - i * 7, y = 103 + (i % 2) * 5 - 5 * p, f = sin(m.s * 7 + i) * 2; c.strokeStyle = '#2a0f36'; c.lineWidth = 1.600; c.globalAlpha = min(1, sin(p * PI) * 3); c.beginPath(); c.moveTo(x - 4.500, y - 1.500 - f); c.quadraticCurveTo(x - 1.500, y - 2, x, y); c.quadraticCurveTo(x + 1.500, y - 2, x + 4.500, y - 1.500 - f); c.stroke(); } c.globalAlpha = 1;
} };

/* ---------- Jade: a carved disc in gold clasps ---------- */
const scroll = (g: C, flip: number) => { g.save(); g.scale(flip, 1); g.beginPath(); g.moveTo(-13, 5); g.bezierCurveTo(-8, 6.500, -3, 5, -2.500, 0); g.bezierCurveTo(-2, -5.500, 6, -6.500, 7, -1.500); g.bezierCurveTo(7.500, 2.500, 2.600, 3, 2.600, 0.4); g.moveTo(0, 5.500); g.bezierCurveTo(5, 6.500, 10, 5, 13, 5); g.moveTo(-10, -4.500); g.quadraticCurveTo(-7, -6.500, -5, -4); g.restore(); };
const CARVED = Array.from({ length: 20 }, (_, i) => ((i + 0.5) / 20) * TAU);
const jade: Frame = { id: 'jade', name: 'Jade', tier: 2, tint: '#8affc8', draw(c, m) {
  still(c, 'jade', (g) => {
    ring(g, 110, 24, '#04301f'); ring(g, 110, 21, conic(g, 0.8, '#3aa878', '#1f8a5c', '#5cc494', '#2a9a68', '#177a4e', '#48b486', '#3aa878')); g.save(); band(g, 99.500, 120.500); g.clip();
    for (let i = 0; i < 30; i++) { const a = rnd(i) * TAU; g.globalAlpha = 0.16; g.fillStyle = i % 3 ? '#c8ffe4' : '#0a5436'; g.beginPath(); g.ellipse(...at(a, 100 + 20 * rnd(i + 3)), 7 + 14 * rnd(i + 5), 2 + 3 * rnd(i + 6), a + 1.200 + rnd(i + 8), 0, TAU); g.fill(); } g.globalAlpha = 1; g.restore();
    g.lineCap = 'round'; CARVED.forEach((a, i) => { for (const [dx, dy, col, w] of [[0.7, 0.9, '#b8f4d4', 2], [0, 0, '#0a4a30', 2.200]] as const) { const p = at(a, 110); put(g, p[0] + dx, p[1] + dy, a + PI / 2, 1, () => { g.strokeStyle = col; g.lineWidth = w; scroll(g, i % 2 ? 1 : -1); g.stroke(); }); } });
    for (const [r, w] of [[99.500, 4], [120.800, 3.200]]) { ring(g, r, w, '#5c3c06'); ring(g, r, w - 1.400, conic(g, -2.200, '#fff0b8', '#c8901c', '#f8d468', '#8f6008', '#ffe08a', '#b87c10', '#fff0b8')); }
    for (let i = 0; i < 4; i++) put(g, ...at(i * PI / 2, 110), i * PI / 2, 1, () => { g.fillStyle = '#4a2f04'; g.beginPath(); g.roundRect(-14.500, -8.500, 29, 17, 5); g.fill(); g.fillStyle = line(g, -12, -8, 12, 8, '#fff2bc', '#e0a82c', '#9a680c', '#f0c450'); g.beginPath(); g.roundRect(-13, -7, 26, 14, 4); g.fill(); g.strokeStyle = '#6a4406'; g.lineWidth = 1.100; g.beginPath(); g.roundRect(-10, -4.500, 20, 9, 2.500); g.stroke(); g.fillStyle = '#0a4a30'; g.beginPath(); g.arc(0, 0, 3.800, 0, TAU); g.fill(); g.fillStyle = '#5ce0a4'; g.beginPath(); g.arc(-0.5, -0.5, 2.700, 0, TAU); g.fill(); g.fillStyle = '#e8fff4'; g.beginPath(); g.arc(-1.300, -1.300, 0.9, 0, TAU); g.fill(); });
  });
  // The carving is lit from inside, scroll after scroll, like breath going round.
  const run = special(m, 10, 3.200, 7); c.lineCap = 'round'; c.strokeStyle = '#d8ffe8'; CARVED.forEach((a, i) => { const idle = 0.42 * max(0, drift(m.s, 0.45, i * 0.9)), wave = run >= 0 ? max(0, 1 - abs(wrap(a / TAU - run * 1.150 + 0.5) - 0.5) * 7) : 0, f = min(1, idle + wave); if (f < 0.06) return; const p = at(a, 110); if (!m.small) glow(c, ...p, 15, '#5affb4', f * 0.6); put(c, ...p, a + PI / 2, 1, () => { c.globalAlpha = f; c.lineWidth = 1.700; scroll(c, i % 2 ? 1 : -1); c.stroke(); }); c.globalAlpha = 1; });
  const l = -PI / 2 + 1.100 * drift(m.s, 0.24, 9); for (const r of [99.500, 120.800]) { c.globalAlpha = 0.85; arcs(c, r, 1.500, '#fffbe6', [[l - 0.22, l + 0.22]]); } c.globalAlpha = 1;
} };

/* ---------- Garnet: eighteen cut stones, each with its own sparkle ---------- */
const STONES = 18, RED = ramp('#2a020a', '#6a0618', '#b80c2e', '#f0405c', '#ffc0c8', '#ffffff');
/** The facets of one stone: corners, and which way each faces. */
const CUT = (() => { const out: { pts: Point[]; way: number; tilt: number }[] = [], n = 8, X = 16.500, Y = 10.500; const rim = (i: number, k: number): Point => { const a = ((i + 0.5) / n) * TAU; return [cos(a) * X * k, sin(a) * Y * k]; }, star8 = (i: number, k: number): Point => { const a = (i / n) * TAU; return [cos(a) * X * k, sin(a) * Y * k]; }; for (let i = 0; i < n; i++) { const a = ((i + 1) / n) * TAU; out.push({ pts: [rim(i, 1), rim(i + 1, 1), star8(i + 1, 0.72)], way: a, tilt: 0.95 }, { pts: [rim(i, 1), star8(i, 0.72), rim(i, 0.5), star8(i + 1, 0.72)], way: ((i + 0.5) / n) * TAU, tilt: 0.65 }, { pts: [rim(i, 0.5), rim(i + 1, 0.5), star8(i + 1, 0.72)], way: a, tilt: 0.4 }); } return out; })();
const garnet: Frame = { id: 'garnet', name: 'Garnet', tier: 2, tint: '#ff5a78', draw(c, m) {
  still(c, 'garnet', (g) => { ring(g, 110, 25, '#2c1206'); ring(g, 110, 22, conic(g, -2, '#e8b868', '#8a5420', '#c88c40', '#5c340e', '#d8a050', '#7a4818', '#e8b868')); ring(g, 110, 16, '#2a0a06'); for (let i = 0; i < STONES; i++) for (const r of [100.500, 119.500]) { const p = at(((i + 0.5) / STONES) * TAU - PI / 2, r); g.fillStyle = '#3a1c06'; g.beginPath(); g.arc(p[0], p[1] + 0.5, 3.900, 0, TAU); g.fill(); g.fillStyle = line(g, p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3, '#fff0c4', '#d49a44', '#6a3e10'); g.beginPath(); g.arc(...p, 3.200, 0, TAU); g.fill(); } });
  const lx = 0.9 * drift(m.s, 0.31, 2), ly = -0.55 + 0.6 * drift(m.s, 0.23, 5), hot = special(m, 7, 1.800, 9);
  // Each stone sits a little crooked, so no two answer the light together.
  for (let i = 0; i < STONES; i++) { const a = (i / STONES) * TAU - PI / 2, turn = a + PI / 2, tx = (rnd(i + 3) - 0.5) * 0.8, ty = (rnd(i + 8) - 0.5) * 0.8, flash = hot >= 0 ? max(0, 1 - abs(wrap(i / STONES - hot * 1.100 + 0.5) - 0.5) * 9) : 0; put(c, ...at(a, 110), turn, 1, () => { c.fillStyle = '#12020a'; c.beginPath(); c.ellipse(0, 0, 17.600, 11.600, 0, 0, TAU); c.fill(); for (const f of CUT) { const w = f.way + turn, d = (cos(w) * (lx + tx) + sin(w) * (ly + ty)) * f.tilt, spark = max(0, sin(d * 9 + i * 1.700 + f.way * 2)) ** 3; c.fillStyle = shade(RED, 0.27 + 0.42 * d + 0.34 * spark + 0.3 * flash); poly(c, f.pts); c.fill(); } c.fillStyle = shade(RED, 0.4 + 0.24 * sin(i * 2.300 + lx * 5) + 0.35 * flash); c.beginPath(); for (let q = 0; q < 8; q++) { const b = ((q + 0.5) / 8) * TAU; c.lineTo(cos(b) * 8.250, sin(b) * 5.250); } c.fill(); c.fillStyle = '#ffffffb0'; c.beginPath(); c.moveTo(-6.500, -1.500); c.lineTo(-3, -4.300); c.lineTo(1.600, -4); c.lineTo(-4.600, 0.4); c.fill(); }); if (flash > 0.6) star(c, ...at(a, 110), 13 * flash, '#ffffff', flash); }
} };

/* ---------- Bronze: a struck medal ---------- */

const bronze: Frame = { id: 'bronze', name: 'Bronze', tier: 2, tint: '#f0b878', draw(c, m) {
  const edge = (a: number) => 119.500 + 3.300 * abs(cos(a * 14)) ** 0.7;
  still(c, 'bronze', (g) => {
    g.fillStyle = '#2c1404'; g.beginPath(); blob(g, (a) => edge(a) + 1.500, 420); g.arc(0, 0, 98, 0, TAU, true); g.fill(); g.fillStyle = conic(g, -2.200, '#e8b070', '#9a6028', '#6a3c14', '#a86c30', '#d89c58', '#7a4a1e', '#5c3410', '#b87a3c', '#e8b070'); g.beginPath(); blob(g, edge, 420); g.arc(0, 0, 99, 0, TAU, true); g.fill();
    // Brushed: hundreds of hair lines along the ring.
    g.save(); band(g, 102, 117); g.clip(); ring(g, 109.500, 15, '#8a5626'); for (let i = 0; i < 420; i++) { const a = rnd(i) * TAU, r = 102 + 15 * rnd(i + 500); g.globalAlpha = 0.16 + 0.2 * rnd(i + 9); arcs(g, r, 0.5 + 0.5 * rnd(i + 3), i % 2 ? '#ffdca8' : '#401f06', [[a, a + 0.15 + 0.5 * rnd(i + 7)]]); } g.globalAlpha = 1; g.restore();
    ring(g, 101.600, 1.200, '#3c1f0a'); ring(g, 102.700, 0.9, '#ffe0b0'); ring(g, 117.200, 1.200, '#3c1f0a'); ring(g, 116.100, 0.9, '#ffe0b0');
    // A laurel, pressed in from the foot up both sides.
    for (const e of [-1, 1]) for (let i = 0; i < 11; i++) { const a = PI / 2 + e * (0.26 + i * 0.225); for (const d of [-1, 1]) put(g, ...at(a, 109.500 + d * 2.600), a - e * PI / 2 + d * e * 0.5, 1, () => { for (const [o, col] of [[0.8, '#ffe4b8'], [0, '#4a2608']] as const) { g.fillStyle = col; g.beginPath(); g.moveTo(-1, o); g.quadraticCurveTo(5, -5 + o, 12, o); g.quadraticCurveTo(5, 5 + o, -1, o); g.fill(); } g.strokeStyle = '#b87a3c'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(1, 0); g.lineTo(9, 0); g.stroke(); }); }
    put(g, 0, 109.500, 0, 1, () => { g.fillStyle = '#3c1f0a'; g.beginPath(); g.arc(0, 0, 9.500, 0, TAU); g.fill(); g.fillStyle = line(g, -7, -7, 7, 7, '#ffe4b8', '#c08040', '#6a3c14'); g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fill(); g.fillStyle = '#4a2608'; g.beginPath(); for (let q = 0; q < 10; q++) g.lineTo(...at(-PI / 2 + (q / 10) * TAU, q % 2 ? 2.300 : 5.600)); g.fill(); });
  });
  // Brushed metal shows a light as two broad fans opposite each other.
  const l = -PI / 2 + 1.300 * drift(m.s, 0.27, 3); c.globalCompositeOperation = 'lighter'; const g = c.createConicGradient(l - PI / 2, 0, 0); for (const [q, al] of [[0, 0], [0.14, 0.04], [0.25, 0.62], [0.36, 0.04], [0.5, 0], [0.64, 0.02], [0.75, 0.34], [0.86, 0.02], [1, 0]]) g.addColorStop(q, `rgba(255,196,120,${al})`); c.fillStyle = g; band(c, 102.500, 116.500); c.fill(); c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 0.9; arcs(c, 119, 1.600, '#fff4dc', [[l - 0.3, l + 0.3], [l + PI - 0.14, l + PI + 0.14]]); c.globalAlpha = 1;
  const p = special(m, 9, 1.700, 2); if (p >= 0) for (const e of [-1, 1]) { const a = PI / 2 + e * ease(p) * PI; c.globalAlpha = sin(p * PI) * 0.9; glow(c, ...at(a, 109.500), 20, '#ffe0a8'); c.globalAlpha = 1; }
} };

export const RARE_FRAMES: Frame[] = [psychic, silver, frost, toxic, candy, tide, dusk, jade, garnet, bronze];
