import type { ReactNode } from 'react';
import { GUESSES, POINTS, RARE_BONUS, START_LIVES } from '../game/rules';
import { isLive, tipsFor } from './tips';

export type Topic = 'play' | 'points' | 'packs' | 'modes' | 'cards' | 'battle' | 'about' | 'tip';

const FACTS: [string, string][] = [
  ['First try', `+${POINTS.first}`], ['Second try', `+${POINTS.second}`],
  ['5 in a row', '×2'], ['10 in a row', '×3'],
  ['Hint', `−${POINTS.hint}`], ['Skip', `−${POINTS.skip}`],
  ['Rare card', `+${RARE_BONUS[1]} to +${RARE_BONUS[3]}`],
];

const TOPICS: [Topic, string, string, ReactNode][] = [
  ['play', 'Playing', 'How to play', (
    <>
      <p>Who's on the blurry card? Pick from four names.</p>
      <p>You get {GUESSES} guesses. The first miss makes the picture clearer. The second costs a life.</p>
      <p>You have {START_LIVES} lives. Closing the Pokédex pauses your run.</p>
    </>
  )],
  ['points', 'Points', 'Points', (
    <dl className="facts">{FACTS.map(([what, worth]) => <div key={what}><dt>{what}</dt><dd>{worth}</dd></div>)}</dl>
  )],
  ['modes', 'Modes', 'Ways to play', (
    <>
      <p><b>Classic</b> has every card and counts for the leaderboard.</p>
      <p><b>Daily</b> is ten cards, the same for everyone. One try a day.</p>
      <p><b>Generation</b> and <b>Sets</b> help you find what's missing.</p>
    </>
  )],
  ['packs', 'Packs', 'Levels and packs', (
    <>
      <p>Every card earns XP. You get a pack at level 2 and every third level after that, for finishing the Daily, for guessing all three Wanted cards of the week, and for finding half of a region. Finding all of it wins three.</p>
      <p>Packs hold avatars, Pokédex colors and frames. Find them in Prizes.</p>
    </>
  )],
  ['cards', 'Collecting', 'Collecting', (
    <>
      <p>Name a card right and it goes in your Pokédex. There are 1,025 Pokémon to find.</p>
      <p>Catch your favorites to use as your avatar. You need an account and a badge.</p>
      <p>Go further in one run for better badges and more room.</p>
    </>
  )],
  ['battle', 'Battles', 'Battles', (
    <>
      <p>Send one of your five starters to each round. Whoever wins the most rounds wins. A coin flip decides a tie.</p>
      <p>A star marks your best card for a round, so you don't need to know the real card game.</p>
      <p>With 5 starters you can battle real players: tap an avatar, even while they're away. Your cards are never lost.</p>
    </>
  )],
  ['about', 'About', 'About', (
    <>
      <p>Progress is saved on this device. Sign in to keep it on all of them.</p>
      <p className="keys-note">Keys: 1–4 answer, H hint, S skip, Enter next, Esc close.</p>
      <p className="fine">A fan-made game, not affiliated with or endorsed by Nintendo, Creatures, GAME FREAK or The Pokémon Company. Card data and pictures: Pokémon TCG API.</p>
    </>
  )],
];

const tips = tipsFor(location.hostname);

/** Main screen: the chosen topic, short enough to read without scrolling. */
export function HelpMain({ topic }: { topic: Topic }) {
  const [, , title, text] = TOPICS.find(([id]) => id === topic) ?? [];
  return (
    <div className="screen screen-text screen-help scroll" tabIndex={0} aria-live="polite" key={topic}>
      {text ? <><h2>{title}</h2>{text}</> : (
        <>
          <h2>Tip the developer</h2>
          <p>PokéGuess is free, with no ads. If you enjoy it, you can leave a tip.</p>
          <div className="tips">
            {tips.map((tip) => {
              const inside = <><strong>${tip.amount}</strong><span>{isLive(tip) ? tip.name : 'No link yet'}</span></>;
              return isLive(tip)
                ? <a key={tip.amount} href={tip.url} target="_blank" rel="noopener noreferrer" aria-label={`Tip $${tip.amount}. Opens Stripe in a new tab`}>{inside}</a>
                : <div key={tip.amount} aria-disabled="true">{inside}</div>;
            })}
          </div>
          <p className="fine">One time, paid safely through Stripe. Tips don't unlock anything.</p>
        </>
      )}
    </div>
  );
}

/** The panel: one button per topic. */
export function HelpSide({ topic, setTopic }: { topic: Topic; setTopic: (topic: Topic) => void }) {
  return (
    <div className="panel">
      <div className="topics" role="group" aria-label="Topic">
        {TOPICS.map(([id, name]) => <button key={id} aria-pressed={topic === id} onClick={() => setTopic(id)}>{name}</button>)}
      </div>
      {tips.length > 0 && (
        <button className="key key-yellow tip-key" aria-pressed={topic === 'tip'} onClick={() => setTopic('tip')}>
          <svg viewBox="0 0 24 24" width="1.1em" height="1.1em" fill="#d3222f" aria-hidden="true"><path d="M12 21S3 15 3 8.700A5 5 0 0 1 12 6a5 5 0 0 1 9 2.700C21 15 12 21 12 21z" /></svg>
          Tip the developer
        </button>
      )}
    </div>
  );
}
