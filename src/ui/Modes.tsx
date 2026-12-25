import { countFound, REGIONS } from '../game/dex';
import { bestFor, type Save, type Where } from '../game/rules';
import { setById } from '../game/sets';
import { DailySide } from './Daily';
import { SetList } from './Sets';

export type Mode = 'classic' | 'generation' | 'sets' | 'daily';

const MODES: [Mode, string, string][] = [
  ['classic', 'Classic', 'Every Pokémon'],
  ['daily', 'Daily', 'Ten cards a day'],
  ['generation', 'Generation', 'One region'],
  ['sets', 'Sets', 'One card set'],
];

/** Left page: which way to play. */
export function ModesMain({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  return (
    <div className="screen modes-screen">
      <h2>Choose a mode</h2>
      <div className="modes">
        {MODES.map(([id, name, about]) => (
          <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}><strong>{name}</strong><span>{about}</span></button>
        ))}
      </div>
    </div>
  );
}

interface SideProps {
  save: Save; mode: Mode; region: number; setRegion: (i: number) => void; set: string; setSet: (id: string) => void;
  day: number; begin: (where: Where) => void; beginDaily: () => void; say: (text: string) => void; openPacks: () => void;
}

/** Right page: the chosen mode, its best score and the button to start. */
export function ModesSide({ save, mode, region, setRegion, set, setSet, day, begin, beginDaily, say, openPacks }: SideProps) {
  if (mode === 'daily') return <DailySide {...{ save, day, say, openPacks }} begin={beginDaily} />;
  const paused = !!save.run && !save.run.over && (save.run.cards > 0 || !!save.run.wrong.length);
  const where: Where = mode === 'generation' ? { region } : mode === 'sets' ? { set } : {};
  const best = bestFor(save, where);
  const name = mode === 'classic' ? 'Classic' : mode === 'sets' ? setById(set)!.name : REGIONS[region].name;
  return (
    <div className="panel">
      {/* The list of sets needs the room; the button says which one is chosen. */}
      {mode !== 'sets' && <h2>{name} {best > 0 && <small>Best {best}</small>}</h2>}
      {mode === 'classic' && <p>Cards from every set and generation. This is the score that goes on the leaderboard.</p>}
      {mode === 'generation' && (
        <div className="regions" role="group" aria-label="Region">
          {REGIONS.map((r, i) => (
            <button key={r.name} aria-pressed={i === region} onClick={() => setRegion(i)}>
              <strong>{r.name}</strong><span>{countFound(save.found, r.from, r.to)} / {r.to - r.from + 1}</span>
            </button>
          ))}
        </div>
      )}
      {mode === 'sets' && <SetList found={save.found} chosen={set} pick={setSet} />}
      {paused && <p className="paused-note">Starting ends your paused run. Its score is kept.</p>}
      <div className="actions push"><button className="key key-yellow start" onClick={() => begin(where)}><span>{mode === 'classic' ? 'Start' : `Start ${name}`}</span>{mode === 'sets' && best > 0 && <small>Best {best}</small>}</button></div>
    </div>
  );
}
