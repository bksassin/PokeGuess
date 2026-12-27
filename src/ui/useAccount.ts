import { useCallback, useEffect, useRef, useState } from 'react';
import {
  adoptPretendAccount, emptyGuest, forgetSave, loadSave, mergeSaves, profileOf, read, reconcile, rememberAccount, rememberedAccount, rememberEmail, storeSave,
  switchedElsewhere, write, type Account,
} from '../game/accounts';
import { emptySave, type Save } from '../game/rules';

const online = () => import('../game/online');

/** What this device knows about the copy online: the last one seen, and what others were already shown. */
interface Synced { seen: string | null; best: number; cards: number; daily: number; shown: string }
const nothing: Synced = { seen: null, best: -1, cards: -1, daily: 0, shown: '' };

/** What others see besides the scores, to notice a change. How many Pokémon were found goes along with the next one. */
const shownOf = (save: Save) => { const { frame, skin, team, level, fights, rank } = profileOf(save); return JSON.stringify([frame, skin, team, level, fights, rank]); };
const syncKey = (uid: string) => `pokeguess.sync.v1.${uid}`;

/** Wait this long after a change before storing it online, so a run isn't a write per card. */
const SETTLE = 20_000;

/** Called once before the first render. */
export function startingSave() {
  adoptPretendAccount();
  return loadSave(rememberedAccount()?.uid ?? null);
}

/** Opened from a sign-in email. */
const fromLink = () => {
  const q = new URLSearchParams(location.search);
  return q.get('mode') === 'signIn' && q.has('oobCode');
};

function explain(error: unknown): string | null {
  const code = String((error as { code?: string }).code ?? (error as Error).message);
  if (/popup-closed|cancelled-popup|user-cancelled/.test(code)) return null;
  if (/popup-blocked/.test(code)) return 'Your browser blocked the Google window. Allow pop-ups for this site and try again.';
  if (/not-supported|web-storage/.test(code)) return "Google sign-in doesn't work in this browser. Open the game in Safari or Chrome.";
  if (/invalid-action-code|expired-action-code/.test(code)) return 'That link was already used or is too old. Send yourself a new one.';
  if (/invalid-email|missing-email/.test(code)) return "That isn't the address the link was sent to. Check it and try again.";
  if (/quota-exceeded|too-many-requests/.test(code)) return 'Too many emails right now. Use Google, or try again later.';
  if (/different-credential|email-already/.test(code)) return 'That email already has an account. Use Continue with email.';
  if (/confirm-link/.test(code)) return 'To be sure it is you, open the link we just emailed you. Then come back here and delete within a few minutes.';
  if (/other-account/.test(code)) return 'That was a different Google account, so nothing was deleted.';
  if (/network|unavailable|Failed to fetch|import/.test(code)) return "Can't reach the internet right now. Try again in a moment.";
  return "That didn't work. Try again in a moment.";
}

type Switch = (save: Save) => void;
type Merge = (other: Save, isNewer: boolean) => void;

export function useAccount(save: Save, { switchTo, merge, say }: { switchTo: Switch; merge: Merge; say: (text: string) => void }) {
  const [account, setAccount] = useState<Account | null>(rememberedAccount);
  /** Signed in with Google, but without a trainer name yet. */
  const [newcomer, setNewcomer] = useState<string | null>(null);
  /** The page was opened from a sign-in email that hasn't been used yet. */
  const [link, setLink] = useState(fromLink);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const latest = useRef({ save, account });
  latest.current = { save, account };
  const changed = useRef(save.changed ?? 0);
  /** When a save put together from two devices was last changed by the player. */
  const joined = useRef<number | null>(null);
  const stored = useRef<Save>(save);
  const timer = useRef(0);
  const syncing = useRef<Promise<void> | null>(null);
  /** Something changed since the last time it was stored online. */
  const dirty = useRef(false);
  const again = useRef(false);
  /** An avatar on its way to the others. */
  const telling = useRef<Promise<void>>(Promise.resolve());
  const started = useRef<Promise<void>>(Promise.resolve());

  const remember = (to: Account | null) => { rememberAccount(to); setAccount(to); latest.current.account = to; };
  /** Shows a save as it is, without counting it as a change made here. */
  const show = useCallback((next: Save) => {
    stored.current = next;
    changed.current = next.changed ?? 0;
    storeSave(next);
    switchTo(next);
  }, [switchTo]);

  /** Fetches what other devices stored, then stores what is new here. */
  const sync = useCallback(async (): Promise<void> => {
    // What changed since the running one began goes in a second round.
    if (syncing.current) { again.current = true; return syncing.current; }
    const work = async () => {
      const who = latest.current.account;
      if (!who) return;
      const net = await online();
      if ((await net.signedIn()) !== who.uid) return;
      const meta = { ...nothing, ...read<Partial<Synced>>(syncKey(who.uid), {}) };
      const mine = () => latest.current.save.owner === who.uid;
      for (let attempt = 0; attempt < 3 && mine(); attempt++) {
        dirty.current = false;
        const sending = { ...latest.current.save, changed: changed.current };
        const answer = await net.pushSave(sending, meta.seen);
        if (!mine()) return;
        if ('stamp' in answer) { meta.seen = answer.stamp; break; }
        meta.seen = answer.other.stamp;
        const theirs = answer.other.save.changed ?? 0;
        // Putting copies together isn't a change by the player, so it must not win from one made elsewhere.
        joined.current = Math.max(theirs, changed.current);
        merge(answer.other.save, theirs > changed.current);
        // Let the merged save reach the screen before it is sent.
        await new Promise((r) => setTimeout(r, 50));
        joined.current = null;
      }
      write(syncKey(who.uid), meta);
      const now = latest.current.save;
      if (!mine()) return;
      if (now.best > meta.best || now.bestCards > meta.cards || shownOf(now) !== meta.shown) {
        await net.publish(latest.current.account!, now);
        Object.assign(meta, { best: now.best, cards: now.bestCards, shown: shownOf(now) });
      }
      if (now.daily?.marks?.length === 10 && now.daily.day! > meta.daily && await net.postDaily(who.uid, now)) {
        await net.postStandings(who.uid);
        await net.postWeek(who.uid, now.daily.day!);
        meta.daily = now.daily.day!;
      }
      write(syncKey(who.uid), meta);
    };
    syncing.current = work()
      // Offline or refused: everything is still on this device, and the next change tries again.
      .catch((e) => { dirty.current = true; console.warn('Not saved online yet:', e); })
      .finally(() => {
        syncing.current = null;
        if (again.current) { again.current = false; return sync(); }
      });
    return syncing.current;
  }, [merge]);

  const over = !!save.run?.over, dailyDone = save.daily?.marks?.length === 10;
  useEffect(() => {
    if (save === stored.current) return;
    stored.current = save;
    changed.current = joined.current ?? Date.now();
    joined.current = null;
    storeSave({ ...save, changed: changed.current });
    if (!save.owner) return;
    dirty.current = true;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(sync, SETTLE);
  }, [save, sync]);
  // Finished runs and Dailies go out at once, so scores show up right away.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (save.owner && (over || dailyDone)) void sync();
  }, [over, dailyDone, save.owner, sync]);

  useEffect(() => {
    const who = latest.current.account;
    if (who) {
      started.current = (async () => {
        try {
          const net = await online();
          if ((await net.signedIn()) !== who.uid) {
            // Signed out elsewhere, or the browser forgot. The progress stays on this device for next time.
            remember(null);
            show(loadSave(null));
            say('Please sign in again');
            return;
          }
          const fresh = await net.fetchAccount(who.uid);
          if (!fresh) {
            // Deleted from another device.
            await net.signOut();
            remember(null);
            show(loadSave(null));
            return;
          }
          remember(fresh);
          await sync();
        } catch {
          // Offline: play on with what is here.
        }
      })();
    }
    let hiddenAt = 0;
    const onVisible = () => {
      if (document.hidden) { hiddenAt = Date.now(); if (dirty.current) void sync(); }
      else if (Date.now() - hiddenAt > 60_000) void sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    // Signing in or out in another tab, which is where emailed links open, counts here too.
    const onStorage = (e: StorageEvent) => { if (switchedElsewhere(e.key, latest.current.account?.uid ?? null)) location.reload(); };
    window.addEventListener('storage', onStorage);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('storage', onStorage);
    };
    // Once, at the start.
  }, []);

  /** Brings a guest's progress, this device's and the online copy together for an account. */
  const enter = async (who: Account) => {
    const net = await online();
    const copy = await net.fetchSave(who.uid);
    const here = loadSave(who.uid);
    const guest = latest.current.save;
    let mine = copy ? reconcile(here, copy.save, (copy.save.changed ?? 0) > (here.changed ?? 0)) : here;
    if (!guest.owner) {
      mine = mergeSaves(mine, guest);
      storeSave(emptyGuest(guest));
    }
    write(syncKey(who.uid), { ...nothing, seen: copy?.stamp ?? null });
    remember(who);
    show({ ...mine, owner: who.uid, changed: Date.now() });
    setNewcomer(null);
    dirty.current = true;
    // After the switch is on screen.
    setTimeout(sync, 100);
  };

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      return true;
    } catch (e) {
      if (String((e as Error).message) === 'taken') setProblem('That name is taken. Try another.');
      else { console.warn(e); setProblem(explain(e)); }
      return false;
    } finally {
      setBusy(false);
    }
  };

  type Arrival = 'new' | Account | null;
  /** Goes on as whoever just signed in: 'new' when a trainer name is still to be chosen. */
  const arrive = async (signIn: () => Promise<string>): Promise<Arrival> => {
    let result: Arrival = null;
    await attempt(async () => {
      const net = await online();
      const uid = await signIn();
      const known = await net.fetchAccount(uid);
      if (known) await enter(known);
      else {
        if (latest.current.account) { remember(null); show(loadSave(null)); }
        setNewcomer(uid);
      }
      result = known ?? 'new';
    });
    return result;
  };
  const dropLink = () => {
    history.replaceState(null, '', '/');
    rememberEmail(null);
    setLink(false);
  };

  return {
    account, newcomer, busy, problem, link,
    /** Waits until everything new is online, so a leaderboard read next is up to date. */
    flush: useCallback(async () => {
      await telling.current;
      await (dirty.current ? sync() : syncing.current);
    }, [sync]),
    clearProblem: () => setProblem(null),
    /** Fetches Firebase ahead of a tap on Sign in, as the window must open at once. */
    prepare: () => void online().catch(() => {}),
    signIn: () => arrive(async () => (await online()).signInWithGoogle()),
    sendLink: (email: string) => attempt(async () => (await online()).sendLink(email)),
    /** Uses the link this page was opened with. */
    finishLink: (email: string) => arrive(async () => {
      const net = await online();
      await started.current;
      // Whoever was signed in here gets everything stored before someone else takes over.
      if (latest.current.account && dirty.current) await sync();
      try {
        const uid = await net.signInWithLink(email, location.href);
        dropLink();
        return uid;
      } catch (e) {
        // Only a mistyped address or a bad connection is worth another try with the same link.
        if (/action-code/.test(String((e as { code?: string }).code))) dropLink();
        throw e;
      }
    }),
    dropLink,
    create: (name: string, avatar: string) => attempt(async () => {
      const who = { uid: newcomer!, name, avatar };
      await (await online()).publish(who, emptySave);
      await enter(who);
    }),
    update: (name: string, avatar: string) => attempt(async () => {
      const who = { uid: account!.uid, name, avatar };
      await (await online()).publish(who, latest.current.save);
      remember(who);
    }),
    /** Changes the avatar at once and tells the others in the background. */
    wear: (avatar: string) => {
      if (!account) return;
      const who = { ...account, avatar };
      remember(who);
      // One after the other, so the last one chosen is the one that stays.
      telling.current = telling.current.then(online).then((net) => net.publish(who, latest.current.save)).catch(() => {
        // The next sync publishes again.
        write(syncKey(who.uid), { ...nothing, ...read<Partial<Synced>>(syncKey(who.uid), {}), best: -1 });
        dirty.current = true;
        say("Your avatar isn't saved online yet");
      });
    },
    signOut: () => attempt(async () => {
      if (account) {
        await sync();
        remember(null);
        show(loadSave(null));
      }
      setNewcomer(null);
      await (await online()).signOut();
    }),
    remove: () => attempt(async () => {
      const uid = account!.uid;
      await (await online()).deleteAccount(uid);
      clearTimeout(timer.current);
      forgetSave(uid);
      write(syncKey(uid), null);
      remember(null);
      show(loadSave(null));
    }),
  };
}
