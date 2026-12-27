import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import type { Item } from '../game/rewards';

type Art = typeof import('../cosmetics/drawn');
let art: Art | undefined;
/** The drawing code of an item, once it is needed and here. Without it everything still has its plain color. */
function useArt(item: Item | undefined): Art | undefined {
  const [, tell] = useState('');
  const id = item?.drawn && item.id, ready = !!id && !!art && (art.SKINS.has(id) || art.FRAMES.has(id));
  useEffect(() => {
    if (!id || ready) return;
    let here = true;
    import('../cosmetics/drawn').then(async (a) => { await a.fetchArt(id); art = a; }).then(() => here && tell(id), () => {});
    return () => { here = false; };
  }, [id, ready]);
  return ready ? art : undefined;
}

type Canvas = RefObject<HTMLCanvasElement | null>;
/** Room around the case for what sticks out of it. */
const reach = (low: number) => Math.round(low * 0.8);

export interface DexArt { face: Canvas; trim: Canvas }
interface Part { d: string; w: number; h: number }
export interface Halves { body: Part; inner: Part }
interface Shape extends Halves {
  /** The sizes they are growing or shrinking to, and the other ones they can have, if any. */ to: Halves; other: Halves | null;
  low: number; high: number; open: boolean; portrait: boolean; /** The parts are not changing size. */ resting: boolean;
}
type Pictures = Record<'body' | 'inner', { face: HTMLCanvasElement; trim: HTMLCanvasElement }>;
const HALVES = ['body', 'inner'] as const, LAYERS = ['face', 'trim'] as const;
const dense = () => Math.min(2, devicePixelRatio || 1);
const copyOf = (from: HTMLCanvasElement, w = from.width, h = from.height) => { const q = document.createElement('canvas'); q.width = w; q.height = h; q.getContext('2d')!.drawImage(from, 0, 0); return q; };

/** Plays a drawn color on the Pokédex, on the canvases of `DrawnPart`. The side that can't be seen stands still. */
export function useDrawnDex(item: Item | undefined, { body, inner, to, other, low, high, open, portrait, resting }: Shape): Record<'body' | 'inner' | 'outer', DexArt> | undefined {
  const lib = useArt(item), skin = item && lib?.SKINS.get(item.id);
  const canvas = () => useRef<HTMLCanvasElement>(null);
  const parts = { body: { face: canvas(), trim: canvas() }, inner: { face: canvas(), trim: canvas() }, outer: { face: canvas(), trim: canvas() } };
  const m = reach(low), look = { low, open, id: item?.id ?? '' };
  /** What the canvases show now. */
  const shown = useRef<(Halves & typeof look) | null>(null);
  const glide = useRef<{ from: Halves; to: Halves; a: Pictures; b: Pictures } | null>(null);
  const ready = useRef<{ key: string; pics: Pictures } | null>(null);
  const keyOf = (s: Halves) => [look.id, low, open, s.body.d, s.inner.d].join('|');

  // Following an outline takes a moment, and there are only a few.
  const cases = useRef(new Map<string, ReturnType<Art['caseOf']>>());
  const caseFor = (s: Halves, p: 'body' | 'inner') => {
    const key = [p, low, open, s[p].d].join('|'), had = cases.current.get(key);
    if (had) return had;
    if (cases.current.size > 11) cases.current.clear();
    const k = lib!.caseOf(s[p].d, s[p].w, s[p].h, low, p === 'body' ? 'body' : 'in', !open);
    cases.current.set(key, k);
    return k;
  };
  type Paint = Parameters<Art['play']>[3];
  const paints = (s: Halves, p: 'body' | 'inner'): Record<'face' | 'trim', Paint> => {
    const k = caseFor(s, p);
    return {
      face: (c, t) => { c.save(); lib!.drawFace(c, skin!, k, t, p === 'body' ? 'body' : 'in'); c.restore(); },
      trim: (c, t) => { c.save(); c.translate(m, m); lib!.drawTrim(c, skin!, k, t); c.restore(); },
    };
  };
  const sizeOf = (s: Halves, p: 'body' | 'inner', l: 'face' | 'trim'): [number, number] => { const e = l === 'trim' ? m * 2 : 0; return [s[p].w + e, s[p].h + e]; };
  /** The size of a canvas, on the page and in pixels. */
  const size = (el: HTMLCanvasElement, [w, h]: [number, number]) => { el.style.width = `${w}px`; el.style.height = `${h}px`; lib!.fit(el, w, h, dense()); };
  const picture = (s: Halves, p: 'body' | 'inner', l: 'face' | 'trim') => { const el = document.createElement('canvas'); lib!.once(el, ...sizeOf(s, p, l), paints(s, p)[l]); return el; };
  const each = (one: (p: 'body' | 'inner', l: 'face' | 'trim') => HTMLCanvasElement): Pictures => ({ body: { face: one('body', 'face'), trim: one('body', 'trim') }, inner: { face: one('inner', 'face'), trim: one('inner', 'trim') } });

  // Growing or shrinking: one picture for every step.
  useLayoutEffect(() => {
    if (!skin || !lib || resting || !shown.current || shown.current.id !== look.id || shown.current.low !== low) return;
    const r = dense(), along = portrait ? 'h' : 'w' as const;
    if (!glide.current || glide.current.to.body.d !== to.body.d) {
      const from = shown.current, a = each((p, l) => { const [w, h] = sizeOf(from, p, l); return copyOf(parts[p][l].current!, Math.round(w * r), Math.round(h * r)); });
      const b = ready.current?.key === keyOf(to) ? ready.current.pics : each((p, l) => picture(to, p, l));
      // Going back, it is what was there before.
      if (!glide.current && from.open === open) ready.current = { key: keyOf(from), pics: a };
      glide.current = { from: { body: from.body, inner: from.inner }, to, a, b };
      for (const p of HALVES) for (const l of LAYERS) { const x = sizeOf(from, p, l), y = sizeOf(to, p, l); size(parts[p][l].current!, [Math.max(x[0], y[0]), Math.max(x[1], y[1])]); }
    }
    const { from, to: end, a, b } = glide.current;
    for (const p of HALVES) {
      const now = p === 'body' ? body : inner, way = end[p][along] - from[p][along], done = way ? Math.min(1, Math.max(0, (now[along] - from[p][along]) / way)) : 1;
      for (const l of LAYERS) lib.compose(parts[p][l].current!, a[p][l], b[p][l], Math.round((now[along] + (l === 'trim' ? m * 2 : 0)) * r), done, portrait, portrait ? 0 : Math.round((low - high) * 1.6 * r));
    }
    shown.current = { ...look, body, inner };
  });

  const before = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const changed = open && before.current !== undefined && before.current !== look.id;
    before.current = look.id;
    if (!skin || !lib) { shown.current = null; return; }
    if (!resting) return;
    const how = { reveal: changed }, stops: (() => void)[] = [], here = { body, inner };
    const last = shown.current?.id === look.id ? glide.current?.b : undefined, was = shown.current, moved = !!glide.current;
    glide.current = null; shown.current = { ...look, body, inner };
    /** The shut cover carries on what is on the body, so that is copied and not drawn twice. */
    const copy = (from: Canvas, to: Canvas, extra: number, more?: (c: CanvasRenderingContext2D) => void) => {
      const a = from.current!, b = to.current, c = b?.getContext('2d');
      if (!b || !c) return;
      const r = dense(), tall = a.height - Math.round(high * r);
      if (b.width !== a.width || b.height !== tall) { b.width = a.width; b.height = tall; }
      b.style.width = `${body.w + extra}px`; b.style.height = `${body.h - high + extra}px`;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, b.width, b.height); c.drawImage(a, 0, tall - a.height);
      if (more) { c.setTransform(r, 0, 0, r, 0, -high * r); more(c); }
    };
    /** Starts from what was there and fades into what is new, so nothing jumps. */
    const start = (p: 'body' | 'inner', l: 'face' | 'trim', draw: Paint) => {
      const el = parts[p][l].current!, [w, h] = sizeOf(here, p, l), r = dense();
      const same = !!last || (!moved && was?.id === look.id && was[p].d === here[p].d && el.width === Math.round(w * r) && el.height === Math.round(h * r));
      const old = lib.still() || changed || !same ? undefined : last ? last[p][l] : copyOf(el);
      size(el, [w, h]);
      if (last) { const c = el.getContext('2d')!; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, el.width, el.height); c.drawImage(last[p][l], 0, 0); }
      const from = performance.now();
      return lib.play(el, w, h, (c, t) => {
        draw(c, t);
        const q = old ? (performance.now() - from) / 280 : 1;
        if (old && q < 1) {
          c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-in'; c.fillStyle = `rgba(0,0,0,${q})`; c.fillRect(0, 0, el.width, el.height);
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - q; c.drawImage(old, 0, 0); c.restore();
        }
        if (p === 'body' && !open) { if (l === 'face') { const k = shutCase!; copy(parts.body.face, parts.outer.face, 0, (o) => lib.calm(o, skin, k, 'out')); } else copy(parts.body.trim, parts.outer.trim, m * 2); }
      }, how);
    };
    const shutCase = open ? null : caseFor(here, 'body'), onBody = paints(here, 'body'), onInner = paints(here, 'inner');
    stops.push(start('body', 'face', onBody.face), start('body', 'trim', onBody.trim));
    if (open) stops.push(start('inner', 'face', onInner.face), start('inner', 'trim', onInner.trim));
    else {
      // The inside is ready before the Pokédex opens.
      const soon = setTimeout(() => { for (const l of LAYERS) { const el = parts.inner[l].current; if (!el) return; size(el, sizeOf(here, 'inner', l)); lib.once(el, ...sizeOf(here, 'inner', l), onInner[l]); } }, 900);
      stops.push(() => clearTimeout(soon));
    }
    return () => stops.forEach((stop) => stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lib, skin, item?.id, open, low, high, resting, resting && body.d, resting && inner.d]);

  // The other size is drawn beforehand, so that growing starts at once.
  const next = other && keyOf(other);
  useEffect(() => {
    if (!skin || !lib || !resting || !next || !other || ready.current?.key === next) return;
    // One picture at a time, so that nothing waits for them.
    const got = {} as Record<string, HTMLCanvasElement>, todo = HALVES.flatMap((p) => LAYERS.map((l) => [p, l] as const));
    let timer = setTimeout(function step() {
      const [p, l] = todo.shift()!;
      got[p + l] = picture(other, p, l);
      if (todo.length) timer = setTimeout(step, 60); else ready.current = { key: next, pics: each((a, b) => got[a + b]) };
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lib, skin, resting, next]);
  return skin ? parts : undefined;
}

const area = (points: [number, number][]) => `polygon(${points.map(([x, y]) => `${x}px ${y}px`).join(',')})`;

/** The surface of one part, cut to its shape, and over it the edge with what holds on to it. Both lie under every word and button. */
export function DrawnPart({ art: { face, trim }, d, w, low, high, part, open }: { art: DexArt; low: number; high: number; part: 'body' | 'inner' | 'outer'; open: boolean } & Part) {
  const m = reach(low), step = low - high, far = 4000;
  // Shut, the body only shows the edge above the cover, and the cover the rest: they are not equally far away.
  const top = part === 'outer' ? 0 : high, y = part === 'body' && open ? far : m + top;
  const slope: [number, number][] = [[far, y], [m + w * 0.5 + step * 1.3, y], [m + w * 0.5, y + step], [-far, y + step]];
  const cut = part === 'inner' ? undefined : area(part === 'body' ? [[-far, -far], [far, -far], ...slope] : [[-far, far], [far, far], ...slope]);
  return (
    <div className="drawn" aria-hidden="true">
      <canvas ref={face} style={{ clipPath: `path("${d}")` }} />
      <canvas ref={trim} className="drawn-trim" style={{ left: -m, top: -m, clipPath: cut }} />
    </div>
  );
}

/** A drawn color on a player's card, whose shape follows from what is in it. */
export function DrawnCard({ item }: { item: Item }) {
  const lib = useArt(item), skin = lib?.SKINS.get(item.id), ref = useRef<HTMLCanvasElement>(null);
  const [[w, h, low], setSize] = useState([0, 0, 0]);
  useLayoutEffect(() => {
    const el = ref.current!.parentElement!, see = () => setSize([el.clientWidth, el.clientHeight, el.querySelector('header')?.clientHeight ?? 58]);
    see();
    const watch = new ResizeObserver(see);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!lib || !skin || !w || !h) return;
    const r = 18, k = lib.caseOf(`M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`, w, h, low, 'body', false);
    return lib.play(ref.current!, w, h, (c, m) => { c.save(); lib.drawFace(c, skin, k, m, 'body'); c.restore(); lib.drawTrim(c, skin, k, m); });
  }, [lib, skin, w, h, low]);
  return <canvas className="drawn-card" ref={ref} aria-hidden="true" />;
}

/** A Pokédex color as a round sample. Small ones stand still. */
export function SkinLook({ item, plain = '#d9232e' }: { item?: Item; plain?: string }) {
  const lib = useArt(item), skin = item && lib?.SKINS.get(item.id), ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(0);
  const drawn = !!item?.drawn;
  useLayoutEffect(() => {
    if (!drawn) return;
    const el = ref.current!, see = () => setSize(el.clientWidth);
    see();
    const watch = new ResizeObserver(see);
    watch.observe(el);
    return () => watch.disconnect();
  }, [drawn]);
  useEffect(() => {
    if (!lib || !skin || !size) return;
    // A window on the strip of a whole Pokédex.
    const low = 96, wide = 300, z = size / low, k = lib.caseOf(`M0 0H${wide}V${wide}H0Z`, wide, wide, low, 'body', false), x = wide * 0.45 - low / 2;
    const draw = (c: CanvasRenderingContext2D, m: Parameters<typeof lib.drawFace>[3]) => { c.scale(z, z); c.translate(-x, 0); c.save(); lib.drawFace(c, skin, k, m, 'body'); c.restore(); lib.drawTrim(c, skin, k, m); };
    if (size > 90) return lib.play(ref.current!, size, size, draw);
    // The Prizes page has many: each waits until it is scrolled into view.
    let leave = () => {};
    const watch = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) { watch.disconnect(); leave = lib.queue(() => { if (ref.current) lib.once(ref.current, size, size, draw); }); } }, { rootMargin: '80px' });
    watch.observe(ref.current!);
    return () => { watch.disconnect(); leave(); };
  }, [lib, skin, size]);
  const style = { '--look': item?.look ?? plain } as CSSProperties;
  return drawn ? <canvas className="look look-skin look-drawn" ref={ref} style={style} aria-hidden="true" /> : <span className="look look-skin" data-fx={item?.fx} style={style} aria-hidden="true" />;
}

/** A drawn frame around the avatar it is put in. */
export function DrawnFrame({ item }: { item: Item }) {
  const lib = useArt(item), frame = lib?.FRAMES.get(item.id), ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!.parentElement!, see = () => setSize(el.clientWidth);
    see();
    const watch = new ResizeObserver(see);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!lib || !frame || !size) return;
    const all = Math.round(size * 1.76);
    return lib.play(ref.current!, all, all, (c, m) => { c.translate(all / 2, all / 2); c.scale(size / 200, size / 200); lib.drawFrame(c, frame, m); }, { small: size < 60 });
  }, [lib, frame, size]);
  return <canvas className="drawn-frame" ref={ref} />;
}
