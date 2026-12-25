/** Tries the database rules as different players. Needs the emulator: `npm run test:rules`. */
import { initializeApp } from 'firebase/app';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getCount, getDoc, getDocs, getFirestore, limit, orderBy, query,
  serverTimestamp, setDoc, updateDoc, where, writeBatch, type Firestore,
} from 'firebase/firestore/lite';
import { beforeAll, describe, expect, it } from 'vitest';
import { dayNumber } from './daily';
import { ITEMS } from './rewards';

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
      for (const path of ['users/x', 'cards/x', 'events/x', 'anything/x']) {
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
