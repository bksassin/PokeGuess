import { useEffect, useMemo, useState } from 'react';
import { cardsOf } from '../game/cards';
import { pictures, type Found } from '../game/dex';
import type { Card } from '../game/rules';
import { foundBySet, setById, SETS, type CardSet } from '../game/sets';
import { Ball } from './icons';
import { Zoom } from './Zoom';

const SERIES = [...new Set(SETS.map((s) => s.series))].reverse();
const CARDS = SETS.reduce((sum, s) => sum + s.cards, 0);
const numberOf = (id: string) => id.slice(id.lastIndexOf('-') + 1);

/** Every set, the ones closest to done first. */
export function SetList({ found, chosen, pick }: { found: Found; chosen?: string; pick: (id: string) => void }) {
  const [search, setSearch] = useState('');
  const have = useMemo(() => foundBySet(found), [found]);
  const count = (s: CardSet) => Math.min(s.cards, have.get(s.id)?.size ?? 0);
  const wanted = search.trim().toLowerCase();
  const matches = SETS.filter((s) => `${s.name} ${s.series} ${s.year}`.toLowerCase().includes(wanted));
  const close = wanted ? [] : SETS.filter((s) => count(s) > 0 && count(s) < s.cards).sort((a, b) => count(b) / b.cards - count(a) / a.cards).slice(0, 5);
  const row = (s: CardSet) => (
    <button key={s.id} aria-pressed={s.id === chosen} onClick={() => pick(s.id)}>
      <span>{s.name} <small>{s.year}</small></span>
      <b>{count(s) === s.cards ? 'Done!' : `${count(s)} / ${s.cards}`}</b>
      <i aria-hidden="true" style={{ width: `${(count(s) / s.cards) * 100}%` }} />
    </button>
  );
  return (
    <>
      <input className="set-search" type="search" placeholder="Find a set" aria-label="Find a set" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" spellCheck={false} />
      <div className="sets scroll">
        {close.length > 0 && <><h3>Closest to done</h3>{close.map(row)}</>}
        {SERIES.map((series) => {
          const sets = matches.filter((s) => s.series === series).reverse();
          return sets.length > 0 && <section key={series}><h3>{series}</h3>{sets.map(row)}</section>;
        })}
        {!matches.length && <p>No set matches "{search.trim()}".</p>}
      </div>
    </>
  );
}

/** Left page: overall progress, the open set, or one of its cards. */
export function SetsMain({ found, set, cardId }: { found: Found; set: string | null; cardId: string | null }) {
  const have = useMemo(() => foundBySet(found), [found]);
  const [cards] = useSetCards(set);
  const info = set ? setById(set) : undefined;
  if (!info) {
    const done = SETS.filter((s) => (have.get(s.id)?.size ?? 0) >= s.cards).length;
    const total = SETS.reduce((sum, s) => sum + Math.min(s.cards, have.get(s.id)?.size ?? 0), 0);
    return (
      <div className="sets-home">
        <div className="lcd"><span>Sets finished</span><b>{done} / {SETS.length}</b></div>
        <div className="lcd"><span>Cards found</span><b>{total.toLocaleString()} / {CARDS.toLocaleString()}</b></div>
        <p>Every card you name in any mode counts towards its set.</p>
      </div>
    );
  }
  if (cardId) {
    const entry = Object.values(found).flat().find((e) => e.split('|')[0] === cardId);
    if (!entry) return <div className="screen screen-wait"><div className="card-ghost"><Ball empty /></div><p>Card {numberOf(cardId)} is still out there. Play this set to find it.</p></div>;
    const card: Partial<Card> | undefined = cards?.find((c) => c.id === cardId);
    const picture = { name: card?.name ?? 'Found', ...pictures(entry) };
    return (
      <div className="screen screen-card is-shown">
        <figure className="card card-shown" key={cardId}><img className="card-face" src={picture.image} alt={`${picture.name} card`} /><Zoom card={picture} /></figure>
        <strong className="message">{picture.name}</strong>
        <dl className="readout">
          {[['Card', numberOf(cardId)], ['Type', card?.types?.join(' / ')], ['HP', card?.hp], ['Set', info.name], ['Rarity', card?.rarity || '–']].map(([k, v]) => v && <div key={k} className="known"><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      </div>
    );
  }
  const got = Math.min(info.cards, have.get(info.id)?.size ?? 0);
  const logo = /^me(2pt5|[3-6]|55c?)$/.test(info.id) ? `https://images.scrydex.com/pokemon/${info.id}-logo/logo` : `https://images.pokemontcg.io/${info.id}/logo.png`;
  return (
    <div className="screen set-cover">
      <img src={logo} alt="" draggable={false} key={info.id} onError={(e) => { e.currentTarget.hidden = true; }} />
      <h2>{info.name}</h2>
      <p>{info.series} · {info.year}</p>
      <div className="set-bar" role="progressbar" aria-label="Cards found" aria-valuenow={got} aria-valuemin={0} aria-valuemax={info.cards}><i style={{ width: `${(got / info.cards) * 100}%` }} /></div>
      <strong>{got === info.cards ? `All ${got} cards found!` : `${got} of ${info.cards} cards found`}</strong>
    </div>
  );
}

function useSetCards(id: string | null) {
  const [state, setState] = useState<{ id: string; cards: Card[] | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!id) return;
    let live = true;
    setState((was) => (was?.id === id && was.cards ? was : null));
    cardsOf(id).then((cards) => live && setState({ id, cards }), () => live && setState({ id, cards: null }));
    return () => { live = false; };
  }, [id, attempt]);
  const mine = state?.id === id ? state : null;
  return [mine?.cards ?? null, !!mine && !mine.cards, () => setAttempt((n) => n + 1)] as const;
}

interface SideProps { found: Found; set: string | null; cardId: string | null; openSet: (id: string | null) => void; choose: (id: string | null) => void; hunt: () => void }

/** Right page: all the sets, or every card slot in the open one. */
export function SetsSide({ found, set, cardId, openSet, choose, hunt }: SideProps) {
  const [cards, failed, retry] = useSetCards(set);
  const entries = useMemo(() => new Map(Object.values(found).flat().map((e) => [e.split('|')[0], e])), [found]);
  const info = set ? setById(set) : undefined;
  if (!info) return <div className="panel"><h2>Sets</h2><SetList found={found} pick={openSet} /></div>;
  return (
    <div className="panel">
      <h2 className="set-title"><span>{info.name}</span> <small>{Math.min(info.cards, foundBySet(found).get(info.id)?.size ?? 0)} / {info.cards}</small></h2>
      {cards ? (
        <div className="grid scroll" key={info.id}>
          {cards.map((c) => {
            const entry = entries.get(c.id);
            return (
              <button key={c.id} className={`slot ${entry ? '' : 'slot-empty slot-number'}`} aria-pressed={c.id === cardId}
                aria-label={entry ? c.name : `Card ${numberOf(c.id)}, not found yet`} onClick={() => choose(c.id === cardId ? null : c.id)}>
                {entry ? <img src={c.image} alt="" loading="lazy" /> : numberOf(c.id)}
              </button>
            );
          })}
        </div>
      ) : failed ? (
        <div className="set-wait"><p>The card database isn't answering.</p><button className="key key-white" onClick={retry}>Try again</button></div>
      ) : <div className="set-wait" role="status"><p>Opening the set…</p></div>}
      <div className="actions">
        <button className="key key-white" onClick={() => (cardId ? choose(null) : openSet(null))}>{cardId ? 'Back to list' : 'All sets'}</button>
        <button className="key key-yellow" onClick={hunt}>Play this set</button>
      </div>
    </div>
  );
}
