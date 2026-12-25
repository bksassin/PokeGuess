/** Making and running events. Loaded only for whoever manages them; firestore.rules keeps everyone else out. */
import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { eventProblem, fromField, giftsFor, onlyGifts, phaseOf, rarest, rarestGifts, showDay, toField, withGifts, type GameEvent, type Photos } from '../game/events';
import type { Item } from '../game/rewards';
import type { Win } from './Events';
import type { Checked } from '../game/online';

const online = () => import('../game/online');
const PLACES = ['1st', '2nd', '3rd'];
const KINDS = [['skin', 'Color'], ['frame', 'Frame'], ['avatar', 'Avatar']] as const;
const RARITY = (i: Item) => (i.only ? 'Not in packs' : ['', 'Common', 'Rare', 'Very rare'][i.tier]);

/** One kind of gift to choose from, the rarest at the top. */
function GiftPicker({ kind, label, value, pick }: { kind: Item['kind']; label: string; value: string; pick: (id: string) => void }) {
  const groups = new Map<string, Item[]>();
  for (const i of rarest(kind)) groups.set(RARITY(i), [...(groups.get(RARITY(i)) ?? []), i]);
  return (
    <select aria-label={label} value={value} onChange={(e) => pick(e.target.value)}>
      <option value="">No {kind === 'skin' ? 'color' : kind}</option>
      {[...groups].map(([name, items]) => <optgroup key={name} label={name}>{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>)}
    </select>
  );
}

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
const blank = (day: number): Making => ({ event: { id: '', title: '', from: day + 1, to: day + 30, prizes: ['', '', ''], gifts: ['', '', ''], ships: true, rules: '', shown: false, winners: [] }, photos: [] });

const stateOf = (e: GameEvent, day: number) => (eventProblem(e) ? 'Not finished: players can\'t see it' : !e.shown ? 'Draft' : e.winners.length ? 'Winners announced' : { soon: 'Published, starts later', on: 'On now', over: 'Over: check the winners' }[phaseOf(e, day)]);

interface Props { day: number; making: Making | null; setMaking: (m: Making | null) => void; say: (text: string) => void; changed: () => void; back: () => void; preview: (win: Win) => void }

/** What an admin can do. Add a line here, and its page in App.tsx, for every new tool. */
export type Tool = 'events';
const TOOLS: { id: Tool; name: string; about: string }[] = [
  { id: 'events', name: 'Manage events', about: 'Make events, choose prizes, announce winners' },
];

export function AdminMenu({ open }: { open: (tool: Tool) => void }) {
  return (
    <div className="panel">
      <h2>Admin</h2>
      <div className="event-list scroll">
        {TOOLS.map((t) => <button key={t.id} onClick={() => open(t.id)}><strong>{t.name}</strong><small>{t.about}</small></button>)}
      </div>
    </div>
  );
}

export default function Admin({ day, making, setMaking, say, changed, back, preview }: Props) {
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
            <button key={e.id} disabled={busy} onClick={() => edit(e)}><strong>{e.title || 'Untitled event'}</strong><span>{Number.isInteger(e.from) && Number.isInteger(e.to) ? `${showDay(e.from)} to ${showDay(e.to)}` : 'No dates yet'}</span><small>{stateOf(e, day)}</small></button>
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
        <p>{event.title || 'This untitled event'} and its prize photos are removed for good. To hide it from players instead, take it down.</p>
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
        <p>Added up again from every Daily they played. Tap players in order: 1st, 2nd, 3rd.{event.gifts?.some(Boolean) && ' Announcing sends them their game prizes, which can\'t be taken back.'}</p>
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
  const setGifts = (gifts: string[]) => {
    const next = withGifts(event, gifts);
    // A real prize that was typed in still has to be mailed.
    change({ ...next, ...(onlyGifts(next) && { ships: false }) });
  };
  const pickGift = (place: number, kind: Item['kind'], id: string) => setGifts([0, 1, 2].map((i) => {
    if (i !== place) return event.gifts?.[i] ?? '';
    const now = new Map(giftsFor(event, i).map((g) => [g.kind, g.id]));
    now.set(kind, id);
    return KINDS.flatMap(([k]) => now.get(k) || []).join(',');
  }));
  const setDate = (which: 'from' | 'to') => (e: ChangeEvent<HTMLInputElement>) => change({ [which]: fromField(e.target.value) });

  return (
    <div className="panel">
      <div className="event-form scroll">
        <p className="event-state"><strong>{event.id ? stateOf(event, day) : 'New event'}</strong>{event.id && <button className="text-link" onClick={() => { setProblem(null); setDeleting(true); }}>Delete</button>}</p>
        <label className="field"><span>Title</span><input value={event.title} maxLength={40} onChange={(e) => change({ title: e.target.value })} /></label>
        <div className="event-dates">
          <label className="field"><span>First day</span><input type="date" value={Number.isInteger(event.from) ? toField(event.from) : ''} onChange={setDate('from')} /></label>
          <label className="field"><span>Last day</span><input type="date" value={Number.isInteger(event.to) ? toField(event.to) : ''} onChange={setDate('to')} /></label>
        </div>
        <button className="key key-blue" onClick={() => setGifts(rarestGifts())}>Fill in the rarest game prizes</button>
        {PLACES.map((place, i) => (
          <div key={place} className="event-prize">
            <label className="field"><span>{place} prize</span><input value={event.prizes[i]} maxLength={60} onChange={(e) => change({ prizes: event.prizes.map((p, n) => (n === i ? e.target.value : p)) })} /></label>
            <label className="photo-key">{photos[i] ? 'Change photo' : 'Add photo'}<input type="file" accept="image/*" aria-label={`Photo of the ${place} prize`} onChange={addPhoto(i)} /></label>
            <div className="gift-pickers">
              {KINDS.map(([kind, name]) => <GiftPicker key={kind} kind={kind} label={`${place} place: ${name}`} value={giftsFor(event, i).find((g) => g.kind === kind)?.id ?? ''} pick={(id) => pickGift(i, kind, id)} />)}
            </div>
          </div>
        ))}
        {event.gifts?.some(Boolean) && <button className="key key-white" onClick={() => preview({ event, place: 0, items: giftsFor(event, 0), test: true })}>See what the winner sees</button>}
        <label className="event-ships"><input type="checkbox" checked={event.ships !== false} onChange={(e) => change({ ships: e.target.checked })} />There are prizes to mail (US only)</label>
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
