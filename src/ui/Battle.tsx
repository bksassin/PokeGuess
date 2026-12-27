import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { cardIdOf, type Account, type Profile } from '../game/accounts';
import { advice, BATTLE_XP, battleXp, beatsHowMany, bestFor, CHALLENGES, fighterOf, fillUp, isWon, noBattles, paidLeft, pickChallenges, planFor, playOut, ROUNDS, story, tally, TRAINERS, type Challenge, type Fighter, type Round } from '../game/battle';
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
const FOES: Foe[] = TRAINERS.map((t) => ({ name: t.name, about: t.about, avatar: faceOf(t.cards[0]), luck: t.luck, cards: t.cards }));
/** Another player's saved starters. The game picks which card goes where for them. */
export const foeOf = (p: Account & Profile): Foe => ({ name: p.name, about: p.level ? `Level ${p.level}` : 'Player', avatar: p.avatar, frame: p.frame, luck: 3, cards: (p.team ?? []).flatMap((url) => cardIdOf(url) ?? []), player: p.uid });

interface Match { mine: Fighter[]; theirs: Fighter[]; rounds: Challenge[]; /** For each round, which of the five goes; null while open. */ plan: (number | null)[]; at: number; played: Round[] | null; /** The round being shown; past the last one is the result. */ step: number; won: boolean; xp: number; level: string }

/** The player's own cards for a battle, borrowed ones filling the gaps. */
const teamOf = (save: Save) => fillUp((save.team ?? []).filter((id) => save.caught.some((c) => c.id === id)));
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
  const asked = useRef(0);

  const start = useCallback((next: Foe) => {
    const mark = ++asked.current;
    setFoe(next);
    setMatch(null);
    setFailed(false);
    const theirs = next.player ? next.cards : shuffle(next.cards).slice(0, ROUNDS);
    Promise.all([five(teamOf(save), save), five(theirs)]).then(([mine, others]) => {
      if (mark === asked.current) setMatch({ mine, theirs: others, rounds: pickChallenges(), plan: Array(ROUNDS).fill(null), at: 0, played: null, step: 0, won: false, xp: 0, level: '' });
    }, () => { if (mark === asked.current) setFailed(true); });
  }, [save]);
  const leave = useCallback(() => { asked.current++; setFoe(null); setMatch(null); setFailed(false); }, []);

  const change = (part: Partial<Match>) => setMatch((m) => m && { ...m, ...part });
  const look = (at: number) => { play('tap'); change({ at }); };
  /** Sends a card to the round being filled, taking it from another round if it was there. */
  const send = (card: number) => {
    if (!match) return;
    play('tap');
    const plan = match.plan.map((p, i) => (i === match.at ? (p === card ? null : card) : p === card ? null : p));
    const after = plan[match.at] === null ? match.at : [...plan.keys()].map((i) => (match.at + 1 + i) % ROUNDS).find((i) => plan[i] === null) ?? match.at;
    change({ plan, at: after });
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
  return { foe, match, failed, start, leave, look, send, fill, fight, next };
}
type Playing = ReturnType<typeof useBattle>;

const Five = ({ team, at }: { team: Fighter[]; at: Challenge }) => (
  <ul className="five">{team.map((f) => <li key={f.id}><figure className="slot"><img src={f.image} alt="" /><Zoom card={f} /></figure><b>{CHALLENGES[at].value(f)}</b></li>)}</ul>
);
const Wait = ({ failed, retry }: { failed: boolean; retry: () => void }) => (
  <div className="screen screen-wait" role="status">{failed ? <><p>The cards can't be reached right now.</p><button className="key key-white" onClick={retry}>Try again</button></> : <><i className="ball" /><p>Getting the cards…</p></>}</div>
);

interface MainProps { save: Save; battle: Playing; me: { avatar: string | null; frame?: string } }

/** Left page: your team, then their five, then each round. */
export function BattleMain({ save, battle: { foe, match, failed, start }, me }: MainProps) {
  if (!foe) {
    const own = (save.team ?? []).filter((id) => save.caught.some((c) => c.id === id)), record = save.battles ?? noBattles;
    return (
      <div className="screen battle-home">
        <h2>Your team</h2>
        <ul className="five">{teamOf(save).map((id) => { const c = save.caught.find((x) => x.id === id); return <li key={id}><figure className="slot"><img src={c?.image ?? faceOf(id)} alt="" /></figure><b>{own.includes(id) ? 'Starter' : 'Lent'}</b></li>; })}</ul>
        <dl className="player-facts">{([['Won', record.won], ['Lost', record.lost], ['Best streak', record.best]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </div>
    );
  }
  if (!match) return <Wait failed={failed} retry={() => start(foe)} />;
  if (!match.played) {
    const at = match.rounds[match.at];
    return (
      <div className="screen battle-foe">
        <div className="battle-who"><Avatar src={foe.avatar} frame={foe.frame} /><div><h2>{foe.name}</h2><p>Their order is a secret.</p></div></div>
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

interface SideProps extends MainProps { day: number; toCards: () => void; toRanks: () => void; done: () => void }

/** Right page: whom to battle, the plan with its hints, and how it went. */
export function BattleSide({ save, battle, me, day, toCards, toRanks, done }: SideProps) {
  const { foe, match } = battle;
  if (!foe) {
    const own = (save.team ?? []).length, left = paidLeft(save.battles, day);
    return (
      <div className="panel battle-pick">
        <h2>Battle</h2>
        <div className="scroll" tabIndex={0}>
          <p>{left ? `Win the most of five rounds. ${BATTLE_XP.won} XP, ${left} left today.` : "You've earned all of today's battle XP. Battle on for your record!"}</p>
          {own < STARTERS && <p className="battle-tip">{save.caught.length > own ? <><button onClick={toCards}>Pick your five starters</button> to be battle ready.</> : "Catch cards to build your own team."}</p>}
          <ul>{FOES.map((f, i) => <li key={f.name}><button onClick={() => { play('tap'); battle.start(f); }}><Avatar src={f.avatar} /><span>{f.name} <b>{TRAINERS[i].level}</b><small>{f.about}</small></span></button></li>)}</ul>
        </div>
        <div className="actions"><button className="key key-white" onClick={toRanks}>Find a player to battle</button></div>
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
  const at = match.rounds[match.at], info = CHALLENGES[at], ready = !match.plan.includes(null);
  // The hint goes by the cards still free, and the one already in this round.
  const free = match.mine.filter((_, i) => { const round = match.plan.indexOf(i); return round < 0 || round === match.at; });
  const best = bestFor(free, match.theirs, at);
  return (
    <div className="panel battle-plan">
      <ol className="battle-tabs" aria-label="Rounds">
        {match.rounds.map((c, i) => { const card = match.plan[i]; return <li key={c} data-now={i === match.at}><button aria-pressed={i === match.at} onClick={() => battle.look(i)}><span>{CHALLENGES[c].name}</span><i style={card === null ? undefined : { backgroundImage: `url("${match.mine[card].image}")` } as CSSProperties} data-set={card !== null}>{card === null ? i + 1 : ''}</i></button></li>; })}
      </ol>
      <div className="battle-how"><h2>{info.title}</h2><p>{info.how}</p></div>
      <ul className="five battle-hand">
        {match.mine.map((f, i) => {
          const round = match.plan.indexOf(i), beats = beatsHowMany(f, match.theirs, at);
          return (
            <li key={f.id}><button onClick={() => battle.send(i)} data-used={round >= 0 && round !== match.at} data-here={round === match.at} data-best={f === best}
              aria-label={`${f.name}, ${info.value(f)}, beats ${beats} of ${ROUNDS}${f === best ? ', best pick' : ''}${round >= 0 ? `, in round ${round + 1}` : ''}`}>
              <figure className="slot"><img src={f.image} alt="" />{round >= 0 && <em>{round + 1}</em>}{f === best && <span className="slot-star">★</span>}</figure>
              <b>{info.value(f)}</b><small>Beats {beats}</small>
            </button></li>
          );
        })}
      </ul>
      <p className="battle-hint" aria-live="polite">{best && <i>★</i>}{advice(best, match.theirs, at)}</p>
      <div className="actions"><button className="key key-white" onClick={battle.fill}>Pick for me</button><button className="key key-yellow" disabled={!ready} onClick={battle.fight}>{ready ? 'Battle!' : `${match.plan.filter((p) => p !== null).length} of ${ROUNDS} set`}</button></div>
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
