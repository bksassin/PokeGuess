import { createRoot } from 'react-dom/client';
import { drawFrame, type Frame, type Moment, type Skin } from '../src/cosmetics/kit';
import { freeze } from '../src/cosmetics/stage';
import { Screen, paintOver, paintUnder, shotOf, type State, type View } from './screens';
import { Avatar } from './avatar';
import * as mod from 'SUBJECT';
const q = new URLSearchParams(location.search), all = Object.values(mod).filter(Array.isArray).flat().filter((x) => !q.get('kind') || (q.get('kind') === 'skin') === ('face' in x)) as (Frame | Skin)[], ids = q.get('ids')?.split(',') ?? all.map((x) => x.id), list = ids.map((id) => all.find((x) => x.id === id)!).filter(Boolean);
freeze(Number(q.get('s') ?? 9)); const view = (q.get('view') ?? 'Phone') as View, states = (q.get('states') ?? 'shut,play').split(',') as State[], isSkin = (x: Frame | Skin): x is Skin => 'face' in x;
createRoot(document.getElementById('root')!).render(<div className="bench">{list.map((x, i) => <section key={x.id}><b>{x.name}</b>{isSkin(x) ? states.map((st) => <Screen key={st} skin={x} view={view} state={st} wide={Number(q.get('wide') ?? (view === 'Phone' ? 360 : 900))} />) : <>{(q.get('only') ? [0] : [0, 1, 2]).map((n) => <Avatar key={n} frame={x} size={n ? 84 : Number(q.get('wide') ?? 200)} face={i + n * 2} />)}{!q.get('only') && <><span className="lite"><Avatar frame={x} size={84} face={i + 1} /></span>{[44, 34, 28].map((z, n) => <Avatar key={z} frame={x} size={z} face={i + n} />)}</>}</>}</section>)}</div>);
/** Median cost of one drawing, in ms: a skin on an open phone at double sharpness, a frame large and at 34 pixels. */
(window as unknown as { costs: () => string }).costs = () => list.map((x) => {
  const run = (w: number, h: number, go: (c: CanvasRenderingContext2D, m: Moment) => void, small = false) => { const el = document.createElement('canvas'); el.width = w; el.height = h; const c = el.getContext('2d')!, t: number[] = []; for (let i = 0; i < 40; i++) { const m = { s: 5 + i * 0.37, since: Infinity, replay: Infinity, small }, a = performance.now(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.save(); go(c, m); c.restore(); c.getImageData(0, 0, 1, 1); t.push(performance.now() - a); } return t.slice(4).sort((a, b) => a - b)[18].toFixed(2); };
  if (isSkin(x)) { const s = shotOf('Phone', 'play', x.id)!; return `${x.id} ${run(720, 1400, (c, m) => { c.scale(2, 2); paintUnder(c, s, 'play', x, m); paintOver(c, s, 'play', x, m); })}`; }
  const f = (z: number, small: boolean) => run(Math.round(z * 3.44), Math.round(z * 3.44), (c, m) => { c.translate(z * 1.72, z * 1.72); c.scale(z / 100, z / 100); drawFrame(c, x, m); }, small); return `${x.id} big ${f(150, false)} small ${f(34, true)}`;
}).join(' | ');
