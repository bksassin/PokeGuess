import type { CSSProperties, ReactNode } from 'react';
import type { Fx as Name } from '../game/rewards';

const line = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
/** Every shape is drawn in a 24 x 24 box, in the color it is given. */
const SHAPES = {
  star: <path d="M12 0l2.2 9.8L24 12l-9.8 2.2L12 24l-2.2-9.8L0 12l9.8-2.2z" />,
  dot: <circle cx="12" cy="12" r="11" />,
  flake: <path {...line} strokeWidth="1.8" d="M12 1v22M2.5 6.5l19 11M21.5 6.5l-19 11M9 3l3 3 3-3M9 21l3-3 3 3M2.8 10.4l4-1.2-1-4M21.2 13.6l-4 1.2 1 4M21.2 10.4l-4-1.2 1-4M2.8 13.6l4 1.2-1 4" />,
  ice: <path d="M0 24l3-13 4 8 4-19 5 17 3-9 5 16z" />,
  petal: <path d="M12 1c9 6 9 15 0 22C3 16 3 7 12 1z" />,
  flower: <g>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="12" cy="5.8" rx="4.6" ry="5.8" transform={`rotate(${a} 12 12)`} />)}<circle cx="12" cy="12" r="2.8" fill="#ffd34a" /></g>,
  puff: <g><circle cx="6" cy="15" r="5" /><circle cx="11" cy="10.5" r="6.5" /><circle cx="17.5" cy="14" r="5.5" /><rect x="5" y="13" width="14" height="7" rx="3.5" /><path {...line} stroke="#fff" strokeWidth="1.3" opacity=".75" d="M7.5 9.5a4 4 0 0 1 4-2.6M15.5 12a3 3 0 0 1 3-1.6" /></g>,
  smoke: <g><circle cx="6" cy="15" r="5" /><circle cx="11" cy="10.5" r="6.5" /><circle cx="17.5" cy="14" r="5.5" /><rect x="5" y="13" width="14" height="7" rx="3.5" /></g>,
  streak: <path d="M0 12c8-3 16-3 24 0-8 2-16 2-24 0z" />,
  bird: <path {...line} strokeWidth="2.2" d="M2 11q5-6 10 1q5-7 10-1" />,
  rain: <path {...line} strokeWidth="2" d="M14 1l-4 22" />,
  moon: <path d="M15 1a11 11 0 1 0 8 15A9.5 9.5 0 0 1 15 1z" />,
  comet: <g><path opacity=".5" d="M0 11.4L20 9v6z" /><circle cx="20" cy="12" r="3" /></g>,
  drip: <path d="M6 0h12c-2 4-2 9-2 14a4 5 0 0 1-8 0C8 9 8 4 6 0z" />,
  drop: <path d="M12 2c4 7 7 10 7 14a7 7 0 0 1-14 0c0-4 3-7 7-14z" />,
  bubble: <g><circle {...line} strokeWidth="2" cx="12" cy="12" r="10" /><path {...line} strokeWidth="2" d="M7 10a5.5 5.5 0 0 1 4-3.6" /></g>,
  fish: <g><path d="M1 12c4-7 11-7 16-2l6-5c-1.500 5-1.500 9 0 14l-6-5c-5 5-12 5-16-2z" /><path {...line} stroke="#fff" strokeWidth="1.8" opacity=".8" d="M10 7.500c1.500 3 1.500 6 0 9M14 8.500c1 2.500 1 4.500 0 7" /><circle cx="5.500" cy="11" r="1.300" fill="#17282d" /></g>,
  coral: <path {...line} strokeWidth="3" d="M12 24V8M12 18c-6 0-7-3-7-8M12 15c6 0 7-3 7-9M5 13c-2-1-3-2-3-5M19 10c2-1 3-2 3-4M12 9c-2-2-2-4-2-6" />,
  weed: <path {...line} strokeWidth="3" d="M8 24c-5-6 5-8 1-14S11 4 9 1M16 24c4-5-4-7 0-12s-1-5 1-8" />,
  curl: <path {...line} strokeWidth="2" d="M3 20C1 8 10 1 17 5s4 14-3 14-7-9-1-9 3 5 1 5" />,
  triangle: <path {...line} strokeWidth="2.2" d="M12 3l10 18H2z" />,
  ring: <circle {...line} strokeWidth="2.2" cx="12" cy="12" r="9.500" />,
  square: <rect {...line} strokeWidth="2.2" x="3" y="3" width="18" height="18" rx="2" />,
  zigzag: <path {...line} strokeWidth="2.400" d="M1 15l5-7 5 7 5-7 6 7" />,
  eyes: <g><path d="M1 7l9 5c-1 4-8 4-9-5zM23 7l-9 5c1 4 8 4 9-5z" /><circle cx="6.200" cy="11.500" r="1" fill="#000" /><circle cx="17.800" cy="11.500" r="1" fill="#000" /></g>,
  bolt: <path d="M14 0L5 11h5l-4 6h4L7 24l11-10h-5l5-6h-5l4-8z" />,
  gem: <g><path d="M6 3h12l5 6-11 13L1 9z" /><path {...line} stroke="#fff" strokeWidth="1" opacity=".8" d="M1 9h22M8 9l4 13 4-13-4-6z" /></g>,
  facet: <path d="M12 1l11 21H1z" />,
  spiral: <path {...line} strokeWidth="2.200" d="M12 12c1-3 5-2 5 1s-4 6-8 4-5-8-1-11 11-3 14 2M12 12c-1 3-5 2-5-1" />,
  planet: <g><circle cx="12" cy="12" r="6.500" /><path {...line} stroke="#ffe0a0" strokeWidth="1.700" d="M6 15c-4 3-5 4-4 5 2 2 20-10 20-14 0-2-3-1-6 1" /></g>,
  wave: <path d="M0 9c3-5 5-5 8 0s5 5 8 0 5-5 8 0v15H0z" />,
  coin: <g><circle cx="12" cy="12" r="11" /><circle cx="12" cy="12" r="8" fill="none" stroke="#a86f00" strokeWidth="1.500" /><path fill="#a86f00" d="M12 6l1.700 4.200 4.300.300-3.300 2.900 1 4.400-3.700-2.400-3.700 2.400 1-4.400L6 10.500l4.300-.300z" /></g>,
  crown: <g><path d="M3 20h18l2-13-6 5-5-9-5 9-6-5z" /><circle cx="12" cy="15" r="2" fill="#ff5ad0" /></g>,
};
type Shape = keyof typeof SHAPES;
const Draw = ({ shape, stretch }: { shape: Shape; stretch?: boolean }) => <svg viewBox="0 0 24 24" fill="currentColor" preserveAspectRatio={stretch ? 'none' : undefined}>{SHAPES[shape]}</svg>;
const pick = <T,>(from: T | T[], i: number) => (Array.isArray(from) ? from[i % from.length] : from);

/** A size in px, larger where the scene has more room. */
const big = (px: number) => `calc(${px.toFixed(1)}px * var(--big, 1))`;

interface Look { shape: Shape; size: number; color: string | string[]; time?: number; how?: string }
/** Things going down or up the whole height, spread over the width. */
const Flow = ({ shape, size, color, n, time = 6, up, how = '' }: Look & { n: number; up?: boolean }) => <>{Array.from({ length: n }, (_, i) => (
  <i key={i} className={`flow ${up ? 'flow-up' : ''} ${how}`} style={{ left: `${(i * 61 + 5) % 96}%`, width: big(size * (0.7 + ((i * 7) % 5) * 0.15)), color: pick(color, i), '--time': `${time * (0.8 + ((i * 3) % 5) * 0.1)}s`, '--wait': `${-((i * time * 0.37) % time)}s` } as CSSProperties}><Draw shape={shape} /></i>
))}</>;
/** Things crossing from one side to the other. */
const Cross = ({ shape, size, color, tops, time = 20, back, how = '' }: Look & { tops: number[]; back?: boolean }) => <>{tops.map((top, i) => (
  <i key={i} className={`cross ${back ? 'cross-back' : ''} ${how}`} style={{ top: `${top}%`, color: pick(color, i), '--size': big(size * (0.8 + ((i * 2) % 3) * 0.25)), '--time': `${time * (1 + ((i * 2) % 3) * 0.2)}s`, '--wait': `${-(i * time * 0.43) - time * 0.35}s` } as CSSProperties}><Draw shape={shape} /></i>
))}</>;
/** Things that stay where they are: [left, top] in percent. */
const Still = ({ shape, size, color, at, time = 3, how = 'twinkle' }: Look & { at: [number, number][] }) => <>{at.map(([left, top], i) => (
  <i key={i} className={`still ${how}`} style={{ left: `${left}%`, top: `${top}%`, width: big(size * (0.8 + ((i * 2) % 3) * 0.2)), color: pick(color, i), '--time': `${time * (1 + ((i * 2) % 3) * 0.2)}s`, '--wait': `${-(i * time * 0.37)}s` } as CSSProperties}><Draw shape={shape} /></i>
))}</>;
/** Things growing from the bottom, or hanging from the top. */
const Grow = ({ shape, size, color, at, time = 5, how = 'sway', hang }: Look & { at: number[]; hang?: boolean }) => <>{at.map((left, i) => (
  <i key={i} className={`grow ${hang ? 'grow-down' : ''} ${how}`} style={{ left: `${left}%`, width: big(size * (0.8 + ((i * 2) % 3) * 0.2)), color: pick(color, i), '--time': `${time * (1 + ((i * 2) % 3) * 0.2)}s`, '--wait': `${-i * 1.3}s` } as CSSProperties}><Draw shape={shape} /></i>
))}</>;
/** Two rows of waves that never end. */
const Waves = ({ colors }: { colors: string[] }) => <>{colors.map((color, i) => (
  <i key={color} className={`waves waves-${i}`} style={{ color }}>{Array.from({ length: 12 }, (_, n) => <Draw key={n} shape="wave" stretch />)}</i>
))}</>;

const SKY: [number, number][] = [[18, 20], [27, 62], [36, 12], [57, 58], [66, 18], [74, 70], [88, 30], [8, 78], [95, 85], [47, 88]];

const SCENES: Record<Name, ReactNode> = {
  sunset: <><Still shape="dot" size={34} color="#fff0a8" at={[[31, 26]]} how="glow" time={5} /><Cross shape="streak" size={90} color={['#ffd9c0a0', '#7a2a6a90']} tops={[-18, 12, 34]} time={34} /><Cross shape="bird" size={13} color="#4a1840" tops={[18, 34, 24]} time={17} back how="bob" /></>,
  frost: <><Grow shape="ice" size={38} color={['#ffffffd0', '#d6f4ffd0', '#ffffffb0']} at={[-3, 30, 62, 88]} how="glint" /><Flow shape="flake" size={15} color="#fff" n={10} time={8} how="turning" /></>,
  blossom: <><Flow shape="flower" size={17} color={['#fff', '#ff6fa8']} n={6} time={10} how="turning" /><Flow shape="petal" size={9} color={['#ff4f94', '#fff', '#ffb0cf']} n={9} time={7} how="turning" /></>,
  storm: <><b className="flash" /><Flow shape="rain" size={11} color="#cfe8ff" n={18} time={1.1} /><Cross shape="smoke" size={62} color={['#1b222d', '#323d4d', '#252e3b']} tops={[-55, -40, -60, -46]} time={30} /></>,
  midnight: <><Still shape="moon" size={25} color="#ffeeb0" at={[[32, 20]]} how="glow" time={6} /><Still shape="star" size={9} color={['#fff', '#cdd6ff']} at={SKY} /><Cross shape="comet" size={34} color="#fff" tops={[10]} time={9} how="dive" /></>,
  toxic: <><i className="slime" /><Grow shape="drip" size={16} color="#a4ff2e" at={[12, 24, 33, 45, 58, 69, 82, 92]} hang how="ooze" time={4} /><Flow shape="drop" size={8} color="#c4ff5a" n={6} time={3.5} how="hurry" /><Still shape="bubble" size={13} color="#d8ff8a" at={[[28, 58], [52, 66], [74, 54]]} how="pop" time={3.5} /></>,
  coral: <><b className="rays" /><Grow shape="weed" size={24} color={['#2fe08a', '#159a5c']} at={[24, 57, 80, 3]} /><Grow shape="coral" size={27} color={['#ff5a5f', '#ff9a3c', '#ff5fb0', '#ffd23c']} at={[15, 34, 66, 90]} how="sway-little" /><Cross shape="fish" size={18} color={['#ff8a1e', '#ffe14a']} tops={[14, 46]} time={13} back how="bob" /><Cross shape="fish" size={15} color={['#ff5fa2']} tops={[30]} time={17} how="bob flip" /></>,
  candy: <><Cross shape="puff" size={58} color={['#ffffff', '#ffd3ec', '#d3ecff', '#fff0fa', '#f0d6ff']} tops={[-14, 34, 8, 52, 26]} time={36} how="bob" /><Still shape="curl" size={17} color={['#ff5fb0', '#5aa8ff']} at={[[30, 44], [60, 18]]} how="glow" time={5} /></>,
  neon: <><b className="grid-lines" /><Still shape="triangle" size={19} color={['#4af0ff', '#ff3dc8']} at={[[20, 22], [70, 52]]} how="flicker" /><Still shape="ring" size={17} color={['#ff3dc8', '#fff04a']} at={[[34, 42], [90, 24]]} how="flicker" time={4} /><Still shape="zigzag" size={22} color={['#fff04a', '#5aff9a']} at={[[47, 18], [6, 70]]} how="flicker" time={5} /><Still shape="square" size={15} color="#5aff9a" at={[[59, 44]]} how="flicker" /></>,
  shadow: <><Cross shape="smoke" size={74} color={['#6a1fb0', '#2a0a44', '#8a1f60']} tops={[-20, 22, 6, 48]} time={24} how="bob haze" /><Still shape="eyes" size={25} color={['#ff2f5a', '#c65aff', '#ff2f5a']} at={[[24, 26], [47, 46], [72, 20], [90, 74]]} how="blink" time={6} /></>,
  thunder: <><b className="flash" /><Cross shape="smoke" size={60} color={['#0c1036', '#1b2158', '#12174a']} tops={[-50, -38, -56, -44]} time={34} /><Still shape="bolt" size={36} color={['#ffe94a', '#fff']} at={[[22, 12], [38, 6], [54, 14], [72, 8], [90, 40]]} how="strike" time={4} /></>,
  holo: <><b className="foil" /><b className="sweep" /><Still shape="gem" size={14} color={['#ffffffb0', '#bff5ffb0', '#ffd0f5b0']} at={SKY.slice(0, 7)} time={4} /></>,
  aurora: <><Still shape="star" size={7} color="#fff" at={SKY} /><b className="curtain curtain-0" /><b className="curtain curtain-1" /><b className="curtain curtain-2" /><b className="curtain curtain-3" /></>,
  magma: <><Waves colors={['#a81e06', '#ff6a14']} /><Flow shape="dot" size={5} color={['#ffd04a', '#ff8a2a', '#fff0a0']} n={14} time={4} up /></>,
  galaxy: <><Still shape="star" size={8} color={['#fff', '#ffc8f5', '#bfe0ff']} at={SKY} /><Still shape="spiral" size={40} color="#ff9af0" at={[[31, 10]]} how="spin" time={22} /><Still shape="planet" size={21} color={['#4ab8ff', '#ff8a5a']} at={[[20, 44], [59, 34], [90, 70]]} how="float" time={6} /></>,
  prism: <><Still shape="facet" size={44} color={['#ffffff70', '#ffffff48', '#00000026']} at={[[14, -10], [24, 26], [34, -14], [45, 20], [56, -8], [66, 28], [78, -6], [90, 30], [4, 40]]} how="glint" time={4} /><b className="sweep" /></>,
  gold: <><b className="sweep" /><Flow shape="coin" size={15} color={['#ffe680', '#ffd23c']} n={8} time={6} how="flipping" /><Still shape="star" size={12} color="#fff" at={SKY.slice(0, 6)} /></>,
  master: <><Flow shape="star" size={10} color={['#ffd34a', '#ff8ae0', '#fff']} n={10} time={7} up how="turning" /><Still shape="crown" size={24} color="#ffd34a" at={[[32, 24]]} how="float" time={4} /><b className="sweep" /></>,
};

/**
 * The scene on a rare Pokédex color, cut to the shape of the shell. It lies under the screen,
 * so it never covers a card; only the menu on the cover lets it shine through. Only movement and opacity change, which phones draw for free.
 */
export function Fx({ name, d }: { name: Name; d?: string }) {
  return (
    <div className="fx" data-fx={name} style={d ? { clipPath: `path("${d}")` } : undefined} aria-hidden="true">
      <i className="fx-glow" />
      <div className="fx-scene">{SCENES[name]}</div>
    </div>
  );
}
