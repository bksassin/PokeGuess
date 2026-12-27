import { useEffect, useRef, useState } from 'react';
import { pictures } from '../game/dex';
import { packsLeft } from '../game/rewards';
import type { Save } from '../game/rules';
import { daysLeft, gotIn, wantedIn, weekOf, WANTED_PACKS, WANTED_XP } from '../game/wanted';
import { play } from '../sound';
import { useCard } from './CardDetails';
import { Confetti } from './celebrate';
import { Zoom } from './Zoom';

function Poster({ id, got, fresh }: { id: string; got: boolean; /** Found just now. */ fresh?: boolean }) {
  const card = useCard(id);
  const picture = pictures(id);
  return (
    <li className="poster" data-got={got} data-fresh={fresh}>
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

/** A Wanted card was just guessed: which one, and what is left. It waits for a tap, so nobody misses it. */
export function WantedFound({ id, save, day, done, openPacks }: { id: string; save: Save; day: number; done: () => void; openPacks: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), next = useRef<HTMLButtonElement>(null), since = useRef(0);
  const [on, setOn] = useState(false);
  const card = useCard(id);
  const week = weekOf(day), ids = wantedIn(week), got = gotIn(save, week), left = ids.length - got.length, days = daysLeft(day);
  // The card itself is seen first.
  useEffect(() => { const timer = setTimeout(() => setOn(true), 1100); return () => clearTimeout(timer); }, []);
  useEffect(() => {
    if (!on || ref.current!.open) return;
    ref.current!.showModal();
    next.current!.focus();
    since.current = Date.now();
    play('badge');
  }, [on]);
  if (!on) return null;
  /** A tap meant for the next card must not close it unseen. */
  const tap = (then?: () => void) => () => { if (Date.now() - since.current < 700) return; ref.current!.close(); play('tap'); then?.(); };
  return (
    <dialog className="event-won wanted-found" ref={ref} aria-labelledby="wanted-found" onClose={(e) => { if (e.target === ref.current) done(); }}>
      <Confetti />
      <div className="event-won-card">
        <h2 id="wanted-found">{left ? 'Wanted card found!' : 'You found all three!'}</h2>
        <p><strong>{card?.name ?? 'This card'}</strong> was one of this week's Wanted cards. <strong>+{WANTED_XP} XP</strong></p>
        <ul className="posters">{ids.map((x) => <Poster key={x} id={x} got={got.includes(x)} fresh={x === id} />)}</ul>
        <p>{left ? <><strong>{left} more to go</strong> to win {WANTED_PACKS === 1 ? 'a pack' : `${WANTED_PACKS} packs`}. {days === 1 ? 'Today is the last day!' : `${days} days left.`}</>
          : <><strong>You won {WANTED_PACKS === 1 ? 'a pack' : `${WANTED_PACKS} packs`}!</strong> New Wanted cards come on Monday.</>}</p>
        <div className="actions">
          {!left && packsLeft(save) > 0 && <button className="key key-white" onClick={tap(openPacks)}>Open your pack</button>}
          <button className="key key-yellow" ref={next} onClick={tap()}>Keep playing</button>
        </div>
      </div>
    </dialog>
  );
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
