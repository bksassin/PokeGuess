import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Account } from '../game/accounts';
import { BEST_DAYS, featured, fetchEvents, fetchPhotos, past, phaseOf, showDay, whenText, type GameEvent, type Photos } from '../game/events';
import { Ranking, type BoardState } from './Account';

const PLACES = ['1st', '2nd', '3rd'];

/** The events players can see, and whether this player manages them. */
export function useEvents(ready: boolean, shown: boolean, day: number, uid: string | null) {
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [failed, setFailed] = useState(false);
  const [photos, setPhotos] = useState<{ id: string; list: Photos } | null>(null);
  const [admin, setAdmin] = useState<string | null>(null);
  const reload = useCallback(() => fetchEvents().then((all) => { setEvents(all); setFailed(false); }, () => setFailed(true)), []);
  // Once when the game starts, for the menu, and again whenever the page is opened.
  useEffect(() => { if (ready) void reload(); }, [ready, shown, reload]);
  const event = featured(events, day);
  const id = event?.id;
  useEffect(() => {
    if (!shown || !id) return;
    let live = true;
    fetchPhotos(id).then((list) => { if (live) setPhotos({ id, list }); }, () => {});
    return () => { live = false; };
  }, [shown, id]);
  useEffect(() => {
    if (!shown || !uid) return;
    let live = true;
    import('../game/online').then((net) => net.isAdmin(uid)).then((yes) => { if (live) setAdmin(yes ? uid : null); }, () => {});
    return () => { live = false; };
  }, [shown, uid]);
  return { events, event, failed, reload, photos: photos && photos.id === id ? photos.list : [], admin: !!uid && admin === uid };
}

/** Main screen: what there is to win. Also the preview while an event is being made. */
export function EventMain({ event, photos, day, note }: { event: GameEvent | null; photos: Photos; day: number; note?: string }) {
  if (!event) {
    return (
      <div className="screen screen-wait">
        <span className="ball" aria-hidden="true" />
        <h2>No event right now</h2>
        <p>Check back here for the next chance to win a prize.</p>
      </div>
    );
  }
  return (
    <div className="screen event-screen">
      <div className="event-head"><h2>{event.title || 'Untitled event'}</h2><span>{note ?? whenText(event, day)}</span></div>
      <ol className="event-prizes" aria-label="Prizes">
        {PLACES.map((place, i) => (
          <li key={place} className={`prize-${i + 1}`}>
            {photos[i] ? <img src={photos[i]} alt="" /> : <span className="prize-blank" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M4 12v8h16v-8M3 8h18v4H3zM12 8v12M12 8S10.500 3 8 4s0 4 4 4zM12 8s1.500-5 4-4 0 4-4 4z" /></svg></span>}
            <b>{place}</b><span>{event.prizes[i] || 'Not set yet'}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

type Tab = 'ranks' | 'how' | 'past';
interface SideProps {
  events: GameEvent[]; event: GameEvent | null; failed: boolean; day: number; account: Account | null; frame?: string;
  state: BoardState; retry: () => void; played: boolean; join: () => void; playDaily: () => void; manage?: () => void;
}

export function EventSide({ events, event, failed, day, account, frame, state, retry, played, join, playDaily, manage }: SideProps) {
  const [tab, setTab] = useState<Tab>('ranks');
  const old = past(events);
  const phase = event && phaseOf(event, day);
  const at: Tab = !event ? 'past' : tab === 'past' && !old.length ? 'ranks' : tab;
  const tabs: [Tab, string][] = [['ranks', 'Standings'], ['how', 'How to win'], ...(old.length ? [['past', 'Winners'] as [Tab, string]] : [])];
  let action: ReactNode = null;
  if (event && !account) action = <button className="key key-yellow" onClick={join}>Sign in to take part</button>;
  else if (phase === 'on' && !played) action = <button className="key key-yellow" onClick={playDaily}>Play today's Daily</button>;
  return (
    <div className="panel">
      {event && (
        <div className="books kinds" role="group" aria-label="About the event">
          {tabs.map(([id, name]) => <button key={id} aria-pressed={at === id} onClick={() => setTab(id)}>{name}</button>)}
        </div>
      )}
      {at === 'ranks' && (phase === 'soon' ? <p className="ranks">Standings start on {showDay(event!.from)}. Daily scores from that day on count.</p>
        : state === 'loading' ? <p className="ranks" role="status">Loading scores…</p>
        : state === 'failed' ? <div className="ranks"><p>The standings can't be reached right now.</p><button className="text-link" onClick={retry}>Try again</button></div>
        : !state.top.length ? <p className="ranks">No scores yet. Play the Daily to take the lead!</p>
        : <Ranking board={state} account={account} frame={frame} score={state.mine ?? 0} />)}
      {at === 'how' && event && (
        <div className="event-how scroll" tabIndex={0}>
          <p>Play the Daily from <strong>{showDay(event.from)}</strong> to <strong>{showDay(event.to)}</strong>.{event.to - event.from >= BEST_DAYS && ` Your best ${BEST_DAYS} days count, so missing a few is fine.`}</p>
          <p>The top three win. We check the scores before we announce the winners here.</p>
          <p>You need an account, and we ship to the US only. It's free: tips and prizes in the game don't change your chances.</p>
          {event.rules && <p><a href={event.rules} target="_blank" rel="noopener noreferrer">Read the official rules</a></p>}
          <p className="fine">Not sponsored or endorsed by Nintendo, Creatures, GAME FREAK or The Pokémon Company.</p>
        </div>
      )}
      {at === 'past' && (old.length ? (
        <div className="event-past scroll" tabIndex={0}>
          {!event && <h2>Past winners</h2>}
          {old.map((e) => (
            <section key={e.id}>
              <h3>{e.title} <small>{showDay(e.to)}</small></h3>
              <ol>{e.winners.map((w, i) => <li key={w.uid}><b>{PLACES[i]}</b><span>{w.name}</span><small>{e.prizes[i]}</small></li>)}</ol>
            </section>
          ))}
        </div>
      ) : <p className="ranks">{failed ? "Events can't be reached right now." : 'When there is an event, its prizes and standings show up here.'}</p>)}
      {(action || manage) && (
        <div className="actions">
          {manage && <button className="key key-white" onClick={manage}>Manage events</button>}
          {action}
        </div>
      )}
    </div>
  );
}
