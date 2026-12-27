/** Cotton Candy: sugar spun into fluff, pink through lilac to blue, on a striped paper cone. */
import { TAU, at, baked, clamp, drift, ease, glint, glow, line, middle, mix, outline, put, rgb, ring, rnd, round, shade, special, wrap, type C, type Case, type Frame, type Moment, type Rgb, type Skin } from './kit';
const { sin, cos, max, min, PI, floor } = Math;
const hues = (...x: string[]): Rgb[] => x.map(rgb);
/** The same place on each ramp belongs together: 0 pink, 1 blue. */
const DEEP = hues('#d14f9c', '#9a62d4', '#4a8fd8'), BODY = hues('#ff9ccf', '#cda6ff', '#8ed2ff'), LIGHT = hues('#fff0f8', '#f8efff', '#ecfaff'), LINE = hues('#b8468e', '#7e4cb8', '#3a78c0');
const EDGE = '#8a3a86';
/** The three coats of a tuft: its shadow line, its flat color, and the light and threads on it. Drawn coat by coat, neighbours melt into one cloud. */
const COATS = [0, 1, 2] as const;
/** One tuft, up is outward. tone 0 to 1 goes from pink to blue. */
function tuft(g: C, r: number, tone: number, seed: number, coat: 0 | 1 | 2, rim: number) {
  const lump = (a: number) => r * (0.9 + 0.06 * sin(a * 3 + seed) + 0.04 * sin(a * 5 + seed * 2.300)), shape = (more: number) => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU; g.lineTo(...at(a, lump(a) + more)); } g.closePath(); };
  g.lineCap = 'round';
  if (coat === 0) { shape(rim); g.fillStyle = shade(LINE, tone); g.fill(); return; }
  if (coat === 1) { for (let i = 0; i < 9; i++) { const a = -PI / 2 + (rnd(seed + i) - 0.5) * 2.600, z = lump(a), e = (rnd(seed + i * 2) - 0.5) * 0.9; g.strokeStyle = shade(LIGHT, tone, 0.85); g.lineWidth = r * 0.04; g.beginPath(); g.moveTo(...at(a, z * 0.9)); g.quadraticCurveTo(...at(a + e * 0.4, z * 1.120), ...at(a + e, z * (1.080 + 0.1 * rnd(seed + i * 5)))); g.stroke(); } shape(0); g.fillStyle = shade(BODY, tone); g.fill(); return; }
  // Light from above, shade in the folds below; both fade out before the edge, so no tuft has an outline of its own.
  let f = g.createRadialGradient(0, r * 0.62, 0, 0, r * 0.62, r * 0.9); f.addColorStop(0, shade(DEEP, tone, 0.5)); f.addColorStop(1, shade(DEEP, tone, 0)); g.fillStyle = f; g.fillRect(-r * 1.200, -r * 1.200, r * 2.400, r * 2.400);
  f = g.createRadialGradient(-r * 0.18, -r * 0.4, 0, -r * 0.18, -r * 0.4, r * 0.72); f.addColorStop(0, shade(LIGHT, tone, 0.98)); f.addColorStop(0.45, shade(LIGHT, tone, 0.55)); f.addColorStop(1, shade(LIGHT, tone, 0)); g.fillStyle = f; g.fillRect(-r * 1.200, -r * 1.200, r * 2.400, r * 2.400);
  // Threads lie over it like thread on a spool, and run on into the next one.
  for (let i = 0; i < 26; i++) { const q = rnd(seed + i), y = mix(-0.86, 0.95, i / 25) * r, l = r * (0.5 + 0.6 * rnd(seed + i * 3)), x = (rnd(seed + i * 7) - 0.5) * r * 0.9, bow = r * (0.16 + 0.26 * (1 - i / 25)); g.strokeStyle = i % 3 ? shade(LIGHT, tone, 0.25 + 0.55 * q) : shade(DEEP, tone, 0.2 + 0.22 * q); g.lineWidth = r * (0.022 + 0.03 * rnd(seed + i * 4)); g.beginPath(); g.moveTo(x - l, y + bow * 0.7); g.quadraticCurveTo(x, y - bow, x + l, y + bow * 0.7); g.stroke(); }
}
const store = new Map<string, HTMLCanvasElement>();
/** A tuft from store: eight tones, three windings each, in two sizes. They breathe, so they can't be stored at every size. */
function fluff(c: C, x: number, y: number, r: number, tone: number, seed: number, coat: 0 | 1 | 2, turn = 0, rim = 2.200) {
  const t = Math.round(clamp(tone) * 7) / 7, v = seed % 3, z = c.getTransform(), k = Math.hypot(z.a, z.b) * r > 30 ? 2.600 : 1, name = `${coat}|${coat ? '' : rim}|${t}|${v}|${k}`; let q = store.get(name);
  if (!q) { q = document.createElement('canvas'); q.width = q.height = Math.ceil(62 * k); const g = q.getContext('2d')!; g.scale(k, k); g.translate(31, 31); tuft(g, 24, t, v * 4.700 + 1, coat, rim); store.set(name, q); }
  const e = (r / 24) * 31, a = cos(turn), b = sin(turn); c.transform(a, b, -b, a, x, y); c.drawImage(q, -e, -e, e * 2, e * 2); c.transform(a, -b, b, a, -x * a - y * b, x * b - y * a);
}
/** The paper cone, tip down, its mouth at 0,0. */
function cone(g: C, w: number, h: number) {
  g.lineJoin = 'round'; const shape = () => { g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w * 0.1, h); g.quadraticCurveTo(0, h * 1.040, w * 0.1, h); g.lineTo(w, 0); g.quadraticCurveTo(0, w * 0.4, -w, 0); g.closePath(); };
  shape(); g.strokeStyle = EDGE; g.lineWidth = w * 0.2; g.stroke(); g.fillStyle = '#fff8f2'; g.fill(); g.save(); g.clip();
  for (let i = -1; i < 6; i++) { g.fillStyle = i % 2 ? '#58c4ee' : '#ff5fa8'; g.beginPath(); g.moveTo(-w * 1.200, h * (i * 0.23)); g.lineTo(w * 1.200, h * (i * 0.23 - 0.34)); g.lineTo(w * 1.200, h * (i * 0.23 - 0.23)); g.lineTo(-w * 1.200, h * (i * 0.23 + 0.11)); g.fill(); }
  g.fillStyle = line(g, -w, 0, w, 0, '#ffffff90', '#ffffff00', '#6a1f6000', '#6a1f6080'); g.fillRect(-w, -w, w * 2, h * 1.300); g.fillStyle = line(g, 0, 0, 0, h * 0.4, '#6a1f6070', '#6a1f6000'); g.fillRect(-w, 0, w * 2, h * 0.4);
  g.restore(); g.strokeStyle = '#ffffffc0'; g.lineWidth = w * 0.09; g.beginPath(); g.moveTo(-w * 0.62, h * 0.2); g.lineTo(-w * 0.16, h * 0.84); g.stroke();
}
/** A grain of sugar: a tiny cube that catches the light. */
const grain = (c: C, x: number, y: number, r: number, a: number, f: number) => { if (f < 0.05) return; put(c, x, y, a, r, () => { c.globalAlpha = min(1, f); c.fillStyle = '#ffffff'; c.fillRect(-0.7, -0.7, 1.400, 1.400); c.fillStyle = '#ffd0ec'; c.beginPath(); c.moveTo(-0.7, 0.7); c.lineTo(0.7, 0.7); c.lineTo(0.7, -0.7); c.fill(); c.globalAlpha = 1; }); if (f > 0.5) glow(c, x, y, r * 4, '#ffffff', (f - 0.5) * 1.300); };

/* ---------- The frame ---------- */
const N = 22, RING = Array.from({ length: N }, (_, i) => ({ a: (i / N) * TAU + PI / 2 + (rnd(i) - 0.5) * 0.12, r: 21 + 6 * rnd(i + 4) ** 1.500, d: 112 + 6 * rnd(i + 9), tone: 0.5 - 0.5 * cos((i / N) * TAU * 1 + 0.9) }));
const TOP = [{ x: -26, y: -127, r: 25, tone: 0.7 }, { x: 22, y: -128, r: 27, tone: 0.75 }, { x: -4, y: -140, r: 23, tone: 0.62 }, { x: 9, y: -153, r: 13, tone: 0.5 }];
const TUFTS = [...TOP.map((t, i) => ({ x: t.x, y: t.y, r: t.r, tone: t.tone, seed: i, turn: 0 })), ...RING.map((t, i) => { const [x, y] = at(t.a, t.d); return { x, y, r: t.r, tone: t.tone, seed: i + 1, turn: t.a + PI / 2 }; })];
const frame: Frame = { id: 'cotton', name: 'Cotton Candy', tier: 3, tint: '#ffb0e0', draw(c, m) {
  const { s, small } = m, p = special(m, 10, 3, 3), puff = p < 0 ? 0 : ease(p / 0.35) * (1 - ease((p - 0.55) / 0.45));
  // The body of the cloud lies still; the light and threads on it breathe.
  baked(c, `cotton-ring${small}`, -150, -172, 300, 344, (g) => { put(g, 24, 116, -0.2, 1, () => cone(g, 19, 52)); ring(g, 111, 20, '#dba6e6'); for (const coat of small ? COATS : [0, 1] as const) for (const t of TUFTS) fluff(g, t.x, t.y, t.r, t.tone, t.seed, coat, t.turn, small ? 4.500 : 2); });
  if (!small) for (const [i, t] of TUFTS.entries()) { const z = 1 + 0.004 * drift(s, 0.8, i + 9) + 0.02 * puff; fluff(c, t.x * z, t.y * z, t.r * (1.010 + 0.05 * drift(s, 0.9, i) + 0.1 * puff), t.tone, t.seed, 2, t.turn + 0.09 * drift(s, 0.5, i)); }
  if (small) return;
  // Loose threads still blowing round, each at its own pace.
  c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const a = s * (0.16 + 0.1 * rnd(i)) * (i % 3 ? 1 : -1) + i * 0.95, l = 0.5 + 0.5 * rnd(i + 3); c.strokeStyle = i % 2 ? '#fff0fa' : '#e2f6ff'; c.globalAlpha = 0.55 + 0.3 * sin(s * 0.8 + i); c.lineWidth = 1.100; c.beginPath(); for (let q = 0; q <= 12; q++) { const b = a + (l * q) / 12; c.lineTo(...at(b, 119 + 13 * sin(q * 0.42 + i * 2 + s * 0.7) + 4 * rnd(i))); } c.stroke(); } c.globalAlpha = 1;
  for (let i = 0; i < 16; i++) grain(c, ...at(rnd(i + 60) * TAU, 103 + 26 * rnd(i + 70)), 1.500 + 1.300 * rnd(i), i, glint(s, 4 + 4 * rnd(i + 5), i) + 0.25);
  // A fresh thread is spun round and round, and the fluff swells.
  if (p >= 0) { const turn = ease(p / 0.75) * TAU * 2.300 - PI / 2; for (let q = 0; q < 3; q++) { c.strokeStyle = ['#ffffff', '#ffc0e4', '#bfe8ff'][q]; c.globalAlpha = 1 - ease((p - 0.6) / 0.4); c.lineWidth = 2.400 - q * 0.6; c.beginPath(); for (let i = 0; i <= 40; i++) { const f = i / 40; c.lineTo(...at(turn - f * 2.600 + q * 0.12, 124 + q * 4 + 9 * sin(f * 9 + q) * f)); } c.stroke(); } c.globalAlpha = 1 - ease((p - 0.6) / 0.4); glow(c, ...at(turn, 124), 13, '#ffffff', 0.9); c.globalAlpha = 1; for (let i = 0; i < 12; i++) { const f = wrap(p * 1.300 + rnd(i)), [x, y] = at(rnd(i + 5) * TAU, 122 + 34 * f); grain(c, x, y, 2.400, i + p * 5, sin(f * PI) * puff * 1.500); } }
} };

/* ---------- The Pokédex ---------- */
const tone = (k: Case, x: number, y: number) => clamp(0.5 + 0.62 * sin((x / k.w) * 2.600 + (y / k.h) * 2 - 1.500));
/** Bright wound floss everywhere the case is open: flowing bands of thread over soft shade. */
const face = (c: C, k: Case, m: Moment) => {
  const { w, h, low, s: z } = k, { s } = m;
  baked(c, `cotton-face${k.p}${low | 0}`, 0, 0, w, h, (g) => {
    const f = line(g, 0, 0, w, h * 0.5, ...[0, 0.35, 0.7, 1].map((q) => shade(BODY, tone(k, q * w, q * h * 0.5)))); g.fillStyle = f; g.fillRect(0, 0, w, h);
    const r = (k.p === 'in' ? 22 : 27) * z; for (let y = 0, n = 0; y < h + r; y += r * 0.95) for (let x = (floor(y / r) % 2) * r * 0.6; x < w + r; x += r * 1.150, n++) { const X = x + (rnd(n) - 0.5) * r * 0.6, Y = y + (rnd(n + 50) - 0.5) * r * 0.5; fluff(g, X, Y, r * (0.95 + 0.4 * rnd(n + 9)), tone(k, X, Y), n, 2, (rnd(n) - 0.5) * 0.9); }
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.62; g.fillStyle = f; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.lineCap = 'round'; for (let i = 0; i < 90; i++) { const y = rnd(i) ** 1.500 * h, x = rnd(i + 90) * w, l = (40 + 80 * rnd(i + 7)) * z; g.strokeStyle = i % 4 ? '#ffffff' : '#b45ab8'; g.globalAlpha = i % 4 ? 0.34 : 0.2; g.lineWidth = (0.6 + 0.7 * rnd(i + 3)) * z; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * 0.3, y - 14 * z, x + l * 0.6, y + 16 * z, x + l, y + (rnd(i + 5) - 0.5) * 20 * z); g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = line(g, 0, 0, 0, low, '#ff8fcf30', '#b07cff28', '#7a2f9060'); g.fillRect(0, 0, w, low);
  });
  if (k.p === 'in') return;
  // Fairground lamps glow through the sugar, pink and blue, never in step.
  for (let i = 0; i < 4; i++) glow(c, w * (0.12 + 0.26 * i + 0.07 * drift(s, 0.35, i)), low * (0.5 + 0.35 * drift(s, 0.27, i + 6)), low * 1.050, i % 2 ? '#c8f0ff' : '#fff0c8', 0.32 + 0.16 * drift(s, 0.6, i + 3));
  for (let i = 0; i < 22; i++) grain(c, rnd(i + 11) * w, rnd(i + 31) * low, (1.100 + 0.9 * rnd(i)) * z, i, glint(s, 4 + 5 * rnd(i + 4), i) + 0.2);
};
const trim = (c: C, k: Case, m: Moment) => {
  const { w, low, s: z } = k, { s } = m, body = k.p === 'body', p = special(m, 10, 3, 3), puff = p < 0 || !body ? 0 : ease(p / 0.35) * (1 - ease((p - 0.55) / 0.45));
  // Along the edge the fluff lies still; only the big tufts at the top breathe.
  baked(c, `cotton-edge${k.p}${k.shut}${low | 0}`, -16 * z, -16 * z, w + 32 * z, k.h + 32 * z, (g) => {
    g.lineJoin = 'round'; g.beginPath(); outline(g, k, 0); g.strokeStyle = EDGE; g.lineWidth = 9 * z; g.stroke();
    for (const coat of COATS) round(k, -1 * z, 7.500 * z, (x, y, a, i) => { const q = (rnd(i) - 0.5) * 2.600 * z; fluff(g, x + cos(a) * q, y + sin(a) * q, (6.200 + 2.600 * rnd(i + 5)) * z, tone(k, x, y), i, coat, a + PI / 2, 4); });
  });
  if (!body) return;
  const tall = k.shut && z < 1.3 ? 1 : 0.42, desk = k.shut && z >= 1.3, big: [number, number, number, number][] = []; for (let i = 0; i < 13; i++) { const x = w * (0.03 + (i / 12) * 0.94), hump = 0.55 + 0.45 * sin(i * 1.900 + 0.6) ** 2; big.push([x, (desk || !k.shut ? 3 : -6 - 7 * hump) * z, (desk || !k.shut ? 9 + 2 * hump : 11 + 9 * hump) * z, i]); }
  baked(c, `cotton-top${k.shut}${low | 0}`, -30 * z, -40 * z, w + 60 * z, 80 * z, (g) => { for (const coat of [0, 1] as const) for (const [x, y, r, i] of big) fluff(g, x, y, r, tone(k, x * 1.600, 0), i, coat, 0, 2.600); });
  const go = (coat: 0 | 1 | 2) => { for (const [x, y, r, i] of big) fluff(c, x + 0.8 * z * drift(s, 0.5, i), y - 2 * puff * tall * z, r * (1 + 0.04 * drift(s, 0.9, i) + 0.12 * puff * tall), tone(k, x * 1.600, 0), i, coat, 0.08 * drift(s, 0.45, i), 2.600); }; go(2);
  // The hero: a fresh one on its cone, in the open part of the strip.
  const X = middle(k) + (k.shut ? 2 : 0) * z, Y = low * 0.44, u = (low / 56) * 0.98, t = 0.09 * drift(s, 0.7, 2);
  glow(c, X, Y + 2 * u, 34 * u, '#7a2f90', 0.8); put(c, X, Y + 2 * u, 0.3 + t, u, () => { baked(c, 'cotton-hero', -14, 6, 28, 38, (g) => { g.translate(0, 10); cone(g, 9.500, 27); }); const T: [number, number, number, number][] = [[-9, 5, 9.500, 0], [9, 5, 9.500, 0.75], [0, 7, 9, 0.35], [-8, -5, 9.500, 0.1], [8, -5, 9.500, 0.9], [0, -11, 9.500, 0.45], [0, -1, 10.500, 0.3]]; for (const coat of COATS) T.forEach(([x, y, r, q], i) => fluff(c, x * (1 + 0.12 * puff), y * (1 + 0.12 * puff), r * (1 + 0.035 * drift(s, 1.100, i) + 0.12 * puff), q, i, coat, 0.1 * drift(s, 0.6, i), 3.600)); });
  if (p >= 0) { const f = ease(p / 0.8), turn = f * TAU * 3; c.save(); c.beginPath(); c.rect(-20 * z, -30 * z, w + 40 * z, low + 30 * z); c.clip(); c.lineCap = 'round'; for (let q = 0; q < 3; q++) { c.strokeStyle = ['#ffffff', '#ffd0ea', '#c8ecff'][q]; c.lineWidth = (1.900 - q * 0.4) * z; c.globalAlpha = 1 - ease((p - 0.65) / 0.35); c.beginPath(); for (let i = 0; i <= 44; i++) { const g = i / 44, a = turn - g * 5 + q * 0.3, r = mix(17, 42, g ** 1.600 * (1 - f * 0.6)) * u; c.lineTo(X + cos(a) * r * 1.500, Y - 2 * u + sin(a) * r * 0.42 + (g - 0.3) * 8 * u); } c.stroke(); } c.restore(); c.globalAlpha = 1; for (let i = 0; i < 9; i++) { const g = wrap(p * 1.200 + rnd(i)); grain(c, X + (rnd(i + 3) - 0.5) * 90 * u * (0.4 + g), Y + (rnd(i + 8) - 0.5) * low * 0.7, 1.800 * z, i + p * 6, max(0, sin(g * PI)) * puff * 1.400); } }
};
export const COTTON_FRAMES: Frame[] = [frame];
export const COTTON_SKINS: Skin[] = [{ id: 'cotton', name: 'Candy Cloud', tier: 3, tint: '#ffb0e0', red: '#8e4a86', plate: '#fff0fa', face, trim }];

