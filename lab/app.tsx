import { useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Fx } from '../src/ui/Fx';
import { ITEMS, type Fx as FxName } from '../src/game/rewards';
import { cost, pause, replay, reveal } from '../src/cosmetics/stage';
import type { Frame } from '../src/cosmetics/kit';
import { FRAMES, SETS, SKINS, type Entry } from './catalog';
import { CARDS, FINDINGS, PLAN, THEMES } from './audit';
import { Screen, type State, type View } from './screens';
import { Avatar } from './avatar';
Object.assign(window, { cost });
const PAGES = [['index', 'Skins', '/color-test/'], ['frames', 'Frames', '/color-test/frames.html'], ['sets', 'Sets', '/color-test/sets.html'], ['audit', 'Review', '/color-test/audit.html']];
const here = PAGES.find(([id]) => location.pathname.endsWith(`${id}.html`))?.[0] ?? 'index';
const ask = new URLSearchParams(location.search);
function useWidth() { const [w, set] = useState(document.documentElement.clientWidth); useEffect(() => { const f = () => set(document.documentElement.clientWidth); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []); return w; }
const Pick = ({ on, go, children }: { on: boolean; go: () => void; children: ReactNode }) => <button aria-pressed={on} onClick={go}>{children}</button>;
function Tools({ compare, setCompare }: { compare?: boolean; setCompare?: (on: boolean) => void }) {
  const [still, setStill] = useState(false);
  return <div className="tools"><button onClick={() => { pause(!still); setStill(!still); }} aria-pressed={still}>{still ? 'Play' : 'Pause'}</button><button disabled={still} onClick={() => replay()}>Special</button><button disabled={still} onClick={() => reveal()}>Unlock</button>{setCompare && <button aria-pressed={compare} onClick={() => setCompare(!compare)}>Compare</button>}</div>;
}
const LABEL: Record<State, string> = { shut: 'Shut', play: 'Open, guessing', prizes: 'Open, Prizes page' };
function Skins() {
  const all = Object.values(SKINS).flat(), [id, setId] = useState(ask.get('s') ?? 'cotton'), [view, setView] = useState<View>((ask.get('v') as View) ?? 'Phone'), [compare, setCompare] = useState(ask.has('compare')), room = useWidth(), it = all.find((x) => x.now.id === id) ?? all[0];
  const both = compare && !!it.before, full = Math.min(view === 'Phone' ? 330 : 640, room - 32), wide = both ? Math.min(full, view === 'Phone' ? (room - 44) / 2 : full) : full;
  const one = (skin: typeof it.now, tag: string, st: State) => <figure key={tag + st + view + skin.id}><Screen skin={skin} view={view} state={st} wide={wide} reveal={tag !== 'Before'} /><figcaption>{both ? tag : LABEL[st]}</figcaption></figure>;
  return <>{Object.entries(SKINS).map(([group, list]) => <section key={group} className="pick"><h2>{group}</h2><nav>{list.map((x) => <Pick key={x.now.id} on={x === it} go={() => setId(x.now.id)}>{x.now.name}{x.before && <i title="Redrawn" />}</Pick>)}</nav></section>)}
    <section className="pick"><h2>Screen</h2><nav>{(['Phone', 'Computer'] as View[]).map((v) => <Pick key={v} on={v === view} go={() => setView(v)}>{v}</Pick>)}</nav></section>
    <h2 className="name">{it.now.name}</h2>{compare && !it.before && <p>This one hasn’t changed, so there is nothing to compare.</p>}
    <div className={both ? 'screens pairs' : 'screens'}>{(['shut', 'play', 'prizes'] as State[]).map((st) => both ? <div key={st}>{one(it.before!, 'Before', st)}{one(it.now, 'New', st)}</div> : one(it.now, 'New', st))}</div><Older /><Tools compare={compare} setCompare={setCompare} /></>;
}
/** What the game has today and this round leaves alone. */
function Older() {
  const list = ITEMS.filter((i) => i.kind === 'skin');
  return <section><h2>In the game today</h2><p>These stay as they are for now.</p><ul className="minis">{list.map((i) => <li key={i.id}><div className="mini" style={{ background: i.look }}>{i.fx && <Fx name={i.fx as FxName} />}<span className="eye" /><span className="glass" /></div><b>{i.name}</b></li>)}</ul><h2 style={{ marginTop: 30 }}>Four more plain colors, proposed</h2><ul className="minis">{[['Navy', '#1e2c5e'], ['Olive', '#5c6420'], ['Cocoa', '#6e4329'], ['Tangerine', '#b8500c']].map(([n, col]) => <li key={n}><div className="mini" style={{ background: col }}><span className="eye" /><span className="glass" /></div><b>{n}</b></li>)}</ul></section>;
}
const FACES = ['Yellow', 'White', 'Dark red', 'Blue', 'Green', 'Night'];
function Frames() {
  const [face, setFace] = useState(-1), [compare, setCompare] = useState(ask.has('compare')), [lite, setLite] = useState(false), all = Object.values(FRAMES).flat();
  const tile = (x: Entry<Frame>, i: number) => { const f = face < 0 ? i : face, two = compare && x.before; return <li key={x.now.id} className={lite ? 'lite' : ''}><div className="stage">{two && <span><Avatar frame={x.before} size={84} face={f} /><small>Before</small></span>}<span><Avatar frame={x.now} size={two ? 84 : 108} face={f} />{two && <small>New</small>}</span>{!two && <Avatar frame={x.now} size={34} face={f + 1} />}</div><b>{x.now.name}</b>{x.before && <em>Redrawn</em>}</li>; };
  return <><section className="pick"><h2>Avatar</h2><nav><Pick on={face < 0} go={() => setFace(-1)}>Mixed</Pick>{FACES.map((n, i) => <Pick key={n} on={face === i} go={() => setFace(i)}>{n}</Pick>)}<Pick on={lite} go={() => setLite(!lite)}>Light background</Pick></nav></section>
    {['New: Cotton Candy', 'Rare', 'Very rare', 'Common'].map((g) => <section key={g}><h2>{g} <small>{FRAMES[g].length}</small></h2><ul className={compare ? 'tiles two' : 'tiles'}>{FRAMES[g].map(tile)}</ul></section>)}
    <section><h2>On the leaderboard</h2><p>Twenty-five players at once, as in the game.</p><ol className="board">{Array.from({ length: 25 }, (_, i) => { const x = all[(i * 7) % 37].now; return <li key={i}><b>{i + 1}</b><Avatar frame={x} size={34} face={i} /><span>{x.name}</span><strong>{(4200 - i * 137).toLocaleString('en-US')}</strong></li>; })}</ol></section><Tools compare={compare} setCompare={setCompare} /></>;
}
function Sets() {
  const group = (name: string) => <ul className="sets">{SETS.filter((x) => x.group === name).map((x, i) => <li key={x.name}><h3>{x.name}</h3><div><Screen skin={x.skin} view="Phone" state="shut" wide={210} /><Avatar frame={x.frame} size={92} face={i} /></div><p>{x.frame.name} frame, {x.skin.name} skin</p></li>)}</ul>;
  return <><p>Each half also works alone, and players can mix them any way they like.</p>{['New sets', 'Very rare sets', 'Rare pairs'].map((x) => <section key={x}><h2>{x}</h2>{group(x)}</section>)}<Tools /></>;
}
function Audit() {
  const themes = (list: [string, string][]) => <ul className="themes">{list.map(([n, has]) => <li key={n} className={has ? '' : 'gap'}><b>{n}</b><span>{has || 'Nothing yet'}</span></li>)}</ul>;
  return <><section><h2>What the review found</h2><div className="findings">{FINDINGS.map(([what, found, verdict, next]) => <article key={what}><h3>{what}</h3><em data-v={verdict[0]}>{verdict}</em><p>{found}</p><p>{next}</p></article>)}</div></section>
    <section><h2>The three levels</h2><ul className="levels"><li><b>Common</b>One well-chosen color. Clean, and still.</li><li><b>Rare</b>A crafted object: its own material, shape and light. Compact, calm movement and a small special moment.</li><li><b>Very rare</b>An illustrated scene that breaks out of the edge, with several layers moving on their own and a big special moment.</li></ul></section>
    <section><h2>Pokémon types</h2>{themes(THEMES)}</section><section><h2>Card finishes</h2>{themes(CARDS)}</section>
    <section><h2>Plan</h2><ol className="plan">{PLAN.map(([a, b]) => <li key={a}><b>{a}</b>{b}</li>)}</ol></section></>;
}
const BODY: Record<string, () => ReactNode> = { index: Skins, frames: Frames, sets: Sets, audit: Audit }, Body = BODY[here];
createRoot(document.getElementById('root')!).render(<main><header><h1>PokéGuess cosmetics</h1><nav className="pages">{PAGES.map(([id, name, url]) => <a key={id} href={url} aria-current={id === here ? 'page' : undefined}>{name}</a>)}</nav><p className="note">A preview to judge. None of this is in the game yet.</p></header><Body /></main>);
