import { countFound, REGIONS } from '../game/dex';
import { bestFor, type Save } from '../game/rules';

export type Mode = 'classic' | 'generation';

/** Left page: which way to play. */
export function ModesMain({ save, mode, setMode }: { save: Save; mode: Mode; setMode: (m: Mode) => void }) {
  return (
    <div className="screen modes">
      <h2>Choose a mode</h2>
      <button aria-pressed={mode === 'classic'} onClick={() => setMode('classic')}>
        <strong>Classic</strong><span>Every Pokémon, all mixed together.</span>
        {save.best > 0 && <small>Best {save.best}</small>}
      </button>
      <button aria-pressed={mode === 'generation'} onClick={() => setMode('generation')}>
        <strong>Generation</strong><span>Pick a region and hunt for the ones you're missing.</span>
      </button>
    </div>
  );
}

interface SideProps { save: Save; mode: Mode; region: number; setRegion: (i: number) => void; begin: (region?: number) => void }

/** Right page: the chosen mode, its best score and the button to start. */
export function ModesSide({ save, mode, region, setRegion, begin }: SideProps) {
  const paused = !!save.run && !save.run.over && (save.run.cards > 0 || !!save.run.wrong.length);
  const best = bestFor(save, mode === 'generation' ? region : undefined);
  const name = REGIONS[region].name;
  return (
    <div className="panel">
      <h2>{mode === 'classic' ? 'Classic' : name} {best > 0 && <small>Best {best}</small>}</h2>
      {mode === 'classic' ? (
        <p>Cards from every set and generation. This is the score that goes on the leaderboard.</p>
      ) : (
        <div className="regions" role="group" aria-label="Region">
          {REGIONS.map((r, i) => (
            <button key={r.name} aria-pressed={i === region} onClick={() => setRegion(i)}>
              <strong>{r.name}</strong><span>{countFound(save.found, r.from, r.to)} / {r.to - r.from + 1}</span>
            </button>
          ))}
        </div>
      )}
      {paused && <p>Starting ends your paused run. Its score is kept.</p>}
      <div className="actions push"><button className="key key-yellow" onClick={() => begin(mode === 'generation' ? region : undefined)}>{mode === 'classic' ? 'Start' : `Start ${name}`}</button></div>
    </div>
  );
}
