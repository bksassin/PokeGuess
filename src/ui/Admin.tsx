/** Making and running events. Loaded only for whoever manages them; firestore.rules keeps everyone else out. */
import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { eventProblem, fromField, phaseOf, showDay, toField, type GameEvent, type Photos } from '../game/events';
import type { Checked } from '../game/online';

const online = () => import('../game/online');
const PLACES = ['1st', '2nd', '3rd'];

/** A picture small enough to keep in the database: 360 px at most, as a JPEG. */
async function shrink(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, 360 / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  for (let quality = 0.85; ; quality -= 0.15) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length < 150_000 || quality < 0.3) return url;
  }
}

export interface Making { event: GameEvent; photos: Photos }
const blank = (day: number): Making => ({ event: { id: '', title: '', from: day + 1, to: day + 30, prizes: ['', '', ''], rules: '', shown: false, winners: [] }, photos: [] });

const stateOf = (e: GameEvent, day: number) => (!e.shown ? 'Draft' : e.winners.length ? 'Winners announced' : { soon: 'Published, starts later', on: 'On now', over: 'Over: check the winners' }[phaseOf(e, day)]);

interface Props { day: number; making: Making | null; setMaking: (m: Making | null) => void; say: (text: string) => void; changed: () => void; back: () => void }

export default function Admin({ day, making, setMaking, say, changed, back }: Props) {
  const [events, setEvents] = useState<GameEvent[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [newPhotos, setNewPhotos] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [checked, setChecked] = useState<Checked[] | null>(null);
  const [picks, setPicks] = useState<string[]>([]);

  const load = useCallback(async () => setEvents(await (await online()).fetchAllEvents()), []);
  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try { await work(); } catch (e) {
      console.warn(e);
      setProblem((e as { code?: string }).code === 'permission-denied' ? "This account isn't allowed to do that." : "That didn't work. Check your connection and try again.");
    } finally { setBusy(false); }
  };
  useEffect(() => { void attempt(load); }, [load]);

  const leave = () => { setMaking(null); setProblem(null); setDeleting(false); setChecked(null); setPicks([]); setNewPhotos(false); };
  const edit = (e: GameEvent) => attempt(async () => { const photos = await (await online()).fetchAllPhotos(e.id); leave(); setMaking({ event: e, photos }); });
  const change = (extra: Partial<GameEvent>) => { setMaking({ ...making!, event: { ...making!.event, ...extra } }); setProblem(null); };

  if (!making) {
    return (
      <div className="panel">
        <h2>Manage events</h2>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="event-list scroll">
          {events?.map((e) => (
            <button key={e.id} disabled={busy} onClick={() => edit(e)}><strong>{e.title}</strong><span>{showDay(e.from)} to {showDay(e.to)}</span><small>{stateOf(e, day)}</small></button>
          ))}
          {!events && busy && <p role="status">Loading…</p>}
          {events?.length === 0 && <p>No events yet. Make one, see how it looks, and publish it when it's ready.</p>}
        </div>
        <div className="actions">
          <button className="key key-white" onClick={back}>Back</button>
          <button className="key key-yellow" onClick={() => { leave(); setMaking(blank(day)); }}>New event</button>
        </div>
      </div>
    );
  }

  const { event, photos } = making;
  const over = phaseOf(event, day) === 'over';
  const save = (extra: Partial<GameEvent>, note: string) => {
    const next = { ...event, ...extra, title: event.title.trim(), prizes: event.prizes.map((p) => p.trim()), rules: event.rules.trim() };
    const bad = eventProblem(next);
    if (bad) return setProblem(bad);
    void attempt(async () => {
      const id = await (await online()).saveEvent(next, newPhotos ? photos : undefined);
      setNewPhotos(false);
      setMaking({ event: { ...next, id }, photos });
      say(note);
      changed();
      await load();
    });
  };

  if (deleting) {
    return (
      <div className="panel">
        <h2>Delete this event?</h2>
        <p>{event.title} and its prize photos are removed for good. To hide it from players instead, take it down.</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="actions push">
          <button className="key key-white" disabled={busy} onClick={() => attempt(async () => { await (await online()).deleteEvent(event.id); leave(); say('Event deleted'); changed(); await load(); })}>Delete forever</button>
          <button className="key key-yellow" onClick={() => setDeleting(false)}>Keep it</button>
        </div>
      </div>
    );
  }

  if (checked) {
    const pick = (uid: string) => setPicks(picks.includes(uid) ? picks.filter((p) => p !== uid) : [...picks, uid].slice(0, 3));
    return (
      <div className="panel">
        <h2>Check the winners</h2>
        <p>Added up again from every Daily they played. Tap players in order: 1st, 2nd, 3rd.</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="event-list scroll">
          {checked.map((c) => (
            <button key={c.uid} aria-pressed={picks.includes(c.uid)} onClick={() => pick(c.uid)}>
              <strong>{picks.includes(c.uid) && `${PLACES[picks.indexOf(c.uid)]}: `}{c.name}</strong><span>{c.score}</span>
              <small>{c.days} {c.days === 1 ? 'day' : 'days'} played, {c.perfect} perfect{c.claimed !== c.score && `. The standings said ${c.claimed}`}</small>
              {picks.includes(c.uid) && <small className="player-id">Player ID: {c.uid}</small>}
            </button>
          ))}
          {!checked.length && <p>Nobody has a score in this event.</p>}
        </div>
        <div className="actions">
          <button className="key key-white" onClick={() => { setChecked(null); setPicks([]); }}>Back</button>
          <button className="key key-yellow" disabled={!picks.length || busy} onClick={() => save({ winners: picks.map((uid) => ({ uid, name: checked.find((c) => c.uid === uid)!.name })) }, 'Winners announced')}>Announce</button>
        </div>
      </div>
    );
  }

  const addPhoto = (at: number) => async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const url = await shrink(file);
      setMaking({ event, photos: [0, 1, 2].map((i) => (i === at ? url : photos[i] ?? '')) });
      setNewPhotos(true);
      setProblem(null);
    } catch { setProblem("That picture can't be read. Try a JPG or PNG."); }
  };
  const setDate = (which: 'from' | 'to') => (e: ChangeEvent<HTMLInputElement>) => change({ [which]: fromField(e.target.value) });

  return (
    <div className="panel">
      <div className="event-form scroll">
        <p className="event-state"><strong>{event.id ? stateOf(event, day) : 'New event'}</strong>{event.id && <button className="text-link" onClick={() => setDeleting(true)}>Delete</button>}</p>
        <label className="field"><span>Title</span><input value={event.title} maxLength={40} onChange={(e) => change({ title: e.target.value })} /></label>
        <div className="event-dates">
          <label className="field"><span>First day</span><input type="date" value={Number.isInteger(event.from) ? toField(event.from) : ''} onChange={setDate('from')} /></label>
          <label className="field"><span>Last day</span><input type="date" value={Number.isInteger(event.to) ? toField(event.to) : ''} onChange={setDate('to')} /></label>
        </div>
        {PLACES.map((place, i) => (
          <div key={place} className="event-prize">
            <label className="field"><span>{place} prize</span><input value={event.prizes[i]} maxLength={50} onChange={(e) => change({ prizes: event.prizes.map((p, n) => (n === i ? e.target.value : p)) })} /></label>
            <label className="photo-key">{photos[i] ? 'Change photo' : 'Add photo'}<input type="file" accept="image/*" aria-label={`Photo of the ${place} prize`} onChange={addPhoto(i)} /></label>
          </div>
        ))}
        <label className="field"><span>Link to the official rules (optional)</span><input type="url" value={event.rules} maxLength={300} placeholder="https://" onChange={(e) => change({ rules: e.target.value })} /></label>
        {event.shown && over && <button className="key key-blue" disabled={busy} onClick={() => attempt(async () => { setChecked(await (await online()).checkEvent(event)); setPicks(event.winners.map((w) => w.uid)); })}>{event.winners.length ? 'Check the winners again' : 'Check the winners'}</button>}
      </div>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="actions">
        <button className="key key-white" onClick={leave}>Back</button>
        <button className="key key-white" disabled={busy} onClick={() => save(event.shown ? { shown: false } : {}, event.shown ? 'Taken down' : 'Draft saved')}>{event.shown ? 'Take down' : 'Save draft'}</button>
        <button className="key key-yellow" disabled={busy} onClick={() => save({ shown: true }, event.shown ? 'Changes are live' : 'Published')}>{event.shown ? 'Save' : 'Publish'}</button>
      </div>
    </div>
  );
}
