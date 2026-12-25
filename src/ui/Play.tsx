import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { countFound, REGIONS } from '../game/dex';
import { GUESSES, POINTS, RARE_BONUS, START_LIVES, badgeFor, bestFor, nextBadge, rareTier, slotsFor, timesFor, type Action, type Run, type Save } from '../game/rules';
import { useCountUp } from './celebrate';
import { DAILY_CARDS } from '../game/daily';
import { foundBySet, setById } from '../game/sets';
import { packsLeft } from '../game/rewards';
import { DailyDone } from './Daily';
import { LevelBar } from './Packs';
import { Ball } from './icons';
import { Zoom } from './Zoom';

/** How hot a streak looks: warm from 3, then with every step in points. */
export const heatOf = (streak: number) => (streak >= 10 ? 3 : streak >= 5 ? 2 : streak >= 3 ? 1 : 0);
/** Some rarities come as MEGA_ATTACK_RARE. */
export const rarityName = (rarity: string) => (rarity.includes('_') ? rarity.toLowerCase().replace(/_/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase()) : rarity);

const dexNo = (n: number) => String(n).padStart(4, '0');

export function PlayMain({ run, failed, retry }: { run: Run | null; failed: boolean; retry: () => void }) {
  const q = run?.question;
  const [readingId, setReadingId] = useState<string | null>(null);
  if (!run || !q) {
    return (
      <div className="screen screen-wait" role="status">
        {failed ? (
          <>
            <p>The card database isn't answering.</p>
            <button className="key key-yellow" onClick={retry}>Try again</button>
          </>
        ) : (
          <><Ball /><p>Finding a card…</p></>
        )}
      </div>
    );
  }
  const { card } = q;
  const shown = run.result !== null;
  const reading = shown && readingId === card.id;
  const typeKnown = shown || run.hint;
  const rows: [string, string | null][] = [
    ['No.', shown ? dexNo(card.dex) : null],
    ['Type', typeKnown ? card.types.join(' / ') : null],
    ['Stage', typeKnown ? card.stage : null],
    ['HP', shown ? card.hp : null],
    ['Set', shown ? card.set : null],
    ['Year', shown ? card.year : null],
  ];
  const message = run.result === 'right' ? `Correct! It's ${card.name}.`
    : run.result === 'wrong' ? `It was ${card.name}.`
    : run.wrong.length ? 'Not that one. One more try!'
    : `Who's that ${run.region === undefined ? '' : `${REGIONS[run.region].name} `}Pokémon?`;

  return (
    <div className={`screen screen-card ${shown ? 'is-shown' : ''} ${reading ? 'is-reading' : ''}`}>
      <figure className={`card ${shown ? 'card-shown' : ''} card-${run.result ?? 'open'}`} data-rare={shown ? rareTier(card.rarity) : undefined} data-miss={run.wrong.length} key={card.id}>
        <img className="card-under" src={card.image} alt="" draggable={false} />
        <img className="card-face" src={card.image} alt={shown ? `${card.name} card` : 'Blurred Pokémon card'} draggable={false} />
        <span className="card-name"><img src={card.image} alt="" draggable={false} /></span>
        {shown && <Zoom card={card} />}
      </figure>
      <strong className="message" role="status">{message}</strong>
      <dl className="readout">
        {rows.map(([label, value]) => (
          <div key={label} className={value ? 'known' : ''}><dt>{label}</dt><dd>{value ?? '???'}{label === 'No.' && run.result === 'right' && run.fresh && <mark>New!</mark>}</dd></div>
        ))}
      </dl>
      {shown && card.flavor && <Story key={`story-${card.id}`} text={card.flavor} open={reading} toggle={() => setReadingId(reading ? null : card.id)} />}
    </div>
  );
}

/** The card's description. When it doesn't fit, a button gives it the space the details were using. */
export function Story({ text, open, toggle }: { text: string; open: boolean; toggle: () => void }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    if (open) return;
    const el = ref.current!;
    const box = el.parentElement!;
    // Measured against the whole space, so the button itself never makes the text "too long".
    const check = () => setCut(el.scrollHeight > box.clientHeight + 1);
    check();
    const watcher = new ResizeObserver(check);
    watcher.observe(box);
    return () => watcher.disconnect();
  }, [open, text]);
  return (
    <div className={`story ${cut && !open ? 'is-cut' : ''}`}>
      <p ref={ref}>{text}</p>
      {(cut || open) && <button onClick={toggle} aria-expanded={open}>{open ? 'Show details' : 'Read more'}</button>}
    </div>
  );
}

interface SideProps { save: Save; dispatch: (a: Action) => void; restart: () => void; close: () => void; join: () => void; showRanks: (kind: 'best' | 'daily') => void; avatar: string | null; wear: (image: string) => void; day: number; say: (text: string) => void; openPacks: () => void }

export function PlaySide({ save, dispatch, restart, close, join, showRanks, avatar, wear, day, say, openPacks }: SideProps) {
  const run = save.run;
  const [swapping, setSwapping] = useState(false);
  const cardId = run?.question?.card.id;
  useEffect(() => setSwapping(false), [cardId]);
  if (!run) return null;
  const q = run.question;
  const slots = slotsFor(save.bestCards);
  const caught = !!q && save.caught.some((c) => c.id === q.card.id);
  const full = save.caught.length >= slots;

  if (run.over && run.day) {
    return (
      <div className="panel daily">
        <h2>Daily #{run.day} done!</h2>
        <DailyDone {...{ save, run, day, say, openPacks }}>
          <button className="key key-white" onClick={() => (save.owner ? showRanks('daily') : join())}>{save.owner ? 'Leaderboard' : 'Sign in to rank'}</button>
        </DailyDone>
      </div>
    );
  }
  if (run.over) return <Results save={save} run={run} {...{ restart, close, join, showRanks, openPacks }} />;

  if (swapping && q) {
    return (
      <div className="panel">
        <h2>Storage is full</h2>
        <p>Pick a card to release and make room for {q.card.name}.{save.caught.some((c) => c.image === avatar) && ' The outlined one is your avatar.'}</p>
        <div className="grid scroll">
          {save.caught.map((c) => (
            <button key={c.id} className={`slot ${c.image === avatar ? 'slot-avatar' : ''}`} onClick={() => { dispatch({ type: 'catch', release: c.id }); setSwapping(false); }}>
              <img src={c.image} alt={`Release ${c.name}`} loading="lazy" />
            </button>
          ))}
        </div>
        <button className="key key-white" onClick={() => setSwapping(false)}>Keep my cards</button>
      </div>
    );
  }

  return (
    <div className="panel play">
      <div className="status">
        <div className="lcd"><span>Score</span><b key={run.score}>{run.score}</b>{run.result === 'right' && !!run.gained && <i className="gain" key={run.cards} aria-hidden="true">+{run.gained}</i>}</div>
        <div className="lcd"><span>Card</span><b>{run.cards + (run.result ? 0 : 1)}{run.day && ` / ${DAILY_CARDS}`}</b></div>
        <div className="lcd streak" data-heat={heatOf(run.streak)}><span>{!run.day && timesFor(run.streak) > 1 ? `Points ×${timesFor(run.streak)}` : 'Streak'}</span><b key={run.streak}>{run.streak}</b></div>
        {!run.day && <div className="lives" role="img" aria-label={`${run.lives} of ${START_LIVES} lives left`}>
          {Array.from({ length: START_LIVES }, (_, i) => <Ball key={i} empty={i >= run.lives} />)}
        </div>}
      </div>

      <LevelBar xp={save.xp} />

      <div className="answers">
        {(q?.choices ?? ['', '', '', '']).map((name, i) => {
          const right = !!run.result && name === q?.card.name;
          const wrong = run.wrong.includes(name);
          return (
            <button
              key={name || i}
              className={`key key-blue answer ${right ? 'is-right' : ''} ${wrong ? 'is-wrong' : ''}`}
              disabled={!q || !!run.result || wrong}
              onClick={() => dispatch({ type: 'answer', name, date: new Date().toISOString() })}
            >
              <kbd>{i + 1}</kbd><span>{name || '\u00a0'}</span>
              {right && <em>{run.result === 'right' && run.gained ? `+${run.gained}` : 'Right'}</em>}{wrong && <em>Miss</em>}
            </button>
          );
        })}
      </div>

      <div className="actions">
        {run.result ? (
          <>
            {run.result === 'right' && (caught ? (
              <button className="key key-white" disabled={avatar === q.card.image} onClick={() => wear(q.card.image)}>{avatar === q.card.image ? 'Your avatar' : 'Use as avatar'}</button>
            ) : (
              <button className="key key-white" disabled={!slots} onClick={() => (!save.owner ? join() : full ? setSwapping(true) : dispatch({ type: 'catch' }))}>
                {slots ? (save.owner ? 'Catch card' : 'Sign in to catch') : 'Catch at 10 cards'}
              </button>
            ))}
            <button className="key key-yellow" onClick={() => dispatch({ type: 'next' })}>{run.marks?.length === DAILY_CARDS ? 'See result' : 'Next card'}</button>
          </>
        ) : (
          <>
            <button className="key key-white" disabled={!q || run.hint || run.score < POINTS.hint} onClick={() => dispatch({ type: 'hint' })}>
              {run.hint ? 'Hint shown' : 'Hint'}<small>−{POINTS.hint}</small>
            </button>
            {!run.day && <button className="key key-white" disabled={!q || run.score < POINTS.skip} onClick={() => dispatch({ type: 'skip' })}>
              Skip<small>−{POINTS.skip}</small>
            </button>}
          </>
        )}
      </div>
    </div>
  );
}

export const isRecord = (save: Save) => !!save.run?.over && !save.run.day && save.run.score > 0 && save.run.score >= bestFor(save, save.run);

function Results({ save, run, restart, close, join, showRanks, openPacks }: Omit<SideProps, 'dispatch' | 'avatar' | 'wear' | 'day' | 'say'> & { run: Run }) {
  const badge = badgeFor(save.bestCards);
  const next = nextBadge(save.bestCards);
  const record = isRecord(save);
  const counted = useCountUp(run.score);
  const region = run.region === undefined ? null : REGIONS[run.region];
  const set = run.set === undefined ? null : setById(run.set);
  const place = region ?? set;
  const packs = packsLeft(save);
  return (
    <div className={`panel results ${record ? 'is-record' : ''}`}>
      <h2>{record ? `New ${region ? `${region.name} best` : set ? 'best for this set' : 'best score'}!` : 'Out of lives'} <small>{run.cards} {run.cards === 1 ? 'card' : 'cards'}</small></h2>
      <div className="big-lcd"><b>{counted}</b><span>{record ? 'points' : `points · best ${bestFor(save, run)}`} · streak {run.bestStreak}</span></div>
      <p>{badge ? `Badge: ${badge.name}. ` : ''}{next ? `Reach ${next.cards} cards in one run for ${next.name}.` : 'Every badge earned.'}</p>
      {region && <p>{region.name} Pokémon found: {countFound(save.found, region.from, region.to)} of {region.to - region.from + 1}.</p>}
      {set && <p>{set.name}: {Math.min(set.cards, foundBySet(save.found).get(set.id)?.size ?? 0)} of {set.cards} cards found.</p>}
      {packs > 0 || place ? null : save.owner
        ? <button className="key key-white" onClick={() => showRanks('best')}>See the leaderboard</button>
        : run.score > 0 && <button className="key key-white" onClick={join}>Sign in to post this score</button>}
      <div className="actions">
        {packs > 0 ? <button className="key key-white" onClick={openPacks}>Open {packs > 1 ? `${packs} packs` : 'your pack'}</button> : <button className="key key-white" onClick={close}>Menu</button>}
        <button className="key key-yellow" onClick={restart}>Play again</button>
      </div>
    </div>
  );
}

export function HelpMain() {
  return (
    <div className="screen screen-text scroll" tabIndex={0}>
      <h2>How to play</h2>
      <p>A real Pokémon card appears out of focus. Pick its name from four answers.</p>
      <p>You get {GUESSES} guesses per card. A miss sharpens the picture; a second miss costs a life and ends your streak. You have {START_LIVES} lives.</p>
      <table><tbody>
        <tr><th>Right first try</th><td>+{POINTS.first}</td></tr>
        <tr><th>Right second try</th><td>+{POINTS.second}</td></tr>
        <tr><th>5 in a row</th><td>×2</td></tr>
        <tr><th>10 in a row</th><td>×3</td></tr>
        <tr><th>Rare card</th><td>+{RARE_BONUS[1]} to +{RARE_BONUS[3]}</td></tr>
        <tr><th>Hint: type and stage</th><td>−{POINTS.hint}</td></tr>
        <tr><th>Skip the card</th><td>−{POINTS.skip}</td></tr>
      </tbody></table>
    </div>
  );
}

export function HelpSide() {
  return (
    <div className="panel scroll" tabIndex={0}>
      <h2>Collecting</h2>
      <p>Every card earns XP. You get a pack for finishing the Daily, at level 2, and every third level after that. Packs hold avatars, Pokédex colors and frames.</p>
      <p>Every card you name correctly goes in your Pokédex. Find all 1,025 Pokémon to finish it.</p>
      <p>Catch the cards you like best and use any of them as your avatar. You need an account and a badge. Badges come from how many cards you get through in one run, and each gives you more room.</p>
      <p>Generation and Sets help you find what's missing. The Daily is ten cards, the same for everyone, one try a day.</p>
      <p>Closing the Pokédex pauses your run. Your progress is saved on this device.</p>
      <p className="keys-note">Keyboard: 1–4 to answer, H for a hint, S to skip, Enter for the next card, Esc to close.</p>
      <p className="fine">A fan-made game, not affiliated with or endorsed by Nintendo, Creatures, GAME FREAK or The Pokémon Company. Card data and pictures: Pokémon TCG API.</p>
    </div>
  );
}
