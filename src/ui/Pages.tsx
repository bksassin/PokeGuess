import { useState, type CSSProperties } from 'react';
import { REGIONS } from '../game/dex';
import { setById } from '../game/sets';
import { Ball, Lock } from './icons';
import { Story } from './Play';
import { Zoom } from './Zoom';
import { itemById, levelOf } from '../game/rewards';
import { LevelBar } from './Packs';
import { Sparks } from './Account';
import { BADGES, nextBadge, slotsFor, type Card, type Save } from '../game/rules';

/** The player's frame, for the cards they caught. */
const framed = (frame: string | undefined) => {
  const item = itemById(frame);
  return item ? { 'data-ring': item.tier, 'data-frame': item.id, style: { '--frame': item.look } as CSSProperties } : {};
};

export function CardsMain({ card, frame }: { card: Card | null; frame?: string }) {
  const [readingId, setReadingId] = useState<string | null>(null);
  if (!card) return <div className="screen screen-wait"><div className="card-ghost"><Ball empty /></div><p>Cards you catch show up here.</p></div>;
  const reading = readingId === card.id;
  const text = card.flavor || (card.artist && `Illustrated by ${card.artist}`);
  return (
    <div className={`screen screen-card is-shown ${reading ? 'is-reading' : ''}`}>
      <figure className="card card-shown" key={card.id} {...framed(frame)}><img className="card-face" src={card.imageLarge} alt={`${card.name} card`} /><Zoom card={card} />{(itemById(frame)?.tier ?? 0) > 1 && <Sparks />}</figure>
      <strong className="message">{card.name}</strong>
      <dl className="readout">
        {[['No.', String(card.dex).padStart(4, '0')], ['Type', card.types.join(' / ')], ['HP', card.hp], ['Set', card.set], ['Year', card.year], ['Rarity', card.rarity || '–']].map(([k, v]) => (
          <div key={k} className="known"><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {text && <Story key={`story-${card.id}`} text={text} open={reading} toggle={() => setReadingId(reading ? null : card.id)} />}
    </div>
  );
}

interface CardsSideProps { save: Save; card: Card | null; pick: (id: string) => void; release: (id: string) => void; avatar: string | null; wear: (image: string) => void }

export function CardsSide({ save, card, pick, release, avatar, wear }: CardsSideProps) {
  const [asking, setAsking] = useState<string | null>(null);
  const slots = slotsFor(save.bestCards);
  const next = nextBadge(save.bestCards);
  const sure = !!card && asking === card.id;
  const worn = !!card && card.image === avatar;
  return (
    <div className="panel">
      <h2>My cards {slots > 0 && <small>{save.caught.length} / {slots}</small>}</h2>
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
        <div className="grid scroll">
          {save.caught.map((c) => (
            <button key={c.id} className={`slot ${c.image === avatar ? 'slot-avatar' : ''}`} aria-pressed={c.id === card?.id} {...framed(save.frame)} onClick={() => { pick(c.id); setAsking(null); }}>
              <img src={c.image} alt={c.name} loading="lazy" />
            </button>
          ))}
          {Array.from({ length: Math.max(0, slots - save.caught.length) }, (_, i) => <span key={i} className="slot slot-empty" />)}
        </div>
      )}
      {sure && worn && <p>This is your avatar. Release it and you go back to a starter picture.</p>}
      {card ? (
        <div className="actions">
          {sure && <button className="key key-white" onClick={() => setAsking(null)}>Keep it</button>}
          {!sure && <button className="key key-yellow" disabled={worn} onClick={() => wear(card.image)}>{worn ? 'Your avatar' : 'Use as avatar'}</button>}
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

export function TrainerSide({ save }: { save: Save }) {
  const accuracy = save.answered ? Math.round((save.correct / save.answered) * 100) : 0;
  return (
    <div className="panel">
      <h2>Trainer record</h2>
      <div className="stats">
        {[['Best score', save.best], ['Most cards', save.bestCards], ['Best streak', save.bestStreak], ['Accuracy', `${accuracy}%`], ['Daily streak', save.dailyRecord.bestStreak]].map(([k, v]) => (
          <div className="lcd" key={k}><span>{k}</span><b>{v}</b></div>
        ))}
      </div>
      {save.history.length ? (
        <ol className="history scroll" tabIndex={0} aria-label="Top runs">
          {save.history.map((h, i) => (
            <li key={h.date + i}><b>{h.score}</b><span>{h.cards} {h.cards === 1 ? 'card' : 'cards'}{h.region !== undefined && ` · ${REGIONS[h.region].name}`}{h.set !== undefined && ` · ${setById(h.set)?.name}`}</span><time>{new Date(h.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time></li>
          ))}
        </ol>
      ) : <p>Your top ten runs will be listed here.</p>}
    </div>
  );
}
