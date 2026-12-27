/**
 * Progress as it is kept on this device, for a guest or an account, and how two copies are
 * put together. The online side is in online.ts.
 */
import { addFound, countFound, mergeFound } from './dex';
import { isRude } from './names';
import { itemById, levelOf, welcome } from './rewards';
import { joinBattles, withoutBots } from './battle';
import { joinWanted } from './wanted';
import { emptySave, STARTERS, type Save } from './rules';

export interface Account {
  uid: string;
  name: string;
  avatar: string;
}

/** What other players see of someone, next to the name and avatar. Profiles from before there was more have only the scores. */
export interface Profile { score: number; cards: number; frame?: string; skin?: string; /** Pictures of the starters. */ team?: string[]; level?: number; found?: number; /** Battles won and lost, and the longest streak of wins. */ fights?: number[]; /** Wins against other players, as ranked. */ rank?: number }

/** The only pictures the database lets others see, by the same pattern as in firestore.rules. */
const SAFE_PICTURE = /^https:\/\/images\.(pokemontcg\.io\/[A-Za-z0-9]+\/[A-Za-z0-9_!-]+\.png|scrydex\.com\/pokemon\/[A-Za-z0-9_-]+\/small)$/;
export function profileOf(save: Save): Profile {
  const team = (save.team ?? []).flatMap((id) => save.caught.find((c) => c.id === id)?.image ?? []).filter((url) => SAFE_PICTURE.test(url));
  const worn = (id: string | undefined, kind: string) => (itemById(id)?.kind === kind ? id : undefined);
  const skin = worn(save.skin, 'skin'), frame = worn(save.frame, 'frame');
  return { score: save.best, cards: save.bestCards, ...(frame && { frame }), ...(skin && { skin }), team: team.slice(0, STARTERS), level: Math.min(999, levelOf(save.xp).level), found: countFound(save.found), ...(save.battles && { fights: [save.battles.won, save.battles.lost, save.battles.best].map((n) => Math.min(99999, n)), rank: Math.min(99999, save.battles.rank ?? 0) }) };
}

/** The card on one of those pictures. */
export const cardIdOf = (url: string) => (/pokemon\/(.+)\/small$/.exec(url) ?? /io\/(.+)\.png$/.exec(url))?.[1].replace('/', '-');

const CURRENT = 'pokeguess.account.v2';
const saveKey = (uid: string | null) => (uid ? `pokeguess.save.v1.${uid}` : 'pokeguess.save.v1');
const picture = (id: string) => `https://images.pokemontcg.io/${id}.png`;

export const AVATARS = ['base1/58', 'base1/4', 'base1/2', 'base1/15', 'base1/10', 'base1/6', 'base1/7', 'base1/5', 'base1/14', 'base1/1'].map(picture);

export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked: the game still works until the page closes.
  }
}

/** The account last used here, so the game can start before the internet answers. */
export const rememberedAccount = () => read<Account | null>(CURRENT, null);
export const rememberAccount = (account: Account | null) => write(CURRENT, account);

/** The address a sign-in link was last sent to from here. */
const EMAIL = 'pokeguess.email.v1';
export const rememberedEmail = () => read<string | null>(EMAIL, null);
export const rememberEmail = (email: string | null) => write(EMAIL, email);

/** Whether another tab just wrote who is using the game. */
export const switchedElsewhere = (key: string | null, uid: string | null) => key === CURRENT && (rememberedAccount()?.uid ?? null) !== uid;

/** Makes a complete save out of one that may be older or come from elsewhere. */
export function completeSave({ muted, ...saved }: Partial<Save> & { muted?: boolean }, uid: string | null): Save {
  // Older saves had one switch for all sound.
  return upgrade({ ...emptySave, ...(muted && { musicOff: true, effectsOff: true }), ...(!saved.packs && welcome(saved.correct ?? 0)), ...saved, ...(saved.battles && { battles: withoutBots(saved.battles) }), owner: uid }, !saved.found);
}
export const loadSave = (uid: string | null): Save => completeSave(read(saveKey(uid), {}), uid);
export const storeSave = (save: Save) => write(saveKey(save.owner), save);
/** What a guest starts with again once their progress has moved to an account. */
export const emptyGuest = ({ musicOff, effectsOff }: Save): Save => ({ ...emptySave, musicOff, effectsOff });
export const forgetSave = (uid: string) => {
  try {
    localStorage.removeItem(saveKey(uid));
  } catch {
    // Nothing was stored then either.
  }
};

/** Before real accounts there were pretend ones. Whoever was using one goes on as a guest with that progress. */
export function adoptPretendAccount() {
  const uid = read<string | null>('pokeguess.current.v1', null);
  if (!uid) return;
  storeSave({ ...mergeSaves(loadSave(uid), loadSave(null)), owner: null });
  write('pokeguess.current.v1', null);
}

/** Saves from before the Pokédex: count the cards we still know were named. */
export function upgrade(save: Save, old: boolean): Save {
  if (!old) return save;
  const named = [...save.caught, ...(save.run?.result === 'right' && save.run.question ? [save.run.question.card] : [])];
  return { ...save, found: named.reduce(addFound, {}) };
}

const soundOf = ({ musicOff, effectsOff }: Save) => ({ musicOff, effectsOff });

/** Returns what is wrong with a trainer name, or null when it is fine. The database checks the same. */
export function nameProblem(name: string): string | null {
  if (!name) return 'Choose a trainer name.';
  if (/\s/.test(name)) return "Trainer names can't have spaces.";
  if (name.length < 3 || name.length > 14) return 'Use 3 to 14 characters.';
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name)) return 'Use letters, numbers, - and _, starting with a letter or number.';
  if (isRude(name)) return 'Please choose a different name.';
  return null;
}

const highest = (a: Record<string, number>, b: Record<string, number>) =>
  Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, Math.max(a[k] ?? 0, b[k] ?? 0)]));

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];
/** What the first has chosen to wear, or else the second. */
const wearing = (a: Save, b: Save): Pick<Save, 'skin' | 'frame'> => {
  const skin = a.skin ?? b.skin, frame = a.frame ?? b.frame;
  return { ...(skin && { skin }), ...(frame && { frame }) };
};

/** Adds what a guest did to an account, keeping the best of both. */
export function mergeSaves(account: Save, guest: Save): Save {
  // One try a day: a Daily the account already started is the one that counts.
  const daily = (guest.daily?.day ?? 0) > (account.daily?.day ?? 0) ? guest.daily : account.daily;
  const known = new Set(account.caught.map((c) => c.id));
  const { wanted, packs } = joinWanted(account.wanted, guest.wanted, true);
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
    ...((account.team || guest.team) && { team: union(account.team ?? [], guest.team ?? []).slice(0, STARTERS) }),
    found: mergeFound(account.found, guest.found),
    history: [...account.history, ...guest.history].sort((a, b) => b.score - a.score || b.cards - a.cards).slice(0, 10),
    xp: account.xp + guest.xp,
    packs: { earned: account.packs.earned + guest.packs.earned + packs, opened: account.packs.opened + guest.packs.opened },
    ...(wanted && { wanted }),
    ...joinBattles(account.battles, guest.battles, true),
    items: union(account.items, guest.items),
    won: union(account.won, guest.won),
    ...wearing(account, guest),
    ...soundOf(guest),
  };
}

/**
 * Puts two copies of the same account together, from two devices. Collections and records only
 * grow, so those keep the best of both; the run, caught cards and such come from the newer copy.
 */
export function reconcile(here: Save, there: Save, thereIsNewer: boolean): Save {
  const [newer, older] = thereIsNewer ? [there, here] : [here, there];
  const most = here.answered >= there.answered ? here : there;
  const progress = (s: Save) => (s.daily ? s.daily.day! * 100 + s.daily.marks!.length + (s.daily.over ? 0.5 : 0) : 0);
  const daily = progress(older) > progress(newer) ? older.daily : newer.daily;
  const [a, b] = [here.dailyRecord, there.dailyRecord];
  const { wanted, packs } = joinWanted(here.wanted, there.wanted, false);
  const dates = new Set(newer.history.map((h) => h.date));
  return {
    ...newer,
    owner: here.owner,
    best: Math.max(here.best, there.best),
    regionBests: highest(here.regionBests, there.regionBests),
    setBests: highest(here.setBests, there.setBests),
    bestCards: Math.max(here.bestCards, there.bestCards),
    bestStreak: Math.max(here.bestStreak, there.bestStreak),
    answered: most.answered,
    correct: most.correct,
    found: mergeFound(newer.found, older.found),
    history: [...newer.history, ...older.history.filter((h) => !dates.has(h.date))].sort((x, y) => y.score - x.score || y.cards - x.cards).slice(0, 10),
    daily,
    inDaily: newer.inDaily && daily === newer.daily,
    dailyRecord: {
      ...(b.last > a.last || (b.last === a.last && b.streak > a.streak) ? b : a),
      bestStreak: Math.max(a.bestStreak, b.bestStreak),
    },
    xp: Math.max(here.xp, there.xp),
    packs: { earned: Math.max(here.packs.earned, there.packs.earned) + packs, opened: Math.max(here.packs.opened, there.packs.opened) },
    ...(wanted && { wanted }),
    ...joinBattles(newer.battles, older.battles, false),
    items: union(newer.items, older.items),
    won: union(newer.won, older.won),
    ...soundOf(here),
  };
}
