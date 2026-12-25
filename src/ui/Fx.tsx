import type { CSSProperties } from 'react';
import type { Fx as Name } from '../game/rewards';

/** What drifts over a color, if anything. */
const BITS: Partial<Record<Name, 'star' | 'snow' | 'petal' | 'ember'>> = {
  midnight: 'star', galaxy: 'star', prism: 'star', gold: 'star', master: 'star', aurora: 'star', frost: 'snow', blossom: 'petal', magma: 'ember',
};

/**
 * The effect on a rare Pokédex color, cut to the shape of the shell. It lies under the screen,
 * so it never covers a card. Only movement and opacity change, which phones draw for free.
 */
export function Fx({ name, d }: { name: Name; d: string }) {
  const bit = BITS[name];
  return (
    <div className="fx" data-fx={name} style={{ clipPath: `path("${d}")` }} aria-hidden="true">
      <i className="fx-glow" />
      {bit && Array.from({ length: 14 }, (_, i) => (
        <b key={i} className={`bit bit-${bit}`} style={{ left: `${(i * 61 + 7) % 97}%`, top: `${(i * 37 + 4) % 95}%`, '--size': `${7 + ((i * 5) % 9)}px`, animationDelay: `${-((i * 1.7) % 6)}s` } as CSSProperties} />
      ))}
    </div>
  );
}
