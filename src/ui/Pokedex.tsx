import { useState, type ReactNode } from 'react';
import { countFound, pictures, REGIONS, SPECIES, type Found } from '../game/dex';
import { regionPrizes } from '../game/regions';
import { play } from '../sound';
import { CardDetails, useCard } from './CardDetails';
import { Back, Ball, Gift, Next, Star } from './icons';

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
              <strong>{r.name}{got === all && <Star />}</strong><span>{got} / {all}</span>
              <i aria-hidden="true"><b style={{ width: `${(got / all) * 100}%` }} /></i>
            </button>
          );
        })}
      </div>
  );
}

function Entry({ dex, entries }: { dex: number; entries: string[] }) {
  const [at, setAt] = useState(entries.length - 1);
  const picture = entries.length ? pictures(entries[at] ?? entries[0]) : null;
  const card = useCard(picture?.id);
  if (!picture) {
    return <div className="screen screen-wait"><div className="card-ghost"><Ball empty /></div><p>No. {number(dex)} is still out there. Name one of its cards to add it.</p></div>;
  }
  const turn = (by: number) => { setAt((at + by + entries.length) % entries.length); play('tap'); };
  return (
    <CardDetails card={{ name: SPECIES[dex - 1], dex, ...card, ...picture }} loading={card === undefined}>
      {entries.length > 1 ? (
        <span className="pager" role="group" aria-label="Cards you found of it">
          <button onClick={() => turn(-1)} aria-label="Card before"><Back /></button>
          <span className="pager-at" aria-live="polite"><b>{at + 1} of {entries.length}</b> <i>cards</i></span>
          <button onClick={() => turn(1)} aria-label="Next card"><Next /></button>
        </span>
      ) : <span className="pager"><span>1 card found</span></span>}
    </CardDetails>
  );
}

/** Right page: every slot in one region. */
export function PokedexSide({ found, won, region, chosen, choose, hunt }: Props & { won: string[]; choose: (dex: number | null) => void; hunt: () => void }) {
  const r = REGIONS[region];
  const [prize] = regionPrizes({ found, won }, region).filter((p) => p.got < p.need);
  /** How many cards of the open Pokémon were found. */
  const mine = chosen ? found[chosen]?.length ?? 0 : 0;
  return (
    <div className="panel">
      {mine ? <h2>{SPECIES[chosen! - 1]} <small>{mine} {mine === 1 ? 'card' : 'cards'} found</small></h2> : <h2>{r.name} <small>{countFound(found, r.from, r.to)} / {r.to - r.from + 1}</small></h2>}
      {!mine && prize && <p className="region-prize"><Gift /> Find {prize.need - prize.got} more to win {prize.packs} {prize.packs === 1 ? 'pack' : 'packs'}</p>}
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
