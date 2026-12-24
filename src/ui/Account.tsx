import { useState, type CSSProperties, type FormEvent } from 'react';
import { AVATARS, listAccounts, nameProblem, takenNames, type Account, type Rank } from '../game/accounts';
import { badgeFor, type Save } from '../game/rules';

export const Avatar = ({ src }: { src: string }) => <span className="avatar" style={{ '--pic': `url("${src}")` } as CSSProperties} aria-hidden="true" />;

export type Draft = Pick<Account, 'name' | 'avatar' | 'method' | 'email'>;
export type Step = 'start' | 'email' | 'sent' | 'profile';

/** Left page: what an account gives you, or the trainer card being made. */
export function AccountMain({ save, draft, step, account }: { save: Save; draft: Draft; step: Step; account: Account | null }) {
  if (!account && step !== 'profile') {
    return (
      <div className="screen screen-text scroll" tabIndex={0}>
        <h2>Become a trainer</h2>
        <p>An account puts your scores on the leaderboard, lets you catch cards and keeps your badges.</p>
        {save.best > 0 && <p><strong>Your best of {save.best} points comes with you.</strong></p>}
        <p className="test-note">Test mode: this sign-in is pretend. Everything stays on this device, no email is sent and no password is needed.</p>
      </div>
    );
  }
  return (
    <div className="screen trainer-card">
      <Avatar src={draft.avatar} />
      <h2>{draft.name || 'Trainer'}</h2>
      <p>{badgeFor(save.bestCards)?.name ?? 'No badge yet'}</p>
      <p>Best score {save.best} · {save.caught.length} caught</p>
    </div>
  );
}

interface SideProps {
  save: Save;
  account: Account | null;
  draft: Draft;
  setDraft: (d: Draft) => void;
  step: Step;
  setStep: (s: Step) => void;
  busy: boolean;
  enter: (a: Account) => void;
  submit: () => void;
  leave: () => void;
}

export function AccountSide({ save, account, draft, setDraft, step, setStep, busy, enter, submit, leave }: SideProps) {
  const [problem, setProblem] = useState<string | null>(null);

  if (busy) return <div className="panel"><h2 role="status">One moment…</h2></div>;

  if (account || step === 'profile') {
    const changed = !account || draft.name !== account.name || draft.avatar !== account.avatar;
    const pictures = [...new Set([...AVATARS, ...save.caught.map((c) => c.image)])];
    const onSubmit = (e: FormEvent) => {
      e.preventDefault();
      const wrong = nameProblem(draft.name, takenNames(account?.uid));
      setProblem(wrong);
      if (!wrong) submit();
    };
    return (
      <form className="panel" onSubmit={onSubmit} noValidate>
        <label className="field">
          <span>Trainer name</span>
          <input value={draft.name} maxLength={14} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={!!problem}
            onChange={(e) => { setDraft({ ...draft, name: e.target.value }); setProblem(null); }} />
        </label>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="avatars scroll" role="group" aria-label="Avatar">
          {pictures.map((src, i) => (
            <button type="button" key={src} aria-label={`Avatar ${i + 1}`} aria-pressed={src === draft.avatar} onClick={() => setDraft({ ...draft, avatar: src })}><Avatar src={src} /></button>
          ))}
        </div>
        <div className="actions">
          {account ? <button type="button" className="key key-white" onClick={leave}>Sign out</button>
            : <button type="button" className="key key-white" onClick={() => setStep('start')}>Back</button>}
          <button className="key key-yellow" disabled={!changed}>{account ? 'Save changes' : 'Create account'}</button>
        </div>
      </form>
    );
  }

  if (step === 'email') {
    const onSubmit = (e: FormEvent) => {
      e.preventDefault();
      if (!/^\S+@\S+\.\S+$/.test(draft.email)) return setProblem('Enter an email address, like ash@example.com.');
      setStep('sent');
    };
    return (
      <form className="panel" onSubmit={onSubmit} noValidate>
        <label className="field">
          <span>Email (a made-up one is fine)</span>
          <input type="email" inputMode="email" autoComplete="off" value={draft.email} aria-invalid={!!problem}
            onChange={(e) => { setDraft({ ...draft, email: e.target.value.trim().toLowerCase() }); setProblem(null); }} />
        </label>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="actions push">
          <button type="button" className="key key-white" onClick={() => setStep('start')}>Back</button>
          <button className="key key-yellow">Email me a link</button>
        </div>
      </form>
    );
  }

  if (step === 'sent') {
    const existing = listAccounts().find((a) => a.method === 'email' && a.email === draft.email);
    return (
      <div className="panel">
        <h2>Check your email</h2>
        <p>The real game will send a sign-in link to {draft.email}. In test mode, tap below as if you had opened it.</p>
        <div className="actions push">
          <button className="key key-white" onClick={() => setStep('email')}>Back</button>
          <button className="key key-yellow" onClick={() => (existing ? enter(existing) : setStep('profile'))}>Open the link</button>
        </div>
      </div>
    );
  }

  const accounts = listAccounts();
  return (
    <div className="panel">
      <h2>Sign in</h2>
      <button className="key key-white" onClick={() => { setDraft({ ...draft, method: 'google', email: '' }); setStep('profile'); }}>Continue with Google</button>
      <button className="key key-white" onClick={() => { setDraft({ ...draft, method: 'email' }); setStep('email'); }}>Continue with email</button>
      {accounts.length > 0 && (
        <>
          <p>Test accounts on this device</p>
          <div className="people scroll">
            {accounts.map((a) => <button key={a.uid} onClick={() => enter(a)}><Avatar src={a.avatar} /><span>{a.name}</span></button>)}
          </div>
        </>
      )}
    </div>
  );
}

export function RanksMain({ ranks, me }: { ranks: Rank[]; me: string | null }) {
  const top = ranks.slice(0, 3);
  return (
    <div className="screen screen-text podium-screen">
      <h2>Top trainers</h2>
      <ol className="podium">
        {top.map((r, i) => (
          <li key={r.id} className={`place-${i + 1} ${r.id === me ? 'me' : ''}`}>
            <Avatar src={r.avatar} /><span>{r.name}</span><b>{r.score}</b><i>{i + 1}</i>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function RanksSide({ ranks, me, save, join }: { ranks: Rank[]; me: string | null; save: Save; join: () => void }) {
  const at = ranks.findIndex((r) => r.id === me);
  const row = (r: Rank, i: number) => (
    <li key={r.id} className={r.id === me ? 'me' : ''}>
      <i>{i + 1}</i><Avatar src={r.avatar} /><span>{r.name}{r.id === me && ' (you)'}</span>{r.sample && <small>Sample</small>}<b>{r.score}</b>
    </li>
  );
  return (
    <div className="panel">
      <h2>Leaderboard</h2>
      <ol className="ranks scroll" tabIndex={0}>
        {ranks.slice(0, 10).map(row)}
        {at >= 10 && row(ranks[at], at)}
      </ol>
      {!me ? (
        <div className="actions"><button className="key key-yellow" onClick={join}>{save.best ? `Sign in to post your ${save.best}` : 'Sign in to compete'}</button></div>
      ) : at < 0 && <p>Finish a card to get your name up here.</p>}
    </div>
  );
}
