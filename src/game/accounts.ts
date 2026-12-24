/**
 * TEST ACCOUNTS. Nothing here is real sign-in: accounts live in this browser only, no
 * email is sent and no password is ever asked for. The functions are async and shaped
 * like the real thing, so Firebase Auth and Firestore can replace this one file.
 */
import { addFound, mergeFound } from './dex';
import { emptySave, type Save } from './rules';

export interface Account {
  uid: string;
  name: string;
  avatar: string;
  method: 'google' | 'email';
  email: string;
}

export interface Rank {
  id: string;
  name: string;
  avatar: string;
  score: number;
  cards: number;
  sample: boolean;
}

const ACCOUNTS = 'pokeguess.accounts.v1';
const CURRENT = 'pokeguess.current.v1';
const saveKey = (uid: string | null) => (uid ? `pokeguess.save.v1.${uid}` : 'pokeguess.save.v1');
const picture = (id: string) => `https://images.pokemontcg.io/${id}.png`;

export const AVATARS = ['base1/58', 'base1/4', 'base1/2', 'base1/15', 'base1/10', 'base1/6', 'base1/7', 'base1/5', 'base1/14', 'base1/1'].map(picture);

const sample = (name: string, score: number, cards: number, card: string): Rank => ({ id: `sample-${name}`, name, score, cards, avatar: picture(card), sample: true });
const SAMPLES = [
  sample('TideRunner', 2400, 58, 'base1/2'), sample('EmberKit', 1650, 41, 'base1/4'), sample('MossyOak', 1200, 30, 'base1/15'),
  sample('VoltViolet', 825, 22, 'base1/14'), sample('PebbleDash', 550, 16, 'base1/7'), sample('NightOwl', 375, 12, 'base1/1'),
  sample('LuckyClover', 225, 8, 'base1/5'), sample('SleepyLax', 100, 5, 'base1/6'),
];

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked: the game still works until the page closes.
  }
}
const pause = () => new Promise((r) => setTimeout(r, 450));

export const listAccounts = () => read<Account[]>(ACCOUNTS, []);
export const currentAccount = () => listAccounts().find((a) => a.uid === read<string | null>(CURRENT, null)) ?? null;
export function loadSave(uid: string | null): Save {
  // Older saves had one switch for all sound.
  const { muted, ...saved } = read<Partial<Save> & { muted?: boolean }>(saveKey(uid), {});
  return upgrade({ ...emptySave, ...(muted && { musicOff: true, effectsOff: true }), ...saved, owner: uid }, !saved.found);
}

/** Saves from before the Pokédex: count the cards we still know were named. */
export function upgrade(save: Save, old: boolean): Save {
  if (!old) return save;
  const named = [...save.caught, ...(save.run?.result === 'right' && save.run.question ? [save.run.question.card] : [])];
  return { ...save, found: named.reduce(addFound, {}) };
}
const soundOf = ({ musicOff, effectsOff }: Save) => ({ musicOff, effectsOff });
export const storeSave = (save: Save) => write(saveKey(save.owner), save);

/** Returns what is wrong with a trainer name, or null when it is fine. */
export function nameProblem(name: string, taken: string[]): string | null {
  if (!name) return 'Choose a trainer name.';
  if (/\s/.test(name)) return "Trainer names can't have spaces.";
  if (name.length < 3 || name.length > 14) return 'Use 3 to 14 characters.';
  if (taken.some((t) => t.toLowerCase() === name.toLowerCase())) return 'That name is taken. Try another.';
  return null;
}
export const takenNames = (except?: string) =>
  [...listAccounts().filter((a) => a.uid !== except), ...SAMPLES].map((a) => a.name);

const highest = (a: Record<string, number>, b: Record<string, number>) =>
  Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, Math.max(a[k] ?? 0, b[k] ?? 0)]));

/** Adds what a guest did to an account, keeping the best of both. */
export function mergeSaves(account: Save, guest: Save): Save {
  // One try a day: a Daily the account already started is the one that counts.
  const daily = (guest.daily?.day ?? 0) > (account.daily?.day ?? 0) ? guest.daily : account.daily;
  const known = new Set(account.caught.map((c) => c.id));
  return {
    owner: account.owner,
    run: guest.run ?? account.run,
    best: Math.max(account.best, guest.best),
    regionBests: highest(account.regionBests, guest.regionBests),
    setBests: highest(account.setBests, guest.setBests),
    daily,
    // Someone who signs in halfway through a Daily goes on with it.
    inDaily: guest.inDaily && daily === guest.daily,
    dailyRecord: {
      ...(guest.dailyRecord.last > account.dailyRecord.last ? guest.dailyRecord : account.dailyRecord),
      bestStreak: Math.max(account.dailyRecord.bestStreak, guest.dailyRecord.bestStreak),
    },
    bestCards: Math.max(account.bestCards, guest.bestCards),
    bestStreak: Math.max(account.bestStreak, guest.bestStreak),
    answered: account.answered + guest.answered,
    correct: account.correct + guest.correct,
    caught: [...account.caught, ...guest.caught.filter((c) => !known.has(c.id))],
    found: mergeFound(account.found, guest.found),
    history: [...account.history, ...guest.history].sort((a, b) => b.score - a.score || b.cards - a.cards).slice(0, 10),
    ...soundOf(guest),
  };
}

/** Signs in and hands over the guest's progress. The guest then starts empty again. */
export async function signIn(account: Account, guest: Save): Promise<Save> {
  await pause();
  const save = guest.owner ? loadSave(account.uid) : mergeSaves(loadSave(account.uid), guest);
  storeSave(save);
  storeSave({ ...emptySave, ...soundOf(guest) });
  write(CURRENT, account.uid);
  return save;
}

export async function createAccount(details: Omit<Account, 'uid'>, guest: Save) {
  const account: Account = { ...details, uid: `test-${Date.now().toString(36)}` };
  write(ACCOUNTS, [...listAccounts(), account]);
  return { account, save: await signIn(account, guest) };
}

export async function updateAccount(account: Account) {
  await pause();
  write(ACCOUNTS, listAccounts().map((a) => (a.uid === account.uid ? account : a)));
}

export function signOut(from: Save): Save {
  write(CURRENT, null);
  return { ...loadSave(null), ...soundOf(from) };
}

/** Sample trainers plus every test account with a score. `live` is the save being played. */
export function leaderboard(live: Save): Rank[] {
  const mine = listAccounts().map((a): Rank => {
    const save = a.uid === live.owner ? live : loadSave(a.uid);
    return { id: a.uid, name: a.name, avatar: a.avatar, score: save.best, cards: save.bestCards, sample: false };
  });
  return [...SAMPLES, ...mine.filter((r) => r.score > 0)].sort((a, b) => b.score - a.score || b.cards - a.cards);
}
