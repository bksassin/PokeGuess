/** Ten custom Pokédexes. Each has its own finish, its own edge and its own light; what stands still is baked. */
import { TAU, at, baked, blob, clamp, drift, ease, fill, glint, line, middle, mix, outline, put, rnd, round, special, spot, stretch, type C, type Case, type Point, type Skin } from './kit';
const { sin, cos, abs, floor, max, min, PI, hypot, atan2, sqrt } = Math;
type Draw = (c: C) => void;

/* ---------- Shared tools ---------- */
const sharp = (c: C) => { const z = c.getTransform(); return min(3, max(0.2, hypot(z.a, z.b))); };
/** Baked, and laid exactly on the pixels: sharper, and copied without blending neighbours. */
const laid = (c: C, key: string, o: number, w: number, h: number, draw: Draw) => { const m = c.getTransform(), z = hypot(m.a, m.b); if (m.b || z > 3) return baked(c, key, -o, -o, w, h, draw); c.save(); c.setTransform(z, 0, 0, z, Math.round(m.e - o * z), Math.round(m.f - o * z)); baked(c, key, 0, 0, Math.ceil(w * z) / z, Math.ceil(h * z) / z, (g) => { g.translate(o, o); draw(g); }); c.restore(); };
const still = (c: C, k: Case, id: string, draw: Draw) => laid(c, `${id}${k.p}${k.shut}${k.low | 0}`, 0, k.w, k.h, draw);
const edge = (c: C, k: Case, id: string, draw: Draw) => { const o = 9 * k.s; laid(c, `${id}~${k.p}${k.shut}${k.low | 0}`, o, k.w + o * 2, k.h + o * 2, draw); };
/** Small pictures stay in ordinary memory: copying them from there costs a tenth. */
const small = (px: number, draw: Draw) => { const q = document.createElement('canvas'); q.width = q.height = px; draw(q.getContext('2d', { willReadFrequently: true })!); return q; };
const lamps = new Map<string, HTMLCanvasElement>();
/** As `glow` in the kit, from such a picture. */
function glow(c: C, x: number, y: number, r: number, color: string, alpha = 1) {
  if (r <= 0 || alpha <= 0.004) return; let q = lamps.get(color);
  if (!q) lamps.set(color, q = small(64, (k) => { const g = k.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, color); g.addColorStop(0.35, color + 'b0'); g.addColorStop(1, color + '00'); k.fillStyle = g; k.fillRect(0, 0, 64, 64); }));
  const was = c.globalAlpha; c.globalAlpha = was * min(1, alpha); c.drawImage(q, x - r, y - r, r * 2, r * 2); c.globalAlpha = was;
}
const memo = new WeakMap<Case, Record<string, unknown>>();
/** Worked out once for each case. */
function once<T>(k: Case, id: string, make: () => T): T { let r = memo.get(k); if (!r) memo.set(k, r = {}); return (r[id] ??= make()) as T; }
const pics = new Map<string, HTMLCanvasElement>();
/** Copies a small drawing, made once in a box of `r` units each way. Unlike `baked` it may be stretched while it moves. */
function stamp(c: C, k: Case, id: string, r: number, x: number, y: number, a: number, zx: number, zy: number, draw: Draw, fine = false) {
  const z = min(6, Math.ceil(sharp(c) * k.s * 2) / 2), name = `${id}|${z}`; let q = pics.get(name);
  if (!q) { pics.set(name, q = small(Math.ceil(r * 2 * z), (g) => { g.scale(z, z); g.translate(r, r); draw(g); })); if (pics.size > 90) pics.delete(pics.keys().next().value!); }
  c.save(); c.translate(x, y); c.rotate(a); c.scale(k.s * zx, k.s * zy); if (fine) c.imageSmoothingQuality = 'high'; c.drawImage(q, -r, -r, r * 2, r * 2); c.restore();
}
let pad: HTMLCanvasElement | undefined;
/** Shows a second picture of the same surface only where `lights` paints: light that knows the material. Only the open parts are drawn. */
function lit(c: C, k: Case, id: string, lights: Draw, draw: Draw, op: GlobalCompositeOperation = 'screen', alpha = 1) {
  const z = sharp(c), W = Math.ceil(k.w * z), H = Math.ceil(k.h * z), e = Math.ceil(15 * k.s * z), l = Math.ceil((k.low + 2 * k.s) * z), b = Math.ceil(28 * k.s * z);
  pad ??= document.createElement('canvas'); if (pad.width < W || pad.height < H) { pad.width = max(pad.width, W); pad.height = max(pad.height, H); }
  const g = pad.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.setTransform(z, 0, 0, z, 0, 0); g.save(); lights(g); g.restore();
  // One path and one copy each way: every copy from a big picture costs, however little of it is shown.
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(0, 0, W, l); g.rect(0, l, e, H - l - b); g.rect(W - e, l, e, H - l - b); g.rect(0, H - b, W, b); g.clip(); g.setTransform(z, 0, 0, z, 0, 0); g.globalCompositeOperation = 'source-in'; still(g, k, id, draw); g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(e, l, W - e * 2, H - l - b); const m = c.getTransform(); c.save(); c.setTransform(1, 0, 0, 1, Math.round(m.e), Math.round(m.f)); c.scale(hypot(m.a, m.b) / z, hypot(m.a, m.b) / z); c.globalCompositeOperation = op; c.globalAlpha *= alpha; c.drawImage(pad, 0, 0, W, H, 0, 0, W, H); c.restore();
}
/** A light stretched into an ellipse. */
const beam = (c: C, x: number, y: number, a: number, rx: number, ry: number, color: string, alpha: number) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(rx / ry, 1); glow(c, 0, 0, ry, color, alpha); c.restore(); };
/** Is it where the surface can be seen? */
const open = (k: Case, x: number, y: number, more = 0) => { const e = 14 * k.s + more; return y < k.low + 2 * k.s + more || x < e || x > k.w - e || y > k.h - e * 1.9; };
let dust: HTMLCanvasElement | undefined;
function grain(c: C, k: Case, alpha: number, size = 0.5) {
  if (!dust) { dust = document.createElement('canvas'); dust.width = dust.height = 192; const g = dust.getContext('2d')!, d = g.createImageData(192, 192); for (let i = 0; i < 192 * 192; i++) { const v = rnd(i * 1.37), o = i * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = v > 0.5 ? 255 : 0; d.data[o + 3] = abs(v - 0.5) * 2 * 255; } g.putImageData(d, 0, 0); }
  c.save(); c.globalAlpha *= alpha; c.scale(size * k.s, size * k.s); c.fillStyle = c.createPattern(dust, 'repeat')!; c.fillRect(0, 0, k.w / size / k.s, k.h / size / k.s); c.restore();
}
const pen = (c: C, style: string | CanvasGradient, width: number) => { c.strokeStyle = style; c.lineWidth = width; c.stroke(); };
const shine = (c: C, k: Case, ...stops: string[]) => line(c, 0, 0, k.w, k.h, ...stops);
/** A rounded bar round the case, lit from the top left: rows of [color, share of the width]. */
function tube(c: C, k: Case, d: number, width: number, rows: [string | CanvasGradient, number][]) {
  const w = width * k.s; c.lineJoin = 'round';
  rows.forEach(([col, part]) => { const o = -(1 - part) * w * 0.3; c.save(); c.translate(o * 0.7, o); c.beginPath(); outline(c, k, d * k.s, 3); pen(c, col, w * part); c.restore(); });
}
/** Darkness that gathers along the edge, as on anything rounded off. */
function rounded(c: C, k: Case, dark: string, light: string, width = 10) {
  c.save(); c.beginPath(); outline(c, k); c.clip(); c.globalAlpha *= 0.3;
  for (let i = 0; i < 4; i++) { c.beginPath(); outline(c, k); pen(c, shine(c, k, light, light + '00', dark + '00', dark), (width * 2 * k.s * (4 - i)) / 4); }
  c.restore();
}
/** Points spread out by hand, as it were: never on a grid, never touching. */
function scatter(k: Case, seed: number, tries: number, size: (x: number, y: number, n: number) => number, gap: number, first: [number, number, number][] = []) {
  const u = k.s, all = first.map(([x, y, r]): [number, number, number] => [x, y, r]);
  for (let n = 0; n < tries; n++) { const x = (rnd(n * 2.1 + seed) * 1.06 - 0.03) * k.w, y = (rnd(n * 3.3 + seed + 5) * 1.06 - 0.03) * k.h, r = size(x, y, n / tries) * u; if (r > 0 && all.every((q) => hypot(q[0] - x, q[1] - y) > q[2] + r + gap * u)) all.push([x, y, r]); }
  return all;
}

/* ---------- Poké Balls: enamel badges set in red lacquer ---------- */
const badge: Draw = (c) => {
  c.save(); c.shadowColor = '#3a0008cc'; c.shadowBlur = 9; c.shadowOffsetY = 6; c.fillStyle = '#400'; c.beginPath(); c.arc(0, 0, 19.5, 0, TAU); c.fill(); c.restore();
  c.fillStyle = line(c, -14, -14, 14, 14, '#ffffff', '#c3c9d0', '#6d747d', '#eef1f4', '#8f969e'); c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill();
  c.save(); c.beginPath(); c.arc(0, 0, 17.4, 0, TAU); c.fillStyle = '#2a050b'; c.fill(); c.clip();
  let g = c.createRadialGradient(-6, -11, 1, -2, -4, 22); g.addColorStop(0, '#ff9a86'); g.addColorStop(0.35, '#ff4b49'); g.addColorStop(1, '#b80f22'); c.fillStyle = g; c.fillRect(-18, -18, 36, 16.2);
  g = c.createRadialGradient(-4, 5, 1, 0, 2, 20); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#f1f3f6'); g.addColorStop(1, '#a4adba'); c.fillStyle = g; c.fillRect(-18, 1.8, 36, 18);
  c.fillStyle = '#ffffff50'; c.fillRect(-18, 1.8, 36, 0.8);
  c.fillStyle = line(c, 0, -17, 0, -5, '#ffffffc8', '#ffffff10'); c.beginPath(); c.ellipse(-3, -11, 10.5, 4.6, -0.35, 0, TAU); c.fill(); c.restore();
  c.fillStyle = '#2a050b'; c.beginPath(); c.arc(0, 0, 6.8, 0, TAU); c.fill();
  c.fillStyle = line(c, -4, -4, 4, 4, '#ffffff', '#cfd5dc', '#8d959f'); c.beginPath(); c.arc(0, 0, 4.9, 0, TAU); c.fill(); c.fillStyle = line(c, -3, -3, 3, 3, '#c8ced6', '#ffffff'); c.beginPath(); c.arc(0, 0, 3.1, 0, TAU); c.fill();
};
/** The same ball only pressed into the lacquer. */
const pressed = (c: C, x: number, y: number, r: number, a: number, u: number) => put(c, x, y, 0, 1, () => {
  for (const [o, col, w] of [[1.1, '#ff8f8c', 2.2], [-0.9, '#55060f', 2.6], [0, '#a01524', 1.8]] as const) { c.save(); c.translate(o * u * 0.7, o * u); c.rotate(a); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.moveTo(-r, 0); c.lineTo(-r * 0.32, 0); c.moveTo(r * 0.32, 0); c.lineTo(r, 0); c.moveTo(r * 0.32, 0); c.arc(0, 0, r * 0.32, 0, TAU); c.globalAlpha = 0.75; pen(c, col, w * u); c.restore(); }
});
/** x, y, size, turn, and how it sits: 0 sunk, 1 level, 2 standing out. The strip's own come first, all in its free middle. */
const ballsAt = (k: Case) => once(k, 'balls', () => {
  const u = k.s, own: number[][] = k.shut ? [[115, 30, 17, -0.28, 2], [140, 17, 7.5, 0.5, 0], [85, 38, 9.5, 0.3, 1], [66, 34, 5.5, -0.5, 0], [141, 40, 9, -0.35, 2]] : [[150, 30, 17.5, -0.28, 2], [184, 17, 8.5, 0.5, 0], [207, 35, 12.5, 0.22, 2], [231, 15, 6, -0.6, 0], [118, 38, 10, 0.35, 1], [94, 41, 6, -0.4, 0], [72, 35, 8, 0.2, 2]];
  const all = own.map(([x, y, r, a, d]) => [x * u, y * u, r, a, d]), n = all.length;
  for (const g of [0, 1]) for (let y = k.low + (16 + g * 15) * u, i = g * 40; y < k.h - 18 * u; y += (25 + 17 * rnd(i + 3)) * u, i++) all.push([g ? k.w - (7 + 1.5 * rnd(i)) * u : (7 + 1.5 * rnd(i)) * u, y, 4.3 + 1.9 * rnd(i + 8), (rnd(i + 1) - 0.5) * 1.6, 1]);
  for (let q = 30 * u, i = 90; q < k.w - 24 * u; q += (28 + 20 * rnd(i)) * u, i++) all.push([q, k.h - 7.5 * u, 4.5 + 1.6 * rnd(i + 8), (rnd(i + 1) - 0.5) * 1.6, 1]);
  return { all: k.p === 'body' ? all : all.slice(n), n };
});
function setBall(c: C, k: Case, [x, y, r, a, d]: number[], turn = 0, fine = false) {
  const u = k.s, R = r * u;
  if (d === 2) { glow(c, x + R * 0.25, y + R * 0.6, R * 1.75, '#2a0006', 0.75); glow(c, x + R * 0.1, y + R * 0.35, R * 1.4, '#2a0006', 0.6); }
  if (d === 0) { c.fillStyle = line(c, 0, y - R * 1.3, 0, y + R * 1.3, '#3a0009', '#7c0f1e', '#ff9a94'); c.beginPath(); c.arc(x, y, R + 2.4 * u, 0, TAU); c.fill(); c.fillStyle = '#4a0610'; c.beginPath(); c.arc(x, y, R + 1.4 * u, 0, TAU); c.fill(); }
  stamp(c, k, 'badge', 26, x + turn * 4 * u, y, a + turn, r / 20, r / 20, badge, fine);
  if (d === 0) { c.fillStyle = line(c, 0, y - R, 0, y + R * 0.7, '#200005d0', '#20000538', '#20000500'); c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); }
}
const balls: Skin = {
  id: 'balls', name: 'Poké Balls', tier: 2, tint: '#ff5a5a', red: '#8e1a27', plate: '#f2f4f5',
  face(c, k, m) {
    const u = k.s, { all, n: own } = ballsAt(k);
    still(c, k, 'balls', (c) => {
      fill(c, k.w, k.h, '#f0404c', '#cf2433', '#a81626', '#8a0f1f');
      c.save(); c.beginPath(); c.moveTo(0, 0); c.lineTo(k.w, 0); c.lineTo(k.w, 13 * u); c.bezierCurveTo(k.w * 0.7, 25 * u, k.w * 0.35, 12 * u, 0, 30 * u); c.fillStyle = line(c, 0, 0, 0, 28 * u, '#ffffff66', '#ffffff14'); c.fill(); c.restore();
      for (const [x, y, r] of scatter(k, 4, 240, (_x, _y, n) => 34 - 24 * sqrt(n), 5)) pressed(c, x, y, r, (rnd(x) - 0.5) * 1.4, u);
      all.forEach((q, i) => { if (i !== 0 || k.p === 'in') setBall(c, k, q, 0, true); });
      rounded(c, k, '#3c0009', '#ffc0b8');
    });
    if (k.p === 'in') return;
    beam(c, k.w * (0.5 + 0.34 * drift(m.s, 0.23)), 7 * u, -0.04, 80 * u, 9 * u, '#ffffff', 0.32);
    const p = special(m, 7, 2.2, 1), q = p < 0 ? 0 : p, n = m.replay < 9 ? 0 : [0, 2, 4][floor(m.s / 7) % 3], turn = p < 0 ? 0 : sin(q * TAU * 3) * 0.42 * (1 - q) ** 0.7;
    for (const i of n ? [0, n] : [0]) { const [x, y, r] = all[i], on = i === n; setBall(c, k, all[i], on ? turn : 0); if (on && p > 0.45) { const l = sin((q - 0.45) / 0.55 * PI); glow(c, x, y, r * u * 1.3, '#ffd27a', l * 0.65); glow(c, x, y, r * u * 0.42, '#ffffff', l); } }
    all.slice(0, own).forEach(([x, y, r, , d], i) => d && glow(c, x + r * u * (-0.3 + 0.42 * drift(m.s, 0.31, 2)), y - r * u * (0.5 + 0.12 * drift(m.s, 0.27, i)), r * u * 0.36, '#ffffff', 0.7));
  },
  trim(c, k, m) {
    edge(c, k, 'balls', (c) => {
      tube(c, k, -3.6, 1.4, [['#4a0510', 1]]);
      tube(c, k, -0.8, 5.4, [['#3b4047', 1], [shine(c, k, '#e8ecef', '#8b929b', '#dfe4e8', '#7a818a', '#c9cfd5'), 0.84], [shine(c, k, '#ffffff', '#c5ccd3', '#ffffff', '#aab2ba', '#ffffff'), 0.45], ['#ffffffd0', 0.16]]);
    });
    const v = 0.1 + 0.07 * drift(m.s, 0.2, 5); for (const q of [v, v + 0.55]) { c.save(); c.lineCap = 'round'; c.globalAlpha = 0.85; c.beginPath(); stretch(c, k, q, q + 0.05, -0.5 * k.s, 14); pen(c, '#ffffff', 1.5 * k.s); c.restore(); }
  },
};

/* ---------- Camo: matte field gear under a tree ---------- */
const lobes = (c: C, x: number, y: number, r: number, seed: number) => put(c, x, y, (rnd(seed) - 0.5) * 1.1, 1, () => { const f = [1, 2, 3, 4].map((i) => rnd(seed + i * 7) * TAU); c.scale(1.5, 0.85); c.beginPath(); blob(c, (a) => r * (0.72 + 0.24 * sin(a * 2 + f[0]) + 0.19 * sin(a * 3 + f[1]) + 0.13 * sin(a * 5 + f[2]) + 0.05 * sin(a * 9 + f[3])), 60); c.fill(); });
/** The shadow of a frond: even leaflets, so nobody takes it for a patch of the camouflage. */
const frond: Draw = (c) => {
  const z = c.getTransform().a; c.shadowColor = '#0a1203'; c.shadowBlur = 2.6 * z; c.shadowOffsetX = 400 * z; c.translate(-400, 0); c.fillStyle = c.strokeStyle = '#000'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-82, 10); c.quadraticCurveTo(0, -16, 80, 6); c.stroke();
  for (let i = 0; i < 9; i++) { const f = (i + 0.5) / 9, x = -76 + 150 * f, y = 10 * (1 - f) ** 2 - 32 * f * (1 - f) + 6 * f * f, l = 41 * sin(PI * (0.2 + 0.72 * f)); for (const s of [-1, 1]) { c.save(); c.translate(x, y); c.rotate(s * (1.02 - 0.4 * f)); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.4, -6.6, l, 0); c.quadraticCurveTo(l * 0.4, 6.6, 0, 0); c.fill(); c.restore(); } }
};
const rivet = (c: C, x: number, y: number, r: number, hues: [string, string, string]) => { c.save(); c.fillStyle = '#0009'; c.beginPath(); c.arc(x + r * 0.15, y + r * 0.35, r * 1.15, 0, TAU); c.fill(); const g = c.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.05, x, y, r); g.addColorStop(0, hues[0]); g.addColorStop(0.5, hues[1]); g.addColorStop(1, hues[2]); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore(); };
/** Dashes sewn along whatever path is laid. */
const sewn = (c: C, u: number, path: () => void, thread: string, long = 4.2, gap = 2.6, width = 1.2) => { c.save(); c.lineCap = 'round'; c.setLineDash([long * u, gap * u]); c.translate(0.3 * u, 0.7 * u); c.beginPath(); path(); pen(c, '#0a0c04b0', (width + 0.6) * u); c.translate(-0.3 * u, -0.7 * u); c.beginPath(); path(); pen(c, thread, width * u); c.restore(); };
/** Corners of the case, as shares of the way round. */
const corners = (k: Case) => once(k, 'corners', () => [[0, 0], [k.w, 0], [k.w, k.h], [0, k.h]].map(([x, y]) => { let best = 0, far = Infinity; k.line.forEach((p, i) => { const d = hypot(p[0] - x, p[1] - y); if (d < far) { far = d; best = i; } }); return best / k.line.length; }));
const camo: Skin = {
  id: 'camo', name: 'Camo', tier: 2, tint: '#a8b85a', red: '#3b4826', plate: '#8e9169',
  face(c, k, m) {
    const u = k.s;
    still(c, k, 'camo', (c) => {
      fill(c, k.w, k.h, '#84964b', '#6c7f3e');
      (['#a08a55', '#3c4d22', '#8a6c3e', '#232c16', '#b7a873'] as const).forEach((col, q) => { c.fillStyle = col; const r = [34, 32, 19, 18, 7][q], step = [70, 58, 70, 52, 60][q]; for (let y = 0, i = q * 500; y < k.h + 20 * u; y += step * 0.72 * u) for (let x = (rnd(y) - 1) * step * u; x < k.w + 20 * u; x += step * 1.15 * u, i++) lobes(c, x + (rnd(i) - 0.5) * step * 0.9 * u, y + (rnd(i + 0.5) - 0.5) * step * 0.7 * u, r * u * (0.7 + 0.65 * rnd(i + 0.2)), i); });
      c.lineWidth = 0.55 * u; for (const [o, col] of [[0, '#12180a20'], [0.6, '#f4f0c414']] as const) { c.strokeStyle = col; c.beginPath(); for (let x = 0; x < k.w; x += 4.5 * u) { c.moveTo(x + o * u, 0); c.lineTo(x + o * u, k.h); } for (let y = 0; y < k.h; y += 4.5 * u) { c.moveTo(0, y + o * u); c.lineTo(k.w, y + o * u); } c.stroke(); }
      grain(c, k, 0.1);
      if (k.p === 'body') { // A row of webbing loops, as on a field pack.
        const y = 42.5 * u, h = 8 * u, x0 = 48 * u, x1 = k.w - 9 * u;
        c.save(); c.shadowColor = '#0b0f04d0'; c.shadowBlur = 5 * sharp(c); c.shadowOffsetY = 2.5 * u * sharp(c); c.fillStyle = '#5d6539'; c.fillRect(x0, y, x1 - x0, h); c.restore();
        c.fillStyle = line(c, 0, y, 0, y + h, '#b3b583', '#959a66', '#6c7347'); c.fillRect(x0, y, x1 - x0, h);
        c.strokeStyle = '#2b311855'; c.lineWidth = 0.7 * u; c.beginPath(); for (let x = x0 - h; x < x1; x += 2 * u) { c.moveTo(max(x0, x), y + h); c.lineTo(x + h * 0.5, y + h / 2); c.lineTo(x, y); } c.stroke();
        for (let x = x0 + 12 * u; x < x1; x += 33 * u) { c.fillStyle = '#20260f60'; c.fillRect(x + 2.4 * u, y, 4 * u, h); c.fillStyle = '#fff6c830'; c.fillRect(x - 9 * u, y, 8 * u, h); sewn(c, u, () => { c.moveTo(x - 1.2 * u, y + 1.4 * u); for (let i = 1; i < 7; i++) c.lineTo(x + (i % 2 ? 1.4 : -1.2) * u, y + (1.4 + i * 0.9) * u); }, '#3a4020', 50, 0, 0.9); }
      }
      rounded(c, k, '#0c1004', '#d8d8a0', 12);
    });
    if (k.p === 'in') return;
    const p = special(m, 11, 3.2, 2), gust = p < 0 ? 0 : sin(p * PI) ** 2;
    c.save(); c.globalCompositeOperation = 'multiply';
    for (const [i, x, y, a, z] of [[0, k.shut ? 0.36 : 0.47, 25, 0.1, 0.74], [1, 0.97, 124, 1.75, 0.74]] as const) { c.globalAlpha = 0.72; stamp(c, k, 'frond', 92, x * k.w + (7 * drift(m.s, 0.33, i) + gust * 20 * sin(p * 9 + i)) * u, (y + 4 * drift(m.s, 0.41, i + 4)) * u, a + 0.07 * drift(m.s, 0.6, i) + gust * 0.2 * sin(p * 15 + i * 2), z, z, frond); }
    c.restore(); c.save(); c.globalCompositeOperation = 'soft-light';
    for (let i = 0; i < 3; i++) glow(c, k.w * (0.2 + i * 0.32) + (10 * drift(m.s, 0.29, i + 9) + gust * 18) * u, (18 + 17 * rnd(i + 3)) * u, (15 + 9 * rnd(i)) * u, '#fff3b0', 0.5 + 0.35 * drift(m.s, 0.5, i)); c.restore();
  },
  trim(c, k) {
    edge(c, k, 'camo', (c) => {
      const u = k.s; tube(c, k, -3, 11, [['#10140640', 1]]); tube(c, k, -1.9, 9, [['#2a3016', 1], [shine(c, k, '#8b9260', '#6c7546', '#555d34', '#6c7546'), 0.88]]);
      c.lineWidth = 0.7 * u; c.strokeStyle = '#1d220e70'; c.beginPath(); round(k, 0, 2.1 * u, (x, y, a) => { const o = (d: number, t: number): Point => [x + cos(a) * d * u - sin(a) * t * u, y + sin(a) * d * u + cos(a) * t * u]; c.moveTo(...o(1.8, 0)); c.lineTo(...o(-1.9, 1.6)); c.lineTo(...o(-5.6, 0)); }); c.stroke();
      sewn(c, u, () => outline(c, k, -4.3 * u, 3), '#e2d8a4'); sewn(c, u, () => outline(c, k, 0.4 * u, 3), '#cfc58f', 4.2, 2.6, 0.9);
      for (const q of corners(k)) spot(k, q, -4.2 * u, (x, y) => rivet(c, x, y, 4 * u, ['#e9e4c4', '#8a8a66', '#35381f']));
    });
  },
};

/* ---------- Tiger: real fur, stripes coming in from the sides ---------- */
/** A stripe along a curve, widest near its root. */
const taper = (c: C, a: Point, b: Point, d: Point, w: number, root = 0.75) => { const l: Point[] = [], r: Point[] = []; for (let i = 0; i <= 12; i++) { const t = i / 12, x = mix(mix(a[0], b[0], t), mix(b[0], d[0], t), t), y = mix(mix(a[1], b[1], t), mix(b[1], d[1], t), t), n = atan2(mix(b[1] - a[1], d[1] - b[1], t), mix(b[0] - a[0], d[0] - b[0], t)) + PI / 2, z = (w / 2) * mix(root, 1, min(1, t * 3)) * (1 - t ** 2.4); l.push([x + cos(n) * z, y + sin(n) * z]); r.unshift([x - cos(n) * z, y - sin(n) * z]); } c.beginPath(); [...l, ...r].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
function stripes(c: C, k: Case) {
  const u = k.s, X = middle(k) + 4 * u, W = k.w, P = (x: number, y: number): Point => [x, y];
  fill(c, W, k.h, '#ff9d2c', '#f98416', '#ee6f0d'); glow(c, X, 40 * u, 26 * u, '#ffd894', 0.9); for (const x of [0, W]) for (let y = k.low; y < k.h; y += 40 * u) glow(c, x, y, 20 * u, '#ffc46a', 0.45); c.fillStyle = '#1d0d06';
  if (k.p === 'body') {
    taper(c, P(X, -3 * u), P(X + u, 26 * u), P(X, 60 * u), 6.5 * u);
    for (const g of [-1, 1]) {
      for (const [y, l, w] of [[5, 22, 8.5], [19, 27, 9], [33, 23, 7.5]]) taper(c, P(X + g * 2 * u, (y + 5) * u), P(X + g * l * 0.6 * u, (y - 4) * u), P(X + g * l * u, (y + 9) * u), w * u, 0.4);
      for (let n = 0; n < 12; n++) { const q = 32 + n * 15.5 + 4 * rnd(n + g), up = n % 3 === 1, w = 7 + 4 * rnd(n * 3 + g); if (up) taper(c, P(X + g * (q + 5) * u, 62 * u), P(X + g * (q - 2) * u, 42 * u), P(X + g * (q + 3) * u, (14 + 8 * rnd(n)) * u), w * u); else { taper(c, P(X + g * q * u, -3 * u), P(X + g * (q - 5) * u, 24 * u), P(X + g * (q + 9) * u, (43 + 13 * rnd(n + 2)) * u), w * u); if (n % 3 === 2) taper(c, P(X + g * (q - 1) * u, 15 * u), P(X + g * (q + 7) * u, 22 * u), P(X + g * (q + 13) * u, 36 * u), w * 0.6 * u, 0.3); } }
    }
  }
  for (const g of [0, 1]) for (let y = k.p === 'body' ? k.low + 6 * u : 4 * u, i = g * 60; y < k.h - 6 * u; y += (12 + 7 * rnd(i + 2)) * u, i++) { const Q = (q: number) => (g ? W - q * u : q * u), l = 26 + 42 * rnd(i), w = (6 + 4.5 * rnd(i + 4)) * u; taper(c, P(Q(-4), y), P(Q(l * 0.4), y + 1 * u), P(Q(l), y + (9 + 8 * rnd(i + 1)) * u), w); if (i % 3 === 0) taper(c, P(Q(5), y + 2 * u), P(Q(l * 0.35), y + 9 * u), P(Q(l * 0.6), y + 15 * u), w * 0.6, 0.4); }
  for (let x = 14 * u, i = 200; x < W; x += (15 + 9 * rnd(i)) * u, i++) taper(c, P(x, k.h + 3 * u), P(x + (x < W / 2 ? 4 : -4) * u, k.h - 12 * u), P(x + (x < W / 2 ? 14 : -14) * u, k.h - (22 + 12 * rnd(i)) * u), (7 + 4 * rnd(i + 1)) * u);
}
/** Which way the fur lies: down from the forehead and out over the sides. */
const lie = (k: Case, x: number, y: number) => PI / 2 - ((x - middle(k)) / k.w) * (y < k.low ? 1.5 : 0.9) + 0.22 * sin(x / k.s / 9 + 2 * sin(y / k.s / 13));
function hairs(c: C, k: Case, step: number, go: (x: number, y: number, a: number, n: number) => void) { c.lineCap = 'round'; const z = step * k.s; let n = 0; for (let y = -3 * k.s; y < k.h; y += z) for (let x = 0; x < k.w; x += z) { n++; const X = x + (rnd(n) - 0.5) * z * 1.6, Y = y + (rnd(n + 0.3) - 0.5) * z * 1.6; if (open(k, X, Y, 2 * k.s)) go(X, Y, lie(k, X, Y) + (rnd(n + 0.7) - 0.5) * 0.7, n); } }
const tiger: Skin = {
  id: 'tiger', name: 'Tiger Stripes', tier: 2, tint: '#ffb04a', red: '#7a3a08', plate: '#3a2618',
  face(c, k, m) {
    const u = k.s, calm = k.p === 'in';
    still(c, k, 'tiger', (c) => {
      stripes(c, k); const q = document.createElement('canvas'), W = q.width = Math.ceil(k.w / u), H = q.height = Math.ceil(k.h / u), g = q.getContext('2d', { willReadFrequently: true })!; g.scale(1 / u, 1 / u); stripes(g, k); const d = g.getImageData(0, 0, W, H).data;
      hairs(c, k, calm ? 3 : 1.75, (x, y, a, n) => { const o = (clamp(y / u, 0, H - 1) | 0) * W * 4 + (clamp(x / u, 0, W - 1) | 0) * 4, v = 0.8 + 0.36 * rnd(n + 0.9), e = d[o] < 90 ? 16 * v : 0, l = (2.6 + 2.8 * rnd(n + 0.1)) * u; c.strokeStyle = `rgb(${min(255, d[o] * v + e * 2) | 0},${min(255, d[o + 1] * v + e) | 0},${min(255, d[o + 2] * v + e * 0.6) | 0})`; c.lineWidth = (0.7 + 0.5 * rnd(n + 0.4)) * u; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + cos(a) * l * 0.5, y + sin(a) * l * 0.5, x + cos(a + 0.35) * l, y + sin(a + 0.35) * l); c.stroke(); });
      rounded(c, k, '#2a0c00', '#ffd9a0', 13);
    });
    if (calm) return;
    const p = special(m, 9, 2.8, 3), t = p < 0 ? 0 : ease(p);
    lit(c, k, 'tiger+', (g) => {
      for (let i = 0; i < 4; i++) beam(g, k.w * (0.5 + 0.5 * drift(m.s, 0.21 + i * 0.05, i * 3)), (i ? 14 + 12 * i : 24) * u, 1.3, 34 * u, 15 * u, '#ffffff', 0.55);
      for (let i = 0; i < 3; i++) { beam(g, 3 * u, k.h * wrap01(m.s * 0.052 + i / 3), 0, 22 * u, 26 * u, '#ffffff', 0.6); beam(g, k.w - 3 * u, k.h * wrap01(m.s * 0.047 + i / 3 + 0.2), 0, 22 * u, 26 * u, '#ffffff', 0.6); }
      if (p >= 0) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const f = t * 1.5 - i * 0.14; if (f > 0) beam(g, middle(k) + s * f * k.w * 0.8, 28 * u, PI / 2 - s * 0.35, 48 * u, 7 * u, '#ffffff', sin(p * PI)); }
    }, (c) => hairs(c, k, 2.3, (x, y, a, n) => { const l = (3 + 3 * rnd(n)) * u; c.strokeStyle = n % 3 ? '#ffd48cb0' : '#fff2d0d0'; c.lineWidth = 0.65 * u; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + cos(a) * l * 0.5, y + sin(a) * l * 0.5, x + cos(a + 0.35) * l, y + sin(a + 0.35) * l); c.stroke(); }), 'screen', 0.9);
  },
  trim(c, k) {
    edge(c, k, 'tiger', (c) => {
      const u = k.s; tube(c, k, -0.6, 5.2, [['#120804', 1], ['#3c2111', 0.8], ['#6b4022', 0.4], ['#b98450', 0.12]]);
      round(k, -0.9 * u, 12 * u, (x, y, a) => put(c, x, y, a, u, () => { for (const [o, col, w] of [[0.8, '#0a0402c0', 2.6], [0, '#c98a3c', 1.9], [-0.4, '#ffdc98', 0.6]] as const) { c.beginPath(); c.moveTo(-3.6, -2 + o); c.quadraticCurveTo(1.2, -0.8 + o, 2.8, 2 + o); c.lineCap = 'round'; pen(c, col, w); } }));
    });
  },
};
const wrap01 = (x: number) => x - floor(x);

/* ---------- Leopard: suede that remembers being touched ---------- */
function rosette(c: C, x: number, y: number, r: number, seed: number, u: number, dark: string, warm: string) {
  if (r < 4 * u) { c.fillStyle = dark; put(c, x, y, rnd(seed) * TAU, 1, () => { c.beginPath(); blob(c, (a) => r * (0.8 + 0.22 * sin(a * 2 + seed) + 0.1 * sin(a * 3)), 26); c.fill(); }); return; }
  put(c, x, y, rnd(seed) * TAU, 1, () => {
    c.scale(1, 0.84 + 0.14 * rnd(seed + 2)); c.fillStyle = warm; c.beginPath(); blob(c, (a) => r * (0.8 + 0.13 * sin(a * 2 + seed) + 0.05 * sin(a * 3 + seed)), 40); c.fill(); c.fillStyle = dark;
    const n = 3 + floor(rnd(seed + 6) * (r > 7 * u ? 2.4 : 1.4)); for (let i = 0; i < n; i++) { const a0 = (i / n) * TAU + 0.5 * rnd(seed + i), l = (TAU / n) * (0.6 + 0.26 * rnd(seed + i + 9)), th = r * (0.2 + 0.14 * rnd(seed + i + 4)), lean = 0.6 + 0.9 * rnd(seed + i + 14), out: Point[] = [], inn: Point[] = []; for (let j = 0; j <= 9; j++) { const t = j / 9, a = a0 + l * t, f = sqrt(sin(PI * clamp(t, 0.04, 0.96) ** lean)) * th * (0.75 + 0.4 * rnd(seed + i + j * 0.37)), R = r * (0.82 + 0.13 * sin(a * 2 + seed) + 0.05 * sin(a * 5 + seed * 3)); out.push(at(a, R + f * 0.42)); inn.unshift(at(a, R - f * 0.75)); } c.beginPath(); const e = [...out, ...inn], M = (i: number): Point => { const p = e[i % e.length], q = e[(i + 1) % e.length]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }; c.moveTo(...M(0)); for (let j = 1; j <= e.length; j++) c.quadraticCurveTo(...e[j % e.length], ...M(j)); c.fill(); }
  });
}
const spotsOf = (k: Case) => once(k, 'spots', () => scatter(k, 31, 5200, (x, y, n) => { const mid = y < k.low ? 1 - abs(x - middle(k)) / k.w : 0.45; return (n < 0.05 ? 7 + 4 * mid : n < 0.45 ? 5.2 + 2 * mid : n < 0.7 ? 4.3 : 2); }, 1.4, k.p === 'body' ? [[middle(k) + 2 * k.s, 29 * k.s, 13 * k.s], [middle(k) + 31 * k.s, 15 * k.s, 10 * k.s], [middle(k) + 39 * k.s, 42 * k.s, 11 * k.s], [middle(k) - 27 * k.s, 40 * k.s, 9.5 * k.s]] : []));
const hide = (c: C, k: Case, dark: string, warm: string) => spotsOf(k).forEach(([x, y, r], i) => rosette(c, x, y, r, i * 1.7 + 3, k.s, dark, warm));
const leopard: Skin = {
  id: 'leopard', name: 'Leopard', tier: 2, tint: '#ffd27a', red: '#6b4214', plate: '#e6c583',
  face(c, k, m) {
    const u = k.s;
    still(c, k, 'leopard', (c) => {
      fill(c, k.w, k.h, '#f6c069', '#e9a94c', '#cc8733'); for (let i = 0; i < 46; i++) beam(c, rnd(i) * k.w, rnd(i + 0.4) * (i % 2 ? k.low : k.h), 0.4 + rnd(i + 3), (24 + 30 * rnd(i + 1)) * u, 7 * u, i % 3 ? '#8a4c10' : '#ffdf9c', 0.2);
      c.save(); c.translate(0.8 * u, 1 * u); hide(c, k, '#ffd99080', '#ffd99000'); c.restore(); hide(c, k, '#2c1407', '#c47a28'); if (k.p === 'in') { c.save(); c.globalAlpha *= 0.35; c.fillStyle = this.red; c.fillRect(0, 0, k.w, k.h); c.restore(); } grain(c, k, 0.13, 0.34); rounded(c, k, '#321503', '#ffe6b0', 13);
    });
    if (k.p === 'in') return;
    const p = special(m, 10, 4, 4), x0 = k.w * 0.16, x1 = k.w * 0.8;
    lit(c, k, 'leopard+', (g) => {
      beam(g, k.w * (0.5 + 0.42 * drift(m.s, 0.19)), 20 * u, 1.15, 62 * u, 24 * u, '#ffffff', 0.85); beam(g, k.w * (0.55 + 0.45 * drift(m.s, 0.13, 6)), 44 * u, -0.5, 60 * u, 14 * u, '#ffffff', 0.6);
      for (const s of [0, 1]) beam(g, s ? k.w - 4 * u : 4 * u, k.h * (0.6 + 0.4 * drift(m.s, 0.16, s * 4 + 1)), 1.5, 70 * u, 17 * u, '#ffffff', 0.85);
      if (p >= 0) for (let i = 0; i < 26; i++) { const t = i / 25, on = clamp((ease(p * 2.2) - t) * 9) * (1 - ease((p - 0.45) / 0.55)); glow(g, mix(x0, x1, t), (28 + 13 * sin(t * 6.5)) * u, 11 * u, '#ffffff', on); }
    }, (c) => { fill(c, k.w, k.h, '#ffdd98', '#ffcf7c'); hide(c, k, '#7a4c26', '#e2a35a'); c.lineWidth = 0.5 * u; for (let i = 0; i < 2600; i++) { const x = rnd(i) * k.w, y = rnd(i + 0.6) * (i % 3 ? k.low : k.h); c.strokeStyle = i % 2 ? '#fff6dc90' : '#c98a4070'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2.6 * u, y + 1.4 * u); c.stroke(); } grain(c, k, 0.09, 0.34); }, 'source-over', 0.55);
  },
  trim(c, k, m) {
    const u = k.s;
    edge(c, k, 'leopard', (c) => {
      tube(c, k, -1, 7.5, [['#2b1406', 1], ['#5a3212', 0.85]]);
      round(k, -0.8 * u, 5.6 * u, (x, y, a, i) => put(c, x, y, a, u, () => { const w = i % 2 ? 1.3 : 2.3; for (const [o, col, t] of [[0.7, '#1a0a02d0', 2], [0, line(c, -3, -3, 3, 3, '#fff0be', '#d9a23c', '#7a4c10', '#f3cf7c'), 1.5], [-0.35, '#fff6d8b0', 0.45]] as const) { c.beginPath(); c.ellipse(o * 0.5, o, w, 3.5, 0, 0, TAU); pen(c, col, t); } }));
    });
    for (let i = 0; i < 9; i++) { const l = glint(m.s, 5.5 + 3 * rnd(i), i + 2); if (l > 0.02) spot(k, rnd(i * 5 + 1), 0.3 * u, (x, y) => { glow(c, x, y, 5.5 * u, '#ffe7a0', l * 0.8); glow(c, x, y, 2 * u, '#ffffff', l); }); }
  },
};

/* ---------- Dragon Scales: old plate armour, keeled scutes edged with steel ---------- */
const scuteOf = (c: C) => { c.beginPath(); c.moveTo(0, -21); c.lineTo(14, -17); c.lineTo(18, -4); c.quadraticCurveTo(13, 12, 0, 25); c.quadraticCurveTo(-13, 12, -18, -4); c.lineTo(-14, -17); c.closePath(); };
/** `side`: which flank of the keel has the light; the wear differs with `n`. */
const scute = (n: number, side: 0 | 1): Draw => (c) => {
  c.save(); c.shadowColor = '#000a06'; c.shadowBlur = 9; c.shadowOffsetY = 5; scuteOf(c); c.fillStyle = '#04150e'; c.fill(); c.restore(); scuteOf(c); c.save(); c.clip();
  const hue = [['#6cc495', '#2b8a5c', '#125238'], ['#5dbba0', '#227e69', '#0e4b3f'], ['#86c072', '#3c8a47', '#19552b']][n % 3], dim = ['#24704d', '#125037', '#08301f'];
  for (const s of [0, 1]) { const g = s === side ? hue : dim, x = s ? 1 : -1; c.fillStyle = line(c, x * 20, -12, 0, 22, ...(s === side ? [g[1], g[0], g[2]] : g)); c.beginPath(); c.moveTo(0, -24); c.lineTo(x * 24, -24); c.lineTo(x * 24, 28); c.lineTo(0, 28); c.fill(); }
  c.fillStyle = line(c, 0, -21, 0, 0, '#000a06d0', '#000a0600'); c.fillRect(-24, -24, 48, 20);
  c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x = (rnd(n * 9 + i) - 0.5) * 26, y = rnd(n * 9 + i + 50) * 26 - 10, a = 0.9 + 0.7 * rnd(n + i * 3), l = 3 + 8 * rnd(n * 5 + i); for (const [o, col, w] of [[0.6, '#00100a90', 0.9], [0, '#c4dccc80', 0.5]] as const) { c.beginPath(); c.moveTo(x + o, y + o); c.lineTo(x + o + cos(a) * l, y + o + sin(a) * l); pen(c, col, w); } }
  c.restore();
  c.save(); scuteOf(c); c.clip(); scuteOf(c); pen(c, '#050b0c', 6.4); scuteOf(c); pen(c, line(c, -16, -10, 16, 20, ...(side ? ['#39444a', '#7d8b91', '#d5dfe2'] : ['#d5dfe2', '#7d8b91', '#2f383d'])), 4.6); scuteOf(c); pen(c, '#ffffff50', 0.9); c.restore();
  c.beginPath(); c.moveTo(-1.7, -14); c.lineTo(0, -17); c.lineTo(1.7, -14); c.lineTo(1, 14); c.lineTo(0, 21); c.lineTo(-1, 14); c.closePath(); c.fillStyle = line(c, -1.7, 0, 1.7, 0, ...(side ? ['#0a2a1c', '#d8efdf'] : ['#d8efdf', '#0a2a1c'])); c.fill();
  if (n % 4 === 1) { c.fillStyle = '#04120c'; c.beginPath(); c.moveTo(13, 9); c.lineTo(7.5, 8); c.lineTo(9, 11.5); c.lineTo(6.5, 14); c.lineTo(11, 15); c.fill(); }
};
const SCUTES = [0, 1].map((s) => [0, 1, 2, 3, 4, 5].map((n) => scute(n, s as 0 | 1)));
interface Plate { x: number; y: number; a: number; z: number; n: number }
/** Largest down the spine, smaller and turned outward to each side; a last file runs down both edges. Lowest first: each hangs over the one below. */
const plates = (k: Case) => once(k, 'plates', () => {
  const u = k.s, m = k.p === 'body' ? middle(k) : k.w / 2, all: Plate[] = []; let id = 0;
  for (let row = Math.ceil(k.h / 30 / u); row >= -1; row--) for (let j = 9; j >= 0; j--) for (const g of [-1, 1]) { const o = j + (row % 2 ? 0.5 : 0); if (!o && g > 0) continue; const x = m + g * (o * 45 - o * o * 1.8) * u, z = 1.42 - 0.08 * o; if (x < -26 * u || x > k.w + 26 * u) continue; all.push({ x, y: (-4 + row * 30 - o * o * 0.6) * u, a: -g * 0.085 * o, z, n: floor(rnd(id++ * 3.3 + 1) * 6) }); }
  if (k.p === 'body') for (let y = k.h - 4 * u; y > k.low + 6 * u; y -= 17 * u) for (const g of [0, 1]) all.push({ x: g ? k.w - 8.5 * u : 8.5 * u, y, a: 0, z: 0.6, n: floor(rnd(id++ * 3.3 + 1) * 6) });
  return all;
});
const mail = (c: C, k: Case, side: 0 | 1) => { fill(c, k.w, k.h, '#04150e', '#04150e'); plates(k).forEach((q) => stamp(c, k, `scute${q.n}${side}`, 30, q.x, q.y, q.a, q.z, q.z, SCUTES[side][q.n], true)); rounded(c, k, '#000a06', '#c8e0d0', 12); };
const scales: Skin = {
  id: 'scales', name: 'Dragon Scales', tier: 2, tint: '#5fc49a', red: '#0a4f48', plate: '#e0b85a',
  face(c, k, m) {
    const u = k.s; still(c, k, 'scales', (c) => mail(c, k, 0)); if (k.p === 'in') return;
    // A lamp carried past: the other flank of every keel takes the light.
    const a = 0.5 + 0.6 * drift(m.s, 0.27), p = special(m, 9, 3.6, 5);
    lit(c, k, 'scales+', (g) => { for (let i = 0; i < 2; i++) { beam(g, k.w * a, 26 * u, 1.35, 90 * u, 52 * u, '#ffffff', 1); beam(g, 6 * u, k.h * mix(1, 0.3, a), PI / 2, 80 * u, 26 * u, '#ffffff', 1); beam(g, k.w - 6 * u, k.h * mix(0.3, 1, a), PI / 2, 80 * u, 26 * u, '#ffffff', 1); } }, (c) => mail(c, k, 1), 'source-over');
    // Now and then something breathes under the plates.
    if (p >= 0) lit(c, k, 'scales*', (g) => { const l = sin(p * PI) ** 2; beam(g, middle(k), 30 * u, 0, (60 + 190 * ease(p * 1.4)) * u, 60 * u, '#ffffff', l); for (const x of [6 * u, k.w - 6 * u]) beam(g, x, k.h * mix(0.2, 0.9, ease(p)), PI / 2, 110 * u, 30 * u, '#ffffff', l); }, (c) => plates(k).forEach((q) => put(c, q.x, q.y, q.a, q.z * u, () => { c.save(); c.translate(0, 1.5); for (const [w, al] of [[13, '30'], [8, '60'], [4, 'ff']] as const) { scuteOf(c); pen(c, '#8dffb0' + al, w); } c.restore(); c.save(); c.globalCompositeOperation = 'destination-out'; scuteOf(c); c.fill(); c.restore(); })));
  },
  trim(c, k, m) {
    const u = k.s;
    edge(c, k, 'scales', (c) => {
      round(k, 0.6 * u, 27 * u, (x, y, a, i) => put(c, x, y, a, u * (i % 2 ? 0.85 : 1.15), () => { c.fillStyle = '#04120cb0'; c.beginPath(); c.moveTo(-1, -7); c.lineTo(5.4, 1); c.lineTo(-1, 8); c.fill(); c.fillStyle = line(c, 0, -4, 0, 4, '#fbf4dd', '#d9c9a0', '#8a7650'); c.beginPath(); c.moveTo(-1, -7); c.quadraticCurveTo(1.6, -3, 4.8, 0); c.quadraticCurveTo(1.6, 3, -1, 7); c.fill(); }));
      tube(c, k, -2, 6.6, [['#050a0b', 1], [shine(c, k, '#a9b6bb', '#4a565c', '#8d9aa0', '#2d363b', '#728087'), 0.86], ['#3a454b', 0.6], ['#dfe8ea90', 0.12]]);
      round(k, -2.4 * u, 31 * u, (x, y) => rivet(c, x, y, 1.7 * u, ['#ffffff', '#93a1a7', '#1f272b']));
    });
    const v = 0.1 + 0.12 * drift(m.s, 0.16, 7); c.save(); c.lineCap = 'round'; for (const q of [v, v + 0.5]) for (let i = 0; i < 4; i++) { c.globalAlpha = 0.22; c.beginPath(); stretch(c, k, q - 0.03 + i * 0.006, q + 0.03 - i * 0.006, -2.8 * u, 10); pen(c, '#eefaff', 1.2 * u); } c.restore();
  },
};

/* ---------- Checkers: enamel tiles, each set at its own slight angle ---------- */
interface Tile { x: number; y: number; z: number; dark: boolean; tilt: number }
const tiles = (k: Case) => once(k, 'tiles', () => { const n = Math.round(k.w / 14.2 / k.s / 2) * 2, z = k.w / n, all: Tile[] = [], rows = Math.ceil(k.h / z), top = k.p === 'body' ? Math.round(k.low / z) : 0; for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const side = j >= top && (i === 0 || i === n - 1 || j === rows - 1), t = i * 7.1 + j * 3.3; if (side) for (const a of [0, 1]) for (const b of [0, 1]) all.push({ x: (i + a / 2) * z, y: (j + b / 2) * z, z: z / 2, dark: (a + b) % 2 === 1, tilt: rnd(t + a + b * 2) }); else all.push({ x: i * z, y: j * z, z, dark: (i + j) % 2 === 1, tilt: rnd(t) }); } return all; });
function tile(c: C, x: number, y: number, z: number, hue: 0 | 1 | 2, tilt: number) {
  const [a, b, d] = [['#ffffff', '#eceff2', '#b9c1ca'], ['#4a525c', '#1c2026', '#07090b'], ['#ff7a62', '#df2a28', '#8a0d14']][hue], g = z * 0.045, e = z * 0.13; x += g; y += g; z -= g * 2;
  c.fillStyle = b; c.fillRect(x, y, z, z); c.fillStyle = a; c.beginPath(); c.moveTo(x, y + z); c.lineTo(x, y); c.lineTo(x + z, y); c.lineTo(x + z - e, y + e); c.lineTo(x + e, y + e); c.lineTo(x + e, y + z - e); c.fill(); c.fillStyle = d; c.beginPath(); c.moveTo(x + z, y); c.lineTo(x + z, y + z); c.lineTo(x, y + z); c.lineTo(x + e, y + z - e); c.lineTo(x + z - e, y + z - e); c.lineTo(x + z - e, y + e); c.fill();
  c.save(); c.globalAlpha *= (hue === 0 ? 0.75 : 0.42) * (0.35 + 0.65 * tilt); c.fillStyle = line(c, x, y, x + z * 0.7, y + z * 0.8, hue === 0 ? '#aeb9c4' : '#ffffff', hue === 0 ? '#ffffff00' : '#ffffff18', '#ffffff00'); c.fillRect(x + e, y + e, z - e * 2, z - e * 2); c.restore();
}
const checkers: Skin = {
  id: 'checkers', name: 'Checkers', tier: 2, tint: '#ff5a4a', red: '#22262c', plate: '#d4342f',
  face(c, k, m) {
    const u = k.s, all = tiles(k), X = middle(k) + 24 * u, slash = (y: number) => X - (y - 28 * u) * 0.42;
    still(c, k, 'checkers', (c) => {
      fill(c, k.w, k.h, '#0a0c0f', '#0a0c0f'); all.forEach((t) => tile(c, t.x, t.y, t.z, t.dark ? 1 : 0, t.tilt));
      if (k.p === 'body') for (const [o, w, stops] of [[2, 28, ['#050607']], [2, 26, ['#ffffff', '#d5dbe1']], [2, 21, ['#ff5a48', '#dc2526', '#a81219']], [21, 7, ['#050607']], [21, 5.5, ['#ff5a48', '#c81c20']]] as [number, number, string[]][]) { const b = 60 * u; c.beginPath(); c.moveTo(slash(0) + (o - w / 2) * u, 0); c.lineTo(slash(0) + (o + w / 2) * u, 0); c.lineTo(slash(b) + (o + w / 2) * u, b); c.lineTo(slash(b) + (o - w / 2) * u, b); c.closePath(); c.fillStyle = line(c, 0, 0, 0, b, stops[0], ...stops); c.fill(); }
      if (k.p === 'body') { c.fillStyle = line(c, 0, 0, 0, 26 * u, '#ffffff80', '#ffffff08'); c.beginPath(); c.moveTo(slash(0) - 8.5 * u, 0); c.lineTo(slash(0) + 12.5 * u, 0); c.lineTo(slash(18 * u) + 12.5 * u, 18 * u); c.lineTo(slash(26 * u) - 8.5 * u, 26 * u); c.fill(); }
      if (k.p === 'in') { c.save(); c.globalAlpha *= 0.55; c.fillStyle = this.red; c.fillRect(0, 0, k.w, k.h); c.restore(); } rounded(c, k, '#000000', '#ffffff', 9);
    });
    if (k.p === 'in') return;
    const seen = once(k, 'lit', () => all.filter((t) => open(k, t.x + t.z / 2, t.y + t.z / 2) && !(t.y < k.low && abs(t.x + t.z / 2 - slash(t.y + t.z / 2) - 6 * u) < 28 * u)).map((t) => ({ ...t, at: (t.x + t.y * 0.8) / k.w + t.tilt * 0.55 })));
    const L = 0.9 + 0.9 * drift(m.s, 0.24); for (const t of seen) { const l = 1 - abs(t.at - L) * 5.5; if (l > 0.05) { c.globalAlpha = l * (t.dark ? 0.5 : 0.95); c.fillStyle = t.dark ? '#b9d2ea' : '#ffffff'; c.fillRect(t.x + t.z * 0.17, t.y + t.z * 0.17, t.z * 0.66, t.z * 0.66); } } c.globalAlpha = 1;
    const p = special(m, 6, 3, 6), big = once(k, 'big', () => seen.filter((t) => t.y < k.low - 2 * u && t.y > 0 && (t.x > 95 * u || t.y > 26 * u) && t.x > 52 * u && t.x < k.w * (k.shut ? 0.48 : 0.72)));
    if (p >= 0 && big.length) for (let i = 0; i < 3; i++) { const t = big[floor(rnd(i * 5 + (m.replay < 3 ? 2 : floor(m.s / 6))) * big.length)], f = p * 1.3 - i * 0.13, a = (ease(f * 5) + ease((f - 0.72) * 5)) * PI, q = cos(a), back = q < 0, z = t.z; if (f <= 0 || a >= TAU) continue; c.fillStyle = '#050608'; c.fillRect(t.x, t.y, z, z); put(c, t.x + z / 2, t.y + z / 2, 0, 1, () => { c.scale(max(0.03, abs(q)), 1 + 0.12 * abs(sin(a))); tile(c, -z / 2, -z / 2, z, back ? 2 : t.dark ? 1 : 0, 0.4 + 0.6 * abs(sin(a))); }); }
  },
  trim(c, k, m) {
    const u = k.s;
    edge(c, k, 'checkers', (c) => {
      tube(c, k, -1.3, 8, [['#08090b', 1], [shine(c, k, '#f8fafb', '#8d959e', '#e8ecef', '#6b727b'), 0.86], ['#5a070c', 0.62]]); tube(c, k, -1.3, 4.6, [[shine(c, k, '#ff4a3c', '#d4342f', '#a3161a', '#e03a30'), 1], ['#ff9a86', 0.3]]);
      for (const q of corners(k)) spot(k, q, -4.6 * u, (x, y, a) => { rivet(c, x, y, 4.2 * u, ['#ffffff', '#b4bcc5', '#4c535b']); put(c, x, y, a + PI / 4, u, () => { c.fillStyle = '#23282e'; c.fillRect(-2.6, -0.65, 5.2, 1.3); }); });
    });
    const v = m.s * 0.045; c.save(); c.lineCap = 'round'; for (const o of [0, 0.022]) { c.globalAlpha = 0.75; c.beginPath(); stretch(c, k, v + o, v + o + 0.014, -1.8 * u, 5); pen(c, '#ffd2c4', 1.3 * u); } c.restore();
  },
};

/* ---------- Polka Dots: gumdrops ---------- */
const drop = (hi: string, mid: string, low: string, cast: string): Draw => (c) => {
  c.save(); c.shadowColor = '#7a0a44d0'; c.shadowBlur = 9; c.shadowOffsetX = 3; c.shadowOffsetY = 7; c.fillStyle = low; c.beginPath(); c.arc(0, 0, 19.5, 0, TAU); c.fill(); c.restore();
  let g = c.createRadialGradient(-6, -8, 1, 0, 0, 20); g.addColorStop(0, hi); g.addColorStop(0.55, mid); g.addColorStop(1, low); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill();
  g = c.createRadialGradient(5, 9, 1, 5, 9, 13); g.addColorStop(0, cast); g.addColorStop(1, cast.slice(0, 7) + '00'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 19, 0, TAU); c.fill();
  c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 15, PI * 1.05, PI * 1.48); pen(c, '#ffffffe8', 4.2); c.beginPath(); c.arc(0, 0, 15, PI * 1.62, PI * 1.64); pen(c, '#ffffffe8', 3.8);
};
const DROPS = [drop('#ffffff', '#fffafd', '#e6a6cb', '#ffffffc0'), drop('#fff6c0', '#ffd84e', '#ee9f1e', '#fff3a0d0'), drop('#d8fcff', '#74e2f8', '#259fd0', '#d0fbffd0'), drop('#ff9ccb', '#ef3d8e', '#a8145e', '#ff9ad0c0')];
const dotsOf = (k: Case) => once(k, 'dots', () => { const u = k.s, x = middle(k), first: [number, number, number][] = k.p === 'body' ? [[x - 8 * u, 33 * u, 15 * u], [x + 23 * u, 15 * u, 9 * u], [x + 45 * u, 37 * u, 12.5 * u], [x + 71 * u, 16 * u, 10.5 * u], [x - 36 * u, 41 * u, 7.5 * u]] : []; return scatter(k, 77, 4200, (_X, Y, n) => (n < 0.04 ? (Y < k.low ? 8 : 7) : n < 0.4 ? 5 : n < 0.8 ? 3.4 : 2.1), 3.6, first).map(([X, Y, r], i) => ({ x: X, y: Y, r: r / u, hue: i < 5 && k.p === 'body' ? [0, 1, 2, 0, 1][i] : r < 2.5 * u ? (rnd(i) < 0.5 ? 0 : 3) : floor(rnd(i * 3.1 + 2) * 3.7) })); });
const dots: Skin = {
  id: 'dots', name: 'Polka Dots', tier: 2, tint: '#ff8fc4', red: '#8c2257', plate: '#fff3f8',
  face(c, k, m) {
    const u = k.s, all = dotsOf(k), one = (g: C, d: (typeof all)[number], zx = 1, zy = 1) => stamp(g, k, 'drop' + d.hue, 28, d.x, d.y, 0, (d.r / 20) * zx, (d.r / 20) * zy, DROPS[d.hue], zx === 1);
    still(c, k, 'dots', (c) => {
      fill(c, k.w, k.h, '#ff86ba', '#ff5fa3', '#e23f8a', '#cf2f7b'); c.fillStyle = line(c, 0, 0, 0, 22 * u, '#ffffff80', '#ffffff00'); c.beginPath(); c.moveTo(0, 0); c.lineTo(k.w, 0); c.lineTo(k.w, 20 * u); c.bezierCurveTo(k.w * 0.8, 6 * u, k.w * 0.4, 26 * u, 0, 12 * u); c.fill();
      all.forEach((d) => one(c, d)); if (k.p === 'in') { c.save(); c.globalAlpha *= 0.35; c.fillStyle = this.red; c.fillRect(0, 0, k.w, k.h); c.restore(); } rounded(c, k, '#7a0a44', '#ffffff', 9);
    });
    if (k.p === 'in') return;
    const seen = once(k, 'domes', () => all.filter((d) => d.r > (d.y < k.low ? 4 : 4.9) && open(k, d.x, d.y))), p = special(m, 6.5, 2.4, 7);
    if (p >= 0) for (const d of seen) if (d.y < k.low) { const f = p * 2.4 - abs(d.x - middle(k)) / k.w * 1.9; if (f > 0 && f < 1) { const b = sin(f * PI * 3) * (1 - f) * 0.24; one(c, d, 1.03 + max(0, -b) + abs(b) * 0.3, 1.03 + max(0, b) + abs(b) * 0.3); } }
    const lx = drift(m.s, 0.37), ly = drift(m.s, 0.29, 3); for (const d of seen) { const r = d.r * u; glow(c, d.x + r * (0.18 + 0.4 * lx), d.y + r * (0.15 + 0.3 * ly), r * 0.4, '#ffffff', 0.75); }
  },
  trim(c, k, m) {
    const u = k.s;
    edge(c, k, 'dots', (c) => {
      tube(c, k, -2.5, 6.5, [['#a01458b0', 1]]);
      round(k, -0.3 * u, 8.6 * u, (x, y) => { const g = c.createRadialGradient(x - 1.5 * u, y - 2 * u, 0.3 * u, x, y, 5 * u); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#fff1f7'); g.addColorStop(1, '#eba3c6'); c.fillStyle = '#8a0f4c70'; c.beginPath(); c.arc(x + 0.5 * u, y + 1.3 * u, 4.9 * u, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(x, y, 4.8 * u, 0, TAU); c.fill(); });
      tube(c, k, 0.2, 2.4, [['#ffffff', 1]]);
    });
    const n = max(8, Math.round(k.len / (8.6 * u))); for (let i = 0; i < 12; i++) { const l = glint(m.s, 4 + 3 * rnd(i), i + 5); if (l > 0.03) spot(k, floor(rnd(i * 7) * n) / n, 0, (x, y) => glow(c, x, y, 5 * u, i % 2 ? '#fff0a0' : '#a8f4ff', l * 0.9)); }
  },
};

/* ---------- Retro Stripes: one graphic wrapped round the case ---------- */
const HUES = ['#ffd45a', '#ff9a3a', '#f0593a', '#c8325a', '#2fb0a8'];
/** The road the stripes take: thin up the sides, swelling into one sweep across the strip. */
const road = (k: Case) => once(k, 'road', () => {
  const u = k.s, W = k.w, H = k.h, m = middle(k), y = k.p === 'in' ? 30 * u : 0, e = 8.6 * u, keys: number[][] = k.p === 'body'
    ? [[e, H * 0.6, 8], [e, min(104 * u, H * 0.5), 8], [e + 2 * u, 70 * u, 11], [22 * u, 47 * u, 19], [52 * u, 41 * u, 24], [m - 24 * u, 40 * u, 25], [m + 8 * u, 37 * u, 26], [m + 42 * u, 25 * u, 28], [m + 78 * u, 19 * u, 25], [W - 46 * u, 17 * u, 22], [W - 19 * u, 25 * u, 17], [W - e - u, 56 * u, 10], [W - e, min(94 * u, H * 0.5), 8]]
    : [[e, H * 0.6, 8], [e, y + 40 * u, 8], [18 * u, y + 2 * u, 9], [48 * u, y - 4 * u, 9], [W * 0.5, y - 2 * u, 9], [W - 40 * u, y + 2 * u, 9], [W - 14 * u, y + 14 * u, 9], [W - e, y + 44 * u, 8]];
  keys.push([W - e, H * 0.6, 8], [W - e, H - 34 * u, 8], [W - 17 * u, H - 15 * u, 8.5], [W - 38 * u, H - e, 8], [W * 0.5, H - e, 8], [38 * u, H - e, 8], [17 * u, H - 15 * u, 8.5], [e, H - 34 * u, 8]);
  const n = keys.length, out: [number, number, number, number][] = []; for (let i = 0; i < n; i++) { const [A, B, C2, D] = [-1, 0, 1, 2].map((o) => keys[(i + o + n) % n]), t1 = hypot(B[0] - A[0], B[1] - A[1]) ** 0.5, t2 = hypot(C2[0] - B[0], C2[1] - B[1]) ** 0.5, t3 = hypot(D[0] - C2[0], D[1] - C2[1]) ** 0.5; for (let j = 0; j < 14; j++) { const t = j / 14, f = [0, 1, 2].map((q) => { const m1 = t2 * ((B[q] - A[q]) / t1 - (C2[q] - A[q]) / (t1 + t2) + (C2[q] - B[q]) / t2), m2 = t2 * ((C2[q] - B[q]) / t2 - (D[q] - B[q]) / (t2 + t3) + (D[q] - C2[q]) / t3), t_2 = t * t, t_3 = t_2 * t; return (2 * t_3 - 3 * t_2 + 1) * B[q] + (t_3 - 2 * t_2 + t) * m1 + (3 * t_2 - 2 * t_3) * C2[q] + (t_3 - t_2) * m2; }); out.push([f[0], f[1], f[2] * u, 0]); } }
  out.forEach((p, i) => { const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length]; p[3] = atan2(b[1] - a[1], b[0] - a[0]) + PI / 2; }); return out;
});
const lane = (c: C, k: Case, f: number, back = false) => { const r = road(k), n = r.length; for (let i = 0; i <= n; i++) { const [x, y, w, a] = r[(back ? n - i : i) % n], d = (f - 0.5) * w; i ? c.lineTo(x + cos(a) * d, y + sin(a) * d) : c.moveTo(x + cos(a) * d, y + sin(a) * d); } c.closePath(); };
const onRoad = (k: Case, u: number, f: number): Point => { const r = road(k), [x, y, w, a] = r[floor(wrap01(u) * r.length)], d = (f - 0.5) * w; return [x + cos(a) * d, y + sin(a) * d]; };
const retro: Skin = {
  id: 'retro', name: 'Retro Stripes', tier: 2, tint: '#ff9a3a', red: '#173f52', plate: '#f2e3c0',
  face(c, k, m) {
    const u = k.s, x0 = 101 * u, y0 = 9 * u;
    still(c, k, 'retro', (c) => {
      fill(c, k.w, k.h, '#2a6780', '#1e5169', '#174256'); c.beginPath(); lane(c, k, -0.07); lane(c, k, 1.07, true); c.fillStyle = '#f6e6c2'; c.fill('evenodd');
      HUES.forEach((h, i) => { c.beginPath(); lane(c, k, i / 5); lane(c, k, (i + 1) / 5, true); c.fillStyle = h; c.fill('evenodd'); });
      for (let i = 0; i < 6; i++) { c.beginPath(); lane(c, k, i / 5); c.globalAlpha = 0.35; pen(c, '#2a1210', 0.7 * u); c.globalAlpha = 1; }
      if (k.p === 'body') {
        for (let j = 0; j < 3; j++) for (let i = 0; i < 17 - j * 2; i++) { const x = k.w - (28 + i * 5.2 + j * 1.5) * u, y = (50 - j * 5) * u; if (x < middle(k) + (56 + j * 9) * u) continue; c.fillStyle = '#ffffff30'; c.beginPath(); c.arc(x + 0.3 * u, y + 0.6 * u, 1.5 * u, 0, TAU); c.fill(); c.fillStyle = '#071c26'; c.beginPath(); c.arc(x, y, 1.4 * u, 0, TAU); c.fill(); }
        c.fillStyle = '#ffffff38'; c.beginPath(); c.roundRect(x0 - 2.6 * u, y0 - 2.2 * u, 48 * u, 11.8 * u, 3.5 * u); c.fill(); c.fillStyle = '#0a1a22'; c.beginPath(); c.roundRect(x0 - 3 * u, y0 - 3 * u, 48 * u, 11.8 * u, 3.5 * u); c.fill(); for (let i = 0; i < 8; i++) { c.fillStyle = i > 5 ? '#4e1a14' : '#4a3210'; c.fillRect(x0 + i * 5.4 * u, y0, 4 * u, 5.8 * u); }
      }
      grain(c, k, 0.11, 0.45); c.fillStyle = line(c, 0, 0, 0, k.low, '#fff3d844', '#fff3d800', '#00000018'); c.fillRect(0, 0, k.w, k.low); rounded(c, k, '#04141c', '#fff0d0', 11);
    });
    if (k.p === 'in') return;
    const p = special(m, 9, 3, 8), full = p < 0 ? 0 : sin(p * PI), n = 2.6 + 1.9 * drift(m.s, 1.3) + full * 6;
    c.save(); c.beginPath(); c.rect(x0, y0, 42 * u, 5.8 * u); for (let i = 0; i < 8; i++) { const l = clamp(n - i + 0.5); if (l <= 0) break; c.globalAlpha = l; c.fillStyle = i > 5 ? '#ff5a3a' : '#ffbe4a'; c.fillRect(x0 + i * 5.4 * u, y0, 4 * u, 5.8 * u); } c.globalAlpha = 1; c.fillStyle = '#0a1a2270'; for (let i = 0; i < 3; i++) c.fillRect(x0, y0 + (1.3 + i * 1.7) * u, 42 * u, 0.5 * u); c.restore(); beam(c, x0 + n * 2.7 * u, y0 + 3 * u, 0, 26 * u, 9 * u, '#ffb040', 0.28);
    lit(c, k, 'retro+', (g) => { for (let i = 0; i < 5; i++) { const v = m.s * (0.034 + 0.007 * ((i * 3) % 5)) + i * 0.23, f = (i + 0.5) / 5; for (let j = 0; j < 9; j++) { const [x, y] = onRoad(k, v - j * 0.006, f); glow(g, x, y, 7 * u, '#ffffff', 0.75 * (1 - j / 9)); } if (p >= 0) for (let j = 0; j < 12; j++) { const [x, y] = onRoad(k, 0.12 + p * 0.55 - i * 0.02 - j * 0.007, f); glow(g, x, y, 7 * u, '#ffffff', full * (1 - j / 12)); } } }, (c) => ['#fff6b8', '#ffd08a', '#ffa07a', '#ff7aa0', '#90fff0'].forEach((h, i) => { c.beginPath(); lane(c, k, (i + 0.08) / 5); lane(c, k, (i + 0.92) / 5, true); c.fillStyle = h; c.fill('evenodd'); }), 'source-over', 0.9);
  },
  trim(c, k) { edge(c, k, 'retro', (c) => { tube(c, k, -1.2, 7, [['#3a2414', 1], [shine(c, k, '#fff4d8', '#efdcb4', '#d5bb8a', '#e8d3a6'), 0.84], ['#fffaea', 0.3]]); tube(c, k, 0.3, 0.9, [['#8a6238', 1]]); }); },
};

/* ---------- Carbon Fiber: two threads, two lights ---------- */
/** 2x2 twill, mirrored in the middle as on a hand-laid panel. The light lies on the threads that run across (0) or along (1). */
function twill(c: C, k: Case, side: 0 | 1) {
  const z = 3.9, u = k.s, t = document.createElement('canvas'), r = 6, g = t.getContext('2d')!; t.width = t.height = z * 4 * r; g.scale(r, r);
  const cell = (x: number, y: number, up: boolean) => { const [w, h] = up ? [z, z * 2] : [z * 2, z], [a, b, d] = up === (side === 1) ? (up ? ['#c3d3e2', '#7b8c9d', '#29323b'] : ['#8b929a', '#565d66', '#22262b']) : ['#30363d', '#1c2025', '#0a0c0e'];
    for (const X of [x, x - z * 4]) for (const Y of [y, y - z * 4]) { g.fillStyle = up ? line(g, X, 0, X + w, 0, d, a, b, d) : line(g, 0, Y, 0, Y + h, d, a, b, d); g.fillRect(X, Y, w, h); g.fillStyle = up ? line(g, 0, Y, 0, Y + h, '#00000060', '#00000000', '#00000000', '#00000060') : line(g, X, 0, X + w, 0, '#00000060', '#00000000', '#00000000', '#00000060'); g.fillRect(X, Y, w, h); g.strokeStyle = '#ffffff12'; g.lineWidth = 0.25; for (let i = 1; i < 5; i++) { g.beginPath(); if (up) { g.moveTo(X + (i / 5) * w, Y); g.lineTo(X + (i / 5) * w, Y + h); } else { g.moveTo(X, Y + (i / 5) * h); g.lineTo(X + w, Y + (i / 5) * h); } g.stroke(); } } };
  for (let i = 0; i < 4; i++) { cell(i * z, i * z, true); cell(((i + 1) % 4) * z, i * z, false); }
  const p = c.createPattern(t, 'repeat')!, M = k.w / 2; for (const s of [1, -1]) { c.save(); c.beginPath(); c.rect(s > 0 ? M : 0, 0, M, k.h); c.clip(); c.translate(M, 0); c.scale((s * u) / r, u / r); c.fillStyle = p; c.fillRect(0, 0, (M / u) * r, (k.h / u) * r); c.restore(); }
}
/** The inlaid line: under the strip, stepping up in the middle. */
const inlay = (c: C, k: Case) => { const u = k.s, m = middle(k), e = 10.5 * u; c.moveTo(e, k.h * 0.62); c.lineTo(e, k.low + 6 * u); c.lineTo(e + 9 * u, k.low - 5 * u); c.lineTo(m - 8 * u, k.low - 5 * u); c.lineTo(m + 14 * u, k.low - 27 * u); c.lineTo(k.w - 24 * u, k.low - 27 * u); c.lineTo(k.w - e, k.low - 13 * u); c.lineTo(k.w - e, k.h * 0.8); };
const inlaid = (c: C, k: Case) => { const u = k.s; for (const [w, col, o] of [[4.2, '#000000d0', 0.6], [2.6, '#8a0c12', 0], [1.7, '#f0322e', -0.2], [0.5, '#ffb0a0', -0.6]] as const) { c.save(); c.translate(0, o * u); c.lineJoin = 'round'; c.beginPath(); inlay(c, k); pen(c, col, w * u); c.restore(); } };
const carbon: Skin = {
  id: 'carbon', name: 'Carbon Fiber', tier: 2, tint: '#9fb4c8', red: '#1a1d22', plate: '#49525c',
  face(c, k, m) {
    const u = k.s;
    still(c, k, 'carbon', (c) => {
      twill(c, k, 0); c.fillStyle = line(c, 0, 0, 0, k.low, '#ffffff30', '#ffffff0c', '#ffffff00'); c.beginPath(); c.moveTo(0, 0); c.lineTo(k.w, 0); c.lineTo(k.w, 12 * u); c.quadraticCurveTo(k.w * 0.5, 30 * u, 0, 21 * u); c.fill();
      c.fillStyle = '#000000b0'; c.fillRect(k.w / 2 - 0.4 * u, 0, 0.8 * u, k.h);
      if (k.p === 'body') inlaid(c, k);
      rounded(c, k, '#000000', '#dfeaf5', 8);
    });
    if (k.p === 'in') return;
    const p = special(m, 8, 2.2, 9), a = 0.5 + 0.42 * drift(m.s, 0.31), f = p < 0 ? 0 : sin(p * PI);
    // Where the threads that run along catch the light, those that run across go dark.
    lit(c, k, 'carbon+', (g) => { for (let i = 0; i < 2; i++) { beam(g, k.w * a, 26 * u, 1.25, 80 * u, 44 * u, '#ffffff', 1); beam(g, 6 * u, k.h * mix(0.35, 1, a), PI / 2, 90 * u, 26 * u, '#ffffff', 1); beam(g, k.w - 6 * u, k.h * mix(1, 0.35, a), PI / 2, 80 * u, 26 * u, '#ffffff', 1); } if (f) beam(g, k.w * (1.1 - 1.2 * ease(p)), 26 * u, 1.5, 80 * u, 36 * u, '#ffffff', f); }, (c) => { twill(c, k, 1); if (k.p === 'body') inlaid(c, k); }, 'source-over');
  },
  trim(c, k, m) {
    const u = k.s;
    edge(c, k, 'carbon', (c) => {
      tube(c, k, -1, 7, [['#050607', 1], [shine(c, k, '#59636e', '#2a3037', '#14171b', '#39424b'), 0.84], ['#1b1f24', 0.55]]); tube(c, k, 0.2, 1.3, [['#d3262a', 1]]);
      for (const q of corners(k)) spot(k, q, -5 * u, (x, y, a) => { rivet(c, x, y, 4.3 * u, ['#eef3f8', '#87929d', '#2c333a']); put(c, x, y, a, u, () => { c.fillStyle = '#0b0d10'; c.beginPath(); for (let i = 0; i < 6; i++) { const [X, Y] = at((i / 6) * TAU, 2.2); i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.fill(); }); });
    });
    const v = 0.5 + 0.5 * drift(m.s, 0.12, 3); c.save(); c.lineCap = 'round'; for (let i = 0; i < 4; i++) { c.globalAlpha = 0.3; c.beginPath(); stretch(c, k, v - 0.05 + i * 0.01, v + 0.05 - i * 0.01, 0.2 * u, 12); pen(c, '#ff9a88', 1.2 * u); } c.restore();
  },
};

/* ---------- Marble: a mended slab ---------- */
const hash = (x: number, y: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const cloud = (x: number, y: number) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
const deep = (x: number, y: number, n: number) => { let v = 0, a = 0.5; for (; n--; a /= 2, x = x * 2.03 + 17, y = y * 2.03 + 9) v += a * cloud(x, y); return v; };
/** A crack: from a to b, breaking off its line more on long pieces. */
const crack = (a: Point, b: Point, seed: number, rough = 0.2): Point[] => { let p = [a, b]; for (let n = 0; n < 4; n++) p = p.flatMap((q, i) => { const z = p[i + 1]; if (!z) return [q]; const t = 0.4 + 0.2 * rnd(seed + n * 9 + i), o = (rnd(seed + n * 31 + i * 1.7) - 0.5) * 2 * rough; return [q, [mix(q[0], z[0], t) - (z[1] - q[1]) * o, mix(q[1], z[1], t) + (z[0] - q[0]) * o] as Point]; }); return p; };
/** The gold joints: one long break across the strip with branches, and others on the sides. */
const joints = (k: Case) => once(k, 'joints', () => {
  const u = k.s, m = middle(k), H = k.h, W = k.w, P = (x: number, y: number): Point => [x, y], all: { p: Point[]; w: number }[] = [], add = (a: Point, b: Point, w: number, s: number, r?: number) => { const p = crack(a, b, s, r); all.push({ p, w }); return p; };
  if (k.p === 'body') {
    const a = add(P(m - 62 * u, 60 * u), P(m + 6 * u, 27 * u), 2.3, 3, 0.16), b = add(P(m + 6 * u, 27 * u), P(W - 26 * u, 64 * u), 2, 8, 0.12), d = add(P(m + 6 * u, 27 * u), P(m + 30 * u, -3 * u), 1.7, 14); add(a[7], P(m - 26 * u, -2 * u), 1.2, 21); add(b[5], P(m + 92 * u, -2 * u), 1.4, 26); add(b[9], P(m + 88 * u, 62 * u), 1, 31); add(d[8], P(m + 52 * u, 12 * u), 0.8, 36, 0.3); add(b[3], P(m + 34 * u, 62 * u), 0.9, 40);
  }
  const y = k.low; for (const [g, a, b, w, s] of [[0, 0.02, 0.27, 1.8, 50], [0, 0.4, 0.62, 1.5, 55], [1, 0.1, 0.44, 1.9, 60], [1, 0.55, 0.74, 1.3, 65], [0, 0.72, 0.99, 1.7, 70], [1, 0.8, 1.01, 1.9, 75]]) { const X = (q: number) => (g ? W - q * u : q * u), Y = (q: number) => y + (H - y) * q, p = add(P(X(-2), Y(a)), P(X(s % 2 ? 26 : 16), Y(b)), w, s, 0.13); add(p[7], P(X(-2), Y((a + b) / 2 + 0.07)), w * 0.55, s + 2, 0.24); }
  add(P(W * 0.2, H + 2 * u), P(W * 0.46, H - 18 * u), 1.5, 80); add(P(W * 0.6, H - 18 * u), P(W * 0.78, H + 2 * u), 1.7, 85); return all;
});
const walk = (c: C, p: Point[]) => p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
const slab = (k: Case) => { const u = k.s, W = Math.ceil(k.w / u * 1.3), H = Math.ceil(k.h / u * 1.3), q = document.createElement('canvas'); q.width = W; q.height = H; const g = q.getContext('2d')!, d = g.createImageData(W, H), o = k.p === 'in' ? 40 : 0; for (let j = 0, n = 0; j < H; j++) for (let i = 0; i < W; i++, n += 4) { const x = i / 1.3 / 46 + o, y = j / 1.3 / 46, a = deep(x + 3, y + 7, 3), b = deep(x + 11, y + 2, 3), X = x * 0.8 + y * 0.55 + a * 2.6, Y = y * 1.3 - x * 0.45 + b * 2.6, v = deep(X, Y, 4), r = (1 - min(1, abs(v - 0.47) * 13)) ** 2.2, r2 = (1 - min(1, abs(deep(X * 2.1 + 5, Y * 2.1, 3) - 0.44) * 24)) ** 2, l = 250 - 62 * clamp((a - 0.36) * 2.2) - 96 * r * clamp(b * 2.6 - 0.55) - 42 * r2 * clamp(a * 3 - 0.9); d.data[n] = l - 5 * (1 - r); d.data[n + 1] = l - 1; d.data[n + 2] = l + 5; d.data[n + 3] = 255; } g.putImageData(d, 0, 0); return q; };
const marble: Skin = {
  id: 'marble', name: 'Marble', tier: 2, tint: '#ffe08a', red: '#4a5560', plate: '#d9b55c',
  face(c, k, m) {
    const u = k.s, all = joints(k);
    still(c, k, 'marble', (c) => {
      c.imageSmoothingQuality = 'high'; c.drawImage(slab(k), 0, 0, k.w, k.h); c.lineJoin = c.lineCap = 'round';
      for (const [ox, oy, w, col] of [[0, 0, 5, '#5a65722c'], [-0.4, -0.6, 1.5, '#3d2a08a0'], [0.4, 0.7, 1.3, '#ffffffd0'], [0, 0, 1, ''], [-0.12, -0.22, 0.34, '#fff3c0']] as const) for (const { p, w: z } of all) { c.save(); c.translate(ox * u, oy * u); c.beginPath(); walk(c, p); pen(c, col || shine(c, k, '#f3cd6a', '#b9822a', '#f0c660', '#9a6a1c', '#e8bd58', '#a87622'), (col === '#5a65722c' ? z + 5 : z * w) * u); c.restore(); }
      c.fillStyle = line(c, 0, 0, 0, 24 * u, '#ffffffb0', '#ffffff10'); c.beginPath(); c.moveTo(0, 0); c.lineTo(k.w * 0.86, 0); c.lineTo(k.w * 0.8, 9 * u); c.quadraticCurveTo(k.w * 0.4, 13 * u, 0, 22 * u); c.fill(); rounded(c, k, '#3a4450', '#ffffff', 10);
    });
    if (k.p === 'in') return;
    const p = special(m, 9, 3.2, 10), M: Point = [middle(k) + 6 * u, 27 * u];
    lit(c, k, 'marble+', (g) => {
      all.forEach(({ p: q }, i) => { const v = wrap01(m.s * (0.11 + 0.05 * rnd(i)) + rnd(i + 4)) * 1.5 - 0.2, l = min(1, max(0, 1.3 - abs(v - 0.5) * 2)); for (let j = 0; j < 4; j++) { const e = clamp(v - j * 0.06) * (q.length - 1), n = min(q.length - 2, floor(e)); glow(g, mix(q[n][0], q[n + 1][0], e - n), mix(q[n][1], q[n + 1][1], e - n), (9 - j) * u, '#ffffff', l * (1 - j / 5)); } });
      if (p >= 0) { const R = ease(p) * k.h * 1.15, G = g.createRadialGradient(...M, max(0, R - 60 * u), ...M, R + 8 * u); G.addColorStop(0, '#fff0'); G.addColorStop(0.8, '#ffff'); G.addColorStop(1, '#fff0'); g.fillStyle = G; g.globalAlpha = 1 - p * 0.5; g.fillRect(0, 0, k.w, k.h); }
    }, (c) => { c.lineCap = c.lineJoin = 'round'; for (const [w, col] of [[6, '#ffcf5a20'], [3.5, '#ffcf5a50'], [0, '#ffe9a0'], [-0.7, '#ffffff']] as const) for (const { p, w: z } of all) { c.beginPath(); walk(c, p); pen(c, col, max(0.4, z + w) * u); } }, 'source-over');
  },
  trim(c, k, m) {
    const u = k.s;
    edge(c, k, 'marble', (c) => { tube(c, k, -3.6, 1.6, [['#59431a90', 1]]); tube(c, k, -0.9, 5.6, [['#5c3d0c', 1], [shine(c, k, '#fff0b8', '#c8922e', '#f7d885', '#8f6018', '#f0cc72', '#a87620', '#ffe9a6'), 0.84]]); tube(c, k, -1.9, 1.1, [[shine(c, k, '#fffbe6', '#e8c064', '#fff6d0', '#c8983c', '#fff3c4'), 1]]); tube(c, k, 0.9, 0.7, [['#7a5214', 1]]); });
    for (const [i, pace] of [[0, 0.03], [1, -0.022]] as const) { const v = m.s * pace + i * 0.4; c.save(); c.lineCap = 'round'; for (let j = 0; j < 5; j++) { c.globalAlpha = 0.28; c.beginPath(); stretch(c, k, v - 0.035 + j * 0.006, v + 0.035 - j * 0.006, -1 * u, 12); pen(c, '#fffbe8', (2.4 - j * 0.25) * u); } c.restore(); }
  },
};

export const DEVICES: Skin[] = [balls, camo, tiger, leopard, scales, checkers, dots, retro, carbon, marble];
