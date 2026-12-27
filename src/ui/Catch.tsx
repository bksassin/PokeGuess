import { useEffect } from 'react';
import { play, type Effect } from '../sound';
import { Star } from './icons';

/** What is heard and felt while a card is caught, in ms. The moves in styles.css (.catch) keep the same time. */
const BEATS: [number, Effect][] = [[0, 'throw'], [460, 'suck'], [1220, 'wobble'], [1560, 'wobble'], [1900, 'wobble'], [2260, 'catch']];
/** How long it takes in all. */
export const CATCH_MS = 2900;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A ball flies at the card, takes it in, wobbles three times and shuts. The card is already kept, so moving on early is fine. */
export function Catch({ done }: { done: () => void }) {
  useEffect(() => {
    if (calm()) { play('catch'); return done(); }
    const timers = BEATS.map(([at, what]) => setTimeout(() => { play(what); if (what === 'catch') done(); }, at));
    return () => timers.forEach(clearTimeout);
    // Once per catch.
  }, []);
  return (
    <div className="catch" aria-hidden="true">
      <i className="catch-flash" />
      <svg className="catch-ball" viewBox="0 0 24 24">
        <path d="M2 12a10 10 0 0 0 20 0z" className="ball-low ball-line" />
        <g><path d="M2 12a10 10 0 0 1 20 0z" className="ball-top ball-line" /><path d="M6 8.500a7 7 0 0 1 4-3.500" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.500" strokeLinecap="round" /><circle cx="12" cy="12" r="3.200" className="ball-low ball-line" /></g>
      </svg>
      {Array.from({ length: 8 }, (_, i) => <span key={i} style={{ rotate: `${i * 45}deg` }}><Star /></span>)}
    </div>
  );
}
