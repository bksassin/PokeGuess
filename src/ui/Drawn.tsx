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
interface Shape { body: Part; inner: Part; low: number; high: number; open: boolean; /** The parts are not changing size. */ resting: boolean }

/** Plays a drawn color on the Pokédex, on the canvases of `DrawnPart`. The side that can't be seen stands still. */
export function useDrawnDex(item: Item | undefined, { body, inner, low, high, open, resting }: Shape): Record<'body' | 'inner' | 'outer', DexArt> | undefined {
  const lib = useArt(item), skin = item && lib?.SKINS.get(item.id);
  const canvas = () => useRef<HTMLCanvasElement>(null);
  const parts = { body: { face: canvas(), trim: canvas() }, inner: { face: canvas(), trim: canvas() }, outer: { face: canvas(), trim: canvas() } };
  // While the list grows its canvas is only stretched; it is drawn anew once it has its size.
  const held = useRef({ body, inner });
  if (resting) held.current = { body, inner };
  const shape = held.current;
  const before = useRef<string | undefined>(undefined);
  useEffect(() => {
    const changed = open && before.current !== undefined && before.current !== (item?.id ?? '');
    before.current = item?.id ?? '';
    if (!skin || !lib) return;
    const m = reach(low), look = { reveal: changed }, stops: (() => void)[] = [];
    const k = lib.caseOf(shape.body.d, shape.body.w, shape.body.h, low, 'body', !open), i = lib.caseOf(shape.inner.d, shape.inner.w, shape.inner.h, low, 'in', !open);
    /** The shut cover carries on what is on the body, so that is copied and not drawn twice. */
    const copy = (from: Canvas, to: Canvas, more?: (c: CanvasRenderingContext2D) => void) => {
      const a = from.current!, b = to.current, c = b?.getContext('2d');
      if (!b || !c) return;
      const r = Math.min(2, devicePixelRatio || 1), tall = a.height - Math.round(high * r);
      if (b.width !== a.width || b.height !== tall) { b.width = a.width; b.height = tall; }
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, b.width, b.height); c.drawImage(a, 0, tall - a.height);
      if (more) { c.setTransform(r, 0, 0, r, 0, -high * r); more(c); }
    };
    const { face, trim } = parts.body, ins = parts.inner, out = parts.outer;
    stops.push(
      lib.play(face.current!, k.w, k.h, (c, t) => { c.save(); lib.drawFace(c, skin, k, t, 'body'); c.restore(); if (!open) copy(face, out.face, (o) => lib.calm(o, skin, k, 'out')); }, look),
      lib.play(trim.current!, k.w + m * 2, k.h + m * 2, (c, t) => { c.save(); c.translate(m, m); lib.drawTrim(c, skin, k, t); c.restore(); if (!open) copy(trim, out.trim); }, look),
    );
    const inFace = (c: CanvasRenderingContext2D, t: Parameters<typeof lib.drawFace>[3]) => lib.drawFace(c, skin, i, t, 'in');
    const inTrim = (c: CanvasRenderingContext2D, t: Parameters<typeof lib.drawFace>[3]) => { c.translate(m, m); lib.drawTrim(c, skin, i, t); };
    if (open) stops.push(lib.play(ins.face.current!, i.w, i.h, inFace, look), lib.play(ins.trim.current!, i.w + m * 2, i.h + m * 2, inTrim, look));
    else {
      // The inside is ready before the Pokédex opens.
      const soon = setTimeout(() => { if (!ins.face.current || !ins.trim.current) return; lib.once(ins.face.current, i.w, i.h, inFace); lib.once(ins.trim.current, i.w + m * 2, i.h + m * 2, inTrim); }, 900);
      stops.push(() => clearTimeout(soon));
    }
    return () => stops.forEach((stop) => stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lib, skin, item?.id, open, low, high, shape.body.d, shape.inner.d]);
  return skin ? parts : undefined;
}

const area = (points: [number, number][]) => `polygon(${points.map(([x, y]) => `${x}px ${y}px`).join(',')})`;

/** The surface of one part, cut to its shape, and over it the edge with what holds on to it. Both lie under every word and button. */
export function DrawnPart({ art: { face, trim }, d, w, h, low, high, part, open }: { art: DexArt; low: number; high: number; part: 'body' | 'inner' | 'outer'; open: boolean } & Part) {
  const m = reach(low), step = low - high, far = 4000;
  // Shut, the body only shows the edge above the cover, and the cover the rest: they are not equally far away.
  const top = part === 'outer' ? 0 : high, y = part === 'body' && open ? far : m + top;
  const slope: [number, number][] = [[far, y], [m + w * 0.5 + step * 1.3, y], [m + w * 0.5, y + step], [-far, y + step]];
  const cut = part === 'inner' ? undefined : area(part === 'body' ? [[-far, -far], [far, -far], ...slope] : [[-far, far], [far, far], ...slope]);
  return (
    <div className="drawn" aria-hidden="true">
      <canvas ref={face} style={{ width: w, height: h, clipPath: `path("${d}")` }} />
      <canvas ref={trim} className="drawn-trim" style={{ left: -m, top: -m, width: w + m * 2, height: h + m * 2, clipPath: cut }} />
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
