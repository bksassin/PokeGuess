import type { CSSProperties, ReactNode, Ref } from 'react';
import type { Fx as FxName } from '../game/rewards';
import { Fx } from './Fx';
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
  /** Colors chosen from packs. */
  skin?: string;
  fx?: FxName;
  frame?: string;
  controls: ReactNode;
  menu: ReactNode;
  main: ReactNode;
  side: ReactNode;
  menuRef: Ref<HTMLDivElement>;
  sideRef: Ref<HTMLDivElement>;
}

function Shell({ d, width, height, tone }: { d: string; width: number; height: number; tone: 'out' | 'in' | 'edge' }) {
  return (
    <svg className={`shell shell-${tone}`} width={width} height={height} aria-hidden="true">
      <path d={d} className="shell-fill" />
      {tone !== 'edge' && <path d={d} className="shell-shine" />}
    </svg>
  );
}

/** The device: a body with the lens and main screen, and a cover hinged to it. */
export function Dex({ layout, open, booting, heat, jolt, light, skin, fx, frame, controls, menu, main, side, menuRef, sideRef }: Props) {
  const { width, height, low, high, hinge, unit, portrait, shutShift, shutScale } = layout;
  const coverHeight = height - high;
  const outside = coverPoints(layout);
  const inside = outside.map(([x, y]): [number, number] => (portrait ? [x, coverHeight - y] : [width - x, y]));
  const radius = Math.max(12, unit * 4);
  const body = roundedPath([[0, 0], [width, 0], [width, height], [0, height]], radius);
  const outPath = roundedPath(outside, radius);
  const inPath = roundedPath(inside, radius);

  const vars = {
    '--w': `${width}px`, '--h': `${height}px`, '--low': `${low}px`, '--high': `${high}px`,
    '--hinge': `${hinge}px`, '--u': `${unit}px`, '--step': `${low - high}px`,
    '--shift': `${shutShift}px`, '--shut': shutScale, '--boot': bootScale(portrait),
    ...(skin && { '--red': skin }), ...(frame && { '--frame': frame }),
  } as CSSProperties;

  return (
    <div className={`dex ${portrait ? 'portrait' : 'landscape'} ${open ? 'is-open' : 'is-shut'} ${height - low < 330 ? 'compact' : ''} ${layout.short ? 'short' : ''} ${booting ? 'booting' : ''}`} data-light={light} data-heat={heat} data-jolt={jolt} data-skin={skin && ''} data-frame={frame && ''} style={vars}>
      <div className="fan" aria-hidden="true">
        {FAN.map((src) => <img key={src} src={src} alt="" draggable={false} />)}
      </div>
      <div className="dex-shadow" />
      <section className="body" aria-label="Pokédex">
        <Shell d={body} width={width} height={height} tone="in" />
        {fx && <Fx name={fx} d={body} />}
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
          <div key={z} className="edge" style={{ transform: `translateZ(${-z}px)` }} aria-hidden="true">
            <Shell d={inPath} width={width} height={coverHeight} tone="edge" />
          </div>
        ))}
        <div className="face face-in" inert={!open} ref={sideRef} tabIndex={-1}>
          <Shell d={inPath} width={width} height={coverHeight} tone="in" />
          {fx && <Fx name={fx} d={inPath} />}
          <div className="page page-side">{side}</div>
        </div>
        <div className="face face-out" inert={open} ref={menuRef}>
          <Shell d={outPath} width={width} height={coverHeight} tone="out" />
          {fx && <Fx name={fx} d={outPath} />}
          <div className="page page-menu">{menu}</div>
        </div>
      </div>
    </div>
  );
}
