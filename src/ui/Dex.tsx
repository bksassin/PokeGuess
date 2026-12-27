import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { Item } from '../game/rewards';
import { DrawnPart, useDrawnDex } from './Drawn';
import { Fx } from './Fx';
import { Chevron } from './icons';
import { bootScale, coverPoints, roundedPath, type Layout } from './layout';

export type Light = 'idle' | 'busy' | 'right' | 'wrong' | 'hint';

/** Cards tucked behind the shut Pokédex. */
export const FAN = ['base1/2', 'base1/58', 'base1/4', 'base1/15', 'base1/10'].map((id) => `https://images.pokemontcg.io/${id}.png`);

interface Props {
  layout: Layout;
  open: boolean;
  booting: boolean;
  /** How hot the streak is, 0 to 3, and how hard to shake after a miss. */
  heat: number;
  jolt?: 'soft' | 'hard';
  light: Light;
  /** Color chosen from packs. */
  skin?: Item;
  /** Pages with a long list can give it most of the room, leaving a strip this tall of the main screen. */
  strip: number | null;
  roomy: boolean;
  setRoomy: (on: boolean) => void;
  controls: ReactNode;
  menu: ReactNode;
  main: ReactNode;
  side: ReactNode;
  menuRef: RefObject<HTMLDivElement | null>;
  sideRef: RefObject<HTMLDivElement | null>;
}

function Shell({ d, width, height, tone }: { d: string; width: number; height: number; tone: 'out' | 'in' | 'edge' }) {
  return (
    <svg className={`shell shell-${tone}`} width={width} height={height} aria-hidden="true">
      <path d={d} className="shell-fill" />
      {tone !== 'edge' && <path d={d} className="shell-shine" />}
    </svg>
  );
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Moves to a new value over a moment. */
function useGlide(target: number, ms: number): number {
  const [value, setValue] = useState(target);
  const now = useRef(target);
  useEffect(() => {
    const from = now.current;
    if (from === target) return;
    const set = (v: number) => { now.current = v; setValue(v); };
    if (still()) return set(target);
    const start = performance.now();
    let id = requestAnimationFrame(function step(at) {
      const t = Math.min(1, Math.max(0, at - start) / ms);
      set(t === 1 ? target : from + (target - from) * (1 - (1 - t) ** 3));
      if (t < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [target, ms]);
  return value;
}

/** The device: a body with the lens and main screen, and a cover hinged to it. */
export function Dex({ layout, open, booting, heat, jolt, light, skin, strip, roomy, setRoomy, controls, menu, main, side, menuRef, sideRef }: Props) {
  const { width, height, low, high, hinge, unit, portrait, shutShift, shutScale } = layout;
  const coverHeight = height - high;
  // The list only spreads out once the cover has swung open.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!open) return setSettled(false);
    const timer = setTimeout(() => setSettled(true), still() ? 0 : 750);
    return () => clearTimeout(timer);
  }, [open]);
  const room = strip === null ? 0 : portrait ? height - low - unit * 3.5 - strip : layout.short ? width - 196 : 0;
  const canGrow = open && settled && room > 40;
  const spread = canGrow && roomy;
  /** How far the open cover reaches over the body: upwards, or to the left on wide screens. */
  const grow = useGlide(spread ? room : 0, open ? 320 : 160);
  const [gx, gy] = portrait ? [0, grow] : [grow, 0];
  const resting = grow === 0;
  const arrived = grow === (spread ? room : 0);
  const lastPick = useRef<Element | null>(null);
  useEffect(() => {
    const pick = sideRef.current?.querySelector('.grid [aria-pressed="true"]');
    if (pick) lastPick.current = pick;
    if (!arrived) return;
    // The picked card stays in sight when the list changes size, and once more on the way back.
    lastPick.current?.scrollIntoView({ block: 'nearest' });
    if (!pick) lastPick.current = null;
  }, [arrived, spread, sideRef]);
  const outside = coverPoints(layout);
  const mirrored = (points: [number, number][], w: number, h: number) => points.map(([x, y]): [number, number] => (portrait ? [x, h - y] : [w - x, y]));
  const radius = Math.max(12, unit * 4);
  /** The outlines of both halves once the list has grown by this much. */
  const halves = (by: number) => {
    const [x, y] = portrait ? [0, by] : [by, 0], w = width + x, h = coverHeight + y;
    return {
      body: { d: roundedPath([[0, 0], [width - x, 0], [width - x, height - y], [0, height - y]], radius), w: width - x, h: height - y },
      inner: { d: roundedPath(mirrored(coverPoints({ ...layout, width: w, height: height + y }), w, h), radius), w, h },
    };
  };
  const shape = halves(grow), body = shape.body.d;
  const outPath = roundedPath(outside, radius);
  const inPath = shape.inner.d;
  const edgePath = roundedPath(mirrored(outside, width, coverHeight), radius);

  const fx = skin?.fx;
  const at = { low, high, open };
  const art = useDrawnDex(skin, { ...at, ...shape, to: halves(spread ? room : 0), other: canGrow ? halves(spread ? 0 : room) : null, portrait, resting: arrived });

  const vars = {
    '--w': `${width}px`, '--h': `${height}px`, '--low': `${low}px`, '--high': `${high}px`,
    '--hinge': `${hinge}px`, '--u': `${unit}px`, '--step': `${low - high}px`,
    '--shift': `${shutShift}px`, '--shut': shutScale, '--boot': bootScale(portrait), '--gx': `${gx}px`, '--gy': `${gy}px`,
    ...(skin && { '--red': skin.look }), ...(skin?.plate && { '--plate': skin.plate }),
  } as CSSProperties;

  return (
    <div className={`dex ${portrait ? 'portrait' : 'landscape'} ${open ? 'is-open' : 'is-shut'} ${height - low < 330 ? 'compact' : ''} ${layout.short ? 'short' : ''} ${width < 420 ? 'narrow' : ''} ${spread ? 'roomy' : ''} ${booting ? 'booting' : ''}`} data-light={light} data-heat={heat} data-jolt={jolt} data-skin={skin && ''} style={vars}>
      <div className="fan" aria-hidden="true">
        {FAN.map((src) => <img key={src} src={src} alt="" draggable={false} />)}
      </div>
      <div className="dex-shadow" />
      <section className="body" aria-label="Pokédex">
        <Shell d={body} width={width - gx} height={height - gy} tone="in" />
        {fx && <Fx name={fx} d={body} />}
        {art && <DrawnPart key={skin!.id} art={art.body} part="body" d={body} w={width - gx} h={height - gy} {...at} />}
        <header className="head">
          <div className="lens" aria-hidden="true"><i /></div>
          <div className="leds" aria-hidden="true"><i /><i /><i /></div>
          <div className="controls">{controls}</div>
        </header>
        <div className="page page-main" inert={!open}>{main}</div>
      </section>
      <div className="hinge" aria-hidden="true" />
      <div className="cover">
        {[2, 5, 8, 11, 14].map((z) => (
          <div key={z} className="edge" hidden={!resting} style={{ transform: `translateZ(${-z}px)` }} aria-hidden="true">
            <Shell d={edgePath} width={width} height={coverHeight} tone="edge" />
          </div>
        ))}
        <div className="face face-in" inert={!open} ref={sideRef} tabIndex={-1}>
          <Shell d={inPath} width={width + gx} height={coverHeight + gy} tone="in" />
          {fx && <Fx name={fx} d={inPath} />}
          {art && <DrawnPart key={skin!.id} art={art.inner} part="inner" d={inPath} w={width + gx} h={coverHeight + gy} {...at} />}
          <div className="page page-side">{side}</div>
        </div>
        <div className="face face-out" inert={open} ref={menuRef}>
          <Shell d={outPath} width={width} height={coverHeight} tone="out" />
          {fx && <Fx name={fx} d={outPath} />}
          {art && <DrawnPart key={skin!.id} art={art.outer} part="outer" d={outPath} w={width} h={coverHeight} {...at} />}
          <div className="page page-menu">{menu}</div>
        </div>
      </div>
      {canGrow && <button className="grip" onClick={() => setRoomy(!roomy)} aria-expanded={roomy} aria-label={roomy ? 'Smaller list' : 'Bigger list'}><Chevron /></button>}
    </div>
  );
}
