import { lazy, Suspense, useCallback, useEffect, useReducer, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { nextQuestion, warmUp } from './game/cards';
import { AVATARS, profileOf, reconcile, rememberedEmail } from './game/accounts';
import { BADGES, badgeFor, GUESSES, playing, RARE_BONUS, rareTier, reduce, STARTERS, timesFor, type Action, type Card, type Save, type Where } from './game/rules';
import { dayNumber } from './game/daily';
import { itemById, levelOf, packsBetween, packsLeft, type Item } from './game/rewards';
import { foundBySet, setById, setIdOf } from './game/sets';
import { play, setMusic, setSound, unlock } from './sound';
import type { Place } from './soundtrack';
import type { RegionName } from './soundtrack.config';
import { AccountMain, AccountSide, Avatar, BoardTabs, RanksMain, RanksSide, SeePlayer, useBoard, type BoardKind, type Draft, type Seen } from './ui/Account';
import { startingSave, useAccount } from './ui/useAccount';
import { Dex, type Light } from './ui/Dex';
import { HelpMain, HelpSide, type Topic } from './ui/Help';
import { useBack } from './ui/useBack';
import { EventMain, EventSide, EventWon, useEvents, type Win } from './ui/Events';
import type { Making, Tool } from './ui/Admin';
import { phaseOf, unclaimed, whenText } from './game/events';
import { Back, Calendar, Cards, Close, DexBook, Gift, Help, Person, SoundOff, SoundOn, Trophy } from './ui/icons';
import { BootScreen, BootStage, useBoot } from './ui/boot';
import { BadgeWon, Confetti, RegionWon } from './ui/celebrate';
import { useLayout } from './ui/layout';
import { Signs } from './ui/Signs';
import { ModesMain, ModesSide, type Mode } from './ui/Modes';
import { SetsMain, SetsSide } from './ui/Sets';
import { streakNow } from './ui/Daily';
import { PacksMain, PacksSide, usePackOpening } from './ui/Packs';
import { gotIn, stillWanted, weekOf } from './game/wanted';
import { duePrize, type RegionPrize } from './game/regions';
import { WantedFound, WantedMain, WantedSide } from './ui/Wanted';
import { PlayerCard } from './ui/PlayerCard';
import { BattleMain, BattleSide, foeOf, lacking, useBattle, useVisits, VisitsNews } from './ui/Battle';
import { Books, PokedexMain, PokedexSide, type Book } from './ui/Pokedex';
import { addFound, countFound, REGIONS, SPECIES } from './game/dex';
import { CardsMain, CardsSide, TrainerMain, TrainerSide } from './ui/Pages';
import { PlayMain, PlaySide, heatOf, isRecord, rarityName, type Thrown } from './ui/Play';
import { calm, CATCH_MS } from './ui/Catch';

const TrainerCard = lazy(() => import('./ui/TrainerCard'));
const Admin = lazy(() => import('./ui/Admin'));
const AdminMenu = lazy(() => import('./ui/Admin').then((m) => ({ default: m.AdminMenu })));

type Page = 'battle' | 'wanted' | 'events' | 'admin' | 'play' | 'modes' | 'dex' | 'cards' | 'trainer' | 'help' | 'account' | 'ranks' | 'packs';

const TINTS: Record<string, string> = {
  Fire: '#f0b08a', Water: '#93c6e8', Grass: '#a9d59a', Lightning: '#f2dd86', Psychic: '#cdb2e0', Fighting: '#d9b093',
  Darkness: '#9aa3b5', Metal: '#bcc8cf', Fairy: '#f0b9d0', Dragon: '#d8c37c', Colorless: '#d5d3c8',
};

const blankDraft = (): Draft => ({ name: '', avatar: AVATARS[0] });

/** The name of the set that naming this card finishes, if it does. Regions have their own prizes. */
function completes(save: Save, card: Card): string | null {
  const found = addFound(save.found, card);
  if (found === save.found) return null;
  const set = setById(setIdOf(card.id));
  if (set && foundBySet(found).get(set.id)!.size === set.cards) return set.name;
  return null;
}

const modeOf = (save: Save): Mode => (save.run?.set !== undefined ? 'sets' : save.run?.region !== undefined ? 'generation' : 'classic');

export default function App() {
  const [save, dispatch] = useReducer(reduce, null, startingSave);
  const [toast, setToast] = useState<string | null>(null);
  const user = useAccount(save, {
    say: setToast,
    switchTo: useCallback((next: Save) => dispatch({ type: 'switch', save: next }), []),
    merge: useCallback((other: Save, isNewer: boolean) => dispatch({ type: 'replace', with: (s) => (s.owner === other.owner ? reconcile(s, other, isNewer) : s) }), []),
  });
  const { account } = user;
  const [draft, setDraft] = useState<Draft>(() => account ?? blankDraft());
  const [board, setBoard] = useState<BoardKind>('best');
  /** Where signing in leads: back to a card to catch, or to the leaderboard. */
  const [after, setAfter] = useState<Page>('ranks');
  const [page, setPage] = useState<Page>('play');
  const [open, setOpen] = useState(false);
  /** The pages that led to this one, for the way back. */
  const [trail, setTrail] = useState<Page[]>([]);
  /** The event being made or changed, shown as a preview. */
  const [making, setMaking] = useState<Making | null>(null);
  /** The admin tool in use, or none while choosing one. */
  const [tool, setTool] = useState<Tool | null>(null);
  const [topic, setTopic] = useState<Topic>('play');
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(() => modeOf(save));
  /** The region being looked at or chosen to play, and the Pokémon open in the Pokédex. */
  const [region, setRegion] = useState(save.run?.region ?? 0);
  const [set, setSet] = useState(save.run?.set ?? 'base1');
  const [book, setBook] = useState<Book>('pokemon');
  /** The set opened in the Pokédex, and the card looked at in it. */
  const [openedSet, setOpenedSet] = useState<string | null>(null);
  const [setCard, setSetCard] = useState<string | null>(null);
  /** The player whose card is open. */
  const [player, setPlayer] = useState<Seen | null>(null);
  const see = useCallback((who: Seen) => { play('tap'); setPlayer(who); }, []);
  const [party, setParty] = useState(0);
  const [species, setSpecies] = useState<number | null>(null);
  /** Where the sound settings hang, while they are open. */
  const [soundAt, setSoundAt] = useState<{ top: number; right: number } | null>(null);
  const room = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [thrown, setThrown] = useState<Thrown | null>(null);
  const sideRef = useRef<HTMLDivElement>(null);
  const layout = useLayout(room);
  const boot = useBoot();

  /** `paused` is the run Continue goes back to; `run` is the one on the play page, which may be the Daily. */
  const paused = save.run;
  const canContinue = !!paused && !paused.over;
  const view = playing(save);
  const { run } = view;
  const active = !!run && !run.over;
  const day = dayNumber();
  const card = run?.question?.card;

  const { musicOff, effectsOff } = save;
  useEffect(() => setSound({ musicOff, effectsOff }), [musicOff, effectsOff]);
  const place: Place = !open || page !== 'play' ? 'menu' : run?.region !== undefined ? REGIONS[run.region].name as RegionName : 'play';
  useEffect(() => setMusic(place), [place]);
  useEffect(() => {
    // Kept for good: phones can switch sound off again after a call or a locked screen.
    window.addEventListener('pointerup', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerup', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const needsCard = open && page === 'play' && active && !run.question && !failed;
  useEffect(() => {
    if (!needsCard) return;
    let live = true;
    const wanted = stillWanted(save);
    nextQuestion(run, save.found, wanted).then(
      (question) => { if (live) { dispatch({ type: 'load', question }); void warmUp(run, save.found, wanted).catch(() => {}); } },
      () => { if (live) setFailed(true); },
    );
    return () => { live = false; };
    // Only a new card or another mode asks again; what has been found is read along the way.
  }, [needsCard, run?.region, run?.set, run?.day]);

  /** The Wanted card just found. Other news waits until its message is closed. */
  const [bounty, setBounty] = useState<string | null>(null);
  useEffect(() => {
    if (!toast || bounty) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast, bounty]);

  useEffect(() => {
    if (!soundAt) return;
    const away = (e: Event) => { if (!(e.target as Element).closest?.('[data-sound]')) setSoundAt(null); };
    const close = () => setSoundAt(null);
    window.addEventListener('pointerdown', away);
    window.addEventListener('resize', close);
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('resize', close); };
  }, [soundAt]);

  /** Set by hand with the grip on the hinge, until another page or card is opened. */
  const [grip, setGrip] = useState<boolean | null>(null);
  const opening = usePackOpening(save, (got) => dispatch({ type: 'open', got }));
  const battle = useBattle(save, (won, rival) => {
    dispatch({ type: 'battled', won, day, rival });
    if (rival && account) import('./game/online').then((net) => net.tellBattle(account.uid, rival, won)).catch((e) => console.warn(e));
  }, day);
  const { visits, seen } = useVisits(!boot.on && !open, account?.uid ?? null);
  const { level } = levelOf(save.xp);
  const wasLevel = useRef({ level, owner: save.owner });
  useEffect(() => {
    const { level: before, owner } = wasLevel.current;
    wasLevel.current = { level, owner: save.owner };
    // Only levels reached by playing here are news.
    if (level <= before || owner !== save.owner || !open || !['play', 'packs'].includes(page)) return;
    // Whatever the card itself had to say comes first.
    const timer = setTimeout(() => { setToast(`Level ${level}!${packsBetween(before, level) ? ' You earned a pack' : ''}`); play('level'); }, page === 'packs' ? 3000 : 1500);
    return () => clearTimeout(timer);
    // Only a change of level matters here.
  }, [level, save.owner]);

  const badge = badgeFor(save.bestCards)?.name;
  const [won, setWon] = useState<string | null>(null);
  const shown = useRef({ badge, owner: save.owner });
  useEffect(() => {
    // Only a badge won in play is news, not one that arrives with an account or from another device.
    if (badge && badge !== shown.current.badge && save.owner === shown.current.owner && save.run?.cards === save.bestCards) setWon(badge);
    shown.current = { badge, owner: save.owner };
    // Only a change of badge matters here.
  }, [badge, save.owner]);
  useEffect(() => {
    if (!won || bounty) return;
    // Let the "correct" sound finish first.
    const fanfare = setTimeout(() => play('badge'), 1100);
    const timer = setTimeout(() => setWon(null), 4200);
    return () => { clearTimeout(fanfare); clearTimeout(timer); };
  }, [won, bounty]);

  useEffect(() => {
    if (!party) return;
    const timer = setTimeout(() => setParty(0), 4500);
    return () => clearTimeout(timer);
  }, [party]);

  /** A region prize being celebrated. Prizes for what was found before there were any arrive the same way. */
  const [reached, setReached] = useState<RegionPrize | null>(null);
  const [sharing, setSharing] = useState(false);
  /** A locked prize being looked at. A Pokédex color is tried on for as long as that lasts. */
  const [peek, setPeek] = useState<Item | null>(null);
  useEffect(() => setPeek(null), [open, page]);
  const skin = itemById(open && page === 'packs' && peek?.kind === 'skin' ? peek.id : save.skin);
  const due = duePrize(save);
  const readyForPrize = !!due && !boot.on && !reached && !won && !bounty && (account?.uid ?? null) === save.owner;
  useEffect(() => {
    if (!readyForPrize) return;
    // Let the "correct" sound finish first.
    const timer = setTimeout(() => { dispatch({ type: 'region' }); setReached(due); setParty(Date.now()); }, 700);
    return () => clearTimeout(timer);
  }, [readyForPrize, due?.id]);
  useEffect(() => {
    if (!reached) return;
    const fanfare = setTimeout(() => play('badge'), 900);
    const timer = setTimeout(() => setReached(null), 4200);
    return () => { clearTimeout(fanfare); clearTimeout(timer); };
  }, [reached]);

  const wear = useCallback((avatar: string, note = 'Avatar changed') => {
    if (!account) return;
    user.wear(avatar);
    setDraft({ ...account, avatar });
    setToast(note);
    play('hint');
  }, [account]);

  const favor = (id: string) => {
    const team = save.team ?? [], on = !team.includes(id);
    if (on && team.length >= STARTERS) { setToast('Remove a starter first'); return play('tap'); }
    dispatch({ type: 'favor', id });
    if (on) setToast(team.length + 1 === STARTERS ? "All five! You're battle ready" : `Starter ${team.length + 1} of ${STARTERS} picked`);
    play(on ? 'hint' : 'tap');
  };

  const pickTeam = (ids: string[], note?: string) => { if (note) setToast(note); dispatch({ type: 'team', ids }); play('tap'); };

  /** Sends an action to the rules, with the matching sound. */
  const act = useCallback((action: Action) => {
    if (action.type === 'answer' && run?.question) {
      if (action.name === run.question.card.name) {
        const { card } = run.question;
        const streak = run.streak + 1, tier = rareTier(card.rarity), times = timesFor(streak);
        const stepUp = !run.day && times > timesFor(run.streak);
        play('right', streak, tier);
        if (stepUp) setTimeout(() => play('power'), 500);
        const done = completes(save, card), found = stillWanted(save).includes(card.id);
        if (found) setBounty(card.id);
        if (done) { setToast(`${done} complete!`); if (!found) setTimeout(() => play('badge'), 1100); }
        else if (stepUp) setToast(`${streak} in a row: ${times === 3 ? 'triple' : 'double'} points!`);
        else if (tier) setToast(`${rarityName(card.rarity)}!${run.day ? '' : ` +${RARE_BONUS[tier]}`}`);
        if (!found && (done || tier === 3)) setParty(Date.now());
      } else {
        if (run.wrong.length + 1 >= GUESSES && run.streak >= 5) { setToast(`Your streak of ${run.streak} is over`); setTimeout(() => play('streakLost'), 900); }
        play(!run.wrong.length ? 'miss' : run.lives > 1 || run.day ? 'lifeLost' : 'gameOver');
      }
    } else if (action.type === 'start') play('restart');
    else if (action.type === 'daily') play('restart');
    else if (action.type === 'hint') play('hint');
    // The ball makes its own sounds.
    else if (action.type === 'catch') { if (run?.question) setThrown({ id: run.question.card.id, at: Date.now() }); }
    else play('tap');
    if (action.type === 'catch' && (save.team ?? []).length < STARTERS) setTimeout(() => setToast('Caught! Pick your starters'), calm() ? 0 : CATCH_MS);
    dispatch(action);
    // An avatar from a caught card lasts as long as the card is kept.
    const gone = action.type === 'release' ? action.id : action.type === 'catch' ? action.release : undefined;
    const lost = gone && save.caught.find((c) => c.id === gone)?.image;
    if (lost && lost === account?.avatar && !AVATARS.includes(lost) && !save.items.some((id) => itemById(id)?.look === lost)) wear(AVATARS[0], 'Back to a starter avatar');
  }, [run, save, account, wear]);

  const welcome = (greeting: string) => {
    setPicked(null);
    setFailed(false);
    setPage(after);
    setTrail((t) => (t.at(-1) === after ? t.slice(0, -1) : t));
    setToast(greeting);
    play('hint');
  };
  const enter = async (signIn: () => ReturnType<typeof user.signIn>) => {
    play('tap');
    const who = await signIn();
    if (who === 'new') setDraft(blankDraft());
    else if (who) { setDraft(who); welcome(`Welcome back, ${who.name}`); }
  };
  // Opened from a sign-in email: finish signing in as soon as the game has started.
  const { link } = user;
  const linked = useRef(false);
  useEffect(() => {
    if (boot.on || !link || linked.current) return;
    linked.current = true;
    const email = rememberedEmail();
    // An old link, opened again.
    if (account && !email) { user.dropLink(); setToast("You're already signed in"); return; }
    openTo('account');
    if (email) void enter(() => user.finishLink(email));
    // Once per link.
  }, [boot.on, link]);
  const submitProfile = async () => {
    if (!account) { if (await user.create(draft.name, draft.avatar)) welcome(`Welcome, ${draft.name}`); }
    else if (await user.update(draft.name, draft.avatar)) setToast('Trainer card saved');
  };
  const goodbye = (note: string) => {
    setDraft(blankDraft());
    setPicked(null);
    setToast(note);
    play('tap');
  };
  const leave = async () => { if (await user.signOut()) goodbye('Signed out'); };
  const remove = async () => { if (await user.remove()) goodbye('Account deleted'); };
  /** Goes from one page to another, keeping the way back. A page already on it is returned to. */
  const go = (to: Page) => {
    if (to !== page) setTrail(trail.includes(to) ? trail.slice(0, trail.indexOf(to)) : [...trail, page]);
    setPage(to);
    play('tap');
  };
  const join = (then: Page) => { setAfter(then); setDraft(blankDraft()); user.clearProblem(); user.prepare(); go('account'); };

  const openTo = (to: Page) => {
    if (to === 'account') { setAfter('ranks'); setDraft(account ?? blankDraft()); user.clearProblem(); user.prepare(); }
    if (to === 'help') setTopic('play');
    if (to === 'battle') battle.leave();
    // Battling back or picking starters means the news was read.
    seen();
    if (to === 'packs') opening.clear();
    if (to === 'dex') { setSpecies(null); setSetCard(null); }
    setFailed(false);
    if (open) return go(to);
    setTrail([]);
    setPage(to);
    setOpen(true);
    play('open');
    sideRef.current?.removeAttribute('inert');
    sideRef.current?.focus({ preventScroll: true });
  };
  const showPacks = () => { opening.clear(); go('packs'); };
  const use = (item: Item) => {
    if (item.kind !== 'avatar') {
      dispatch({ type: 'equip', what: item.kind, id: item.id });
      play('hint');
      if (item.kind === 'frame') setToast(account ? `${item.name} frame is on` : 'Sign in to show it off');
    }
    else if (account) wear(item.look);
    else { setToast('Sign in to use avatars'); play('tap'); }
  };
  const begin = (where: Where) => { setFailed(false); act({ type: 'start', date: new Date().toISOString(), region: where.region, set: where.set }); setPage('play'); setTrail([]); };
  const beginDaily = () => { setFailed(false); act({ type: 'daily', day }); setPage('play'); setTrail([]); };
  const openMode = (to: Mode) => { setMode(to); openTo('modes'); };
  const shut = useCallback(() => {
    setOpen(false);
    play('close');
    menuRef.current?.removeAttribute('inert');
    menuRef.current?.querySelector('button')?.focus({ preventScroll: true });
  }, []);
  /** One step back: out of what is opened on this page first, then to the page before. */
  const inner = page === 'battle' ? ((battle.foe ? !battle.foe.player : battle.picking) && battle.leave) : page === 'dex' ? (book === 'pokemon' ? species && (() => setSpecies(null)) : setCard ? () => setSetCard(null) : openedSet && (() => setOpenedSet(null)))
    : page === 'packs' ? peek && (() => setPeek(null))
    : page === 'admin' && tool && !making && trail.at(-1) !== 'events' && (() => setTool(null));
  const canBack = open && (!!inner || trail.length > 0);
  const back = () => {
    play('tap');
    if (inner) return inner();
    setFailed(false);
    if (trail.at(-1) === 'packs') opening.clear();
    setPage(trail.at(-1)!);
    setTrail(trail.slice(0, -1));
  };
  useBack(open, shut);
  useBack(canBack, back, `${trail.length} ${page} ${species} ${openedSet} ${setCard} ${tool} ${battle.foe?.name} ${battle.picking} ${!!peek}`);
  useBack(!!soundAt, () => setSoundAt(null));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      // An enlarged card handles its own keys.
      if (document.querySelector('dialog[open]')) return;
      // Escape counts as Back too, so it is stopped here from closing a second thing.
      if (e.key === 'Escape' && soundAt) { e.preventDefault(); return setSoundAt(null); }
      if (!open) {
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (!step) return;
        const items = [...(menuRef.current?.querySelectorAll('button') ?? []), ...document.querySelectorAll<HTMLButtonElement>('.signs button')];
        const at = items.indexOf(document.activeElement as HTMLButtonElement);
        items.at((at + step) % items.length)?.focus();
        return e.preventDefault();
      }
      if (e.key === 'Escape') { e.preventDefault(); return canBack ? back() : shut(); }
      if (page !== 'play' || !run?.question || run.over) return;
      const name = run.question.choices[Number(e.key) - 1];
      if (name && !run.result && !run.wrong.includes(name)) act({ type: 'answer', name, date: new Date().toISOString() });
      else if (e.key === 'h' && !run.hint && !run.result && run.score >= 20) act({ type: 'hint' });
      else if (e.key === 's' && !run.result && !run.day && run.score >= 100) act({ type: 'skip' });
      else if (e.key === 'Enter' && run.result && !(e.target as Element).closest('button')) act({ type: 'next' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const light: Light = boot.on ? (['idle', 'wrong', 'hint', 'right'] as const)[boot.fed && (boot.fed % 3) + 1]
    : !open || page !== 'play' || !run ? 'idle'
    : !run.question ? 'busy' : run.result ?? (run.hint ? 'hint' : 'idle');
  const tint = open && page === 'play' && run?.result && card ? TINTS[card.types[0]] : undefined;
  const chosen = save.caught.find((c) => c.id === picked) ?? save.caught.at(-1) ?? null;

  const dailyScore = save.daily?.day === day && save.daily.marks!.length === 10 ? save.daily.score : 0;
  const myScore = board === 'daily' || board === 'week' ? dailyScore : board === 'battles' ? save.battles?.rank ?? 0 : save.best;
  const flushWeek = useCallback(async () => {
    await user.flush();
    // Counts Dailies from before there was a board for the week too.
    if (account) await import('./game/online').then((net) => net.postWeek(account.uid, day)).catch((e) => console.warn(e));
  }, [user.flush, account?.uid, day]);
  const ranks = useBoard(open && page === 'ranks', board === 'daily' ? day : board === 'week' ? `week:${weekOf(day)}` : board === 'battles' ? 'battles' : null, account?.uid ?? null, myScore, board === 'week' ? flushWeek : user.flush);

  const happening = useEvents(!boot.on, open && page === 'events', day, account?.uid ?? null);
  const { event } = happening;
  /** The prizes a winner is being told about. */
  const [win, setWin] = useState<Win | null>(null);
  useEffect(() => {
    if (!account || save.owner !== account.uid || win) return;
    const [next] = unclaimed(happening.events, account.uid, save.won);
    if (!next) return;
    dispatch({ type: 'won', event: next.event.id, items: next.items.map((i) => i.id) });
    setWin(next);
    play('badge');
  }, [happening.events, account, save.owner, save.won, win]);
  const eventOn = !!event && phaseOf(event, day) === 'on';
  const flushEvent = useCallback(async () => {
    await user.flush();
    // Counts Dailies from before the event was published too. The standings show either way.
    if (account && eventOn) await import('./game/online').then((net) => net.postStandings(account.uid)).catch((e) => console.warn(e));
  }, [user.flush, account?.uid, eventOn]);
  const standings = useBoard(open && page === 'events' && !!event, event?.id ?? '', account?.uid ?? null, dailyScore, flushEvent);

  const controls = (
    <>
      {!open && (
        <button className="chip" onClick={() => openTo('account')} aria-label={account ? `Account: ${account.name}` : 'Sign in'}>
          {account && <Avatar src={account.avatar} frame={save.frame} />}<span>{account?.name ?? 'Sign in'}</span>
        </button>
      )}
      {!open && <button className="knob" onClick={() => openTo('help')} aria-label="How to play"><Help /></button>}
      {canBack && <button className="knob" onClick={back} aria-label="Back"><Back /></button>}
      <button className="knob" data-sound aria-expanded={!!soundAt} aria-label="Sound settings"
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setSoundAt(soundAt ? null : { top: r.bottom + 6, right: Math.max(8, innerWidth - r.right - 40) }); }}>
        {musicOff && effectsOff ? <SoundOff /> : <SoundOn />}
      </button>
      {open && <button className="knob" onClick={shut} aria-label="Close the Pokédex"><Close /></button>}
    </>
  );

  const today = save.daily?.day === day ? save.daily : null;
  const inARow = streakNow(save, day);
  const dailyNote = today?.marks!.length === 10 ? `${today.score} pts` : today ? `${today.marks!.length} of 10` : inARow > 1 ? `${inARow} days` : `#${day}`;

  const packs = packsLeft(save);
  /** The smaller buttons on the cover: name, picture, where to, what there is to know. */
  const tiles: [string, ReactNode, () => void, ReactNode, string?][] = [
    ['Daily', <Calendar />, () => openMode('daily'), <small className="menu-note">{dailyNote}</small>],
    ['Pokédex', <DexBook />, () => openTo('dex'), <small>{countFound(save.found)} / {SPECIES.length}</small>],
    ['My cards', <Cards />, () => openTo('cards'), <small>{save.caught.length || 'None yet'}</small>],
    ['Prizes', <Gift />, () => openTo('packs'), packs > 0 ? <b aria-label={`${packs} to open`}>{packs}</b> : <small>{save.items.length} unlocked</small>],
    ['Leaders', <Trophy />, () => openTo('ranks'), <small>Top players</small>, 'Leaderboard'],
    ['Trainer', <Person />, () => openTo('trainer'), <small>Level {level}</small>, 'Trainer record'],
  ];

  const menu = (
    <>
      {boot.on ? <BootScreen fed={boot.fed} progress={boot.progress} /> : <nav className={`menu ${canContinue ? 'has-run' : ''}`}>
        <button className="menu-main" onClick={() => { if (!canContinue) return openTo('modes'); dispatch({ type: 'enter' }); openTo('play'); }}>
          <span>{canContinue ? 'Continue' : 'Play'}</span>
          <small>{canContinue ? `${paused.region !== undefined ? `${REGIONS[paused.region].name}: ` : paused.set ? 'Set: ' : ''}${paused.score} points, ${paused.lives} ${paused.lives === 1 ? 'life' : 'lives'}` : save.best ? `Best ${save.best}` : 'Name that card'}</small>
        </button>
        {canContinue && <button className="menu-new" onClick={() => openMode(mode === 'daily' ? modeOf(save) : mode)}><span>New run</span></button>}
        {event && <button className="menu-event" onClick={() => openTo('events')}><span>{phaseOf(event, day) === 'over' ? event.title : `Win: ${event.prizes[0]}`}</span><small>{whenText(event, day)}</small></button>}
        {tiles.map(([name, icon, to, note, label]) => <button key={name} className="menu-tile" onClick={to} aria-label={label}>{icon}<span>{name}</span>{note}</button>)}
      </nav>}
    </>
  );

  const revealing = opening.busy || !!opening.reveal;
  /** Height of the main screen while a list has most of the room, on pages that have one. */
  const strip = page === 'dex' ? (openedSet && book === 'sets' ? 84 : book === 'sets' ? 72 : 128)
    : page === 'packs' ? (revealing ? null : 100)
    : page === 'modes' ? (mode === 'sets' ? 76 : null)
    : page === 'account' ? (account || user.newcomer ? 92 : null)
    : page === 'battle' ? (((battle.match && !battle.match.played) || (battle.picking && !battle.foe)) && layout?.portrait ? 176 : null)
    : page === 'admin' ? 112 : page === 'ranks' ? 72 : page === 'cards' && save.caught.length > 5 ? 72
    : page === 'trainer' && save.history.length > 0 ? 104 : null;
  // Browsing gets the room; a card that was picked gets the screen.
  const browsing = page === 'dex' ? (book === 'sets' ? !setCard : !species) : page === 'packs' || page === 'modes' || page === 'trainer' || page === 'admin' || (page === 'battle' && !!layout?.portrait);
  useEffect(() => setGrip(null), [open, page, book, species, openedSet, setCard, mode, revealing]);

  // Leaderboards and events are side by side, so changing between them isn't a step.
  const tabs = <BoardTabs at={page === 'events' ? 'events' : board} go={(to) => { if (to !== 'events') setBoard(to); setPage(to === 'events' ? 'events' : 'ranks'); play('tap'); }} />;
  const main = {
    play: <PlayMain bounty={gotIn(save, weekOf(day))} thrown={thrown} run={run} failed={failed} retry={() => setFailed(false)} />,
    modes: <ModesMain {...{ mode, setMode }} />,
    wanted: <WantedMain save={save} day={day} />,
    battle: <BattleMain {...{ save, battle, pickTeam }} me={{ avatar: account?.avatar ?? null, frame: save.frame }} />,
    dex: (book === 'pokemon' && species) || (book === 'sets' && openedSet)
      ? book === 'sets' ? <SetsMain found={save.found} set={openedSet} cardId={setCard} /> : <PokedexMain {...{ found: save.found, region, chosen: species, setRegion }} />
      : (
        <Books {...{ found: save.found, book, setBook }}>
          {book === 'sets' ? <SetsMain found={save.found} set={null} cardId={null} /> : <PokedexMain {...{ found: save.found, region, chosen: null, setRegion }} />}
        </Books>
      ),
    cards: <CardsMain card={chosen} frame={save.frame} />,
    packs: <PacksMain {...{ save, opening, use, peek }} avatar={account?.avatar ?? null} />,
    trainer: <TrainerMain save={save} />,
    help: <HelpMain topic={topic} />,
    account: <AccountMain {...{ save, draft }} making={!!account || !!user.newcomer} uid={account?.uid} />,
    ranks: <RanksMain state={ranks.state} me={account?.uid ?? null} tabs={tabs} />,
    events: <EventMain event={event} photos={happening.photos} day={day} tabs={tabs} />,
    admin: <EventMain event={making?.event ?? event} photos={making ? making.photos : happening.photos} day={day} note={making ? 'Preview' : undefined} />,
  }[page];
  const side = {
    play: <PlaySide save={view} day={day} say={setToast} dispatch={act} restart={() => begin(run ?? {})} close={shut} join={() => join(run?.over && !run.day ? 'ranks' : 'play')} showRanks={(kind) => { setBoard(kind); go('ranks'); }} avatar={account?.avatar ?? null} wear={wear} openPacks={showPacks} />,
    modes: <ModesSide openPacks={showPacks} {...{ save, mode, region, setRegion, set, setSet, day, begin, beginDaily }} say={setToast} />,
    wanted: <WantedSide {...{ save, day }} openPacks={showPacks} classic={() => { setMode('classic'); go('modes'); }} sets={() => { setMode('sets'); go('modes'); }} />,
    battle: <BattleSide {...{ save, battle, day, pickTeam }} me={{ avatar: account?.avatar ?? null, frame: save.frame }} toRanks={() => { setBoard('best'); go('ranks'); }} toPlay={() => { setMode('classic'); go('modes'); }} done={() => { play('tap'); if (battle.foe?.player && trail.length) back(); else battle.leave(); }} />,
    dex: book === 'sets' ? <SetsSide {...{ found: save.found, set: openedSet, cardId: setCard }} choose={setSetCard} openSet={(id) => { setOpenedSet(id); setSetCard(null); }}
      hunt={() => { setSet(openedSet!); setMode('sets'); go('modes'); }} /> : <PokedexSide {...{ found: save.found, won: save.won, region, chosen: species, choose: setSpecies }} hunt={() => { setMode('generation'); go('modes'); }} />,
    cards: <CardsSide save={save} card={chosen} pick={setPicked} release={(id) => act({ type: 'release', id })} avatar={account?.avatar ?? null} wear={wear} favor={favor} />,
    packs: <PacksSide {...{ save, opening, use, peek, setPeek }} reset={(what) => { dispatch({ type: 'equip', what, id: undefined }); play('tap'); }} avatar={account?.avatar ?? null} dailyDone={today?.marks!.length === 10} day={day}
      ways={{ play: () => { setMode('classic'); go('modes'); }, daily: () => { setMode('daily'); go('modes'); }, wanted: () => go('wanted'), region: (i) => { setRegion(i); setBook('pokemon'); setSpecies(null); go('dex'); } }} />,
    trainer: <TrainerSide save={save} share={() => { play('tap'); setSharing(true); }} />,
    help: <HelpSide topic={topic} setTopic={(t) => { setTopic(t); play('tap'); }} />,
    account: <AccountSide {...{ save, account, draft, setDraft, leave, remove }} isNew={!!user.newcomer} busy={user.busy} problem={user.problem} clearProblem={user.clearProblem} signIn={() => enter(user.signIn)} link={link} sendLink={user.sendLink} finishLink={(email) => enter(() => user.finishLink(email))} dropLink={user.dropLink} submit={submitProfile} />,
    ranks: <RanksSide {...ranks} {...{ account, day }} frame={save.frame} score={myScore} kind={board} join={() => join('ranks')} playDaily={() => { setMode('daily'); go('modes'); }} findPlayer={() => { setBoard('best'); play('tap'); }} />,
    events: <EventSide {...{ event, day, account }} events={happening.events} failed={happening.failed} frame={save.frame} {...standings} played={dailyScore > 0 || today?.marks!.length === 10} join={() => join('events')}
      playDaily={() => { setMode('daily'); go('modes'); }} manage={happening.admin ? () => { setTool('events'); go('admin'); } : undefined} />,
    admin: <Suspense fallback={<div className="panel"><h2 role="status">One moment…</h2></div>}>{tool !== 'events' ? <AdminMenu open={(t) => { setTool(t); play('tap'); }} /> : <Admin {...{ day, making, setMaking }} say={setToast} preview={setWin} changed={happening.reload} back={back} />}</Suspense>,
  }[page];

  return (
    <SeePlayer value={see}>
    <main className={`room ${boot.on ? 'is-booting' : ''} ${happening.admin && canBack ? 'has-both' : ''}`} ref={room} style={tint ? { backgroundColor: tint } : undefined}>
      {layout && (
        <h1 className="title" data-beside={layout.short} data-hidden={open || boot.on} style={{ '--title-top': `${layout.title.top}px`, height: layout.title.height } as CSSProperties}>
          <img src="/logo.png" alt="PokéGuess" />
        </h1>
      )}
      {layout && boot.staged && <BootStage layout={layout} ready={boot.ready} leaving={!boot.on} onFed={boot.setFed} onDone={boot.finish} />}
      {layout && <Dex {...{ skin, heat: open && page === 'play' && active ? heatOf(run.streak) : 0, jolt: run?.result === 'wrong' ? 'hard' : run?.wrong.length && !run.result ? 'soft' : undefined, layout, open, strip, roomy: grip ?? browsing, setRoomy: (on: boolean) => { setGrip(on); play('tap'); }, booting: boot.on, light, controls, menu, main, side, menuRef, sideRef }} />}
      {layout && !boot.on && <Signs {...{ save, day }} at={layout.signs} away={open} toWanted={() => openTo('wanted')} toBattle={() => openTo('battle')} />}
      {/* Out of the way while playing, and where it isn't needed. An event being made is still there. */}
      {layout && happening.admin && !boot.on && !(open && (page === 'play' || page === 'admin')) && (
        <button className="admin-button" data-at={!layout.portrait ? 'corner' : open ? 'header' : 'home'} onClick={() => { setTool(making ? 'events' : null); openTo('admin'); }}
          style={{ '--from-middle': `${(2 * layout.height - layout.high + layout.hinge - layout.low) / 2}px`, '--home': `${layout.height / 2 - layout.shutShift}px` } as CSSProperties}>Admin</button>
      )}
      {boot.on && <p className="boot-skip">Tap to skip</p>}
      {soundAt && (
        <div className="sound-menu" data-sound style={soundAt} role="group" aria-label="Sound settings">
          {([['musicOff', 'Music'], ['effectsOff', 'Sound effects']] as const).map(([what, label]) => (
            <button key={what} role="switch" aria-checked={!save[what]} onClick={() => dispatch({ type: 'toggle', what })}><span>{label}</span><i /></button>
          ))}
        </div>
      )}
      {open && page === 'play' && isRecord(view) && <Confetti />}
      {party > 0 && <Confetti key={party} />}
      {open && page === 'battle' && battle.match?.won && battle.match.step >= 5 && <Confetti />}
      {win && <EventWon key={win.event.id} win={win} avatar={account?.avatar ?? null} done={() => setWin(null)} show={() => openTo('packs')} />}
      {visits.length > 0 && !open && !win && <VisitsNews visits={visits} short={(save.team ?? []).length < STARTERS} done={seen} toCards={() => { if (!save.caught.length) return openTo('cards'); openTo('battle'); battle.setPicking(true); }} />}
      {player && <PlayerCard key={player.id} who={player} own={player.id === account?.uid ? { ...account, ...profileOf(save) } : undefined} lacking={lacking(save)} done={() => setPlayer(null)} battle={(p) => { setPlayer(null); openTo('battle'); battle.start(foeOf(p)); }} />}
      {reached && <RegionWon key={reached.id} prize={reached} />}
      {sharing && <Suspense><TrainerCard {...{ save, account }} done={() => setSharing(false)} /></Suspense>}
      {bounty && <WantedFound key={bounty} id={bounty} {...{ save, day }} done={() => setBounty(null)} openPacks={showPacks} />}
      {won && !bounty && <BadgeWon badge={BADGES.find((b) => b.name === won)!} />}
      <div className="toast" role="status" data-on={!!toast} data-low={!!layout?.portrait && open}>{toast}</div>
    </main>
    </SeePlayer>
  );
}
