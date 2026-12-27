import type { CSSProperties } from 'react';
import { pictures } from '../game/dex';
import type { Save } from '../game/rules';
import { gotIn, wantedIn, weekOf } from '../game/wanted';
import { SIGN, type Layout } from './layout';

/** Who is on the Battle sign until the player has starters of their own. */
const [LEFT, RIGHT] = ['base1-4', 'base1-2'];

interface Props { save: Save; day: number; at: Layout['signs']; away: boolean; toWanted: () => void; toBattle: () => void }

/** The Wanted poster and the Battle sign, pinned to the edge of the closed Pokédex. */
export function Signs({ save, day, at, away, toWanted, toBattle }: Props) {
  const week = weekOf(day), ids = wantedIn(week), got = gotIn(save, week), won = save.battles?.won ?? 0;
  const mine = save.caught.find((c) => c.id === save.team?.[0])?.image ?? pictures(LEFT).image;
  return (
    <nav className="signs" aria-label="Wanted cards and battles" data-away={away} inert={away}
      style={{ '--s': `${at.width}px`, '--tall': `${at.width * SIGN}px`, '--x': `${at.x}px`, '--y': `${at.y}px` } as CSSProperties}>
      <button className="sign sign-wanted" onClick={toWanted}>
        <b>Wanted</b>
        <span>{ids.map((id) => <i key={id} data-got={got.includes(id)}><img src={pictures(id).image} alt="" draggable={false} /></i>)}</span>
        <small>{got.length === ids.length ? 'All found!' : `${got.length} of ${ids.length} found`}</small>
      </button>
      <button className="sign sign-battle" onClick={toBattle}>
        <b>Battle</b>
        <span><i><img src={mine} alt="" draggable={false} /></i><em>VS</em><i><img src={pictures(RIGHT).image} alt="" draggable={false} /></i></span>
        <small>{won ? `${won} won` : 'Card vs card'}</small>
      </button>
    </nav>
  );
}
