import { useState, type ReactNode } from 'react';
import { countFound, pictures, REGIONS, regionOf, SPECIES, type Found } from '../game/dex';
import { Ball } from './icons';
import { Zoom } from './Zoom';

const number = (dex: number) => String(dex).padStart(4, '0');

export type Book = 'pokemon' | 'sets';

/** The start of the Pokédex, with a tab for each collection. */
export function Books({ found, book, setBook, children }: { found: Found; book: Book; setBook: (b: Book) => void; children: ReactNode }) {
  return (
    <div className="screen dex-home">
      <div className="books" role="group" aria-label="Collection">
        <button aria-pressed={book === 'pokemon'} onClick={() => setBook('pokemon')}>Pokémon <small>{countFound(found)} / {SPECIES.length}</small></button>
        <button aria-pressed={book === 'sets'} onClick={() => setBook('sets')}>Sets</button>
      </div>
      {children}
    </div>
  );
}

interface Props { found: Found; region: number; chosen: number | null }

/** Left page: progress in every region, or the chosen Pokémon and the cards found of it. */
export function PokedexMain({ found, region, chosen, setRegion }: Props & { setRegion: (i: number) => void }) {
  if (chosen) return <Entry key={chosen} dex={chosen} entries={found[chosen] ?? []} />;
  return (
      <div className="regions">
        {REGIONS.map((r, i) => {
          const got = countFound(found, r.from, r.to);
          const all = r.to - r.from + 1;
          return (
            <button key={r.name} aria-pressed={i === region} onClick={() => setRegion(i)}>
              <strong>{r.name}</strong><span>{got} / {all}</span>
              <i aria-hidden="true"><b style={{ width: `${(got / all) * 100}%` }} /></i>
            </button>
          );
        })}
      </div>
  );
}

function Entry({ dex, entries }: { dex: number; entries: string[] }) {
  const [at, setAt] = useState(entries.length - 1);
  const name = SPECIES[dex - 1];
  const region = REGIONS[regionOf(dex)].name;
  if (!entries.length) {
    return <div className="screen screen-wait"><div className="card-ghost"><Ball empty /></div><p>No. {number(dex)} is still out there. Name one of its cards to add it.</p></div>;
  }
  const card = { name, ...pictures(entries[at] ?? entries[0]) };
  return (
    <div className="screen screen-card is-shown">
      <figure className="card card-shown" key={card.id}><img className="card-face" src={card.image} alt={`${name} card`} /><Zoom card={card} /></figure>
      <strong className="message">{name}</strong>
      <dl className="readout">
        {[['No.', number(dex)], ['Found', `${entries.length} ${entries.length === 1 ? 'card' : 'cards'}`], ['Region', region]].map(([k, v]) => <div key={k} className="known"><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {entries.length > 1 && <div className="story"><button onClick={() => setAt((at + 1) % entries.length)}>Next ({at + 1} of {entries.length})</button></div>}
    </div>
  );
}

/** Right page: every slot in one region. */
export function PokedexSide({ found, region, chosen, choose, hunt }: Props & { choose: (dex: number | null) => void; hunt: () => void }) {
  const r = REGIONS[region];
  return (
    <div className="panel">
      <h2>{r.name} <small>{countFound(found, r.from, r.to)} / {r.to - r.from + 1}</small></h2>
      <div className="grid scroll" key={r.name}>
        {Array.from({ length: r.to - r.from + 1 }, (_, i) => {
          const dex = r.from + i;
          const last = found[dex]?.at(-1);
          return (
            <button key={dex} className={`slot ${last ? '' : 'slot-empty slot-number'}`} aria-pressed={dex === chosen}
              aria-label={last ? SPECIES[i + r.from - 1] : `Number ${dex}, not found yet`} onClick={() => choose(dex === chosen ? null : dex)}>
              {last ? <img src={pictures(last).image} alt="" loading="lazy" /> : dex}
            </button>
          );
        })}
      </div>
      <div className="actions">
        {chosen && <button className="key key-white" onClick={() => choose(null)}>Back to list</button>}
        <button className="key key-yellow" onClick={hunt}>Play {r.name}</button>
      </div>
    </div>
  );
}
