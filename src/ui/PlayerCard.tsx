import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { cardIdOf, type Account, type Profile } from '../game/accounts';
import { SPECIES } from '../game/dex';
import { itemById } from '../game/rewards';
import { badgeFor, STARTERS } from '../game/rules';
import { Avatar, type Seen } from './Account';
import { framed, useCard } from './CardDetails';
import { DrawnCard, SkinLook } from './Drawn';
import { Fx } from './Fx';
import { Close } from './icons';
import { Zoom } from './Zoom';

const large = (url: string) => url.replace(/\.png$/, '_hires.png').replace(/\/small$/, '/large');

function Starter({ url, frame }: { url: string; frame?: string }) {
  const card = useCard(cardIdOf(url));
  return <li className="slot" {...framed(frame)}><img src={url} alt="" /><Zoom card={{ name: card?.name ?? 'starter', image: url, imageLarge: card?.imageLarge ?? large(url) }} /></li>;
}

type State = (Account & Profile) | 'loading' | 'failed' | 'gone';

/** A player's highlights in their own Pokédex: its color, their frame, scores and starters. `own` is the player looking, whose latest is on this device. */
export function PlayerCard({ who, own, lacking, done, battle }: { who: Seen; own?: Account & Profile; /** How many starters the one looking still has to pick. */ lacking: number; done: () => void; battle: (player: Account & Profile) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<State>(own ?? 'loading');
  const [tries, retry] = useState(0);
  // React passes on what happens to an enlarged card too, so closing is only for this dialog itself.
  useEffect(() => { if (!ref.current!.open) ref.current!.showModal(); }, []);
  useEffect(() => {
    if (own) return;
    let live = true;
    setState('loading');
    import('../game/online').then((net) => net.fetchProfile(who.id)).then((p) => { if (live) setState(p ?? 'gone'); }, () => { if (live) setState('failed'); });
    return () => { live = false; };
    // Once per player, and on every new try.
  }, [who.id, tries]);
  const p = typeof state === 'object' ? state : null;
  const skin = itemById(p?.skin), frame = itemById(p?.frame ?? who.frame);
  const badge = p && badgeFor(p.cards)?.name;
  const team = p?.team ?? [];
  return (
    <dialog className="player" ref={ref} aria-labelledby="player" onClose={(e) => { if (e.target === ref.current) done(); }} onClick={(e) => { if (e.target === ref.current) ref.current!.close(); }}
      data-skin={skin && ''} style={skin && ({ '--red': skin.look, ...(skin.plate && { '--plate': skin.plate }) } as CSSProperties)}>
      <div className="player-shell">
        {skin?.fx && <Fx name={skin.fx} />}
        {skin?.drawn && <DrawnCard key={skin.id} item={skin} />}
        <header><i className="lens" aria-hidden="true"><i /></i><span className="leds" aria-hidden="true"><i /><i /><i /></span><button className="knob" onClick={() => ref.current!.close()} aria-label="Close"><Close /></button></header>
        <div className="player-screen">
          <div className="player-who">
            <Avatar src={p?.avatar ?? who.avatar ?? null} frame={frame?.id} />
            <div><h2 id="player">{p?.name ?? who.name}</h2>{p && <p>{[p.level && `Level ${p.level}`, badge ?? 'No badge yet'].filter(Boolean).join(' · ')}</p>}</div>
          </div>
          {p ? (
            <>
              <dl className="player-facts">
                {([['Best score', p.score.toLocaleString()], ['Longest run', `${p.cards} ${p.cards === 1 ? 'card' : 'cards'}`], ...(p.found === undefined ? [] : [['Pokémon found', `${p.found} / ${SPECIES.length}`]])]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
              {p.fights && p.fights[0] + p.fights[1] > 0 && <p className="player-record"><strong>Battles</strong> {p.fights[0]} won, {p.fights[1]} lost{p.fights[2] > 1 && `, best streak ${p.fights[2]}`}</p>}
              <h3>Starters</h3>
              {team.length ? <ul className="player-team">{team.slice(0, STARTERS).map((url) => <Starter key={url} url={url} frame={frame?.id} />)}</ul>
                : <p className="player-none">{own ? 'None yet. Pick up to five of your caught cards in My cards.' : 'None picked yet.'}</p>}
              <ul className="player-wears">
                <li><SkinLook item={skin} /><span><small>Pokédex</small>{skin?.name ?? 'Classic red'}</span></li>
                <li><Avatar src={null} frame={frame?.id} /><span><small>Frame</small>{frame?.name ?? 'No frame'}</span></li>
              </ul>
              {!own && (team.length < STARTERS ? <p className="player-none">Can't battle yet: {p.name} needs 5 starters.</p>
                : <button className="key key-yellow player-fight" onClick={() => battle(p)}>{lacking ? `Pick ${lacking} more ${lacking === 1 ? 'starter' : 'starters'} to battle` : `Battle ${p.name}`}</button>)}
            </>
          ) : (
            <div className="player-wait" role="status">
              <p>{state === 'loading' ? 'Looking them up…' : state === 'gone' ? "This player isn't here anymore." : "This player can't be reached right now."}</p>
              {state === 'failed' && <button className="key key-white" onClick={() => retry((n) => n + 1)}>Try again</button>}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
