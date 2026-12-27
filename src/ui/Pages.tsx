import { useMemo, useState } from 'react';
import { CHALLENGES, fighterOf, ORDER, roundFor, type Challenge, type Fighter } from '../game/battle';
import { REGIONS } from '../game/dex';
import { setById } from '../game/sets';
import { CardDetails, framed } from './CardDetails';
import { Ball, Lock, Star } from './icons';
import { levelOf } from '../game/rewards';
import { play } from '../sound';
import { LevelBar } from './Packs';
import { BADGES, nextBadge, slotsFor, STARTERS, type Card, type Save } from '../game/rules';

export function CardsMain({ card, frame }: { card: Card | null; frame?: string }) {
  if (!card) return <div className="screen screen-wait"><div className="card-ghost"><Ball empty /></div><p>Cards you catch show up here.</p></div>;
  return <CardDetails card={card} frame={frame} sharp />;
}

type Order = 'new' | 'round' | 'hp' | 'rare';
interface Listed { c: Card; f: Fighter; round: Challenge }
interface CardsSideProps { save: Save; card: Card | null; pick: (id: string) => void; release: (id: string) => void; avatar: string | null; wear: (image: string) => void; favor: (id: string) => void }

export function CardsSide({ save, card, pick, release, avatar, wear, favor }: CardsSideProps) {
  const [asking, setAsking] = useState<string | null>(null);
  const slots = slotsFor(save.bestCards);
  const next = nextBadge(save.bestCards);
  const sure = !!card && asking === card.id;
  const worn = !!card && card.image === avatar;
  const team = save.team ?? [];
  const starter = !!card && team.includes(card.id);
  const [order, setOrder] = useState<Order>('new');
  const listed = useMemo(() => {
    const own = save.caught.filter((c) => team.includes(c.id)).map(fighterOf);
    const all = save.caught.map((c) => { const f = fighterOf(c); return { c, f, round: roundFor(f, own) }; }).reverse();
    const by = { new: () => 0, round: (a: Listed, b: Listed) => ORDER.indexOf(a.round) - ORDER.indexOf(b.round), hp: (a: Listed, b: Listed) => b.f.hp - a.f.hp, rare: (a: Listed, b: Listed) => b.f.rank - a.f.rank }[order];
    return all.sort(by);
  }, [save.caught, save.team, order]);
  return (
    <div className="panel">
      <h2>My cards {slots > 0 && <small>{save.caught.length} / {slots}</small>}{save.caught.length > 0 && <small className="starters"><Star /> Starters {team.length} / {STARTERS}</small>}</h2>
      {slots === 0 ? (
        <>
          <div className="goal">
            <div className="goal-text"><strong>Fan badge</strong><span>{save.bestCards} of {BADGES[0].cards} cards</span></div>
            <div className="goal-bar" role="progressbar" aria-label="Progress to the Fan badge" aria-valuenow={save.bestCards} aria-valuemin={0} aria-valuemax={BADGES[0].cards}>
              {Array.from({ length: BADGES[0].cards }, (_, i) => <i key={i} className={i < save.bestCards ? 'on' : ''} />)}
            </div>
          </div>
          <p>Get through {BADGES[0].cards} cards in one run to unlock these {BADGES[0].slots} slots{save.owner ? '' : ', then sign in to start catching'}.</p>
          <div className="grid">
            {Array.from({ length: BADGES[0].slots }, (_, i) => <span key={i} className="slot slot-empty slot-locked"><Lock /></span>)}
          </div>
        </>
      ) : (
        <>
        {save.caught.length > 5 && (
          <div className="books kinds sorts" role="group" aria-label="Sort by">
            {([['new', 'Newest'], ['round', 'Round'], ['hp', 'HP'], ['rare', 'Rarest']] as const).map(([id, name]) => <button key={id} aria-pressed={order === id} onClick={() => { setOrder(id); play('tap'); }}>{name}</button>)}
          </div>
        )}
        <div className="grid scroll" key={order}>
          {listed.map(({ c, round }) => (
            <button key={c.id} className={`slot ${c.image === avatar ? 'slot-avatar' : ''}`} aria-pressed={c.id === card?.id} {...framed(save.frame)} onClick={() => { pick(c.id); setAsking(null); }}>
              <img src={c.image} alt={`${c.name}, best in the ${CHALLENGES[round].name} round${team.includes(c.id) ? ', a starter' : ''}`} loading="lazy" /><small className="slot-round">{CHALLENGES[round].name}</small>{team.includes(c.id) && <b className="slot-star"><Star /></b>}
            </button>
          ))}
          {Array.from({ length: Math.max(0, slots - save.caught.length) }, (_, i) => <span key={i} className="slot slot-empty" />)}
        </div>
        </>
      )}
      {sure && worn && <p>This is your avatar. Release it and you go back to a starter picture.</p>}
      {card ? (
        <div className="actions">
          {sure ? <button className="key key-white" onClick={() => setAsking(null)}>Keep it</button>
            : <button className="key key-yellow" aria-pressed={starter} onClick={() => favor(card.id)}>{starter ? 'Remove starter' : 'Make starter'}</button>}
          {!sure && <button className="key key-white" disabled={worn} onClick={() => wear(card.image)}>{worn ? 'Your avatar' : 'Use as avatar'}</button>}
          <button className={`key ${sure ? 'key-yellow' : 'key-white'}`} onClick={() => { if (sure) release(card.id); setAsking(sure ? null : card.id); }}>
            {sure ? `Release ${card.name}` : 'Release'}
          </button>
        </div>
      ) : next && slots > 0 && <p>{save.owner ? 'Name a card correctly, then tap Catch card.' : 'Sign in, name a card correctly, then tap Catch card.'}</p>}
    </div>
  );
}

export function TrainerMain({ save }: { save: Save }) {
  return (
    <div className="screen screen-text screen-trainer scroll" tabIndex={0}>
      <h2>Level {levelOf(save.xp).level}</h2>
      <LevelBar xp={save.xp} />
      <h2>Badges</h2>
      <ul className="badges">
        {BADGES.map((b) => {
          const got = save.bestCards >= b.cards;
          return (
            <li key={b.name} className={got ? 'got' : ''} style={{ '--badge': b.color } as React.CSSProperties}>
              <i />
              <span>{b.name}</span>
              <small>{got ? `${b.slots} card slots` : `${save.bestCards} / ${b.cards} cards`}</small>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function TrainerSide({ save, share }: { save: Save; share: () => void }) {
  const accuracy = save.answered ? Math.round((save.correct / save.answered) * 100) : 0;
  return (
    <div className="panel">
      <h2>Trainer record</h2>
      <div className="stats">
        {[['Best score', save.best], ['Longest run', `${save.bestCards} ${save.bestCards === 1 ? 'card' : 'cards'}`], ['Best streak', save.bestStreak], ['Accuracy', `${accuracy}%`], ['Daily streak', save.dailyRecord.bestStreak]].map(([k, v]) => (
          <div className="lcd" key={k}><span>{k}</span><b>{v}</b></div>
        ))}
      </div>
      {save.history.length ? (
        <div className="history scroll" tabIndex={0}>
          <table>
            <caption><strong>{save.history.length > 1 ? `Your ${save.history.length} best runs` : 'Your best run'}</strong> Each line is one run, from start to finish. Dailies aren't included.</caption>
            <thead><tr><th scope="col">Mode</th><th scope="col">Points</th><th scope="col">Cards played</th><th scope="col">Date</th></tr></thead>
            <tbody>
              {save.history.map((h, i) => (
                <tr key={h.date + i}>
                  <th scope="row">{h.region !== undefined ? REGIONS[h.region].name : h.set !== undefined ? setById(h.set)?.name : 'Classic'}</th>
                  <td><b>{h.score}</b></td><td>{h.cards}</td>
                  <td><time dateTime={h.date}>{new Date(h.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>Your ten best runs will be listed here, with the points, cards played and date of each.</p>}
      <div className="actions push"><button className="key key-yellow" onClick={share}>Share my card</button></div>
    </div>
  );
}
