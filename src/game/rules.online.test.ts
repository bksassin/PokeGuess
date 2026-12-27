/** Tries the database rules as different players. Needs the emulator: `npm run test:rules`. */
import { initializeApp } from 'firebase/app';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getCount, getDoc, getDocs, getFirestore, limit, orderBy, query,
  serverTimestamp, setDoc, updateDoc, where, writeBatch, type Firestore,
} from 'firebase/firestore/lite';
import { beforeAll, describe, expect, it } from 'vitest';
import { dayNumber } from './daily';
import { rarestGifts } from './events';
import { ITEMS } from './rewards';
import { weekOf } from './wanted';

const host = process.env.FIRESTORE_EMULATOR_HOST;
const run = Date.now().toString(36);
const picture = 'https://images.pokemontcg.io/base1/58.png';

function as(uid: string | null): Firestore {
  const db = getFirestore(initializeApp({ projectId: 'demo-pokeguess', apiKey: 'x' }, `${uid}-${Math.random()}`));
  const [name, port] = host!.split(':');
  connectFirestoreEmulator(db, name, +port, uid ? { mockUserToken: { sub: uid, user_id: uid } } : undefined);
  return db;
}
const blocked = (work: Promise<unknown>) => expect(work).rejects.toMatchObject({ code: 'permission-denied' });
const trainer = (name: string, extra = {}) => ({ name, avatar: picture, score: 0, cards: 0, updated: serverTimestamp(), ...extra });
function join(db: Firestore, uid: string, name: string, extra = {}) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'names', name.toLowerCase()), { uid });
  batch.set(doc(db, 'trainers', uid), trainer(name, extra));
  return batch.commit();
}

describe.skipIf(!host)('database rules', () => {
  const ash = `ash-${run}`, gary = `gary-${run}`, name = `Ash${run}`.slice(0, 14);
  let a: Firestore, g: Firestore, guest: Firestore;
  beforeAll(async () => {
    [a, g, guest] = [as(ash), as(gary), as(null)];
    await join(a, ash, name);
  });

  it('keeps a save to its owner', async () => {
    const save = { data: '{}', stamp: '1', updated: serverTimestamp() };
    await setDoc(doc(a, 'saves', ash), save);
    expect((await getDoc(doc(a, 'saves', ash))).exists()).toBe(true);
    for (const other of [g, guest]) {
      await blocked(getDoc(doc(other, 'saves', ash)));
      await blocked(setDoc(doc(other, 'saves', ash), save));
      await blocked(deleteDoc(doc(other, 'saves', ash)));
      await blocked(getDocs(query(collection(other, 'saves'), limit(5))));
    }
    await blocked(setDoc(doc(a, 'saves', ash), { ...save, extra: 1 }));
    await blocked(setDoc(doc(a, 'saves', ash), { ...save, data: 'x'.repeat(900001) }));
  });

  it('closes everything else, old data included', async () => {
    for (const db of [a, guest]) {
      for (const path of ['users/x', 'cards/x', 'admins/x', 'anything/x']) {
        await blocked(getDoc(doc(db, path)));
        await blocked(setDoc(doc(db, path), { a: 1 }));
      }
      await blocked(getDocs(query(collection(db, 'users'), limit(1))));
    }
  });

  it('gives a name to one player only, whatever its capitals', async () => {
    await blocked(join(g, gary, name.toUpperCase()));
    await blocked(setDoc(doc(g, 'trainers', gary), trainer(name)));
    await blocked(setDoc(doc(g, 'names', `free${run}`), { uid: gary }));
    await blocked(deleteDoc(doc(g, 'names', name.toLowerCase())));
    await blocked(deleteDoc(doc(a, 'names', name.toLowerCase())));
    await join(g, gary, `Gary${run}`.slice(0, 14));
  });

  it('lets a player rename and frees the old name', async () => {
    const old = `Old${run}`.slice(0, 14), next = `New${run}`.slice(0, 14), uid = `ren-${run}`;
    const db = as(uid);
    await join(db, uid, old);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'names', old.toLowerCase()));
    batch.set(doc(db, 'names', next.toLowerCase()), { uid });
    batch.set(doc(db, 'trainers', uid), trainer(next));
    await batch.commit();
    expect((await getDoc(doc(guest, 'names', old.toLowerCase()))).exists()).toBe(false);
  });

  it('refuses names, pictures and scores that cannot be real', async () => {
    const set = (extra: object) => setDoc(doc(a, 'trainers', ash), trainer(name, extra));
    await set({ score: 2000, cards: 10 });
    await blocked(set({ score: 2001, cards: 10 }));
    await blocked(set({ score: -1, cards: 10 }));
    await blocked(set({ score: 1.5, cards: 10 }));
    await blocked(set({ email: 'a@example.com' }));
    for (const avatar of ['https://evil.example/x.png', 'https://images.pokemontcg.io.evil.example/a/b.png', `${picture}") url("https://evil.example/x`, 'javascript:1']) await blocked(set({ avatar }));
    await set({ score: 500, cards: 10, avatar: 'https://images.scrydex.com/pokemon/me6-1/small' });
    const other = as(`bad-${run}`);
    for (const bad of ['a b c', 'ab', 'x'.repeat(15), '<b>hi</b>', '__x__']) await expect(join(other, `bad-${run}`, bad.replace('/', ''))).rejects.toBeTruthy();
    await blocked(setDoc(doc(g, 'trainers', ash), trainer(name)));
    await blocked(setDoc(doc(guest, 'trainers', 'x'), trainer(name)));
  });

  it('takes every frame there is and nothing else, and lets it come off', async () => {
    const set = (extra: object) => setDoc(doc(a, 'trainers', ash), trainer(name, { score: 500, cards: 10, ...extra }));
    for (const { id } of ITEMS.filter((i) => i.kind === 'frame')) await set({ frame: id });
    for (const frame of ['frame:made-up', 'skin:ocean', '', 1, null, 'red") url("x']) await blocked(set({ frame }));
    await set({});
    expect((await getDoc(doc(guest, 'trainers', ash))).data()).not.toHaveProperty('frame');
    await set({ frame: 'frame:gold' });
  });

  it('takes a player card with real things on it only', async () => {
    const set = (extra: object) => setDoc(doc(a, 'trainers', ash), trainer(name, { score: 500, cards: 10, frame: 'frame:gold', ...extra }));
    for (const { id } of ITEMS.filter((i) => i.kind === 'skin')) await set({ skin: id });
    for (const skin of ['skin:made-up', 'frame:gold', '', 1, null]) await blocked(set({ skin }));
    const other = 'https://images.scrydex.com/pokemon/me6-1/small';
    for (const team of [[], [picture], [picture, other, picture, other, picture]]) await set({ team, level: 12, found: 1025 });
    await set({ fights: [3, 1, 2] });
    for (const fights of [[1, 2], [1, 0, 2], [-1, 0, 0], [1.5, 0, 0], ['1', 0, 0], [1, 1, 1, 1], 5]) await blocked(set({ fights }));
    await set({ fights: [3, 1, 2], rank: 3 });
    for (const extra of [{ rank: 1 }, { fights: [3, 1, 2], rank: 4 }, { fights: [3, 1, 2], rank: -1 }]) await blocked(set(extra));
    for (const team of [Array(6).fill(picture), ['https://evil.example/x.png'], [picture, picture, picture, picture, 'javascript:1'], [1], picture, { 0: picture }]) await blocked(set({ team }));
    for (const extra of [{ level: 0 }, { level: 1000 }, { level: '5' }, { found: -1 }, { found: 1026 }, { found: 1.5 }]) await blocked(set(extra));
    await set({});
  });

  it('tells a player of a battle once a day, and nobody else', async () => {
    const day = Math.floor(Date.now() / 864e5) - 20810, from = `brock-${run}`, b = as(from), called = `Brock${run}`.slice(0, 14);
    await join(b, from, called);
    const id = `${day}_${from}_${ash}`, note = { to: ash, from, day, name: called, avatar: picture, won: true, at: serverTimestamp() };
    const tell = (db: Firestore, extra = {}, at = id) => setDoc(doc(db, 'battles', at), { ...note, ...extra });
    for (const extra of [{ name: 'Someone' }, { avatar: 'x' }, { won: 1 }, { extra: 1 }, { day: day + 5 }, { to: 'nobody' }, { at: 5 }]) await blocked(tell(b, extra));
    await blocked(tell(b, {}, 'other-id'));
    await blocked(tell(b, { to: 'nobody' }, `${day}_${from}_nobody`));
    await blocked(tell(b, { to: from }, `${day}_${from}_${from}`));
    for (const db of [a, g, guest]) await blocked(tell(db));
    expect((await getDoc(doc(b, 'battles', id))).exists()).toBe(false);
    await tell(b);
    await blocked(tell(b, { won: false }));
    const list = (db: Firestore, side: string, uid: string) => getDocs(query(collection(db, 'battles'), where(side, '==', uid), limit(50)));
    expect((await list(a, 'to', ash)).size).toBe(1);
    expect((await list(b, 'from', from)).size).toBe(1);
    for (const db of [g, guest]) {
      await blocked(list(db, 'to', ash));
      await blocked(getDoc(doc(db, 'battles', id)));
      await blocked(deleteDoc(doc(db, 'battles', id)));
    }
    await deleteDoc(doc(a, 'battles', id));
    expect((await list(a, 'to', ash)).size).toBe(0);
  });

  it('refuses rude names, also without the game', async () => {
    for (const [i, bad] of ['F_uck', 'sh1thead', 'a55', 'big_ass', 'N1gger', 'Hitler88'].entries()) await blocked(join(as(`rude${i}-${run}`), `rude${i}-${run}`, bad));
    for (const [i, fine] of ['Sassin95', 'Yoshi7', 'Cofagrigus', 'Grass'].entries()) await join(as(`fine${i}-${run}`), `fine${i}-${run}`, fine);
  });

  it('takes one Daily a day, for today, and never changes it', async () => {
    const day = dayNumber(new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00'));
    const avatar = (await getDoc(doc(a, 'trainers', ash))).data()!.avatar;
    const result = (d: number, extra = {}) => setDoc(doc(a, 'dailies', `${d}_${ash}`), { uid: ash, day: d, name, avatar, score: 450, marks: 'fffffffffm', ...extra });
    await blocked(result(day, { score: 501 }));
    await blocked(result(day, { marks: 'fff' }));
    await blocked(result(day, { name: 'Someone' }));
    await blocked(result(day + 3));
    await blocked(result(day - 3));
    await blocked(setDoc(doc(g, 'dailies', `${day}_${ash}`), { uid: ash, day, name, avatar, score: 450, marks: 'fffffffffm' }));
    await blocked(setDoc(doc(a, 'dailies', `${day}_again`), { uid: ash, day, name, avatar, score: 450, marks: 'fffffffffm' }));
    await blocked(result(day, { frame: 'frame:ember' })); // not the one being worn
    await result(day, { frame: 'frame:gold' });
    await blocked(result(day, { score: 500 }));
    await blocked(updateDoc(doc(a, 'dailies', `${day}_${ash}`), { score: 500 }));
    await blocked(deleteDoc(doc(g, 'dailies', `${day}_${ash}`)));
    const board = await getDocs(query(collection(guest, 'dailies'), where('day', '==', day), orderBy('score', 'desc'), limit(50)));
    expect(board.docs.some((d) => d.id === `${day}_${ash}`)).toBe(true);
  });

  it('takes a player’s own total for this week, within reason', async () => {
    const day = Math.floor(Date.now() / 864e5) - 20810, week = weekOf(day), known = (await getDoc(doc(a, 'trainers', ash))).data()!;
    const put = (w: number, extra = {}, db = a) => setDoc(doc(db, 'weeks', `${w}_${ash}`), { week: w, uid: ash, name: known.name, avatar: known.avatar, score: 900, days: 2, ...extra });
    await blocked(put(week, { score: 1001 }));
    await blocked(put(week, { days: 8 }));
    await blocked(put(week, { name: 'Someone' }));
    await blocked(put(week + 2));
    await blocked(put(week - 2));
    await blocked(put(week, {}, g));
    await put(week);
    await put(week, { score: 1300, days: 3 });
    await blocked(deleteDoc(doc(g, 'weeks', `${week}_${ash}`)));
    const board = await getDocs(query(collection(guest, 'weeks'), where('week', '==', week), orderBy('score', 'desc'), limit(25)));
    expect(board.docs.map((d) => d.data().score)).toContain(1300);
    await deleteDoc(doc(a, 'weeks', `${week}_${ash}`));
  });

  describe('events', () => {
    const day = dayNumber(new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00'));
    const boss = `boss-${run}`, open = `open-${run}`, draft = `draft-${run}`, over = `over-${run}`;
    const event = (extra = {}) => ({ title: 'January', from: day - 5, to: day + 5, prizes: ['Card', 'Box', 'Plush'], rules: '', shown: true, winners: [], ...extra });
    const photos = { photos: ['data:image/jpeg;base64,AAAA', '', ''] };
    let b: Firestore;
    beforeAll(async () => {
      b = as(boss);
      // As added by hand in the console, which the rules don't apply to.
      const made = await fetch(`http://${host}/v1/projects/demo-pokeguess/databases/(default)/documents/admins/${boss}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: '{}' });
      expect(made.ok).toBe(true);
      await setDoc(doc(b, 'events', open), event());
      await setDoc(doc(b, 'events', draft), event({ shown: false }));
      await setDoc(doc(b, 'events', over), event({ from: day - 20, to: day - 4 }));
      for (const id of [open, draft]) await setDoc(doc(b, 'photos', id), photos);
    });

    it('lets only the admin change them, and nobody become one', async () => {
      for (const db of [a, guest]) {
        await blocked(setDoc(doc(db, 'events', open), event({ title: 'Mine' })));
        await blocked(setDoc(doc(db, 'events', 'new'), event()));
        await blocked(deleteDoc(doc(db, 'events', open)));
        await blocked(setDoc(doc(db, 'photos', open), photos));
        await blocked(setDoc(doc(db, 'admins', ash), {}));
        await blocked(getDoc(doc(db, 'admins', boss)));
      }
      await blocked(setDoc(doc(b, 'admins', ash), {}));
      expect((await getDoc(doc(a, 'admins', ash))).exists()).toBe(false);
      expect((await getDoc(doc(b, 'admins', boss))).exists()).toBe(true);
    });

    it('hides drafts from players', async () => {
      for (const db of [a, guest]) {
        expect((await getDoc(doc(db, 'events', open))).exists()).toBe(true);
        expect((await getDoc(doc(db, 'photos', open))).exists()).toBe(true);
        await blocked(getDoc(doc(db, 'events', draft)));
        await blocked(getDoc(doc(db, 'photos', draft)));
        await blocked(getDocs(query(collection(db, 'events'), limit(50))));
        const seen = await getDocs(query(collection(db, 'events'), where('shown', '==', true), limit(50)));
        expect(seen.docs.map((d) => d.id)).toContain(open);
        expect(seen.docs.map((d) => d.id)).not.toContain(draft);
      }
      expect((await getDocs(query(collection(b, 'events'), limit(50)))).docs.map((d) => d.id)).toContain(draft);
    });

    it('refuses events that make no sense, even from the admin', async () => {
      const set = (extra: object) => setDoc(doc(b, 'events', `odd-${run}`), event(extra));
      for (const bad of [{ title: '' }, { to: day - 6 }, { to: day + 26 }, { prizes: ['a', 'b'] }, { prizes: ['a', '', 'c'] }, { rules: 'javascript:1' }, { shown: 1 }, { extra: 1 }, { gifts: ['skin:master'] }, { gifts: ['<b>', '', ''] }, { gifts: [1, '', ''] }, { ships: 'no' }]) await blocked(set(bad));
      await set({ gifts: rarestGifts(), ships: false });
      await blocked(setDoc(doc(b, 'photos', open), { photos: ['https://evil.example/x.png', '', ''] }));
    });

    it('takes a player’s own total, within reason and while the event is on', async () => {
      const { name: known, avatar } = (await getDoc(doc(a, 'trainers', ash))).data()!;
      const put = (id: string, extra = {}, db = a) => setDoc(doc(db, 'standings', `${id}_${ash}`), { event: id, uid: ash, name: known, avatar, score: 900, days: 2, ...extra });
      await put(open);
      await put(open, { score: 1300, days: 3 });
      await blocked(put(open, { score: 1501, days: 3 }));
      await blocked(put(open, { score: 10001, days: 25 }));
      await blocked(put(open, { days: 0, score: 0 }));
      await blocked(put(open, { name: 'Someone' }));
      await blocked(put(open, {}, g));
      await blocked(put(draft));
      await blocked(put(over));
      await blocked(put('nowhere'));
      await blocked(deleteDoc(doc(g, 'standings', `${open}_${ash}`)));
      const board = await getDocs(query(collection(guest, 'standings'), where('event', '==', open), orderBy('score', 'desc'), limit(25)));
      expect(board.docs.map((d) => d.data().score)).toEqual([1300]);
      await deleteDoc(doc(a, 'standings', `${open}_${ash}`));
    });
  });

  it('shows the leaderboard to anyone, a page at a time', async () => {
    const all = collection(guest, 'trainers');
    expect((await getDocs(query(all, orderBy('score', 'desc'), limit(50)))).size).toBeGreaterThan(0);
    expect((await getCount(query(all, where('score', '>', 0), limit(100)))).data().count).toBeGreaterThan(0);
    await blocked(getDocs(query(all, limit(5000))));
    await blocked(getDocs(all));
  });

  it('lets a player remove everything of theirs', async () => {
    const uid = `gone-${run}`, db = as(uid), called = `Gone${run}`.slice(0, 14);
    await join(db, uid, called);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'saves', uid));
    batch.delete(doc(db, 'names', called.toLowerCase()));
    batch.delete(doc(db, 'trainers', uid));
    await batch.commit();
    expect((await getDoc(doc(guest, 'trainers', uid))).exists()).toBe(false);
  });
});
