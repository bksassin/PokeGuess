import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { cardsOf } from '../game/cards';
import { REGIONS, regionOf } from '../game/dex';
import { itemById } from '../game/rewards';
import type { Card } from '../game/rules';
import { setById, setIdOf } from '../game/sets';
import { Sparks } from './Account';
import { Story } from './Play';
import { Zoom } from './Zoom';

/** The player's frame, for the cards they caught. */
export const framed = (frame: string | undefined) => {
  const item = itemById(frame);
  return item ? { 'data-ring': item.tier, 'data-frame': item.id, style: { '--frame': item.look } as CSSProperties } : {};
};

/** Everything about a card, by its id: undefined while it loads, null when it isn't known. */
export function useCard(id: string | undefined): Card | null | undefined {
  const [state, setState] = useState<{ id: string; card: Card | null }>();
  useEffect(() => {
    if (!id) return;
    let live = true;
    const done = (card: Card | null) => { if (live) setState({ id, card }); };
    // A few old sets have no pictures, so they aren't kept with the game.
    if (!setById(setIdOf(id))) return done(null);
    cardsOf(setIdOf(id)).then((cards) => done(cards.find((c) => c.id === id) ?? null), () => done(null));
    return () => { live = false; };
  }, [id]);
  return state && state.id === id ? state.card : undefined;
}

type Known = Pick<Card, 'id' | 'name' | 'dex' | 'image' | 'imageLarge'> & Partial<Card>;

/** One card with everything there is to know about it. The same wherever a card is looked at. */
export function CardDetails({ card, frame, sharp, loading, children }: { card: Known; frame?: string; /** Whether its large picture is sure to exist. */ sharp?: boolean; loading?: boolean; children?: ReactNode }) {
  const [readingId, setReadingId] = useState<string | null>(null);
  const reading = readingId === card.id;
  const text = card.flavor || (card.artist && `Illustrated by ${card.artist}`);
  // Without its details, only what is certain is listed.
  const more = loading || card.set ? [['Type', card.types?.join(' / ')], ['HP', card.hp], ['Set', card.set], ['Year', card.year], ['Rarity', card.rarity || '–']] : [['Region', REGIONS[regionOf(card.dex)].name]];
  return (
    <div className={`screen screen-card is-shown ${reading ? 'is-reading' : ''}`}>
      <figure className="card card-shown" key={card.id} {...framed(frame)}><img className="card-face" src={sharp ? card.imageLarge : card.image} alt={`${card.name} card`} /><Zoom card={card} />{(itemById(frame)?.tier ?? 0) > 1 && <Sparks />}</figure>
      <div className="message"><strong>{card.name}</strong>{children}</div>
      <dl className="readout">
        {[['No.', String(card.dex).padStart(4, '0')], ...more].map(([k, v]) => <div key={k} className="known"><dt>{k}</dt><dd>{loading && k !== 'No.' ? '…' : v}</dd></div>)}
      </dl>
      {text && <Story key={`story-${card.id}`} text={text} open={reading} toggle={() => setReadingId(reading ? null : card.id)} />}
    </div>
  );
}
