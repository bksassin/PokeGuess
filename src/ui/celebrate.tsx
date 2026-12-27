import { useEffect, useState, type CSSProperties } from 'react';
import { REGIONS } from '../game/dex';
import type { RegionPrize } from '../game/regions';
import type { BADGES } from '../game/rules';

const COLORS = ['#ffcb1f', '#2a8fd6', '#ffffff', '#54e06a', '#e8486a'];

/** Falls once over the whole screen when a run sets a new best score. */
export const Confetti = () => (
  <div className="confetti" aria-hidden="true">
    {Array.from({ length: 36 }, (_, i) => (
      <i key={i} style={{ left: `${(i * 37) % 100}%`, background: COLORS[i % COLORS.length], animationDelay: `${(i * 53) % 700}ms`, '--spin': `${200 + ((i * 97) % 500)}deg`, '--drift': `${((i * 29) % 21) - 10}vw` } as CSSProperties} />
    ))}
  </div>
);

export const BadgeWon = ({ badge }: { badge: (typeof BADGES)[number] }) => (
  <div className="badge-won" role="status" style={{ '--badge': badge.color } as CSSProperties}>
    <i /><strong>{badge.name}</strong><span>New badge: you can now keep {badge.slots} cards</span>
  </div>
);

/** Half or all of a region's Pokémon were found. */
export const RegionWon = ({ prize: { region, what, packs } }: { prize: RegionPrize }) => (
  <div className="badge-won region-won" role="status" style={{ '--badge': what === 'all' ? '#ffcb1f' : '#5db4f0' } as CSSProperties}>
    <i /><strong>{what === 'all' ? `${REGIONS[region].name} complete!` : `Half of ${REGIONS[region].name}!`}</strong><span>You found {what === 'all' ? 'every Pokémon' : 'half the Pokémon'} there and won {packs} {packs === 1 ? 'pack' : 'packs'}</span>
  </div>
);

/** Counts up from zero to a final score. */
export function useCountUp(target: number, ms = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setValue(target);
    const start = performance.now();
    const timer = setInterval(() => {
      const k = Math.min(1, (performance.now() - start) / ms);
      setValue(Math.round((target * (1 - (1 - k) ** 3)) / 5) * 5);
      if (k === 1) { setValue(target); clearInterval(timer); }
    }, 33);
    return () => clearInterval(timer);
  }, [target, ms]);
  return value;
}
