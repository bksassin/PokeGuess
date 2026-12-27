import { createContext, useContext, useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { AVATARS, nameProblem, rememberedEmail, type Account } from '../game/accounts';
import type { Board, Rank } from '../game/online';
import { itemById, levelOf } from '../game/rewards';
import { badgeFor, type Save } from '../game/rules';
import { daysLeft } from '../game/wanted';
import { DrawnFrame } from './Drawn';
import { Crown, Google } from './icons';

/** A round picture, with the player's frame around it. */
/** Sparkles on a rare frame, placed by styles.css. */
export const Sparks = () => <>{[0, 1, 2, 3].map((i) => <s key={i} className="spark" />)}</>;

export function Avatar({ src, frame }: { src: string | null; frame?: string }) {
  const ring = itemById(frame);
  return (
    <span className="avatar" data-ring={ring?.kind === 'frame' ? ring.tier : undefined} data-frame={ring?.id} aria-hidden="true"
      style={{ '--pic': src ? `url("${src}")` : 'none', ...(ring && { '--frame': ring.look }) } as CSSProperties}>
      {ring?.drawn ? <DrawnFrame key={ring.id} item={ring} /> : ring?.kind === 'frame' && ring.tier > 1 && <Sparks />}
    </span>
  );
}

/** A player to look at, with what is already known. */
export type Seen = Pick<Rank, 'id' | 'name'> & Partial<Pick<Rank, 'avatar' | 'frame'>>;
/** Opens a player's card. */
export const SeePlayer = createContext<(who: Seen) => void>(() => {});
export function PlayerButton({ who, children }: { who: Seen; children: ReactNode }) {
  const see = useContext(SeePlayer);
  return <button type="button" className="see" onClick={() => see(who)} title={`See ${who.name}'s player card`}>{children}</button>;
}

export type Draft = Pick<Account, 'name' | 'avatar'>;

/** Left page: what an account gives you, or the trainer card being made. */
export function AccountMain({ save, draft, making, uid }: { save: Save; draft: Draft; making: boolean; uid?: string }) {
  if (!making) {
    return (
      <div className="screen screen-text scroll" tabIndex={0}>
        <h2>Become a trainer</h2>
        <p>Keep your collection safe and play on with it on any device. Catch cards, and get your scores on the leaderboard.</p>
        {save.best > 0 && <p><strong>Your best of {save.best} points comes with you.</strong></p>}
        <p>Other players see only your trainer name, avatar, frame, Pokédex color, level, scores, how many Pokémon you found and the starters you pick.</p>
      </div>
    );
  }
  return (
    <div className="screen trainer-card">
      <Avatar src={draft.avatar} frame={save.frame} />
      <h2>{draft.name || 'Trainer'}</h2>
      <p>Level {levelOf(save.xp).level} · {badgeFor(save.bestCards)?.name ?? 'No badge yet'}</p>
      <p>Best score {save.best} · {save.caught.length} caught</p>
      {uid && <PlayerButton who={{ id: uid, name: draft.name || 'Trainer' }}>See your player card</PlayerButton>}
    </div>
  );
}

interface SideProps {
  save: Save;
  account: Account | null;
  /** Signed in with Google, still choosing a trainer name. */
  isNew: boolean;
  draft: Draft;
  setDraft: (d: Draft) => void;
  busy: boolean;
  problem: string | null;
  clearProblem: () => void;
  signIn: () => void;
  /** Opened from a sign-in email, in a browser that doesn't know the address. */
  link: boolean;
  sendLink: (email: string) => Promise<boolean>;
  finishLink: (email: string) => void;
  dropLink: () => void;
  submit: () => void;
  leave: () => void;
  remove: () => void;
}

export function AccountSide({ save, account, isNew, draft, setDraft, busy, problem, clearProblem, signIn, link, sendLink, finishLink, dropLink, submit, leave, remove }: SideProps) {
  const [step, setStep] = useState<'start' | 'email' | 'sent'>('start');
  const [email, setEmail] = useState(() => rememberedEmail() ?? '');
  const [wrong, setWrong] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const shown = wrong ?? problem;

  if (busy) return <div className="panel"><h2 role="status">One moment…</h2></div>;

  if (account && deleting) {
    return (
      <div className="panel">
        <h2>Delete your account?</h2>
        <p>This removes {account.name}, your collection, caught cards and scores for good. You'll be asked to sign in once more.</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="actions push">
          <button className="key key-white" onClick={remove}>Delete forever</button>
          <button className="key key-yellow" onClick={() => { setDeleting(false); clearProblem(); }}>Keep it</button>
        </div>
      </div>
    );
  }

  if (account || isNew) {
    const changed = !account || draft.name !== account.name || draft.avatar !== account.avatar;
    const pictures = [...new Set([...AVATARS, ...save.caught.map((c) => c.image), ...save.items.map(itemById).flatMap((i) => (i?.kind === 'avatar' ? [i.look] : []))])];
    const onSubmit = (e: FormEvent) => {
      e.preventDefault();
      const bad = nameProblem(draft.name);
      setWrong(bad);
      if (!bad) submit();
    };
    return (
      <form className="panel" onSubmit={onSubmit} noValidate>
        <label className="field">
          <span>Trainer name</span>
          <input value={draft.name} maxLength={14} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={!!shown}
            onChange={(e) => { setDraft({ ...draft, name: e.target.value }); setWrong(null); clearProblem(); }} />
        </label>
        {shown && <p className="problem" role="alert">{shown}</p>}
        <div className="avatars scroll" role="group" aria-label="Avatar">
          {pictures.map((src, i) => (
            <button type="button" key={src} aria-label={`Avatar ${i + 1}`} aria-pressed={src === draft.avatar} onClick={() => setDraft({ ...draft, avatar: src })}><Avatar src={src} /></button>
          ))}
          {account && <button type="button" className="text-link" onClick={() => setDeleting(true)}>Delete account</button>}
        </div>
        <div className="actions">
          <button type="button" className="key key-white" onClick={leave}>{account ? 'Sign out' : 'Cancel'}</button>
          <button className="key key-yellow" disabled={!changed}>{account ? 'Save changes' : 'Create account'}</button>
        </div>
      </form>
    );
  }

  const go = (to: typeof step) => { setStep(to); setWrong(null); clearProblem(); };
  if (link || step === 'email') {
    const onSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!/^\S+@\S+\.\S+$/.test(email)) return setWrong('Enter an email address, like ash@example.com.');
      if (link) finishLink(email);
      else if (await sendLink(email)) go('sent');
    };
    return (
      <form className="panel" onSubmit={onSubmit} noValidate>
        <label className="field">
          <span>{link ? 'Which email was the link sent to?' : 'Your email'}</span>
          <input type="email" name="email" inputMode="email" autoComplete="email" autoCapitalize="off" spellCheck={false} value={email} aria-invalid={!!shown}
            onChange={(e) => { setEmail(e.target.value.trim()); setWrong(null); clearProblem(); }} />
        </label>
        {shown ? <p className="problem" role="alert">{shown}</p> : !link && <p>We'll send you a link that signs you in. No password needed.</p>}
        <div className="actions push">
          <button type="button" className="key key-white" onClick={() => { if (link) dropLink(); go('start'); }}>{link ? 'Cancel' : 'Back'}</button>
          <button className="key key-yellow">{link ? 'Sign in' : 'Email me a link'}</button>
        </div>
      </form>
    );
  }
  if (step === 'sent') {
    return (
      <div className="panel">
        <h2>Check your email</h2>
        <p>We sent a link to <strong className="address">{email}</strong>. Open it on this device to sign in. Not there? Look in your spam folder.</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="actions push"><button className="key key-white" onClick={() => go('email')}>Send it again</button></div>
      </div>
    );
  }

  return (
    <div className="panel">
      <h2>Sign in</h2>
      <p>New here? This makes your account too.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <button className="key key-white key-google push" onClick={signIn}><Google />Continue with Google</button>
      <button className="key key-white" onClick={() => go('email')}>Continue with email</button>
    </div>
  );
}

export type BoardKind = 'best' | 'week' | 'daily' | 'battles';
export type BoardState = Board | 'loading' | 'failed';

/** Fetches a leaderboard while its page is open. */
export function useBoard(shown: boolean, day: number | string | null, uid: string | null, score: number, flush: () => Promise<void>) {
  const [state, setState] = useState<BoardState>('loading');
  const [tries, retry] = useState(0);
  useEffect(() => {
    if (!shown) return;
    let live = true;
    setState('loading');
    (async () => {
      await flush();
      const { fetchBoard } = await import('../game/online');
      return fetchBoard(day, uid ? { uid, score } : null);
    })().then((board) => { if (live) setState(board); }, (e) => { console.warn(e); if (live) setState('failed'); });
    return () => { live = false; };
  }, [shown, day, uid, score, flush, tries]);
  return { state, retry: () => retry((n) => n + 1) };
}

/** The leaderboards and the events side by side, on the pages of both. */
export function BoardTabs({ at, go }: { at: BoardKind | 'events'; go: (to: BoardKind | 'events') => void }) {
  return (
    <div className="books" role="group" aria-label="Which leaderboard">
      {([['best', 'All time'], ['week', 'Week'], ['daily', 'Today'], ['battles', 'Battles'], ['events', 'Events']] as const).map(([id, name]) => <button key={id} aria-pressed={at === id} onClick={() => go(id)}>{name}</button>)}
    </div>
  );
}

export function RanksMain({ state, me, tabs }: { state: BoardState; me: string | null; tabs: ReactNode }) {
  const top = typeof state === 'object' ? state.top.slice(0, 3) : [];
  return (
    <div className="screen screen-text podium-screen">
      {tabs}
      <ol className="podium">
        {[0, 1, 2].map((i) => {
          const r = top[i];
          return (
            <li key={r?.id ?? i} className={`place-${i + 1} ${r && r.id === me ? 'me' : ''}`}>
              {r && <PlayerButton who={r}>{!i && <Crown />}<Avatar src={r.avatar} frame={r.frame} /><span>{r.name}</span><b>{r.score}</b></PlayerButton>}<i>{i + 1}</i>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The best players in order, with the player's own row when it is further down. */
export function Ranking({ board, account, frame, score }: { board: Board; account: Account | null; frame?: string; score: number }) {
  const row = (r: Rank, place: number | string) => (
    <li key={r.id} className={r.id === account?.uid ? 'me' : ''}>
      <PlayerButton who={r}><i>{place}</i><Avatar src={r.avatar} frame={r.frame} /><span>{r.name}{r.id === account?.uid && ' (you)'}</span><b>{r.score}</b></PlayerButton>
    </li>
  );
  return (
    <ol className="ranks scroll" tabIndex={0}>
      {board.top.map((r, i) => row(r, i + 1))}
      {board.place && account && row({ id: account.uid, name: account.name, avatar: account.avatar, frame, score }, board.place > 100 ? '100+' : board.place)}
    </ol>
  );
}

interface RanksSideProps { state: BoardState; retry: () => void; account: Account | null; frame?: string; score: number; kind: BoardKind; day: number; join: () => void; playDaily: () => void; findPlayer: () => void }

export function RanksSide({ state, retry, account, frame, score, kind, day, join, playDaily, findPlayer }: RanksSideProps) {
  const left = daysLeft(day);
  return (
    <div className="panel">
      <h2>{kind === 'daily' ? `Daily #${day}` : kind === 'week' ? <>This week <small>{left === 1 ? 'last day' : `${left} days left`}</small></> : kind === 'battles' ? 'Best battlers' : 'Leaderboard'}</h2>
      {kind === 'week' && <p>Your Dailies from Monday to Sunday, added up.</p>}
      {kind === 'battles' && <p>Wins against other players. Each player counts once a day.</p>}
      {state === 'loading' ? <p className="ranks" role="status">Loading scores…</p>
        : state === 'failed' ? <><p>The leaderboard can't be reached right now.</p><div className="actions push"><button className="key key-white" onClick={retry}>Try again</button></div></>
        : !state.top.length ? <p className="ranks">{kind === 'battles' ? 'No wins yet.' : 'No scores yet.'} The first place is free!</p>
        : <Ranking board={state} {...{ account, frame }} score={kind === 'week' ? state.mine ?? 0 : score} />}
      {!account ? (
        <div className="actions"><button className="key key-yellow" onClick={join}>{score ? kind === 'battles' ? 'Sign in to post your wins' : `Sign in to post your ${kind === 'daily' || kind === 'week' ? 'Daily' : 'best'} of ${score}` : 'Sign in to compete'}</button></div>
      ) : !score && (kind === 'daily' || kind === 'week'
        ? <div className="actions"><button className="key key-yellow" onClick={playDaily}>Play today's Daily</button></div>
        : kind === 'battles' ? <div className="actions"><button className="key key-yellow" onClick={findPlayer}>Find a player to battle</button></div>
        : <p>Play Classic to get your name up here.</p>)}
    </div>
  );
}
