/**
 * Events with prizes: who plays the best Dailies between two dates. Read without Firebase, as the
 * menu needs them at the start and Firebase is bigger than the game. Written by src/game/online.ts.
 */
import { FIRST_DAY } from './daily';
import { itemById, ITEMS, type Item } from './rewards';

/** So a missed day or two costs nobody the event: only this many of a player's days count, the best ones. */
export const BEST_DAYS = 20;
/** A month. firestore.rules has the same limit. */
export const MAX_DAYS = 31;

export interface Winner { uid: string; name: string }
export interface GameEvent {
  id: string;
  title: string;
  /** First and last day, as numbered by the Daily. */
  from: number;
  to: number;
  /** For first, second and third place. */
  prizes: string[];
  /** Things for the game that come with each place, as item ids with commas between them, or ''. */
  gifts?: string[];
  /** Whether anything is sent by mail. Missing on events from before there were gifts, which all were. */
  ships?: boolean;
  /** Address of the official rules, or ''. */
  rules: string;
  /** Whether players can see it. */
  shown: boolean;
  /** In order, once they are checked and announced. */
  winners: Winner[];
}
/** One picture per prize, '' for none. Kept apart, as they are much bigger than the event. */
export type Photos = string[];

export type Phase = 'soon' | 'on' | 'over';
export const phaseOf = ({ from, to }: Pick<GameEvent, 'from' | 'to'>, day: number): Phase => (day < from ? 'soon' : day > to ? 'over' : 'on');

/** The event to show: one that is on, else the next one, else one still waiting for its winners. */
export function featured(events: GameEvent[], day: number): GameEvent | null {
  const by = (phase: Phase) => events.filter((e) => phaseOf(e, day) === phase).sort((a, b) => a.to - b.to);
  return by('on')[0] ?? by('soon')[0] ?? by('over').filter((e) => !e.winners.length).at(-1) ?? null;
}
export const past = (events: GameEvent[]) => events.filter((e) => e.winners.length).sort((a, b) => b.to - a.to);

export const total = (scores: number[]) => [...scores].sort((a, b) => b - a).slice(0, BEST_DAYS).reduce((sum, n) => sum + n, 0);

const date = (day: number) => new Date((FIRST_DAY + day - 1) * 864e5);
/** For a date field: 2027-01-31. */
export const toField = (day: number) => date(day).toISOString().slice(0, 10);
export const fromField = (value: string) => Date.parse(`${value}T00:00:00Z`) / 864e5 - FIRST_DAY + 1;
export const showDay = (day: number) => date(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function whenText(event: GameEvent, day: number): string {
  const phase = phaseOf(event, day);
  if (phase === 'soon') return `Starts ${showDay(event.from)}`;
  if (phase === 'over') return event.winners.length ? `Ended ${showDay(event.to)}` : 'Checking scores';
  const left = event.to - day + 1;
  return left === 1 ? 'Last day' : `${left} days left`;
}

export const giftsFor = (event: Pick<GameEvent, 'gifts'>, place: number): Item[] => (event.gifts?.[place] ?? '').split(',').flatMap((id) => itemById(id) ?? []);
/** "Master color, Ember frame, Mew avatar" */
export const nameGifts = (items: Item[]) => items.map((i) => `${i.name} ${{ skin: 'color', frame: 'frame', avatar: 'avatar' }[i.kind]}`).join(', ');

/** The rarest first: what isn't in packs, then by tier. */
export const rarest = (kind: Item['kind']) => ITEMS.filter((i) => i.kind === kind).sort((a, b) => Number(!!b.only) - Number(!!a.only) || b.tier - a.tier);
/** A different set of the rarest things for each of the three places. */
export const rarestGifts = () => [0, 1, 2].map((n) => (['skin', 'frame', 'avatar'] as const).map((kind) => rarest(kind)[n].id).join(','));

/** Changes the gifts, and the prize names with them where those only named the old gifts or nothing. */
export function withGifts(event: GameEvent, gifts: string[]): GameEvent {
  const named = (gifts: string[] | undefined, i: number) => nameGifts(giftsFor({ gifts }, i));
  return { ...event, gifts, prizes: event.prizes.map((p, i) => (!p.trim() || p === named(event.gifts, i) ? named(gifts, i) : p)) };
}
/** Whether every prize is only something for the game, so there is nothing to mail. */
export const onlyGifts = (event: GameEvent) => event.prizes.every((p, i) => p !== '' && p === nameGifts(giftsFor(event, i)));

/** Events this player won whose prizes haven't been handed over yet. */
export const unclaimed = (events: GameEvent[], uid: string, won: string[]) => events.flatMap((event) => {
  const place = event.winners.findIndex((w) => w.uid === uid);
  return place < 0 || won.includes(event.id) ? [] : [{ event, place, items: giftsFor(event, place) }];
});

/** What is wrong with an event being made, in words for the person making it. */
export function eventProblem({ title, from, to, prizes, rules }: GameEvent): string | null {
  if (!title.trim()) return 'Give the event a title.';
  if (!Number.isInteger(from) || !Number.isInteger(to)) return 'Choose a start and an end date.';
  if (to < from) return 'The end date is before the start.';
  if (to - from >= MAX_DAYS) return `An event can last ${MAX_DAYS} days at most.`;
  if (prizes.some((p) => !p.trim())) return 'Name all three prizes.';
  if (rules && !/^https:\/\/\S+\.\S+$/.test(rules)) return 'The rules link must start with https://';
  return null;
}

type Value = { stringValue?: string; integerValue?: string; booleanValue?: boolean; arrayValue?: { values?: Value[] }; mapValue?: { fields?: Fields }; timestampValue?: string };
type Fields = Record<string, Value>;
/** Firestore's own notation for values, as plain ones. */
export function plain(v: Value): unknown {
  if (v.integerValue !== undefined) return Number(v.integerValue);
  if (v.arrayValue) return (v.arrayValue.values ?? []).map(plain);
  if (v.mapValue) return fields(v.mapValue.fields ?? {});
  return v.stringValue ?? v.booleanValue ?? v.timestampValue ?? null;
}
const fields = (all: Fields) => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, plain(v)]));

const base = import.meta.env.DEV
  ? 'http://127.0.0.1:8085/v1/projects/demo-pokeguess/databases/(default)/documents'
  : 'https://firestore.googleapis.com/v1/projects/pokeguess-601ax/databases/(default)/documents';

/** Makes a proper event out of whatever is stored: one added by hand in the Firebase console may lack anything. */
export function complete(id: string, d: Record<string, unknown>): GameEvent {
  const text = (v: unknown) => (typeof v === 'string' ? v : ''), day = (v: unknown) => (Number.isInteger(v) ? v as number : NaN);
  const three = (v: unknown) => [0, 1, 2].map((i) => text(Array.isArray(v) ? v[i] : ''));
  const winners = (Array.isArray(d.winners) ? d.winners : []).filter((w) => text(w?.uid) && text(w?.name)) as Winner[];
  return { id, title: text(d.title), from: day(d.from), to: day(d.to), prizes: three(d.prizes), gifts: three(d.gifts), ships: d.ships !== false, rules: text(d.rules), shown: d.shown === true, winners };
}

/** The events players may see, leaving out any that aren't finished. */
export async function fetchEvents(): Promise<GameEvent[]> {
  const answer = await fetch(`${base}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'events' }], limit: 50,
      where: { fieldFilter: { field: { fieldPath: 'shown' }, op: 'EQUAL', value: { booleanValue: true } } },
    } }),
  });
  if (!answer.ok) throw new Error(`events: ${answer.status}`);
  const rows = await answer.json() as { document?: { name: string; fields: Fields } }[];
  return rows.flatMap(({ document: d }) => (d ? [complete(d.name.split('/').at(-1)!, fields(d.fields ?? {}))] : [])).filter((e) => !eventProblem(e));
}

export async function fetchPhotos(id: string): Promise<Photos> {
  const answer = await fetch(`${base}/photos/${id}`);
  if (!answer.ok) return [];
  return fields((await answer.json() as { fields: Fields }).fields).photos as Photos;
}
