/** Drawings that loop: every one is a function of t, from 0 to 1. Frames are drawn around an avatar of radius 100 at the origin. */
type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2, { sin, cos, floor, abs, PI, max, min } = Math;
const rnd = (seed: number) => { const x = sin(seed * 127.1 + 311.7) * 43758.5453; return x - floor(x); };
const wrap = (x: number) => x - floor(x);
const at = (a: number, r: number): [number, number] => [cos(a) * r, sin(a) * r];
const mixes = new Map<string, HTMLCanvasElement>();
/** A soft round glow, kept as a picture because gradients are slow. */
function glow(c: C, x: number, y: number, r: number, color: string, alpha = 1) {
  if (r <= 0 || alpha <= 0) return;
  let s = mixes.get(color);
  if (!s) { s = document.createElement('canvas'); s.width = s.height = 64; const k = s.getContext('2d')!, g = k.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, color); g.addColorStop(0.35, color + 'b0'); g.addColorStop(1, color + '00'); k.fillStyle = g; k.fillRect(0, 0, 64, 64); mixes.set(color, s); }
  c.globalAlpha = alpha; c.drawImage(s, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
}
function ring(c: C, r: number, w: number, fill: string | CanvasGradient) { c.strokeStyle = fill; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
const conic = (c: C, from: number, ...stops: string[]) => { const g = c.createConicGradient(from, 0, 0); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const line = (c: C, x0: number, y0: number, x1: number, y1: number, ...stops: string[]) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const put = (c: C, x: number, y: number, a: number, s: number, draw: () => void) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); draw(); c.restore(); };
/** A closed wobbly circle. */
const blob = (c: C, r: (a: number) => number, n = 160) => { for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, [x, y] = at(a, r(a)); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); };
const star = (c: C, x: number, y: number, r: number, color: string, alpha = 1) => { if (alpha <= 0) return; c.globalAlpha = alpha; c.fillStyle = color; c.beginPath(); for (let i = 0; i < 8; i++) { const [px, py] = at((i / 8) * TAU, i % 2 ? r * 0.22 : r); c.lineTo(x + px, y + py); } c.fill(); c.globalAlpha = 1; };
const blink = (t: number) => max(0, sin(t * TAU)) ** 2;

/* ---------- Pieces ---------- */
function leafAnew(c: C, dark: string, light: string) {
  c.fillStyle = line(c, 0, -9, 0, 9, light, dark); c.strokeStyle = '#0c3d1a'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(8, -13, 25, -12, 36, 0); c.bezierCurveTo(25, 12, 8, 13, 0, 0); c.fill(); c.stroke();
  c.strokeStyle = '#e4ffb080'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(2, 0); c.lineTo(31, 0); for (const x of [10, 17, 24]) { c.moveTo(x, 0); c.lineTo(x + 5, -5); c.moveTo(x, 0); c.lineTo(x + 5, 5); } c.stroke();
}
function flowerAnew(c: C, petal: string, edge: string) {
  for (let i = 0; i < 5; i++) { c.save(); c.rotate((i / 5) * TAU); c.fillStyle = line(c, 0, 0, 0, -16, edge, petal); c.strokeStyle = edge; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-12, -8, -7, -19, 0, -15); c.bezierCurveTo(7, -19, 12, -8, 0, 0); c.fill(); c.stroke(); c.restore(); }
  c.fillStyle = '#ffd23c'; c.beginPath(); c.arc(0, 0, 4.4, 0, TAU); c.fill(); c.fillStyle = '#e08a10'; c.beginPath(); c.arc(0, 1, 2, 0, TAU); c.fill();
}
function gear(c: C, r: number, teeth: number, a: number, light: string, dark: string) {
  c.save(); c.rotate(a);
  c.beginPath(); for (let i = 0; i < teeth; i++) { const s = TAU / teeth, b = i * s; for (const [k, q] of [[-0.32, 0.84], [-0.2, 1.08], [0.2, 1.08], [0.32, 0.84]]) { const [x, y] = at(b + k * s, r * q); c.lineTo(x, y); } } c.closePath();
  c.moveTo(r * 0.3, 0); c.arc(0, 0, r * 0.3, 0, TAU, true);
  c.rotate(-a); c.fillStyle = line(c, -r, -r, r, r, light, dark); c.fill(); c.strokeStyle = '#00000080'; c.lineWidth = r * 0.06; c.stroke();
  c.strokeStyle = '#ffffff50'; c.lineWidth = r * 0.07; c.beginPath(); c.arc(0, 0, r * 0.62, 0, TAU); c.stroke(); c.rotate(a);
  c.fillStyle = '#00000060'; for (let i = 0; i < 5; i++) { const [x, y] = at((i / 5) * TAU, r * 0.6); c.beginPath(); c.arc(x, y, r * 0.1, 0, TAU); c.fill(); }
  c.restore();
}
/** A forked bolt from one point to another. */
function bolt(c: C, x0: number, y0: number, x1: number, y1: number, seed: number, w: number, color = '#ffe94a') {
  const n = 7, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const k = i / n, off = i && i < n ? (rnd(seed + i) - 0.5) * len * 0.34 : 0; pts.push([x0 + dx * k - (dy / len) * off, y0 + dy * k + (dx / len) * off]); }
  c.lineJoin = 'miter'; c.lineCap = 'round';
  for (const [k, col, al] of [[4.5, color, 0.22], [2.2, color, 0.9], [1, '#ffffff', 1]] as const) { c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
  c.globalAlpha = 1;
}
/** Fire out of any line: `from` says where the flame with this number starts. */
function fire(c: C, t: number, n: number, from: (i: number) => [number, number], high: number, size: number, hues = ['#ff2a00', '#ff7a10', '#ffd84a']) {
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const speed = 1 + floor(rnd(i) * 2), p = wrap(t * speed + rnd(i + 0.3)), [x, y] = from(i), sway = sin((p * 1.5 + rnd(i + 7)) * TAU) * size * 0.35 * p;
    const s = size * (0.75 + rnd(i + 3) * 0.6) * (1 - p) ** 0.8, up = high * (0.6 + rnd(i + 5) * 0.7) * p;
    glow(c, x + sway, y - up, s, hues[0], 0.5 * (1 - p)); glow(c, x + sway, y - up, s * 0.7, hues[1], 0.5 * (1 - p)); if (p < 0.6) glow(c, x + sway, y - up, s * 0.4, hues[2], 0.8 * (1 - p / 0.6));
  }
  c.globalCompositeOperation = 'source-over';
}
function flake(c: C, r: number) { c.strokeStyle = '#fff'; c.lineWidth = r * 0.16; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.moveTo(0, 0); c.lineTo(...at(a, r)); for (const s of [-0.5, 0.5]) { c.moveTo(...at(a, r * 0.55)); const [x, y] = at(a, r * 0.55), [u, v] = at(a + s, r * 0.35); c.lineTo(x + u, y + v); } } c.stroke(); }
function ghost(c: C, s: number, t: number, body = '#efe6ff') {
  c.save(); c.scale(s, s); c.fillStyle = line(c, 0, -20, 0, 24, body, body + '30'); c.beginPath(); c.moveTo(-15, 20); c.bezierCurveTo(-18, -26, 18, -26, 15, 20); for (let i = 0; i < 4; i++) c.quadraticCurveTo(15 - i * 7.5 - 3.75, 20 + (i % 2 ? -5 : 8) + sin((t + i / 4) * TAU) * 2, 15 - (i + 1) * 7.5, 20); c.fill();
  c.fillStyle = '#2a1048'; for (const x of [-5.5, 5.5]) { c.beginPath(); c.ellipse(x, -6, 2.6, 4, 0, 0, TAU); c.fill(); } c.beginPath(); c.ellipse(0, 3, 2.4, 3.2, 0, 0, TAU); c.fill(); c.restore();
}

/* ---------- Frames ---------- */
const stored = new Map<string, HTMLCanvasElement>();
/** Draws something small once, a little larger than needed, and from then on only copies it: there are hundreds of leaves in a picture. */
function copied(c: C, key: string, x: number, y: number, w: number, h: number, draw: (c: C) => void) {
  const z = c.getTransform(), need = Math.hypot(z.a, z.b), k = need > 1.4 ? 3 : need > 0.7 ? 1.500 : 0.8, name = key + k; let q = stored.get(name);
  if (!q) { q = document.createElement('canvas'); q.width = Math.ceil(w * k); q.height = Math.ceil(h * k); const g = q.getContext('2d')!; g.scale(k, k); g.translate(-x, -y); draw(g); stored.set(name, q); }
  c.drawImage(q, x, y, w, h);
}
const leaf = (c: C, dark: string, light: string) => copied(c, 'leaf' + dark + light, -3, -14, 42, 28, (g) => leafAnew(g, dark, light));
const flower = (c: C, petal: string, edge: string) => copied(c, 'flower' + petal + edge, -21, -21, 42, 42, (g) => flowerAnew(g, petal, edge));
export interface Frame { id: string; name: string; time: number; draw: (c: C, t: number) => void }
export const FRAMES: Frame[] = [
  { id: 'vines', name: 'Vines', time: 6, draw(c, t) {
    for (const k of [0, 1]) for (const [w, col] of [[11, '#0c3d1a'], [8, k ? '#2f8f3a' : '#1f7030'], [2.4, '#9be36a']] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); blob(c, (a) => 111 + 7 * sin(a * 7 + k * PI + sin(t * TAU) * 0.12) - (w < 3 ? 2 : 0)); c.stroke(); }
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + 0.1, out = i % 3 !== 1, sway = sin((t + i * 0.13) * TAU) * 0.16, [x, y] = at(a, out ? 115 : 108); put(c, x, y, a + (out ? (i % 2 ? 0.75 : -0.75) : PI * (i % 2 ? 0.62 : -0.62)) + sway, out ? 0.95 + 0.25 * rnd(i) : 0.55, () => leaf(c, i % 2 ? '#1c7a34' : '#2f9a2e', i % 2 ? '#6fd05a' : '#b2ec5a')); }
    [0.4, 2.5, 3.9, 5.3].forEach((a, i) => { const [x, y] = at(a, 114), s = 1.05 + 0.1 * sin((t + i / 4) * TAU); put(c, x, y, sin((t + i / 3) * TAU) * 0.15, s, () => flower(c, i % 2 ? '#fff' : '#ff9fd0', i % 2 ? '#ffc4e4' : '#e0408f')); });
    for (let i = 0; i < 3; i++) { const p = wrap(t + i / 3), x = -120 + i * 110 + sin(p * TAU) * 16; c.globalAlpha = sin(p * PI); put(c, x, -150 + p * 300, p * 7, 0.45, () => leaf(c, '#2f9a2e', '#b2ec5a')); c.globalAlpha = 1; }
  } },
  { id: 'splash', name: 'Splash', time: 4, draw(c, t) {
    const T = t * TAU, body = (lift: number, amp: number) => (a: number) => lift + amp * (sin(a * 5 + T) + 0.8 * sin(a * 8 - T * 2) + 0.6 * sin(a * 3 + T * 2)) + 9 * max(0, sin(a)) ** 2;
    for (const [lift, amp, col] of [[121, 5, line(c, 0, -130, 0, 140, '#0a4fb0', '#0f7fe0')], [115, 4, line(c, 0, -130, 0, 140, '#1f8df0', '#46c4ff')], [108, 2.5, line(c, 0, -130, 0, 140, '#7fdcff', '#d0f6ff')]] as const) { c.fillStyle = col; c.beginPath(); blob(c, body(lift, amp)); c.arc(0, 0, 99, 0, TAU, true); c.fill('evenodd'); }
    c.strokeStyle = '#ffffffd0'; c.lineWidth = 2.6; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + sin(T + i) * 0.1; c.beginPath(); c.arc(0, 0, 113 + 3 * sin(T + i * 2), a, a + 0.22); c.stroke(); }
    // The splashes: crowns of water that shoot up and fall back.
    for (let i = 0; i < 7; i++) { const a = [-1.1, 0.2, 1.1, 2.1, 3.1, 4.0, 4.6][i], p = wrap(t * 1 + i * 0.37), h = sin(min(1, p * 1.6) * PI) * (24 + 14 * rnd(i)); if (h > 1) { put(c, ...at(a, 116), a + PI / 2, 1, () => { c.fillStyle = line(c, 0, 0, 0, -h, '#1f8df0', '#c8f4ff'); c.beginPath(); c.moveTo(-17, 4); c.quadraticCurveTo(-10, -h * 0.3, -13, -h * 0.75); c.quadraticCurveTo(-6, -h * 0.3, 0, -h); c.quadraticCurveTo(5, -h * 0.3, 13, -h * 0.7); c.quadraticCurveTo(9, -h * 0.3, 17, 4); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.stroke(); }); }
      for (let k = 0; k < 4; k++) { const q = wrap(p + 0.02 * k), out = 118 + 46 * sin(q * PI) * (0.6 + 0.4 * rnd(i * 9 + k)), b = a + (k - 1.5) * 0.13 * (0.5 + q), [x, y] = at(b, out), s = (3 + 3 * rnd(i + k * 5)) * sin(q * PI); c.fillStyle = '#58c8ff'; c.strokeStyle = '#e8fbff'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, max(0.1, s), 0, TAU); c.fill(); c.stroke(); } }
  } },
  { id: 'blaze', name: 'Blaze', time: 2.5, draw(c, t) {
    ring(c, 107, 15, conic(c, t * TAU, '#7a1200', '#ff5a10', '#7a1200', '#ff8a1e', '#7a1200'));
    fire(c, t, 170, (i) => at((i / 170) * TAU + rnd(i) * 0.1, 108 + 6 * rnd(i + 2)), 50, 21);
    ring(c, 102, 3, '#fff0a0');
    for (let i = 0; i < 12; i++) { const p = wrap(t + rnd(i + 40)), a = rnd(i + 60) * TAU, [x, y] = at(a, 112); glow(c, x + sin((p + rnd(i)) * TAU) * 9, y - 70 * p, 4.5 * (1 - p), '#ffe08a', 1); }
  } },
  { id: 'thunder', name: 'Thunder', time: 3, draw(c, t) {
    ring(c, 108, 17, conic(c, 0, '#141a4a', '#3a45a8', '#141a4a', '#3a45a8', '#141a4a')); ring(c, 100.500, 2.5, '#ffe94a'); ring(c, 116, 2, '#8a96ff');
    const beat = floor(t * 24);
    for (let i = 0; i < 6; i++) { const s = beat * 13 + i * 31; if (rnd(s) < 0.3) continue; const a = (i / 6) * TAU + rnd(s + 1) * 0.8, b = a + 0.55 + rnd(s + 2) * 0.5; bolt(c, ...at(a, 109), ...at(b, 109), s, 1.9); if (rnd(s + 4) > 0.5) bolt(c, ...at(b, 110), ...at(b + (rnd(s + 5) - 0.5) * 0.4, 140 + 20 * rnd(s + 6)), s + 9, 1.5, '#9fb0ff'); }
    for (let i = 0; i < 5; i++) { const s = beat + i * 77; if (rnd(s) > 0.55) { const [x, y] = at(rnd(s + 3) * TAU, 110); glow(c, x, y, 20, '#fff6b0', 0.9); } }
  } },
  { id: 'icicle', name: 'Ice Spikes', time: 5, draw(c, t) {
    for (const [layer, n, len] of [[0, 22, 38], [1, 22, 26]] as const) for (let i = 0; i < n; i++) { const a = ((i + layer / 2) / n) * TAU + (rnd(i + layer * 50) - 0.5) * 0.12, h = len * (0.55 + 0.75 * rnd(i * 3 + layer)); put(c, ...at(a, 101), a + PI / 2, 1, () => { const w = 8 + 5 * rnd(i + 9); c.fillStyle = layer ? '#eafcff' : '#9fe0ff'; c.beginPath(); c.moveTo(-w, 0); c.lineTo(0, -h - 12); c.lineTo(0, 0); c.fill(); c.fillStyle = layer ? '#8fd4f8' : '#3a94d8'; c.beginPath(); c.moveTo(w, 0); c.lineTo(0, -h - 12); c.lineTo(0, 0); c.fill(); c.strokeStyle = '#ffffffb0'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -h - 12); c.stroke(); const g = blink(t + rnd(i + layer * 7)); if (g > 0.7) star(c, 0, -h - 6, 11 * g, '#fff', g); }); }
    ring(c, 103, 7, conic(c, t * TAU, '#fff', '#5ab8f0', '#fff', '#8fdcff', '#fff'));
    for (let i = 0; i < 6; i++) { const p = wrap(t + i / 6); c.globalAlpha = sin(p * PI); put(c, -130 + i * 52 + sin(p * TAU + i) * 10, -155 + p * 310, p * 3, 1, () => flake(c, 7 + 3 * rnd(i))); c.globalAlpha = 1; }
  } },
  { id: 'mind', name: 'Mind Power', time: 6, draw(c, t) {
    for (let i = 0; i < 4; i++) { const p = wrap(t * 2 + i / 4); c.globalAlpha = (1 - p) * 0.8; ring(c, 108 + p * 46, 3.5 * (1 - p) + 0.5, i % 2 ? '#ff7ae8' : '#9a6bff'); c.globalAlpha = 1; }
    ring(c, 108, 15, conic(c, t * TAU, '#5a18b0', '#ff6ad8', '#8a4bff', '#ff9af0', '#5a18b0')); ring(c, 101, 2.5, '#ffe0fa');
    for (let i = 0; i < 6; i++) { const a = (t + i / 6) * TAU, [x, y] = at(a, 126 + 5 * sin((t * 3 + i / 6) * TAU)); glow(c, x, y, 20, '#ff6ad8', 0.9); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); }
    const shut = max(0.08, min(1, abs(wrap(t * 2) - 0.5) * 14)); put(c, 0, -112, 0, 1, () => { c.fillStyle = '#2a0a55'; c.strokeStyle = '#ffb0f4'; c.lineWidth = 3; c.beginPath(); c.moveTo(-29, 0); c.quadraticCurveTo(0, -30 * shut, 29, 0); c.quadraticCurveTo(0, 30 * shut, -29, 0); c.fill(); c.save(); c.clip(); glow(c, 0, 0, 24, '#ff4fd0'); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill(); c.fillStyle = '#4a0f90'; c.beginPath(); c.arc(sin(t * TAU) * 3, 0, 5.500, 0, TAU); c.fill(); c.restore(); c.stroke(); });
  } },
  { id: 'boulder', name: 'Boulder', time: 5, draw(c, t) {
    ring(c, 107, 8, '#ff8a1e'); ring(c, 107, 3, '#ffe08a');
    for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU, d = 3.5 * sin((t + rnd(i)) * TAU), big = 17 + 8 * rnd(i + 4); put(c, ...at(a, 111 + d + (i % 4 === 0 ? 7 : 0)), a + rnd(i) + sin((t + rnd(i)) * TAU) * 0.07, 1, () => { const pts = Array.from({ length: 7 }, (_, k) => at((k / 7) * TAU, big * (0.78 + 0.34 * rnd(i * 7 + k)))); c.fillStyle = '#6b4a34'; c.beginPath(); pts.forEach((p) => c.lineTo(...p)); c.closePath(); c.fill(); c.strokeStyle = '#2f1d12'; c.lineWidth = 2.4; c.stroke(); c.fillStyle = '#b58660'; c.beginPath(); c.moveTo(...pts[3]); c.lineTo(...pts[4]); c.lineTo(...pts[5]); c.lineTo(-big * 0.05, -big * 0.05); c.fill(); c.fillStyle = '#8c6245'; c.beginPath(); c.moveTo(...pts[5]); c.lineTo(...pts[6]); c.lineTo(...pts[0]); c.lineTo(-big * 0.05, -big * 0.05); c.fill(); c.strokeStyle = '#ff9a2a'; c.globalAlpha = 0.5 + 0.5 * sin((t + rnd(i + 2)) * TAU); c.lineWidth = 1.8; c.beginPath(); c.moveTo(...pts[1]); c.lineTo(big * 0.1, big * 0.2); c.lineTo(...pts[3]); c.stroke(); c.globalAlpha = 1; }); }
    for (let i = 0; i < 10; i++) { const p = wrap(t + rnd(i)), [x, y] = at(rnd(i + 20) * TAU, 122 + 26 * p); c.globalAlpha = 1 - p; c.fillStyle = '#c79a70'; c.fillRect(x, y, 4, 4); c.globalAlpha = 1; }
  } },
  { id: 'shadow', name: 'Shadow', time: 6, draw(c, t) {
    for (let i = 0; i < 90; i++) { const p = wrap(t + rnd(i)), a = (i / 90) * TAU + p * 0.7, r = 106 + p * 32, [x, y] = at(a, r); glow(c, x, y - p * 12, 13 + 15 * p, i % 5 === 0 ? '#7a1fd0' : i % 7 === 0 ? '#8a1238' : '#14081f', 0.75 * sin(p * PI)); }
    ring(c, 106, 13, conic(c, -t * TAU, '#0a0410', '#6a1fd0', '#0a0410', '#a0184a', '#0a0410')); ring(c, 100.500, 2, '#c07aff');
    [[-0.75, 0], [2.3, 0.4], [3.9, 0.7]].forEach(([a, o]) => { const k = wrap(t + o), open = k < 0.6 ? min(1, sin((k / 0.6) * PI) * 4) : 0; if (open > 0.05) put(c, ...at(a, 126), 0, 1.15, () => { c.scale(1, open); for (const s of [-1, 1]) { glow(c, s * 9, 0, 12, '#ff2f5a', 0.7); c.fillStyle = '#ff3a5f'; c.beginPath(); c.moveTo(s * 2, 3); c.lineTo(s * 17, -7); c.quadraticCurveTo(s * 14, 6, s * 2, 3); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s * 9, 0, 1.600, 0, TAU); c.fill(); } }); });
  } },
  { id: 'gears', name: 'Gears', time: 8, draw(c, t) {
    const n = 10, teeth = 10, R = 116; for (let i = 0; i < n; i++) { const a = (i / n) * TAU - PI / 2, dir = i % 2 ? -1 : 1; put(c, ...at(a, R + (i % 2 ? 3 : 0)), 0, 1, () => gear(c, i % 2 ? 33 : 36, teeth, dir * t * TAU * 0.5 * 0.4 * 5 / 2 * 0.8 + (i % 2 ? PI / teeth : 0), i % 2 ? '#e8b45a' : '#f0f6fa', i % 2 ? '#7a4a12' : '#5a6a78')); }
    ring(c, 103, 9, conic(c, 0.6, '#f4f8fa', '#7f8c97', '#f4f8fa', '#8d9aa5', '#f4f8fa')); c.fillStyle = '#46535e'; for (let i = 0; i < 16; i++) { const [x, y] = at((i / 16) * TAU, 103); c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); }
    for (let i = 0; i < 9; i++) { const p = wrap(t * 2 + rnd(i)), s = i % 3; glow(c, [-92, 88, 10][s] + sin(p * 5 + i) * 6, [-92, -80, -128][s] - p * 32, 6 + 15 * p, '#ffffff', 0.4 * (1 - p)); }
  } },
  { id: 'fairy', name: 'Fairy Garden', time: 6, draw(c, t) {
    ring(c, 107, 13, conic(c, t * TAU, '#ff9fd8', '#fff0fb', '#d0a8ff', '#fff', '#ff9fd8'));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.1; put(c, ...at(a, 111), a + sin((t + i / 12) * TAU) * 0.2, 0.72 + 0.35 * (i % 2), () => flower(c, ['#fff', '#ffc2e6', '#e2c8ff'][i % 3], ['#ff9fd0', '#ff5fae', '#a56bff'][i % 3])); }
    for (let i = 0; i < 3; i++) { const a = (t + i / 3) * TAU, [x, y] = at(a, 136 + 9 * sin((t * 3 + i / 3) * TAU)), flap = 0.3 + 0.7 * abs(sin((t * 16 + i / 3) * PI)); put(c, x, y, a + PI, 1.05, () => { for (const s of [-1, 1]) { c.save(); c.scale(s * flap, 1); c.fillStyle = line(c, 0, -14, 20, 12, i % 2 ? '#8ae0ff' : '#ffd0f4', i % 2 ? '#5a7aff' : '#ff4fae'); c.strokeStyle = '#5a1a6a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(8, -20, 26, -18, 20, -3); c.bezierCurveTo(24, 6, 16, 18, 0, 3); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(14, -7, 2.4, 0, TAU); c.fill(); c.restore(); } c.fillStyle = '#3a1048'; c.beginPath(); c.ellipse(0, 0, 2, 8, 0, 0, TAU); c.fill(); }); }
    for (let i = 0; i < 16; i++) { const a = rnd(i + 3) * TAU, r = 116 + 34 * rnd(i + 5); star(c, ...at(a, r), 8 * blink(t + rnd(i)), i % 2 ? '#fff' : '#ffe680', blink(t + rnd(i))); }
  } },
  { id: 'dragon', name: 'Dragon', time: 8, draw(c, t) {
    const turn = t * TAU, body = 5.35, n = 70, w = (k: number) => 14.5 * min(1, 0.12 + (1 - k) * 1.35) * (k < 0.06 ? 0.85 : 1), rr = (k: number) => 112 + 4.5 * sin(k * 16 - t * TAU * 3) * min(1, k * 4);
    const pos = (k: number) => at(turn - k * body, rr(k));
    for (let i = n; i >= 0; i -= 2) { const k = i / n, a = turn - k * body, [x, y] = at(a, rr(k) + w(k) * 0.75); put(c, x, y, a + PI / 2, w(k) / 14, () => { c.fillStyle = '#ffb52e'; c.strokeStyle = '#8a3a00'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-8, 2); c.lineTo(-7, -14); c.lineTo(7, 2); c.fill(); c.stroke(); }); }
    for (let i = n; i >= 0; i--) { const k = i / n, [x, y] = pos(k), a = turn - k * body; c.fillStyle = '#073f3c'; c.beginPath(); c.arc(x, y, w(k) + 1.5, 0, TAU); c.fill(); put(c, x, y, a, w(k), () => { c.fillStyle = line(c, -1, 0, 1, 0, '#ffe08a', '#e8a83a', '#1fae8f', '#0f8a7a', '#0a5f5c'); c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.strokeStyle = '#a8ffe080'; c.lineWidth = 0.11; c.beginPath(); c.arc(0.1, 0.35, 0.62, -0.9, 1.1); c.stroke(); }); }
    const [hx, hy] = pos(0); put(c, hx, hy, turn + PI / 2, 1.18, () => {
      c.strokeStyle = '#ffe9a0'; c.lineWidth = 2; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(22, s * 7); c.quadraticCurveTo(34, s * 20, 22 + 4 * sin(t * TAU * 4), s * 30); c.stroke(); }
      c.fillStyle = '#ffe08a'; c.strokeStyle = '#8a3a00'; c.lineWidth = 1.4; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-3, s * 9); c.quadraticCurveTo(-16, s * 14, -26, s * 25); c.quadraticCurveTo(-14, s * 21, 4, s * 12); c.fill(); c.stroke(); }
      c.fillStyle = line(c, 0, -14, 0, 14, '#0a6f68', '#2fd0a8', '#0a6f68'); c.strokeStyle = '#043330'; c.lineWidth = 2; c.beginPath(); c.moveTo(-14, -12); c.bezierCurveTo(4, -19, 14, -11, 31, -7); c.quadraticCurveTo(37, 0, 31, 7); c.bezierCurveTo(14, 11, 4, 19, -14, 12); c.closePath(); c.fill(); c.stroke();
      for (const s of [-1, 1]) { c.fillStyle = '#ffe94a'; c.beginPath(); c.ellipse(9, s * 8, 5, 3.2, s * 0.4, 0, TAU); c.fill(); c.fillStyle = '#200'; c.beginPath(); c.ellipse(10, s * 8, 1.300, 3, 0, 0, TAU); c.fill(); c.fillStyle = '#043330'; c.beginPath(); c.arc(29, s * 3.500, 1.600, 0, TAU); c.fill(); }
    });
    const [ax, ay] = at(turn + 0.44, 112); for (let i = 0; i < 14; i++) { const p = wrap(t * 6 + rnd(i)), [x, y] = at(turn + 0.42 + p * 0.42, 112 + (rnd(i + 4) - 0.5) * 24 * p); c.globalCompositeOperation = 'lighter'; glow(c, x, y, 5 + 12 * p, p < 0.5 ? '#ffb03a' : '#ff4a10', (1 - p) * 0.9); c.globalCompositeOperation = 'source-over'; } void ax; void ay;
  } },
  { id: 'wings', name: 'Angel Wings', time: 3, draw(c, t) {
    const flap = sin(t * TAU) * 0.14;
    for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.translate(88, 22); c.rotate(-flap); for (const [n, len, col, edge] of [[8, 74, '#d6e6f8', '#7f9cc0'], [7, 54, '#eef6ff', '#a0b8d4'], [5, 34, '#fff', '#b8cce0']] as const) for (let i = 0; i < n; i++) { const k = i / (n - 1), a = 0.75 - k * 2.05 - flap * k, l = len * (0.62 + 0.45 * sin((0.25 + k * 0.6) * PI)); put(c, 0, -k * 26, a, 1, () => { c.fillStyle = col; c.strokeStyle = edge; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(l * 0.6, -11, l, 0); c.quadraticCurveTo(l * 0.6, 9, 0, 5); c.fill(); c.stroke(); }); } c.restore(); }
    ring(c, 107, 13, conic(c, t * TAU, '#fff', '#c8daf0', '#fff', '#ffe9a8', '#fff')); ring(c, 100.500, 2, '#8fa8c8');
    const y = -138 + 3 * sin(t * TAU); glow(c, 0, y, 58, '#ffe680', 0.5); for (const [w, col] of [[9, '#d89a10'], [6, '#ffe066'], [2, '#fff']] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(0, y, 40, 11, 0, 0, TAU); c.stroke(); }
    for (let i = 0; i < 4; i++) { const p = wrap(t + i / 4); c.globalAlpha = sin(p * PI) * 0.9; put(c, [-110, 118, -70, 84][i] + sin(p * TAU) * 14, 40 + p * 110, sin(p * TAU) * 0.8, 0.3, () => { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 34, 9, 0, 0, TAU); c.fill(); }); c.globalAlpha = 1; }
  } },
  { id: 'slime', name: 'Toxic Slime', time: 4, draw(c, t) {
    c.fillStyle = line(c, 0, -120, 0, 150, '#d8ff5a', '#7ad41a', '#3f8a10'); c.strokeStyle = '#2a5a08'; c.lineWidth = 3; c.beginPath(); blob(c, (a) => 114 + 4 * sin(a * 6 + t * TAU) + 3 * sin(a * 9 - t * TAU)); c.fill(); c.stroke();
    for (let i = 0; i < 9; i++) { const a = PI * (0.08 + (i / 8) * 0.84), [x, y] = at(a, 112), p = wrap(t + rnd(i)), h = 14 + 30 * rnd(i + 2) * (0.5 + 0.5 * sin(p * TAU)), w = 7 + 3 * rnd(i); c.fillStyle = line(c, 0, y, 0, y + h + 12, '#8fe02a', '#5cb414'); c.beginPath(); c.moveTo(x - w * 1.700, y - 4); c.quadraticCurveTo(x - w * 0.6, y + 4, x - w * 0.6, y + h); c.arc(x, y + h, w * 0.75, PI, 0, true); c.quadraticCurveTo(x + w * 0.6, y + 4, x + w * 1.700, y - 4); c.fill(); c.stroke(); c.fillStyle = '#f4ffd0'; c.beginPath(); c.ellipse(x - 2, y + h - 1, 1.700, 4, 0, 0, TAU); c.fill(); }
    c.fillStyle = line(c, 0, -120, 0, 130, '#d8ff5a', '#86dc22'); c.beginPath(); c.arc(0, 0, 112, 0, TAU); c.fill();
    c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, 98, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; ring(c, 98.500, 2.500, '#2a5a08');
    c.strokeStyle = '#ffffffa0'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 108, -2.4, -1.500); c.stroke(); c.beginPath(); c.arc(0, 0, 108, -1.35, -1.25); c.stroke();
    for (let i = 0; i < 8; i++) { const p = wrap(t + rnd(i + 9)), [x, y] = at(-PI * (0.05 + 0.9 * rnd(i + 30)), 112), s = (4 + 6 * rnd(i)) * min(1, p * 2); if (p < 0.85) { c.globalAlpha = 0.9; c.fillStyle = '#c8ff5a90'; c.strokeStyle = '#eaffb0'; c.lineWidth = 1.800; c.beginPath(); c.arc(x, y - 34 * p, s, 0, TAU); c.fill(); c.stroke(); c.globalAlpha = 1; } }
  } },
  { id: 'galaxy', name: 'Galaxy', time: 10, draw(c, t) {
    for (let i = 0; i < 120; i++) { const a = rnd(i) * TAU + t * TAU, r = 104 + 34 * rnd(i + 5) ** 1.600; glow(c, ...at(a, r), 4 + 14 * rnd(i + 8), ['#8a5bff', '#ff6ad5', '#38b6ff', '#2a1a70'][i % 4], 0.45); }
    ring(c, 107, 12, conic(c, t * TAU, '#120a38', '#5a35c8', '#120a38', '#c040a8', '#120a38'));
    for (let i = 0; i < 26; i++) star(c, ...at(rnd(i + 70) * TAU + t * TAU, 104 + 38 * rnd(i + 90)), 2.500 + 4 * blink(t * 3 + rnd(i)), '#fff', 0.5 + 0.5 * blink(t * 3 + rnd(i)));
    const planet = (a: number, r: number, s: number, light: string, dark: string, rings?: string) => put(c, ...at(a, r), 0.5, 1, () => { if (rings) { c.strokeStyle = rings; c.lineWidth = 3.500; c.beginPath(); c.ellipse(0, 0, s * 1.900, s * 0.5, 0, PI, TAU); c.stroke(); } c.fillStyle = line(c, -s, -s, s, s, light, dark); c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); if (rings) { c.strokeStyle = rings; c.beginPath(); c.ellipse(0, 0, s * 1.900, s * 0.5, 0, 0, PI); c.stroke(); } });
    planet(t * TAU - 0.8, 122, 17, '#ffd08a', '#b84a2a', '#ffe9b8'); planet(t * TAU + 1.500, 126, 11, '#8ae8ff', '#1a5ac0'); planet(t * TAU + 3.300, 122, 14, '#ffa8f0', '#7a20a0'); planet(t * TAU + 4.500, 128, 7, '#d8ffb0', '#3a8a4a');
  } },
  { id: 'aurora', name: 'Aurora', time: 8, draw(c, t) {
    c.globalCompositeOperation = 'lighter'; for (const [k, col, hi] of [[0, '#1fe0a0', 34], [1, '#30b0ff', 28], [2, '#a05cff', 38]] as const) for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU, h = hi * (0.55 + 0.45 * sin(a * (3 + k) + (k % 2 ? -1 : 1) * t * TAU + k * 2)); const [x0, y0] = at(a, 102), [x1, y1] = at(a + 0.05, 104 + h + 6 * sin(a * 7 + t * TAU * 2)); c.strokeStyle = line(c, x0, y0, x1, y1, col + 'c0', col + '00'); c.lineWidth = 9; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } c.globalCompositeOperation = 'source-over';
    ring(c, 104, 7, conic(c, t * TAU, '#0f6f6a', '#3dffb0', '#b8ffe0', '#18a0b8', '#a05cff', '#0f6f6a')); for (let i = 0; i < 14; i++) star(c, ...at(rnd(i) * TAU, 114 + 34 * rnd(i + 4)), 7 * blink(t * 2 + rnd(i + 1)), '#fff', blink(t * 2 + rnd(i + 1)));
  } },
  { id: 'gold', name: 'Royal Gold', time: 5, draw(c, t) {
    glow(c, 0, 0, 165, '#ffb81f', 0.35); ring(c, 109, 19, conic(c, 0.4, '#a86a00', '#fff2b0', '#e0a01a', '#8a5200', '#ffd95a', '#a86a00')); ring(c, 109, 11, conic(c, 2.400, '#ffe27a', '#b87a08', '#ffe9a0', '#c98a12', '#ffe27a')); ring(c, 100.500, 2, '#7a4a00');
    for (let i = 0; i < 12; i++) { if (i === 9) continue; const a = (i / 12) * TAU, col = ['#ff3a5a', '#2fb0ff', '#35d873'][i % 3], dark = ['#8a0a28', '#0a4a9a', '#0a7a3a'][i % 3]; put(c, ...at(a, 109), a, 1, () => { c.fillStyle = '#7a4a00'; c.beginPath(); c.arc(0, 0, 8.500, 0, TAU); c.fill(); c.fillStyle = line(c, -6, -6, 6, 6, col, dark); c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(...at((k / 6) * TAU, 7)); c.fill(); c.fillStyle = '#ffffffb0'; c.beginPath(); c.moveTo(-4, -2); c.lineTo(0, -5); c.lineTo(2, -2); c.fill(); }); star(c, ...at(a - 0.04, 112), 15 * blink(t + i / 12) ** 3, '#fff', blink(t + i / 12)); }
    put(c, 0, -112 + 1.500 * sin(t * TAU), 0, 1.25, () => { c.fillStyle = line(c, 0, -34, 0, 8, '#fff2b0', '#ffc72e', '#c07a00'); c.strokeStyle = '#7a4a00'; c.lineWidth = 2; c.beginPath(); c.moveTo(-32, 7); c.lineTo(-38, -22); c.lineTo(-18, -8); c.lineTo(0, -35); c.lineTo(18, -8); c.lineTo(38, -22); c.lineTo(32, 7); c.quadraticCurveTo(0, 14, -32, 7); c.fill(); c.stroke(); for (const [x, y, col] of [[0, -36, '#ff3a5a'], [-38, -23, '#2fb0ff'], [38, -23, '#2fb0ff'], [0, -3, '#ff3a5a'], [-17, 0, '#35d873'], [17, 0, '#35d873']] as const) { c.fillStyle = col; c.beginPath(); c.arc(x, y, 4.500, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#ffffffc0'; c.beginPath(); c.arc(x - 1.300, y - 1.500, 1.300, 0, TAU); c.fill(); } });
  } },
  { id: 'prism', name: 'Rainbow Crystal', time: 6, draw(c, t) {
    const hue = (k: number) => `hsl(${wrap(k) * 360} 95% 62%)`; for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, h = 26 + 18 * rnd(i) + 4 * sin((t + rnd(i)) * TAU), k = i / 18 + t; put(c, ...at(a, 100), a + PI / 2 + (rnd(i + 5) - 0.5) * 0.35, 1, () => { const w = 11 + 3 * rnd(i + 2); c.fillStyle = hue(k); c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w * 0.8, -h * 0.7); c.lineTo(0, -h); c.lineTo(0, 0); c.fill(); c.fillStyle = `hsl(${wrap(k + 0.06) * 360} 85% 42%)`; c.beginPath(); c.moveTo(w, 0); c.lineTo(w * 0.8, -h * 0.7); c.lineTo(0, -h); c.lineTo(0, 0); c.fill(); c.fillStyle = '#ffffffa0'; c.beginPath(); c.moveTo(-w * 0.7, -4); c.lineTo(-w * 0.6, -h * 0.65); c.lineTo(-w * 0.3, -h * 0.72); c.lineTo(-w * 0.3, -4); c.fill(); star(c, 0, -h, 14 * blink(t * 2 + rnd(i + 3)) ** 2, '#fff', 1); }); }
    ring(c, 103, 8, conic(c, t * TAU, ...Array.from({ length: 9 }, (_, i) => hue(i / 8)))); ring(c, 100, 1.500, '#fff');
  } },
  { id: 'ember', name: 'Ember', time: 5, draw(c, t) {
    ring(c, 108, 17, '#2a1210'); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, k = 0.35 + 0.65 * (0.5 + 0.5 * sin((t * 2 + rnd(i)) * TAU)); c.save(); c.rotate(a); c.globalAlpha = k; c.strokeStyle = '#ff5a1a'; c.lineWidth = 4; c.beginPath(); c.moveTo(101, 0); c.lineTo(107, 5 * rnd(i) - 2); c.lineTo(116, 7 * rnd(i + 3)); c.stroke(); c.strokeStyle = '#ffd34a'; c.lineWidth = 1.500; c.stroke(); c.restore(); glow(c, ...at(a, 109), 13, '#ff4d1a', 0.55 * k); }
    ring(c, 100.500, 3, '#ff8a2a'); for (let i = 0; i < 30; i++) { const p = wrap(t * (1 + (i % 2)) + rnd(i)), [x, y] = at(rnd(i + 11) * TAU, 110); glow(c, x + 12 * sin((p + rnd(i)) * TAU), y - 62 * p, 6 * (1 - p) + 1, i % 3 ? '#ff7a1f' : '#ffe08a', 1 - p); }
  } },
];

/* ---------- Pokédex scenes. The strip above the screen (height low) is the stage; everything stands on the screen's top edge. ---------- */
export interface Room { p: string; low: number }
export interface Scene { id: string; name: string; time: number; red: string; draw: (c: C, t: number, w: number, h: number, room?: Room) => void }
const fill = (c: C, w: number, h: number, ...stops: string[]) => { c.fillStyle = line(c, 0, 0, 0, h, ...stops); c.fillRect(0, 0, w, h); };
/** low = height of the stage, s = size of things, stage = is there a stage here (the lower half has none). */
const plan = (h: number, room?: Room) => { const low = room?.low ?? h * 0.3; return { low, s: low / 56, stage: room?.p !== 'in' }; };
const across = (t: number, o: number, w: number, pad: number) => wrap(t + o) * (w + pad * 2) - pad;
export const SCENES: Scene[] = [
  { id: 'wildfire', name: 'Wildfire', time: 4, red: '#5a1506', draw(c, t, w, h, room) {
    const { low, s, stage } = plan(h, room); fill(c, w, h, '#1a0402', '#6a1606', '#a83008');
    if (stage) { const n = min(110, floor(w / s / 4)); fire(c, t, n, (i) => [((i + rnd(i)) / n) * w, low + 5 * s], low * 0.95, 17 * s); }
    const m = min(90, floor(w / s / 5)); fire(c, t, m, (i) => [((i + rnd(i)) / m) * w, h + 4 * s], 46 * s, 14 * s);
    for (const x of [0, w]) fire(c, t, 34, (i) => [x, low + (h - low) * rnd(i + x)], 34 * s, 8 * s);
    for (let i = 0; i < 24; i++) { const p = wrap(t * (1 + (i % 2)) + rnd(i)), top = stage && i % 2; glow(c, rnd(i + 5) * w + sin((p + rnd(i)) * TAU) * 9 * s, top ? low * (1 - p) : h - p * h * 0.6, (3.6 - 2 * p) * s, '#ffe08a', 1 - p); }
  } },
  { id: 'jungle', name: 'Jungle', time: 8, red: '#0d4526', draw(c, t, w, h, room) {
    const { low, s, stage } = plan(h, room); fill(c, w, h, '#1f8a46', '#0f5a34', '#07351f');
    c.fillStyle = '#eaffb0'; c.globalAlpha = 0.13 + 0.04 * sin(t * TAU); for (let i = 0; i < 4; i++) { const x = (i + 0.3) * w / 4; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 26 * s, 0); c.lineTo(x - 20 * s, h); c.lineTo(x - 70 * s, h); c.fill(); } c.globalAlpha = 1;
    if (stage) {
      // A vine slung along the top in loops, with leaves and flowers.
      const step = 64 * s, dip = (x: number) => (3 + 19 * abs(sin((x / step) * PI)) + 1.500 * sin((t + x / w) * TAU)) * s; for (const [lw, col] of [[4.500, '#0a3a1a'], [2.600, '#2f9a3a']] as const) { c.strokeStyle = col; c.lineWidth = lw * s; c.beginPath(); for (let x = -5; x <= w + 6; x += 4) c.lineTo(x, dip(x)); c.stroke(); }
      for (let x = 7 * s, i = 0; x < w; x += 13 * s, i++) put(c, x, dip(x), (i % 2 ? 0.9 : 2.200) + sin((t + rnd(i)) * TAU) * 0.18, (0.5 + 0.16 * rnd(i)) * s, () => leaf(c, i % 3 ? '#1c7a34' : '#3a9a2a', i % 3 ? '#7fdc5a' : '#c4f26a'));
      for (let x = step, i = 0; x < w; x += step, i++) put(c, x, dip(x) + 3 * s, sin((t + i / 3) * TAU) * 0.2, 0.62 * s, () => flower(c, i % 2 ? '#ffd0e8' : '#ff7ab8', i % 2 ? '#ff6ab0' : '#c01f6a'));
      for (let x = 3 * s, i = 0; x < w; x += 9 * s, i++) put(c, x, low + 4 * s, -PI / 2 + (rnd(i) - 0.5) * 1.300 + sin((t + rnd(i + 4)) * TAU) * 0.09, (0.42 + 0.25 * rnd(i + 2)) * s, () => leaf(c, i % 2 ? '#0c5a2c' : '#157038', i % 2 ? '#2fa04a' : '#54c050'));
      for (let i = 0; i < 2; i++) { const p = wrap(t + i / 2), flap = 0.25 + 0.75 * abs(sin(t * TAU * 12 + i)); put(c, across(t, i / 2, w, 20 * s), low * (0.56 + 0.16 * sin(p * TAU * 3)), 0.25, 0.62 * s, () => { for (const q of [-1, 1]) { c.save(); c.scale(q * flap, 1); c.fillStyle = i ? '#4ac8ff' : '#ffb52e'; c.strokeStyle = '#16203a'; c.lineWidth = 1.800; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(8, -20, 26, -18, 20, -3); c.bezierCurveTo(24, 6, 16, 18, 0, 3); c.fill(); c.stroke(); c.restore(); } }); }
    }
    for (const q of [0, 1]) for (let y = low + 12 * s, i = q * 40; y < h + 10; y += 17 * s, i++) put(c, q ? w + 2 * s : -2 * s, y, (q ? PI + 0.7 : -0.7) + sin((t + rnd(i)) * TAU) * 0.12, (0.55 + 0.25 * rnd(i)) * s, () => leaf(c, i % 2 ? '#137036' : '#2f9a2e', i % 2 ? '#48c054' : '#a4e85a'));
    for (let i = 0; i < 12; i++) glow(c, (rnd(i) + 0.03 * sin((t + rnd(i)) * TAU)) * w, stage && i % 2 ? low * (0.4 + 0.5 * rnd(i + 2)) : h * (0.3 + 0.7 * rnd(i + 2)), 6 * s, '#f0ff7a', blink(t * 2 + rnd(i + 6)));
  } },
  { id: 'deepsea', name: 'Deep Sea', time: 12, red: '#08305c', draw(c, t, w, h, room) {
    const { low, s, stage } = plan(h, room); fill(c, w, h, '#1c8ccc', '#0c4a8c', '#051638');
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const x = (i / 5) * w + 14 * s * sin((t + i / 5) * TAU); c.fillStyle = line(c, 0, 0, 0, h * 0.6, '#7fe0ff48', '#7fe0ff00'); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 18 * s, 0); c.lineTo(x - 40 * s, h * 0.6); c.lineTo(x - 80 * s, h * 0.6); c.fill(); } c.globalCompositeOperation = 'source-over';
    const jelly = (x: number, y: number, k: number, o: number, col: string) => { const beat = 0.5 + 0.5 * sin((t * 8 + o) * TAU); put(c, x, y, 0.25, k * s, () => { glow(c, 0, 2, 26, col, 0.55); c.lineCap = 'round'; for (let q = 0; q < 5; q++) { c.strokeStyle = col; c.lineWidth = 1.500; c.beginPath(); c.moveTo(-8 + q * 4, 2); for (let z = 1; z <= 5; z++) c.lineTo(-8 + q * 4 + 2 * sin(z * 0.9 + q + t * TAU * 8), 2 + z * 3.600); c.stroke(); } const W = 13 - 2 * beat; c.fillStyle = line(c, 0, -14, 0, 5, '#fff', col); c.beginPath(); c.moveTo(-W, 3); c.bezierCurveTo(-W, -15 - 3 * beat, W, -15 - 3 * beat, W, 3); c.quadraticCurveTo(0, -1, -W, 3); c.fill(); }); };
    const weed = (x: number, y: number, k: number, i: number) => { c.strokeStyle = ['#1fa87a', '#e0568a', '#28c090', '#8a5ae0'][i % 4]; c.lineCap = 'round'; c.lineWidth = 3.600 * s; c.beginPath(); c.moveTo(x, y); for (let q = 1; q <= 5; q++) c.lineTo(x + sin(q * 0.9 + i + t * TAU * 2) * q * 0.9 * s, y - q * k * s); c.stroke(); };
    if (stage) {
      for (let x = 4 * s, i = 0; x < w; x += 11 * s, i++) weed(x, low + 4 * s, 2 + 3.200 * rnd(i), i);
      const fish = (x: number, y: number, k: number, col: string, i: number) => put(c, x, y, sin(t * TAU * 4 + i) * 0.08, k * s, () => { c.fillStyle = col; c.beginPath(); c.moveTo(-9, 0); c.lineTo(-18, -7 + 2 * sin(t * TAU * 24 + i)); c.lineTo(-18, 7 + 2 * sin(t * TAU * 24 + i)); c.fill(); c.beginPath(); c.ellipse(0, 0, 12, 7.500, 0, 0, TAU); c.fill(); c.fillStyle = '#ffffffc0'; c.fillRect(-2, -7, 3.500, 14); c.fillStyle = '#fff'; c.beginPath(); c.arc(7, -2, 2.600, 0, TAU); c.fill(); c.fillStyle = '#112'; c.beginPath(); c.arc(7.600, -2, 1.400, 0, TAU); c.fill(); });
      [['#ff8a2a', 0.02], ['#ffd23c', 0.36], ['#ff8a2a', 0.68]].forEach(([col, o], i) => fish(across(t, o as number, w, 24 * s), low * [0.32, 0.6, 0.45][i], [0.7, 0.55, 0.6][i], col as string, i));
      jelly(across(t, 0.18, w, 24 * s), low * (0.42 + 0.08 * sin(t * TAU * 3)), 0.86, 0, '#ff7ae0'); jelly(across(t, 0.52, w, 24 * s), low * (0.38 + 0.08 * sin(t * TAU * 3 + 2)), 0.72, 0.4, '#8af0ff'); jelly(across(t, 0.84, w, 24 * s), low * 0.5, 0.6, 0.7, '#c49aff');
    }
    for (let x = 3 * s, i = 9; x < w; x += 10 * s, i++) weed(x, h + 3 * s, 4 + 5 * rnd(i), i);
    for (let i = 0; i < 22; i++) { const p = wrap(t * (1 + (i % 3)) + rnd(i)); c.strokeStyle = '#d0f6ffb0'; c.lineWidth = 1.300 * s; c.beginPath(); c.arc((i % 2 ? rnd(i + 4) : i % 4 ? 0.985 : 0.015) * w + 3 * s * sin(p * TAU * 3), h * (1.05 - 1.1 * p), (1.600 + 2.400 * rnd(i)) * s, 0, TAU); c.stroke(); }
  } },
  { id: 'haunted', name: 'Haunted', time: 10, red: '#2a1548', draw(c, t, w, h, room) {
    const { low, s, stage } = plan(h, room); fill(c, w, h, '#24104c', '#43246e', '#1a0c30');
    const yard = (y: number, k: number) => { c.fillStyle = '#0d0518'; c.fillRect(0, y - 4 * s, w, 14 * s); for (let x = 8 * s, i = 0; x < w; x += 27 * s, i++) { const q = (0.75 + 0.4 * rnd(i + k)) * s; put(c, x, y - 2 * s, (rnd(i + k) - 0.5) * 0.24, q, () => { c.beginPath(); if (i % 3 === 1) { c.rect(-1.800, -20, 3.600, 20); c.rect(-7, -15, 14, 3.600); } else c.roundRect(-7, -17, 14, 20, [7, 7, 0, 0]); c.fill(); if (i % 3 === 0) { c.strokeStyle = '#5a3a80'; c.lineWidth = 1.300; c.beginPath(); c.moveTo(-3, -9); c.lineTo(3, -9); c.moveTo(-3, -5.500); c.lineTo(3, -5.500); c.stroke(); } }); } };
    if (stage) {
      const mx = w * 0.4, my = low * 0.36; glow(c, mx, my, 42 * s, '#fff2b0', 0.6); c.fillStyle = '#fff6cc'; c.beginPath(); c.arc(mx, my, 14 * s, 0, TAU); c.fill(); c.fillStyle = '#e4d48c'; for (const [x, y, r] of [[-5, -3, 3], [5, 3, 2.400], [2, -7, 1.600]]) { c.beginPath(); c.arc(mx + x * s, my + y * s, r * s, 0, TAU); c.fill(); }
      for (let i = 0; i < 12; i++) star(c, rnd(i + 2) * w, low * 0.6 * rnd(i + 9), 3 * s, '#fff', 0.3 + 0.6 * blink(t * 3 + rnd(i)));
      for (let i = 0; i < 3; i++) { const p = across(t * 2, i / 3 + 0.1, w, 20 * s); put(c, p, low * (0.24 + 0.1 * i + 0.08 * sin(t * TAU * 4 + i)), 0, 0.5 * s, () => { const f = sin(t * TAU * 24 + i) * 8; c.fillStyle = '#0d0518'; c.beginPath(); c.moveTo(0, 5); c.quadraticCurveTo(-9, -3, -20, -f); c.quadraticCurveTo(-12, -9 - f * 0.4, -3, -5); c.lineTo(0, -3); c.lineTo(3, -5); c.quadraticCurveTo(12, -9 - f * 0.4, 20, -f); c.quadraticCurveTo(9, -3, 0, 5); c.fill(); }); }
      for (let i = 0; i < 3; i++) { c.globalAlpha = 0.93; put(c, across(t, i / 3 + 0.12, w, 24 * s), low * (0.52 + 0.1 * sin((t * 3 + i / 3) * TAU)), 0.12 * sin(t * TAU * 3 + i), [0.86, 0.66, 0.76][i] * s, () => ghost(c, 1, t * 6, ['#efe6ff', '#c8ffe8', '#ffd8f0'][i])); c.globalAlpha = 1; }
      yard(low, 0);
    }
    yard(h, 30); for (let i = 0; i < 18; i++) { const p = wrap(t + rnd(i)); glow(c, (p * 1.400 - 0.2) * w, stage && i % 2 ? low - 2 * s : h - rnd(i + 3) * 20 * s, 30 * s, '#b8a0e8', 0.22 * sin(p * PI)); }
  } },
  { id: 'blizzard', name: 'Blizzard', time: 6, red: '#1f4a70', draw(c, t, w, h, room) {
    const { low, s, stage } = plan(h, room); fill(c, w, h, '#2f72a8', '#5a9cc8', '#2f6a98');
    if (stage) {
      const sky = line(c, 0, 0, 0, low, '#235f96', '#a4d4ee'); c.fillStyle = sky; c.fillRect(0, 0, w, low);
      for (const [gap, up, col, dark, k] of [[62, 42, '#7fb2d6', '#5c94bf', 0], [50, 31, '#5088b4', '#3a6e9a', 7]] as const) for (let x = gap * (k ? 0.1 : 0.5) * s, i = 0; x < w + gap * s; x += gap * s, i++) { const H = (up + 9 * rnd(i + k)) * s, y = low + 2 * s, W = gap * 0.72 * s; c.fillStyle = col; c.beginPath(); c.moveTo(x - W, y); c.lineTo(x, y - H); c.lineTo(x + W, y); c.fill(); c.fillStyle = dark; c.beginPath(); c.moveTo(x, y - H); c.lineTo(x + W, y); c.lineTo(x + W * 0.1, y); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - H); c.lineTo(x + W * 0.36, y - H * 0.64); c.lineTo(x + W * 0.16, y - H * 0.7); c.lineTo(x, y - H * 0.56); c.lineTo(x - W * 0.16, y - H * 0.7); c.lineTo(x - W * 0.36, y - H * 0.64); c.fill(); }
      for (let x = 6 * s, i = 0; x < w; x += 19 * s, i++) if (rnd(i + 3) > 0.25) put(c, x, low + 3 * s, sin((t * 2 + rnd(i)) * TAU) * 0.06, (0.85 + 0.5 * rnd(i)) * s, () => { for (let k = 0; k < 3; k++) { c.fillStyle = '#123a52'; c.beginPath(); c.moveTo(-7 + k * 1.500, -k * 5); c.lineTo(0, -10 - k * 5); c.lineTo(7 - k * 1.500, -k * 5); c.fill(); c.fillStyle = '#f4fbff'; c.beginPath(); c.moveTo(-3.500, -5 - k * 5); c.lineTo(0, -10 - k * 5); c.lineTo(3.500, -5 - k * 5); c.fill(); } });
      c.fillStyle = '#f4fbff'; c.beginPath(); c.moveTo(0, low + 6 * s); for (let x = 0; x <= w; x += 6) c.lineTo(x, low - (2.500 + 1.600 * sin(x / (17 * s))) * s); c.lineTo(w, low + 6 * s); c.fill();
    }
    c.fillStyle = '#f4fbff'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, h - (7 + 3 * sin(x / (21 * s))) * s); c.lineTo(w, h); c.fill();
    const n = min(120, floor((w * h) / (1500 * s * s))); for (let i = 0; i < n; i++) { const k = 1 + (i % 3), p = wrap(t * k + rnd(i)), top = stage && i % 3 === 0, H = top ? low : h, x = wrap(rnd(i + 3) - p * (top ? 0.12 : 0.45)) * w; if (i % 11 === 0) put(c, x, p * H, p * 6, 1, () => flake(c, 5.500 * s)); else { c.globalAlpha = 0.92; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, p * H, (0.9 + 0.55 * k) * s, 0, TAU); c.fill(); c.globalAlpha = 1; } }
  } },
  { id: 'clockwork', name: 'Clockwork', time: 6, red: '#3a2210', draw(c, t, w, h, room) {
    const { low, s, stage } = plan(h, room); fill(c, w, h, '#5a3616', '#3a2210', '#2a180a');
    const tints = [['#ffe09a', '#8a5a14'], ['#f0f6fa', '#5a6a78'], ['#f0a868', '#7a3a14']];
    /** A train of wheels whose teeth really mesh; each passes the same number of teeth, so the loop closes. */
    const train = (x: number, y: number, more: (i: number, x: number, y: number) => boolean, way: (i: number) => number, teeth: (i: number) => number, m: number) => {
      let a = 0, dir = 1, n = teeth(0); for (let i = 0; more(i, x, y) && i < 60; i++) { const r = n * m, spin = a + dir * t * 6 * (TAU / n), [l, d] = tints[i % 3]; put(c, x, y, 0, 1, () => { c.fillStyle = '#00000055'; c.beginPath(); c.arc(1.500 * s, 2.500 * s, r, 0, TAU); c.fill(); gear(c, r, n, spin, l, d); });
        const th = way(i), n2 = teeth(i + 1), gap = (r + n2 * m) * 0.965, f = (th - a) / (TAU / n); a = th + PI - (TAU / n2) * (0.5 - f); x += cos(th) * gap; y += sin(th) * gap; n = n2; dir = -dir; } };
    if (stage) train(4 * s, low * 0.5, (_, x) => x < w + 20 * s, (i) => (i % 2 ? 0.42 : -0.42), (i) => [14, 9, 12, 8][i % 4], 1.500 * s);
    const from = stage ? low + 26 * s : 6 * s; for (const x of [2 * s, w - 2 * s]) train(x, from, (_, __, y) => y < h + 20 * s, () => PI / 2, (i) => [10, 8, 12][i % 3], 1.300 * s);
    train(10 * s, h - 2 * s, (_, x) => x < w + 20 * s, () => 0, (i) => [12, 10][i % 2], 1.300 * s);
    if (stage) { c.fillStyle = line(c, w - 150 * s, 0, w - 84 * s, 0, '#2a180a00', '#2a180ad8'); c.fillRect(w - 150 * s, 0, 150 * s, low); }
    if (stage) for (let i = 0; i < 12; i++) { const p = wrap(t * 2 + rnd(i)); glow(c, w * [0.3, 0.46, 0.62][i % 3] + 8 * s * sin(p * 4 + i) * p, low - p * low * 1.100, (4 + 13 * p) * s, '#fff4e0', 0.4 * (1 - p)); }
  } },
];
export { TAU, rnd, wrap, at, glow, line, conic, put, star, blink, leaf, flower, gear, bolt, fire, flake, ghost, fill, plan, across };
