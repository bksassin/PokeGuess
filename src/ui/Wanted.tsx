import { pictures } from '../game/dex';
import { packsLeft } from '../game/rewards';
import type { Save } from '../game/rules';
import { daysLeft, gotIn, wantedIn, weekOf, WANTED_PACKS, WANTED_XP } from '../game/wanted';
import { useCard } from './CardDetails';
import { Zoom } from './Zoom';

function Poster({ id, got }: { id: string; got: boolean }) {
  const card = useCard(id);
  const picture = pictures(id);
  return (
    <li className="poster" data-got={got}>
      <b>Wanted</b>
      <figure><img src={picture.image} alt="" draggable={false} /><Zoom card={{ name: card?.name ?? 'wanted', ...picture }} /></figure>
      {got && <strong>Found</strong>}
    </li>
  );
}

/** Left page: the three cards on their posters. */
export function WantedMain({ save, day }: { save: Save; day: number }) {
  const week = weekOf(day), got = gotIn(save, week);
  return <ul className="screen posters">{wantedIn(week).map((id) => <Poster key={id} id={id} got={got.includes(id)} />)}</ul>;
}

/** The set is only told once the card is found. */
function Row({ id, got }: { id: string; got: boolean }) {
  const card = useCard(id);
  return <li data-got={got}><span>{card ? card.name : card === null ? 'Mystery card' : '…'}{got && card && <small>{card.set}, {card.year}</small>}</span><b>{got ? 'Found' : `+${WANTED_XP} XP`}</b></li>;
}

interface SideProps { save: Save; day: number; classic: () => void; sets: () => void; openPacks: () => void }

/** Right page: what there is to do and to win. */
export function WantedSide({ save, day, classic, sets, openPacks }: SideProps) {
  const week = weekOf(day), ids = wantedIn(week), got = gotIn(save, week), left = daysLeft(day);
  const done = got.length === ids.length;
  return (
    <div className="panel wanted">
      <h2>Wanted <small>{left === 1 ? 'Last day' : `${left} days left`}</small></h2>
      <div className="wanted-text scroll" tabIndex={0}>
        <p>{done ? <><strong>You found all three!</strong> The next ones are up on Monday.</>
          : <>Find these cards while you play and guess them right. Get all three to win <strong>{WANTED_PACKS === 1 ? 'a pack' : `${WANTED_PACKS} packs`}</strong>!</>}</p>
        <ul>{ids.map((id) => <Row key={id} id={id} got={got.includes(id)} />)}</ul>
        {!done && <p>Tip: they come up more often in their own set.</p>}
      </div>
      <div className="actions">
        {done && packsLeft(save) > 0 ? <button className="key key-yellow" onClick={openPacks}>Open your pack</button> : (
          <>
            <button className="key key-white" onClick={classic}>Play Classic</button>
            <button className="key key-yellow" onClick={sets}>Choose a set</button>
          </>
        )}
      </div>
    </div>
  );
}
