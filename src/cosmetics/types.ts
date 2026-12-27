/** A Pokédex for each Pokémon type that had none: Bug, Ground, Fighting, Normal and Dark. Colors, materials and weather only. */
import { TAU, at, baked, clamp, drift, ease, glint, glow, line, middle, mix, outline, poly, put, rnd, round, special, spot, wrap, type C, type Case, type Point, type Skin } from './kit';
const { sin, PI, max, min } = Math;
type Paint = string | CanvasGradient;
const pen = (g: C, col: Paint, w: number, path: () => void) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); path(); g.stroke(); };
const fill = (g: C, col: Paint, path: () => void) => { g.fillStyle = col; g.beginPath(); path(); g.fill(); };
const rim = (g: C, k: Case, d: number, w: number, col: Paint) => { g.lineJoin = 'round'; g.strokeStyle = col; g.lineWidth = w * k.s; g.beginPath(); outline(g, k, d * k.s); g.stroke(); };
const surface = (c: C, k: Case, name: string, draw: (g: C) => void) => baked(c, `${name}-face${k.p}${k.shut}${k.low | 0}`, 0, 0, k.w, k.h, draw);
const edge = (c: C, k: Case, name: string, draw: (g: C) => void) => baked(c, `${name}-edge${k.p}${k.shut}${k.low | 0}`, -14 * k.s, -30 * k.s, k.w + 28 * k.s, k.h + 44 * k.s, draw);
/** On a computer the logo is right above the shut case, so nothing stands tall there. */
const tall = (k: Case) => k.shut && k.p === 'body' && k.s < 1.3;
const heroX = (k: Case) => (k.shut ? k.w * 0.39 : middle(k));

/* ---------- Bug: honeycomb ---------- */
const cells = (k: Case) => { const r = 13 * k.s, out: [number, number, number][] = []; for (let y = -1; y * r * 1.5 < k.h + r; y++) for (let x = -1; x * r * 1.732 < k.w + r; x++) out.push([(x + (y & 1) / 2) * r * 1.732, y * r * 1.5 + r * 0.4, r]); return out; };
const hex = (x: number, y: number, r: number): Point[] => Array.from({ length: 6 }, (_, i) => { const [a, b] = at((i / 6) * TAU + PI / 6, r); return [x + a, y + b]; });
const hiveFace: Skin['face'] = (c, k, m) => {
  const { w, h, low, s: z } = k; surface(c, k, 'hive', (g) => {
    g.fillStyle = '#5a3208'; g.fillRect(0, 0, w, h);
    cells(k).forEach(([x, y, r], i) => { const full = rnd(i) > 0.28; poly(g, hex(x, y, r * 0.92)); g.fillStyle = full ? line(g, x - r, y - r, x + r, y + r, '#ffe07a', '#f7a81e', '#c26a08') : line(g, x, y - r, x, y + r, '#3a1c04', '#8a4c0c'); g.fill(); pen(g, '#ffe9a8', 1.1 * z, () => { const p = hex(x, y, r * 0.88); g.moveTo(...p[2]); g.lineTo(...p[3]); g.lineTo(...p[4]); }); if (full) fill(g, '#ffffff90', () => g.ellipse(x - r * 0.34, y - r * 0.36, r * 0.24, r * 0.13, -0.7, 0, TAU)); });
    g.fillStyle = line(g, 0, 0, 0, low, '#fff2b020', '#fff2b000', '#4a240050'); g.fillRect(0, 0, w, low);
  });
  if (k.p === 'in') return; const { s } = m, p = special(m, 10, 3, 2);
  // Light moves through the full cells; now and then it runs across all of them.
  cells(k).forEach(([x, y, r], i) => { if (y > low + r || rnd(i) <= 0.28) return; const e = max(0.75 * glint(s, 5 + 3 * rnd(i + 4), i), p < 0 ? 0 : max(0, 1 - Math.abs(p * 1.5 - 0.2 - x / w) * 5)); if (e > 0.05) { glow(c, x, y, r * 1.5, '#fff0a0', e * 0.85); } });
};
const drip = (c: C, x: number, y: number, l: number, r: number) => { for (const [d, col] of [[1.6, '#7a3e06'], [0, '#f9ae24']] as const) fill(c, col, () => { c.moveTo(x - r * 1.7 - d, y); c.quadraticCurveTo(x - r * 0.7 - d, y + 2, x - r * 0.8 - d, y + l * 0.6); c.arc(x, y + l, r + d, PI * 0.9, PI * 0.1, true); c.quadraticCurveTo(x + r * 0.7 + d, y + 2, x + r * 1.7 + d, y); c.closePath(); }); pen(c, '#fff6cc', r * 0.4, () => { c.moveTo(x - r * 0.35, y + l * 0.45); c.lineTo(x - r * 0.4, y + l); }); };
const hiveTrim: Skin['trim'] = (c, k, m) => {
  const { s: z, w } = k, { s } = m, p = special(m, 10, 3, 2);
  edge(c, k, 'hive', (g) => { for (const [grow, col] of [[2, '#5a2e06'], [0, '#e8940f']] as const) round(k, 0, 9.5 * z, (x, y, a, i) => { const r = (5.4 + 1.2 * rnd(i) + (tall(k) && y < 4 * z ? 6 * sin(x / (17 * z)) ** 2 : 0)) * z + grow * z; g.save(); g.translate(x, y); g.rotate(a); poly(g, hex(0, 0, r)); g.fillStyle = col; g.fill(); g.restore(); }); round(k, 0.6 * z, 9.5 * z, (x, y, a, i) => { g.save(); g.translate(x, y); g.rotate(a); poly(g, hex(0, 0, 3.6 * z)); g.fillStyle = i % 4 ? '#ffd45a' : '#7a3e06'; g.fill(); g.restore(); }); });
  if (k.p !== 'body') return;
  // Honey runs off the top edge into the strip, each drop at its own pace.
  for (const [i, f] of (k.shut ? [0.3, 0.38, 0.45] : [0.34, 0.42, 0.5, 0.57]).entries()) { const u = wrap(s / (7 + 2 * rnd(i)) + rnd(i + 3)), swell = p < 0 ? 0 : 7 * sin(p * PI); drip(c, w * f, 4 * z, (9 + 9 * rnd(i + 1) + 5 * sin(u * TAU) + swell) * z, (3.4 + 1.6 * rnd(i + 6)) * z); }
};

/* ---------- Ground: dunes and wind ---------- */
const dune = (k: Case, i: number) => (x: number) => k.low * (0.42 + i * 0.2) + k.low * 0.1 * sin((x / k.w) * (5 + i * 1.7) + i * 2.1) + k.low * 0.04 * sin((x / k.w) * 13 + i);
const sandFace: Skin['face'] = (c, k, m) => {
  const { w, h, low, s: z } = k, { s } = m, p = special(m, 11, 3.4, 4), gust = p < 0 ? 0 : sin(p * PI);
  surface(c, k, 'sand', (g) => {
    g.fillStyle = line(g, 0, 0, 0, low, '#e8763a', '#ffb45a', '#ffe0a0'); g.fillRect(0, 0, w, h);
    fill(g, '#fff4d0', () => g.arc(heroX(k), low * 0.42, low * 0.24, 0, TAU));
    for (let i = 0; i < 3; i++) { const f = dune(k, i); fill(g, line(g, 0, low * 0.4, w, low * 1.2, ['#d88a48', '#c8743a', '#a85a2c'][i], ['#b8662e', '#9c4e24', '#7e3c1c'][i]), () => { g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, f(x)); g.lineTo(w, h); }); pen(g, '#ffe2a8c0', 1.4 * z, () => { for (let x = 0; x <= w; x += 4) g.lineTo(x, f(x) + 0.6 * z); }); for (let j = 1; j < 5; j++) pen(g, '#ffd89030', z, () => { for (let x = 0; x <= w; x += 6) g.lineTo(x, f(x) + (j * 5 + 2 * sin(x / (26 * z) + j)) * z); }); }
    // Under the sand: layers of earth, with stones in them.
    const T = low * 1.15, H = max(1, h - T); for (let i = 0; i < 9; i++) fill(g, ['#8a4a24', '#74391b', '#99582c', '#6a3218', '#84431f'][i % 5], () => { const f = (x: number, q: number) => T + (H * q) / 9 + 6 * z * sin(x / (60 * z) + q * 2) + 3 * z * sin(x / (23 * z) + q); for (let x = 0; x <= w; x += 6) g.lineTo(x, f(x, i)); for (let x = w; x >= -6; x -= 6) g.lineTo(x, f(x, i + 1) + 1); });
    for (let i = 0; i < 40; i++) fill(g, i % 2 ? '#d8965a70' : '#4a200e80', () => g.ellipse(rnd(i) * w, T + rnd(i + 50) * H, (2 + 4 * rnd(i + 9)) * z, (1.4 + 2 * rnd(i + 8)) * z, rnd(i) * 3, 0, TAU));
  });
  if (k.p === 'in') return; glow(c, heroX(k), low * 0.42, low * (0.62 + 0.05 * drift(s, 0.6, 1)), '#fff0b0', 0.6);
  for (let i = 0; i < 16 + 26 * gust; i++) { const u = wrap(s * (0.05 + 0.06 * rnd(i)) + p * (p < 0 ? 0 : 0.9) + rnd(i + 4)), x = mix(-50 * z, w + 50 * z, u), y = low * (0.2 + 0.75 * rnd(i + 8)) + 4 * z * sin(u * 9 + i), l = (14 + 26 * rnd(i + 2)) * z * (1 + gust); c.globalAlpha = (0.3 + 0.4 * rnd(i)) * sin(u * PI); pen(c, '#fff0c8', (0.8 + rnd(i + 3)) * z, () => { c.moveTo(x - l, y + 2 * z); c.quadraticCurveTo(x - l / 2, y - 2 * z, x, y); }); } c.globalAlpha = 1;
};
const sandTrim: Skin['trim'] = (c, k, m) => {
  const { s: z } = k, { s } = m;
  edge(c, k, 'sand', (g) => { rim(g, k, 0, 13, '#4a2210'); round(k, 0, 23 * z, (x, y, a, i) => put(g, x, y, a + PI / 2, z, () => { const t = tall(k) && y < 4 ? 9 * rnd(i + 3) : 0, l = 9.4 + 1.6 * rnd(i); fill(g, line(g, 0, -6 - t, 0, 6, '#ffd89a', '#d8925a', '#a05c30'), () => g.roundRect(-l, -5.2 - t, l * 2, 10.4 + t, 2.6)); pen(g, '#fff0c8', 1.1, () => { g.moveTo(-l + 2.5, -3.8 - t); g.lineTo(l - 3, -3.8 - t); }); if (i % 3 === 0) pen(g, '#7a4020', 1, () => { g.moveTo(-2, -4); g.lineTo(1, -1); g.lineTo(-1, 2); g.lineTo(2, 5); }); })); });
  if (k.p !== 'body') return; for (let i = 0; i < 9; i++) { const u = wrap(s * 0.22 + rnd(i)); spot(k, rnd(i + 5) * 0.25, 0, (x, y) => fill(c, `rgba(255,226,170,${0.8 * (1 - u)})`, () => c.arc(x + 14 * z * u, y + 16 * z * u * u, 1.5 * z, 0, TAU))); }
};

/* ---------- Fighting: the dojo ---------- */
const dojoFace: Skin['face'] = (c, k, m) => {
  const { w, h, low, s: z } = k; surface(c, k, 'dojo', (g) => {
    const H = 27 * z; for (let y = 0, n = 0; y < h; y += H, n++) { g.fillStyle = line(g, 0, y, 0, y + H, '#d83a2c', '#b02320', '#86161a'); g.fillRect(0, y, w, H); for (let i = 0; i < 6; i++) { const Y = y + H * (0.14 + 0.15 * i), q = rnd(n * 9 + i); pen(g, i % 2 ? '#6e0e1450' : '#ff8a6440', 1.1 * z, () => { g.moveTo(0, Y); g.bezierCurveTo(w * 0.3, Y + 5 * z * (q - 0.5), w * 0.6, Y - 5 * z * (q - 0.4), w, Y + 2 * z); }); } g.fillStyle = '#4a080e'; g.fillRect(0, y + H - 2 * z, w, 2 * z); g.fillStyle = '#ff9a7a70'; g.fillRect(0, y, w, 1.2 * z); const x = w * (0.2 + 0.6 * rnd(n + 3)); g.fillStyle = '#4a080e'; g.fillRect(x, y, 2 * z, H); for (const q of [-7, 9]) fill(g, '#f0b84a', () => g.arc(x + q * z, y + H / 2, 1.8 * z, 0, TAU)); }
    g.fillStyle = line(g, 0, 0, 0, low, '#ffffff18', '#ffffff00', '#2a000640'); g.fillRect(0, 0, w, low);
  });
  if (k.p === 'in') return; const p = special(m, 9, 2.4, 6), X = heroX(k), Y = low * 0.5;
  // A strike: rings run out from the knot.
  if (p >= 0) for (let i = 0; i < 3; i++) { const q = clamp(p * 1.5 - i * 0.16); if (q <= 0 || q >= 1) continue; c.globalAlpha = (1 - q) * 0.9; pen(c, i % 2 ? '#ffd86a' : '#fff4e0', (5 - 4 * q) * z, () => c.ellipse(X, Y, (14 + 150 * ease(q)) * z, (12 + 70 * ease(q)) * z, 0, 0, TAU)); c.globalAlpha = 1; }
  glow(c, X, Y, 46 * z, '#ffb04a', 0.3 + 0.08 * drift(m.s, 0.9, 1));
};
const dojoTrim: Skin['trim'] = (c, k, m) => {
  const { s: z, low } = k, { s } = m, p = special(m, 9, 2.4, 6), hit = p < 0 ? 0 : sin(min(1, p * 2.2) * PI);
  // Thick twisted rope all the way round.
  edge(c, k, 'dojo', (g) => { rim(g, k, 0, 13.5, '#5a3214'); rim(g, k, 0, 10.5, '#e2bd7c'); round(k, 0, 8 * z, (x, y, a) => put(g, x, y, a + PI / 2, z, () => { pen(g, '#8a5a28', 1.7, () => { g.moveTo(-4, 5); g.quadraticCurveTo(1, 1, 3.5, -5); }); pen(g, '#fff2cc', 1.2, () => { g.moveTo(-1.6, 3.6); g.quadraticCurveTo(2.6, 0, 4.8, -4); }); })); for (const u of k.p === 'body' ? [0.13, 0.37, 0.62, 0.88] : [0.12, 0.38, 0.63, 0.87]) spot(k, u, 0, (x, y, a) => put(g, x, y, a + PI / 2, z, () => { fill(g, '#5a1014', () => g.roundRect(-7.5, -8.5, 15, 17, 3)); fill(g, '#d8362a', () => g.roundRect(-6, -7, 12, 14, 2)); pen(g, '#ffd86a', 1.3, () => { g.moveTo(-3, -6); g.lineTo(-3, 6); g.moveTo(3, -6); g.lineTo(3, 6); }); })); });
  if (k.p !== 'body') return; const u = low / 56;
  // A black belt, tied.
  put(c, heroX(k), low * 0.42, 0, u * (1 + 0.1 * hit), () => { for (const q of [-1, 1]) put(c, q * 3, 4, -q * (0.62 + 0.05 * drift(s, 0.9, q) + 0.25 * hit), 1, () => baked(c, 'dojo-tail', -8, -2, 16, 34, (g) => { fill(g, '#ffd86a', () => g.roundRect(-6.5, 0, 13, 29, 2)); fill(g, line(g, -6, 0, 6, 0, '#3a3a48', '#15151d'), () => g.roundRect(-5.2, 0, 10.4, 27.6, 1.5)); g.fillStyle = '#ffd86a'; g.fillRect(-5.2, 20, 10.4, 1.8); g.fillRect(-5.2, 23.4, 10.4, 1.8); })); baked(c, 'dojo-knot', -40, -12, 80, 26, (g) => { for (const q of [-1, 1]) { fill(g, '#ffd86a', () => { g.moveTo(0, -5); g.lineTo(q * 36, -8); g.lineTo(q * 36, 6); g.lineTo(0, 7); }); fill(g, line(g, 0, -7, 0, 6, '#3e3e4e', '#14141b'), () => { g.moveTo(0, -4); g.lineTo(q * 36, -6.6); g.lineTo(q * 36, 4.6); g.lineTo(0, 6); }); } fill(g, '#ffd86a', () => g.roundRect(-10, -9.5, 20, 20, 6)); fill(g, line(g, -8, -8, 8, 9, '#565668', '#1c1c26', '#0e0e14'), () => g.roundRect(-8.6, -8, 17.2, 17, 5)); pen(g, '#8a8aa0', 1.4, () => { g.moveTo(-5, -4); g.quadraticCurveTo(0, -7, 5, -4); }); }); });
  if (hit > 0) glow(c, heroX(k), low * 0.42, 40 * u, '#fff0c0', hit * 0.6);
};

/* ---------- Normal: a patchwork quilt ---------- */
const CLOTH: [string, string][] = [['#fff0cc', '#d8863c'], ['#c47a3e', '#ffe6b8'], ['#f4c47c', '#b05c28'], ['#94562c', '#ffd49a'], ['#f6b49c', '#c4523c'], ['#b8d0a0', '#5e8450']];
const quiltFace: Skin['face'] = (c, k) => surface(c, k, 'quilt', (g) => {
  const { w, h, low, s: z } = k, q = 31 * z; for (let y = 0, r = 0; y < h; y += q, r++) for (let x = 0, n = 0; x < w; x += q, n++) {
    const i = (n * 5 + r * 3 + ((n * r) % 2)) % 6, [a, b] = CLOTH[i], kind = (n + r * 2) % 4; g.save(); g.beginPath(); g.rect(x, y, q, q); g.clip(); g.fillStyle = a; g.fillRect(x, y, q, q); g.globalAlpha = 0.6;
    if (kind === 0) for (let j = 0; j < 9; j++) fill(g, b, () => g.arc(x + ((j % 3) + 0.5) * (q / 3), y + (Math.floor(j / 3) + 0.5) * (q / 3), 2.1 * z, 0, TAU)); else if (kind === 1) for (let j = -4; j < 5; j++) pen(g, b, 2.4 * z, () => { g.moveTo(x + (j * q) / 4, y); g.lineTo(x + (j * q) / 4 + q, y + q); }); else if (kind === 2) { g.fillStyle = b; g.globalAlpha = 0.34; for (let j = 0; j < 3; j++) { g.fillRect(x + (j * q) / 3, y, q / 6, q); g.fillRect(x, y + (j * q) / 3, q, q / 6); } }
    g.globalAlpha = 1; g.fillStyle = line(g, x, y, x + q, y + q, '#ffffff50', '#ffffff00', '#4a2a1448'); g.fillRect(x, y, q, q); g.restore();
    g.setLineDash([4 * z, 3.4 * z]); pen(g, '#fffaf0', 1.5 * z, () => g.rect(x + 3 * z, y + 3 * z, q - 6 * z, q - 6 * z)); g.setLineDash([]); pen(g, '#5a382050', z, () => g.rect(x, y, q, q)); }
  g.fillStyle = line(g, 0, 0, 0, low, '#fff6e020', '#fff6e000', '#3a200c30'); g.fillRect(0, 0, w, low);
});
const button = (g: C) => { fill(g, '#5a3420', () => g.arc(0, 1.2, 17, 0, TAU)); fill(g, line(g, -12, -12, 12, 12, '#ff9a7a', '#e0583e', '#a83424'), () => g.arc(0, 0, 15.6, 0, TAU)); pen(g, '#ffd0b8', 1.6, () => g.arc(0, 0, 13.4, PI * 1.05, PI * 1.7)); pen(g, '#8a2a1c', 1.6, () => g.arc(0, 0, 10, 0, TAU)); for (const x of [-3.8, 3.8]) for (const y of [-3.8, 3.8]) fill(g, '#5a1a10', () => g.arc(x, y, 2, 0, TAU)); for (const [a, b] of [[-3.8, 3.8], [3.8, -3.8]]) pen(g, '#fff6e0', 2, () => { g.moveTo(a, -3.8); g.lineTo(b, 3.8); }); };
const quiltTrim: Skin['trim'] = (c, k, m) => {
  const { s: z, low } = k, { s } = m, p = special(m, 12, 4.4, 8);
  edge(c, k, 'quilt', (g) => { if (tall(k)) for (let i = 0; i < 15; i++) { const x = k.w * (0.05 + (i / 14) * 0.9); for (const [r, col] of [[10.4, '#7a4a2c'], [8.8, i % 2 ? '#fff0d4' : '#e0583e']] as const) fill(g, col, () => g.arc(x, -6 * z, r * z, 0, TAU)); fill(g, '#ffffff70', () => g.arc(x - 2.8 * z, -9.4 * z, 2.2 * z, 0, TAU)); } rim(g, k, 0, 13, '#6a4028'); rim(g, k, 0, 10.4, '#d9a878'); rim(g, k, 1.4, 5, '#ecc79c'); round(k, 0.4 * z, 9 * z, (x, y, a) => put(g, x, y, a + PI / 2, z, () => pen(g, '#fffaf0', 1.9, () => { g.moveTo(-2.6, 0); g.lineTo(2.6, 0); }))); });
  // A needle goes round and sews a fresh red thread, which fades after it.
  if (p >= 0) { const e = ease(p), n = 60; for (let i = 0; i < n; i++) { const u = e - i * 0.006; if (u < 0) break; if (i % 3 !== 2) spot(k, wrap(u), 0.4 * z, (x, y, a) => put(c, x, y, a + PI / 2, z, () => { c.globalAlpha = (1 - i / n) * (1 - ease((p - 0.85) / 0.15)); pen(c, '#e0482e', 2.4, () => { c.moveTo(-1.6, 0); c.lineTo(1.6, 0); }); })); } c.globalAlpha = sin(p * PI) ** 0.4; spot(k, wrap(e + 0.008), 0.4 * z, (x, y, a) => put(c, x, y, a + PI / 2 + 0.16 * sin(p * 60), z, () => { pen(c, '#5a6470', 3.6, () => { c.moveTo(0, 0); c.lineTo(17, 0); }); pen(c, '#f4f8fc', 1.8, () => { c.moveTo(0, 0); c.lineTo(17, 0); }); })); c.globalAlpha = 1; }
  if (k.p !== 'body') return; const u = low / 56; put(c, heroX(k), low * 0.52, 0.12 * drift(s, 0.6, 1), u * 1.05, () => baked(c, 'quilt-button', -19, -19, 38, 40, button));
};

/* ---------- Dark: midnight and an eclipse ---------- */
const nightFace: Skin['face'] = (c, k, m) => {
  const { w, h, low, s: z } = k, { s } = m, p = special(m, 13, 5, 5), X = heroX(k), Y = low * 0.42, R = low * 0.27, on = p < 0 ? 0 : max(0, 1 - Math.abs(p - 0.5) * 5);
  surface(c, k, 'night', (g) => { g.fillStyle = line(g, 0, 0, 0, max(low * 1.6, h * 0.6), '#1a1c3c', '#2c2a5c', '#12121e'); g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.globalAlpha = 0.3 + 0.6 * rnd(i); fill(g, i % 5 ? '#ffffff' : '#a8c0ff', () => g.arc(rnd(i + 3) * w, rnd(i + 40) * (k.p === 'in' ? h : low * 0.85), (0.5 + 0.7 * rnd(i + 8)) * z, 0, TAU)); } g.globalAlpha = 1; if (k.p === 'in') return;
    for (const [d, col, seed] of [[0, '#20204a', 3], [1, '#0a0a14', 60]] as const) for (let x = -4 * z, i = 0; x < w; i++) { const b = (13 + 15 * rnd(i + seed)) * z, t = low * (0.66 + 0.1 * d + 0.18 * rnd(i + seed + 20)); g.fillStyle = col; g.fillRect(x, t, b + z, h); if (rnd(i + seed + 9) > 0.55) fill(g, col, () => { g.moveTo(x, t); g.lineTo(x + b / 2, t - 6 * z); g.lineTo(x + b, t); }); if (d) for (let j = 0; j < 3; j++) if (rnd(i * 7 + j) > 0.5) { g.fillStyle = '#ffd06a'; g.fillRect(x + (3 + j * 5) * z, t + 4 * z, 2.2 * z, 3 * z); } x += b; } });
  if (k.p === 'in') return;
  glow(c, X, Y, R * 3, on > 0.4 ? '#ff5a4a' : '#c8d4ff', 0.45);
  baked(c, 'night-moon' + k.shut, X - R - 2, Y - R - 2, R * 2 + 4, R * 2 + 4, (g) => { fill(g, line(g, X - R, Y - R, X + R, Y + R, '#ffffff', '#dce4ff', '#9aa8dc'), () => g.arc(X, Y, R, 0, TAU)); for (const [x, y, r] of [[-0.3, 0.3, 0.2], [0.34, -0.2, 0.26], [0.1, 0.55, 0.12], [-0.4, -0.35, 0.13]]) fill(g, '#8a98d050', () => g.arc(X + x * R, Y + y * R, r * R, 0, TAU)); });
  // The shadow of the earth slides over it and leaves again.
  if (p >= 0) { c.save(); c.beginPath(); c.arc(X, Y, R * 1.02, 0, TAU); c.clip(); fill(c, '#3a0c1ce8', () => c.arc(X + mix(-2.3, 2.3, p) * R, Y, R * 1.06, 0, TAU)); c.restore(); if (on > 0) { c.globalAlpha = on; pen(c, '#ff8a6a', 1.8 * z, () => c.arc(X, Y, R * 1.05, 0, TAU)); c.globalAlpha = 1; } }
  for (let i = 0; i < 3; i++) { const x = mix(-60 * z, w + 60 * z, wrap(s * 0.012 * (1 + 0.5 * i) + i * 0.37)), y = low * (0.24 + 0.2 * i); put(c, x, y, 0, z, () => { for (const [a, b, r] of [[-22, 2, 13], [0, -1, 17], [21, 2, 12]]) glow(c, a, b, r, '#5a5c98', 0.5); }); }
  for (let i = 0; i < 12; i++) glow(c, rnd(i + 12) * w, rnd(i + 32) * low * 0.6, 4 * z, '#ffffff', glint(s, 4 + 3 * rnd(i), i));
};
const nightTrim: Skin['trim'] = (c, k, m) => {
  const { s: z } = k, { s } = m; edge(c, k, 'night', (g) => { if (tall(k)) for (let i = 0; i < 15; i++) { const x = k.w * (0.05 + (i / 14) * 0.9), l = (13 + 11 * sin(i * 1.7) ** 2) * z; fill(g, '#06060c', () => { g.moveTo(x - 5 * z, 3 * z); g.lineTo(x, -l - 2 * z); g.lineTo(x + 5 * z, 3 * z); }); pen(g, '#7c88c0', 1.1 * z, () => { g.moveTo(x - 3 * z, 0); g.lineTo(x, -l); }); fill(g, '#aebcf4', () => g.arc(x, -l - 1.5 * z, 1.8 * z, 0, TAU)); } rim(g, k, 0, 13, '#05050a'); rim(g, k, 0, 10, '#1e2036'); rim(g, k, 2.4, 1.4, '#8c9ad8'); rim(g, k, -3, 1, '#454a7a'); });
  // Moonlight slides along the black metal.
  for (const q of [0, 0.5]) for (let i = 1; i < 14; i++) spot(k, wrap(s * 0.045 + q - (i * 6 * z) / k.len), 0.6 * z, (x, y) => glow(c, x, y, 10 * z, '#c0d0ff', 0.42 * sin((i / 14) * PI)));
};
const skin = (id: string, name: string, tint: string, red: string, plate: string, face: Skin['face'], trim: Skin['trim']): Skin => ({ id, name, tier: 3, tint, red, plate, face, trim });
export const TYPE_SKINS: Skin[] = [skin('hive', 'Honeycomb', '#ffc43a', '#4a2c08', '#ffd76a', hiveFace, hiveTrim), skin('dunes', 'Sandstorm', '#ffb45a', '#6a3a1c', '#f4d49a', sandFace, sandTrim), skin('dojo', 'Dojo', '#ff6a4a', '#5a1414', '#f0dcc0', dojoFace, dojoTrim), skin('quilt', 'Patchwork', '#ecc79c', '#5c4030', '#fff1dc', quiltFace, quiltTrim), skin('eclipse', 'Eclipse', '#aebcf4', '#12131f', '#9fb0e8', nightFace, nightTrim)];
