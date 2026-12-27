import { useCallback, useEffect, useRef, useState } from 'react';
import { cardIdOf, type Account, type Profile } from '../game/accounts';
import { advice, balanced, BATTLE_XP, battleXp, bestFor, CHALLENGES, fighterOf, fillUp, isWon, noBattles, ORDER, paidLeft, roleOf, rolesIn, planFor, playOut, ROUNDS, story, tally, BOTS, type Challenge, type Fighter, type Round } from '../game/battle';
import { cardsOf } from '../game/cards';
import type { Visit } from '../game/online';
import { packsBetween, levelOf } from '../game/rewards';
import { shuffle, STARTERS, type Save } from '../game/rules';
import { setById, setIdOf } from '../game/sets';
import { play } from '../sound';
import { Avatar, PlayerButton } from './Account';
import { Zoom } from './Zoom';

export interface Foe { name: string; about: string; avatar: string | null; frame?: string; luck: number; /** Card ids. */ cards: string[]; /** The player's id. Leaving goes back to where their card was opened. */ player?: string }
const faceOf = (id: string) => `https://images.pokemontcg.io/${id.replace('-', '/')}.png`;
/** A robot's face, so nobody takes a bot for a player. */
const BOT_FACE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#23454a"/><path d="M24 9v6" stroke="#a6ecd2" stroke-width="3"/><circle cx="24" cy="8" r="3" fill="#ffcb1f"/><rect x="10" y="15" width="28" height="22" rx="6" fill="#a6ecd2"/><circle cx="18" cy="25" r="3.500" fill="#17292e"/><circle cx="30" cy="25" r="3.500" fill="#17292e"/><path d="M18 32h12" stroke="#17292e" stroke-width="2.500"/></svg>')}`;
const FOES: Foe[] = BOTS.map((b) => ({ name: `${b.level} bot`, about: 'Practice bot', avatar: BOT_FACE, luck: b.luck, cards: b.cards }));
/** Another player's saved starters. The game picks which card goes where for them. */
export const foeOf = (p: Account & Profile): Foe => ({ name: p.name, about: p.level ? `Level ${p.level}` : 'Player', avatar: p.avatar, frame: p.frame, luck: 3, cards: (p.team ?? []).flatMap((url) => cardIdOf(url) ?? []), player: p.uid });

interface Match { mine: Fighter[]; theirs: Fighter[]; rounds: Challenge[]; /** For each round, which of the five goes; null while open. */ plan: (number | null)[]; at: number; played: Round[] | null; /** The round being shown; past the last one is the result. */ step: number; won: boolean; xp: number; level: string }

/** The player's own cards for a battle, borrowed ones filling the gaps. */
const startersOf = (save: Save) => (save.team ?? []).filter((id) => save.caught.some((c) => c.id === id));
/** How many starters are missing. Real players can only be battled with all five; bots lend the rest. */
export const lacking = (save: Save) => Math.max(0, STARTERS - startersOf(save).length);
const teamOf = (save: Save) => fillUp(startersOf(save));
async function load(ids: string[], save?: Save): Promise<Fighter[]> {
  const cards = await Promise.all(ids.map(async (id) => {
    const caught = save?.caught.find((c) => c.id === id);
    if (caught?.hp) return caught;
    return setById(setIdOf(id)) ? (await cardsOf(setIdOf(id))).find((c) => c.id === id) : undefined;
  }));
  return cards.filter((c) => !!c).map(fighterOf);
}
/** Five fighters, even when a card isn't kept with the game. */
async function five(ids: string[], save?: Save): Promise<Fighter[]> {
  const team = await load(ids, save);
  return team.length >= ROUNDS ? team.slice(0, ROUNDS) : load(fillUp(team.map((f) => f.id)), save);
}

export function useBattle(save: Save, finish: (won: boolean, rival?: string) => void, day: number) {
  const [foe, setFoe] = useState<Foe | null>(null);
  const [match, setMatch] = useState<Match | null>(null);
  const [failed, setFailed] = useState(false);
  /** Whether the team is being picked. */
  const [picking, setPicking] = useState(false);
  const asked = useRef(0);

  const start = useCallback((next: Foe) => {
    const mark = ++asked.current;
    if (next.player && lacking(save)) { setFoe(null); setMatch(null); return setPicking(true); }
    setFoe(next);
    setMatch(null);
    setFailed(false);
    const theirs = next.player ? next.cards : shuffle(next.cards).slice(0, ROUNDS);
    Promise.all([five(teamOf(save), save), five(theirs)]).then(([mine, others]) => {
      if (mark === asked.current) setMatch({ mine, theirs: others, rounds: ORDER, plan: Array(ROUNDS).fill(null), at: 0, played: null, step: 0, won: false, xp: 0, level: '' });
    }, () => { if (mark === asked.current) setFailed(true); });
  }, [save]);
  const leave = useCallback(() => { asked.current++; setPicking(false); setFoe(null); setMatch(null); setFailed(false); }, []);

  const change = (part: Partial<Match>) => setMatch((m) => m && { ...m, ...part });
  /** Chooses a round to fill. A card already there goes back to the hand. */
  const look = (at: number) => { play('tap'); if (match) change({ at, plan: match.plan.map((p, i) => (i === at ? null : p)) }); };
  /** Sends a card from the hand to the round being filled, and moves on to the next open one. Every card goes once. */
  const send = (card: number) => {
    if (!match || match.plan.includes(card) || match.plan[match.at] !== null) return;
    play('tap');
    const plan = match.plan.map((p, i) => (i === match.at ? card : p));
    change({ plan, at: [...plan.keys()].map((i) => (match.at + 1 + i) % ROUNDS).find((i) => plan[i] === null) ?? match.at });
  };
  const fill = () => { if (match) { play('hint'); change({ plan: planFor(match.mine, match.theirs, match.rounds) }); } };
  const fight = () => {
    if (!match || !foe || match.plan.includes(null)) return;
    const played = playOut(match.mine, match.theirs, match.rounds, match.plan as number[], planFor(match.theirs, match.mine, match.rounds, foe.luck));
    const won = isWon(played), xp = battleXp(save.battles, day, won);
    const before = levelOf(save.xp).level, now = levelOf(save.xp + xp).level;
    change({ played, won, xp, step: 0, level: now > before ? `Level ${now}!${packsBetween(before, now) ? ' You earned a pack' : ''}` : '' });
    // Counted from here on, so leaving a lost battle early doesn't undo it.
    finish(won, foe.player);
    sound(played[0]);
  };
  const sound = (r: Round) => play(r.result > 0 ? 'prize' : r.result < 0 ? 'miss' : 'tap', 0, 2);
  const next = (to: number) => {
    if (!match?.played) return;
    change({ step: to });
    if (to < ROUNDS) sound(match.played[to]);
    else play(match.won ? 'badge' : 'streakLost');
  };
  return { picking, setPicking, foe, match, failed, start, leave, look, send, fill, fight, next };
}
type Playing = ReturnType<typeof useBattle>;

const Five = ({ team, at }: { team: Fighter[]; at: Challenge }) => (
  <ul className="five">{team.map((f) => <li key={f.id}><figure className="slot"><img src={f.image} alt="" /><Zoom card={f} /></figure><b>{CHALLENGES[at].value(f)}</b></li>)}</ul>
);
const Wait = ({ failed, retry }: { failed: boolean; retry: () => void }) => (
  <div className="screen screen-wait" role="status">{failed ? <><p>The cards can't be reached right now.</p><button className="key key-white" onClick={retry}>Try again</button></> : <><i className="ball" /><p>Getting the cards…</p></>}</div>
);

interface MainProps { save: Save; battle: Playing; me: { avatar: string | null; frame?: string }; pickTeam: (ids: string[], note?: string) => void }

/** Left page: your team, then their five, then each round. */
export function BattleMain({ save, battle: { foe, match, failed, start, picking, setPicking }, me, pickTeam }: MainProps) {
  if (!foe && picking) {
    const team = (save.team ?? []).flatMap((id) => save.caught.find((c) => c.id === id) ?? []).map(fighterOf);
    return (
      <div className="screen battle-home battle-picking">
        <h2>Your team</h2>
        <ul className="five">{rolesIn(team).map((f, i) => { const what = CHALLENGES[ORDER[i]]; return <li key={ORDER[i]}>{f ? <button onClick={() => pickTeam(team.filter((x) => x !== f).map((x) => x.id))} aria-label={`${what.name}: ${f.name}, ${what.value(f)}. Tap to take it out`}><figure className="slot"><img src={f.image} alt="" /><em>×</em></figure><b>{what.name}</b></button> : <><figure className="slot battle-empty">?</figure><b>{what.name}</b></>}</li>; })}</ul>
      </div>
    );
  }
  if (!foe) {
    const own = startersOf(save), record = save.battles ?? noBattles;
    return (
      <div className="screen battle-home">
        <h2>Your team {!picking && save.caught.length > 0 && <button className="battle-change" onClick={() => { play('tap'); setPicking(true); }}>{own.length ? 'Change' : 'Pick'}</button>}</h2>
        <ul className="five">{Array.from({ length: STARTERS }, (_, i) => own[i] ? <li key={own[i]}><figure className="slot"><img src={save.caught.find((c) => c.id === own[i])!.image} alt="" /></figure><b>Starter</b></li> : <li key={i}><figure className="slot battle-empty">{i + 1}</figure><b>Empty</b></li>)}</ul>
        <dl className="player-facts">{([['Won', record.won], ['Lost', record.lost], ['Best streak', record.best]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </div>
    );
  }
  if (!match) return <Wait failed={failed} retry={() => start(foe)} />;
  if (!match.played) {
    const at = match.rounds[match.at];
    return (
      <div className="screen battle-foe">
        <div className="battle-who"><Avatar src={foe.avatar} frame={foe.frame} /><div><h2>{foe.name}</h2><p>{foe.player ? 'Their order is a secret.' : 'A computer player to practice with.'}</p></div></div>
        <Five team={match.theirs} at={at} />
      </div>
    );
  }
  if (match.step >= ROUNDS) {
    const { mine, theirs } = tally(match.played);
    return (
      <div className="screen battle-end" data-won={match.won}>
        <h2 role="status">{match.won ? 'You win!' : `${foe.name} wins`}</h2>
        <Score {...{ mine, theirs, foe, me }} />
        {mine === theirs && <p>A tie! The coin flip goes to {match.won ? 'you' : foe.name}.</p>}
        <p><strong>{match.xp ? `+${match.xp} XP` : 'No XP left today'}</strong>{match.won && (save.battles?.streak ?? 0) > 1 && ` · ${save.battles!.streak} wins in a row`}</p>
        {match.level && <p><strong>{match.level}</strong></p>}
      </div>
    );
  }
  const r = match.played[match.step], info = CHALLENGES[r.challenge];
  return (
    <div className="screen battle-round" key={match.step}>
      <h2>{info.title} <small>{match.step + 1} of {ROUNDS}</small></h2>
      <div className="duel">
        {([[r.mine, 1], [r.theirs, -1]] as const).map(([f, side]) => <div key={side} data-up={r.result === side} data-down={r.result === -side}><img src={f.image} alt={f.name} /><b>{info.value(f)}</b><small>{f.name}</small></div>)}
        <i>VS</i>
      </div>
    </div>
  );
}

const Score = ({ mine, theirs, foe, me }: { mine: number; theirs: number; foe: Foe; me: MainProps['me'] }) => (
  <div className="battle-score"><div><Avatar src={me.avatar ?? faceOf('base1-58')} frame={me.avatar ? me.frame : undefined} />You</div><b aria-label={`${mine} to ${theirs}`}>{mine} : {theirs}</b><div><Avatar src={foe.avatar} frame={foe.frame} /><span>{foe.name}</span></div></div>
);

interface SideProps extends MainProps { day: number; toRanks: () => void; toPlay: () => void; done: () => void }

/** Right page: whom to battle, the plan with its hints, and how it went. */
export function BattleSide({ save, battle, me, day, pickTeam, toRanks, toPlay, done }: SideProps) {
  const { foe, match } = battle;
  if (!foe && battle.picking) return <TeamSide save={save} change={pickTeam} done={() => { if (lacking(save)) pickTeam(save.team ?? [], `${lacking(save)} more to go`); else play('hint'); battle.setPicking(false); }} />;
  if (!foe) {
    const missing = lacking(save), toCatch = STARTERS - save.caught.length, left = paidLeft(save.battles, day);
    return (
      <div className="panel battle-pick">
        <h2>Battle</h2>
        <div className="scroll" tabIndex={0}>
          {!missing && <p>{left ? `Win the most of five rounds. ${BATTLE_XP.won} XP, ${left} left today.` : "You've earned all of today's battle XP. Battle on for your record!"}</p>}
          {missing > 0 && <p className="battle-tip"><strong>You need 5 starters to battle real players.</strong> You have {STARTERS - missing}. {save.owner ? 'Bots lend you the rest.' : 'Sign in to catch cards.'}</p>}
          <h3>Practice with a bot</h3>
          <ul>{FOES.map((f, i) => <li key={f.name}><button onClick={() => { play('tap'); battle.start(f); }} aria-label={`Practice against the ${f.name}`}><Avatar src={f.avatar} /><span>{BOTS[i].level}</span></button></li>)}</ul>
        </div>
        <div className="actions">{!missing ? <button className="key key-yellow" onClick={toRanks}>Battle a real player</button>
          : toCatch > 0 ? <button className="key key-yellow" onClick={toPlay}>Catch {toCatch} more {toCatch === 1 ? 'card' : 'cards'}</button>
            : <button className="key key-yellow" onClick={() => { play('tap'); battle.setPicking(true); }}>Pick {missing} more {missing === 1 ? 'starter' : 'starters'}</button>}</div>
      </div>
    );
  }
  if (!match) return <div className="panel"><h2>{foe.name}</h2></div>;
  if (match.played) {
    const over = match.step >= ROUNDS, shown = match.played.slice(0, match.step + 1), { mine, theirs } = tally(shown);
    if (over) return (
      <div className="panel">
        <ul className="battle-list scroll" tabIndex={0}>{match.played.map((r) => <li key={r.challenge} data-result={r.result}><b>{CHALLENGES[r.challenge].name}</b><span>{CHALLENGES[r.challenge].value(r.mine)} vs {CHALLENGES[r.challenge].value(r.theirs)}</span><i>{r.result > 0 ? 'Won' : r.result ? 'Lost' : 'Tie'}</i></li>)}</ul>
        <div className="actions"><button className="key key-white" onClick={done}>Done</button><button className="key key-yellow" onClick={() => { play('tap'); battle.start(foe); }}>Battle again</button></div>
      </div>
    );
    return (
      <div className="panel battle-watch">
        <Score {...{ mine, theirs, foe, me }} />
        <ol className="battle-tabs">{match.rounds.map((c, i) => <li key={c} data-now={i === match.step} data-result={shown[i]?.result}>{CHALLENGES[c].name}</li>)}</ol>
        <p role="status"><strong>{shown.at(-1)!.result > 0 ? 'You win this round! ' : shown.at(-1)!.result ? 'They win this round. ' : ''}</strong>{story(shown.at(-1)!)}</p>
        <div className="actions">
          {match.step < ROUNDS - 1 && <button className="key key-white" onClick={() => battle.next(ROUNDS)}>Skip to the end</button>}
          <button className="key key-yellow" onClick={() => battle.next(match.step + 1)}>{match.step < ROUNDS - 1 ? 'Next round' : 'See who won'}</button>
        </div>
      </div>
    );
  }
  const at = match.rounds[match.at], info = CHALLENGES[at], open = match.plan.filter((p) => p === null).length;
  const best = bestFor(match.mine.filter((_, i) => !match.plan.includes(i)), match.theirs, at);
  return (
    <div className="panel battle-plan">
      <ol className="battle-slots" aria-label="Rounds">
        {match.rounds.map((c, i) => {
          const card = match.plan[i], f = card === null ? null : match.mine[card];
          return <li key={c}><button data-now={!!open && i === match.at} onClick={() => battle.look(i)} aria-label={`Round ${i + 1}, ${CHALLENGES[c].name}: ${f ? `${f.name}. Tap to take it back` : 'empty'}`}><span>{CHALLENGES[c].name}</span>{f ? <img src={f.image} alt="" /> : <i>{i + 1}</i>}</button></li>;
        })}
      </ol>
      <div className="battle-how" aria-live="polite">
        {open ? <><h2>{match.at + 1}. {info.title} <small>Tap a card</small></h2><p>{best && <i>★</i>}{advice(best, match.theirs, at)}</p></>
          : <><h2>Ready!</h2><p>Changed your mind? Tap a card above to take it back.</p></>}
      </div>
      {open > 0 && (
        <ul className="five battle-hand" aria-label="Your cards">
          {match.mine.map((f, i) => match.plan.includes(i) ? <li key={f.id} className="battle-gone" /> : (
            <li key={f.id}><button onClick={() => battle.send(i)} data-best={f === best} aria-label={`Send ${f.name}, ${info.value(f)}${f === best ? ', best pick' : ''}`}>
              <figure className="slot"><img src={f.image} alt="" />{f === best && <span className="slot-star">★</span>}</figure><b>{info.value(f)}</b>
            </button></li>
          ))}
        </ul>
      )}
      <div className="actions"><button className="key key-white" onClick={battle.fill}>Pick for me</button><button className="key key-yellow" disabled={open > 0} onClick={battle.fight}>{open ? `${open} to go` : 'Battle!'}</button></div>
    </div>
  );
}

/** Puts the five starters together with one tap a card. */
function TeamSide({ save, change, done }: { save: Save; change: (ids: string[], note?: string) => void; done: () => void }) {
  const team = save.team ?? [], full = team.length >= STARTERS;
  const own = save.caught.filter((c) => team.includes(c.id)).map(fighterOf);
  /** The round a card has in the team, or would get if it were added. */
  const roundFor = (f: Fighter, on: boolean) => (full && !on ? roleOf(f) : ORDER[rolesIn(on ? own : [...own, f]).findIndex((p) => p?.id === f.id)]);
  return (
    <div className="panel battle-team">
      <h2>Your cards <small>{team.length} of {STARTERS} picked</small></h2>
      <p>{full ? 'Ready! You still choose which card goes to which round in every battle.' : `Pick ${STARTERS - team.length} more to battle real players. Under each card is the round it's for.`}</p>
      <ul className="five scroll" tabIndex={0}>
        {save.caught.map((c) => {
          const on = team.includes(c.id), f = fighterOf(c), what = CHALLENGES[roundFor(f, on)];
          return <li key={c.id}><button aria-pressed={on} onClick={() => (on ? change(team.filter((id) => id !== c.id)) : full ? change(team, 'Take one out first') : change([...team, c.id]))} aria-label={`${c.name}, good for ${what.name}, ${what.value(f)}`}>
            <figure className="slot"><img src={c.image} alt="" loading="lazy" />{on && <em>✓</em>}</figure><b>{what.name}</b><small>{what.value(f)}</small>
          </button></li>;
        })}
      </ul>
      <div className="actions"><button className="key key-white" onClick={() => change(balanced(save.caught.map(fighterOf)).map((f) => f.id))}>Pick for me</button><button className="key key-yellow" onClick={done}>Done</button></div>
    </div>
  );
}

/** Looks for battles against this player's team when they start or come back to the menu, but not all the time. */
const LOOK_AGAIN = 3 * 60_000;
export function useVisits(ready: boolean, uid: string | null) {
  const [state, setState] = useState<{ uid: string; visits: Visit[] } | null>(null);
  const looked = useRef({ uid: '', at: 0 });
  useEffect(() => {
    if (!ready || !uid || (looked.current.uid === uid && Date.now() - looked.current.at < LOOK_AGAIN)) return;
    looked.current = { uid, at: Date.now() };
    let live = true;
    import('../game/online').then((net) => net.fetchVisits(uid)).then((visits) => { if (live && visits.length) setState({ uid, visits }); }, (e) => console.warn(e));
    return () => { live = false; };
  }, [ready, uid]);
  const told = useRef<unknown>(null);
  const seen = () => {
    const ids = told.current === state ? undefined : state?.visits.map((v) => v.id);
    told.current = state;
    setState(null);
    // If this fails they are told once more next time.
    if (ids) import('../game/online').then((net) => net.forgetVisits(ids)).catch((e) => console.warn(e));
  };
  return { visits: state && state.uid === uid ? state.visits : [], seen };
}

/** Tells a player who battled their team while they were away. */
export function VisitsNews({ visits, short, done, toCards }: { visits: Visit[]; /** Fewer than five starters. */ short: boolean; done: () => void; toCards: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current!.open) ref.current!.showModal(); }, []);
  const held = visits.filter((v) => !v.won).length, one = visits.length === 1;
  return (
    <dialog className="event-won visits" ref={ref} aria-labelledby="visits" onClose={(e) => { if (e.target === ref.current) done(); }}>
      <div className="event-won-card">
        <h2 id="visits">{one ? (held ? 'Your team won!' : 'Your team lost') : 'Your team was battled!'}</h2>
        <p>{one ? `${visits[0].name} battled your team while you were away.` : `${visits.length} battles while you were away. Your team won ${held === visits.length ? 'all of them' : held || 'none'}.`}</p>
        <ol>{visits.map((v) => <li key={v.id}><PlayerButton who={{ id: v.from, name: v.name, avatar: v.avatar }}><Avatar src={v.avatar} /><span>{v.name}<small>{v.won ? 'Beat your team' : 'Lost to your team'}</small></span><b>Battle back</b></PlayerButton></li>)}</ol>
        <div className="actions">
          <button className="key key-white" onClick={() => ref.current!.close()}>Close</button>
          <button className="key key-yellow" onClick={() => { ref.current!.close(); toCards(); }}>{short ? 'Pick starters' : 'My starters'}</button>
        </div>
      </div>
    </dialog>
  );
}
