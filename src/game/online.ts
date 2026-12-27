/**
 * Real accounts: sign-in with Google or an emailed link, saves kept online, and the shared leaderboards.
 * Loaded only when needed, as Firebase is bigger than the game. What players may read and
 * write is decided by firestore.rules, not here. In development everything goes to the local
 * emulators (`npm run emulators`), never to real players' data.
 */
import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider, browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, deleteUser,
  indexedDBLocalPersistence, initializeAuth, sendSignInLinkToEmail, signInWithEmailLink, signInWithPopup, signOut as authSignOut,
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, documentId, getCount, getDoc, getDocs, getFirestore, limit, orderBy, query, runTransaction,
  serverTimestamp, setDoc, where, writeBatch, type QueryConstraint,
} from 'firebase/firestore/lite';
import { completeSave, profileOf, rememberEmail, type Account, type Profile } from './accounts';
import { DAILY_CARDS, FIRST_DAY } from './daily';
import { weekDays, weekOf } from './wanted';
import { complete, fetchEvents, total, type GameEvent, type Photos } from './events';
import { MAX_PER_CARD, type Save } from './rules';

const TEST = import.meta.env.DEV;
const app = initializeApp({
  // Not a secret: it only says which project this is, and works from the game's own addresses.
  apiKey: 'AIzaSyCzfH_o7YYMUvdDEXi5wI31LK7FiZ5NthQ',
  authDomain: 'pokeguess-601ax.firebaseapp.com',
  projectId: TEST ? 'demo-pokeguess' : 'pokeguess-601ax',
  appId: '1:540618351482:web:db041477ed6d12d2396cc3',
});
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
});
const db = getFirestore(app);
if (TEST) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8085);
}

const google = () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
};

/** Who is signed in on this device, once Firebase has looked. */
export async function signedIn(): Promise<string | null> {
  await auth.authStateReady();
  return auth.currentUser?.uid ?? null;
}
/** Must be called straight from a tap, or browsers block the window. */
export const signInWithGoogle = async () => (await signInWithPopup(auth, google())).user.uid;
/** Emails a link that signs in whoever opens it and knows the address. */
export async function sendLink(email: string) {
  await sendSignInLinkToEmail(auth, email, { url: `${location.origin}/`, handleCodeInApp: true });
  // The link asks for the address again, unless it is opened in this browser.
  rememberEmail(email);
}
export const signInWithLink = async (email: string, link: string) => (await signInWithEmailLink(auth, email, link)).user.uid;
export const signOut = () => authSignOut(auth);

export async function fetchAccount(uid: string): Promise<Account | null> {
  const found = await getDoc(doc(db, 'trainers', uid));
  return found.exists() ? { uid, name: found.data().name, avatar: found.data().avatar } : null;
}

/** What everyone may see of a player, or null when they are gone. */
export async function fetchProfile(uid: string): Promise<(Account & Profile) | null> {
  const found = await getDoc(doc(db, 'trainers', uid));
  return found.exists() ? { uid, ...(found.data() as Omit<Account, 'uid'> & Profile) } : null;
}

/** Saves the public side of an account. Throws 'taken' when someone else has the name. */
export async function publish({ uid, name, avatar }: Account, save: Save) {
  const { score: best, cards: bestCards, ...rest } = profileOf(save);
  await runTransaction(db, async (t) => {
    const mine = doc(db, 'trainers', uid);
    const wanted = doc(db, 'names', name.toLowerCase());
    const [was, holder] = [await t.get(mine), await t.get(wanted)];
    if (holder.exists() && holder.data().uid !== uid) throw new Error('taken');
    const before: string | undefined = was.data()?.name;
    if (before && before.toLowerCase() !== name.toLowerCase()) t.delete(doc(db, 'names', before.toLowerCase()));
    if (!holder.exists()) t.set(wanted, { uid });
    const cards = Math.max(bestCards, was.data()?.cards ?? 0);
    t.set(mine, { name, avatar, ...rest, updated: serverTimestamp(), cards, score: Math.min(cards * MAX_PER_CARD, Math.max(best, was.data()?.score ?? 0)) });
  });
}

export interface Copy { save: Save; stamp: string }
const unpack = (uid: string, data: { data: string; stamp: string }): Copy => ({ save: completeSave(JSON.parse(data.data), uid), stamp: data.stamp });

export async function fetchSave(uid: string): Promise<Copy | null> {
  const found = await getDoc(doc(db, 'saves', uid));
  return found.exists() ? unpack(uid, found.data() as { data: string; stamp: string }) : null;
}

/**
 * Stores a save, unless another device has stored one since `seen`. Then nothing is written
 * and that other copy comes back, to be put together with this one first.
 */
export async function pushSave(save: Save, seen: string | null): Promise<{ stamp: string } | { other: Copy }> {
  const uid = save.owner!;
  const place = doc(db, 'saves', uid);
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return runTransaction(db, async (t) => {
    const now = await t.get(place);
    // Stored before but gone now: the account was deleted from another device.
    if (!now.exists() && seen) throw new Error('gone');
    if (now.exists() && now.data().stamp !== seen) return { other: unpack(uid, now.data() as { data: string; stamp: string }) };
    t.set(place, { data: JSON.stringify(save), stamp, updated: serverTimestamp() });
    return { stamp };
  });
}

/** Puts a finished Daily on that day's board. Returns whether there is nothing left to post. */
export async function postDaily(uid: string, { daily }: Save): Promise<boolean> {
  // The database only takes results for about today, by its own clock in UTC.
  const today = Math.floor(Date.now() / 864e5) - FIRST_DAY + 1;
  if (daily?.marks?.length !== DAILY_CARDS || Math.abs(daily.day! - today) > 1) return true;
  const place = doc(db, 'dailies', `${daily.day}_${uid}`);
  if ((await getDoc(place)).exists()) return true;
  const marks = daily.marks.map((m) => ({ first: 'f', second: 's', miss: 'm' })[m]).join('');
  // Shown as the player is known to others right now, which another device may have changed.
  const known = (await getDoc(doc(db, 'trainers', uid))).data()!;
  await setDoc(place, { uid, day: daily.day, name: known.name, avatar: known.avatar, ...(known.frame && { frame: known.frame }), score: daily.score, marks });
  return true;
}

/** Someone's battle against this player's team while they were away. */
export interface Visit { id: string; from: string; name: string; avatar: string; /** Whether the visitor won. */ won: boolean }
/** Lets a player know their team was battled: the first battle a day. */
export async function tellBattle(uid: string, to: string, won: boolean) {
  const day = Math.floor(Date.now() / 864e5) - FIRST_DAY + 1;
  const place = doc(db, 'battles', `${day}_${uid}_${to}`);
  if ((await getDoc(place)).exists()) return;
  const known = (await getDoc(doc(db, 'trainers', uid))).data()!;
  await setDoc(place, { to, from: uid, day, name: known.name, avatar: known.avatar, won, at: serverTimestamp() });
}
export async function fetchVisits(uid: string): Promise<Visit[]> {
  if ((await signedIn()) !== uid) return [];
  const found = await getDocs(query(collection(db, 'battles'), where('to', '==', uid), limit(50)));
  return found.docs.map((d) => ({ id: d.id, ...d.data() }) as Visit & { at: { seconds: number } }).sort((a, b) => b.at.seconds - a.at.seconds);
}
export async function forgetVisits(ids: string[]) {
  const batch = writeBatch(db);
  ids.forEach((id) => batch.delete(doc(db, 'battles', id)));
  await batch.commit();
}

/** The board of wins against other players, asked for in place of an event's. */
export const BATTLES = 'battles';
/** The board of a week, by the number `weekOf` gives. */
export const weekBoard = (week: number) => `week:${week}`;
export interface Rank { id: string; name: string; avatar: string; frame?: string; score: number }
export interface Board { top: Rank[]; /** The player's own place when it is below the top; 101 means past 100. */ place: number | null; /** The player's own total in a week or an event. */ mine?: number }

/** The all-time board (null), the one for battles, the board of a day (its number), of a week (`weekBoard`) or of an event (its id). */
export async function fetchBoard(day: number | string | null, me: { uid: string; score: number } | null): Promise<Board> {
  const people = day === null || day === BATTLES, by = day === BATTLES ? 'rank' : 'score';
  // Weeks and events add up several Dailies, so the player's own total is looked up too.
  const added = typeof day === 'string' && !people, week = added && day.startsWith('week:') ? Number(day.slice(5)) : null;
  const name = people ? 'trainers' : !added ? 'dailies' : week === null ? 'standings' : 'weeks';
  const place = collection(db, name);
  const which: QueryConstraint[] = people ? [] : [where(!added ? 'day' : week === null ? 'event' : 'week', '==', week ?? day)];
  if (added && me) me = { uid: me.uid, score: (await getDoc(doc(db, name, `${week ?? day}_${me.uid}`))).data()?.score ?? 0 };
  const mine = added ? me?.score : undefined;
  const found = await getDocs(query(place, ...which, where(by, '>', 0), orderBy(by, 'desc'), limit(25)));
  const top = found.docs.map((d) => ({ id: people ? d.id : d.data().uid, name: d.data().name, avatar: d.data().avatar, frame: d.data().frame, score: d.data()[by] }) as Rank);
  if (!people && top.length) {
    // A Daily keeps the name and picture it was posted with; show players as they are now.
    const players = await getDocs(query(collection(db, 'trainers'), where(documentId(), 'in', top.map((r) => r.id)), limit(top.length)));
    const now = new Map(players.docs.map((d) => [d.id, d.data()]));
    for (const r of top) {
      const known = now.get(r.id);
      if (known) Object.assign(r, { name: known.name, avatar: known.avatar, frame: known.frame });
    }
  }
  if (!me || me.score <= 0 || top.some((r) => r.id === me.uid)) return { top, place: null, mine };
  const above = await getCount(query(place, ...which, where(by, '>', me.score), orderBy(by, 'desc'), limit(100)));
  return { top, place: above.data().count + 1, mine };
}

/** A player's results on the days of a week or an event, straight from the Dailies. */
async function resultsIn({ from, to }: Pick<GameEvent, 'from' | 'to'>, uid: string): Promise<{ score: number; marks: string }[]> {
  const ids = Array.from({ length: to - from + 1 }, (_, i) => `${from + i}_${uid}`);
  // Thirty at a time is the most Firestore looks up at once.
  const parts = await Promise.all([ids.slice(0, 30), ids.slice(30)].filter((p) => p.length)
    .map((part) => getDocs(query(collection(db, 'dailies'), where(documentId(), 'in', part), limit(30)))));
  return parts.flatMap((p) => p.docs.map((d) => d.data() as { score: number; marks: string }));
}

/** Brings the player's total for the week of a day up to date. */
export async function postWeek(uid: string, day: number) {
  const week = weekOf(day), results = await resultsIn(weekDays(week), uid);
  if (!results.length) return;
  const place = doc(db, 'weeks', `${week}_${uid}`), score = results.reduce((sum, r) => sum + r.score, 0), was = (await getDoc(place)).data();
  if (was?.score === score && was.days === results.length) return;
  const known = (await getDoc(doc(db, 'trainers', uid))).data()!;
  await setDoc(place, { week, uid, name: known.name, avatar: known.avatar, ...(known.frame && { frame: known.frame }), score, days: results.length });
}

/** Brings the player's total up to date in every event that is on. */
export async function postStandings(uid: string) {
  const today = Math.floor(Date.now() / 864e5) - FIRST_DAY + 1;
  // Someone west of UTC may still finish the last day after it is over there.
  const events = (await fetchEvents()).filter((e) => today >= e.from - 1 && today <= e.to + 2);
  for (const event of events) {
    const results = await resultsIn(event, uid);
    if (!results.length) continue;
    const place = doc(db, 'standings', `${event.id}_${uid}`);
    const score = total(results.map((r) => r.score)), was = (await getDoc(place)).data();
    if (was?.score === score && was.days === results.length) continue;
    const known = (await getDoc(doc(db, 'trainers', uid))).data()!;
    await setDoc(place, { event: event.id, uid, name: known.name, avatar: known.avatar, ...(known.frame && { frame: known.frame }), score, days: results.length });
  }
}

/** Whether this player manages the events. The database decides again on every change. */
export const isAdmin = async (uid: string) => (await getDoc(doc(db, 'admins', uid))).exists();

/** All events, the hidden ones too. Only for whoever manages them. */
export async function fetchAllEvents(): Promise<GameEvent[]> {
  const found = await getDocs(query(collection(db, 'events'), limit(100)));
  return found.docs.map((d) => complete(d.id, d.data())).sort((a, b) => (b.from || 0) - (a.from || 0));
}
export async function fetchAllPhotos(id: string): Promise<Photos> {
  return (await getDoc(doc(db, 'photos', id))).data()?.photos ?? [];
}
/** Returns the event's id, a new one if it had none. */
export async function saveEvent({ id, ...event }: GameEvent, photos?: Photos): Promise<string> {
  const place = id ? doc(db, 'events', id) : doc(collection(db, 'events'));
  const batch = writeBatch(db);
  batch.set(place, event);
  if (photos) batch.set(doc(db, 'photos', place.id), { photos: [0, 1, 2].map((i) => photos[i] ?? '') });
  await batch.commit();
  return place.id;
}
export async function deleteEvent(id: string) {
  await deleteDoc(doc(db, 'photos', id));
  await deleteDoc(doc(db, 'events', id));
}

export interface Checked { uid: string; name: string; /** What the leaderboard says, and what the Dailies add up to. */ claimed: number; score: number; days: number; perfect: number }
/** The ten best players of an event, added up again from their Dailies. */
export async function checkEvent(event: GameEvent): Promise<Checked[]> {
  const { top } = await fetchBoard(event.id, null);
  const all = await Promise.all(top.slice(0, 10).map(async ({ id, name, score }) => {
    const results = await resultsIn(event, id);
    return { uid: id, name, claimed: score, score: total(results.map((r) => r.score)), days: results.length, perfect: results.filter((r) => r.marks === 'ffffffffff').length };
  }));
  return all.sort((a, b) => b.score - a.score);
}

/** Firebase only deletes accounts that signed in within the last five minutes. */
const JUST_NOW = 4 * 60_000;

/** Deletes everything kept online about the player, then the account itself. Asks them to sign in again first. */
export async function deleteAccount(uid: string) {
  let user = auth.currentUser!;
  if (user.providerData.some((p) => p.providerId === 'google.com')) user = (await signInWithPopup(auth, google())).user;
  else if (Date.now() - Date.parse(user.metadata.lastSignInTime ?? '') > JUST_NOW) {
    await sendLink(user.email!);
    throw new Error('confirm-link');
  }
  if (user.uid !== uid) {
    await authSignOut(auth);
    throw new Error('other-account');
  }
  for (;;) {
    const dailies = await getDocs(query(collection(db, 'dailies'), where('uid', '==', uid), limit(100)));
    if (dailies.empty) break;
    const batch = writeBatch(db);
    dailies.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  for (const side of ['to', 'from']) {
    for (;;) {
      const battles = await getDocs(query(collection(db, 'battles'), where(side, '==', uid), limit(100)));
      if (battles.empty) break;
      await forgetVisits(battles.docs.map((d) => d.id));
    }
  }
  const totals = await getDocs(query(collection(db, 'standings'), where('uid', '==', uid), limit(100)));
  for (;;) {
    const weeks = await getDocs(query(collection(db, 'weeks'), where('uid', '==', uid), limit(100)));
    if (weeks.empty) break;
    const old = writeBatch(db);
    weeks.docs.forEach((d) => old.delete(d.ref));
    await old.commit();
  }
  const mine = await getDoc(doc(db, 'trainers', uid));
  const batch = writeBatch(db);
  totals.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'saves', uid));
  if (mine.exists()) {
    batch.delete(doc(db, 'names', mine.data().name.toLowerCase()));
    batch.delete(mine.ref);
  }
  await batch.commit();
  await deleteUser(user);
}
