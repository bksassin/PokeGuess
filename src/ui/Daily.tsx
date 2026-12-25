import { useEffect, useState, type ReactNode } from 'react';
import { DAILY_CARDS } from '../game/daily';
import { itemById, nextBigDay, packsLeft } from '../game/rewards';
import { streakBefore, type Mark, type Run, type Save } from '../game/rules';

const SQUARES: Record<Mark, string> = { first: '🟩', second: '🟨', miss: '🟥' };
const SAID: Record<Mark, string> = { first: 'first try', second: 'second try', miss: 'missed' };

/** Days in a row, as long as playing today keeps it going. */
export const streakNow = ({ dailyRecord }: Save, day: number) => (dailyRecord.last >= day ? dailyRecord.streak : streakBefore(dailyRecord, day));

/** What the next days are worth. */
function Ahead({ streak }: { streak: number }) {
  const big = nextBigDay(streak);
  const item = itemById(big.item);
  return <p className="ahead">Day {big.day} in a row: <strong>{big.packs} packs{item && ` and the ${item.name} ${item.kind === 'skin' ? 'color' : 'frame'}`}</strong></p>;
}
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'} in a row`;

export function Marks({ marks }: { marks: Mark[] }) {
  return (
    <ol className="marks" aria-label="Your ten cards">
      {Array.from({ length: DAILY_CARDS }, (_, i) => <li key={i} className={marks[i] ?? ''} aria-label={`Card ${i + 1}: ${marks[i] ? SAID[marks[i]] : 'not played'}`} />)}
    </ol>
  );
}

/** What gets shared: how it went, without giving away the cards. */
export function shareText(run: Run, streak: number) {
  const row = run.marks!.map((m) => SQUARES[m]).join('');
  return `PokéGuess Daily #${run.day}\n${row}\n${run.score} points${streak > 1 ? `, ${days(streak)}` : ''}\nhttps://whatsthatpokemon.com`;
}

function untilTomorrow() {
  const now = new Date();
  const minutes = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()) / 60000);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
}

/** A finished Daily: the score, how each card went, and a way to share it. */
export function DailyDone({ save, run, day, say, openPacks, children }: { save: Save; run: Run; day: number; say: (text: string) => void; openPacks: () => void; children?: ReactNode }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(timer);
  }, []);
  const streak = streakNow(save, day);
  const right = run.marks!.filter((m) => m !== 'miss').length;
  const share = async () => {
    const text = shareText(run, streak);
    // Phones have a share sheet; on computers copying is what people expect.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      say('Result copied');
    } catch {
      say("Couldn't copy the result");
    }
  };
  return (
    <>
      <div className="big-lcd"><b>{run.score}</b><span>{right} of {DAILY_CARDS} right{streak > 1 && ` · ${days(streak)}`}</span></div>
      <Marks marks={run.marks!} />
      <p>{run.day === day ? `Next Daily in ${untilTomorrow()}.` : "Today's Daily is ready."}</p>
      <Ahead streak={streak} />
      <div className="actions push">
        {packsLeft(save) > 0 ? <button className="key key-white" onClick={share}>Share result</button> : children}
        {packsLeft(save) > 0 ? <button className="key key-yellow" onClick={openPacks}>Open your {packsLeft(save) > 1 ? 'packs' : 'pack'}</button> : <button className="key key-yellow" onClick={share}>Share result</button>}
      </div>
    </>
  );
}

/** Right page of the mode screen when the Daily is chosen. */
export function DailySide({ save, day, begin, say, openPacks }: { save: Save; day: number; begin: () => void; say: (text: string) => void; openPacks: () => void }) {
  const run = save.daily?.day === day ? save.daily : null;
  const streak = streakNow(save, day);
  if (run?.marks!.length === DAILY_CARDS) return <div className="panel daily"><h2>Daily #{day}</h2><DailyDone {...{ save, run, day, say, openPacks }} /></div>;
  const saved = streak > 0 && save.dailyRecord.last === day - 2;
  return (
    <div className="panel daily">
      <h2>Daily #{day} {streak > 1 && <small>{days(streak)}</small>}</h2>
      <p>Ten cards, the same ones for everyone today. One try, two guesses per card, and a pack when you finish.</p>
      {saved && <p><strong>You missed yesterday, but your streak is safe if you play today.</strong></p>}
      <Ahead streak={streak} />
      {run && run.marks!.length > 0 && <><Marks marks={run.marks!} /><p>{run.score} points so far.</p></>}
      <div className="actions push"><button className="key key-yellow" onClick={begin}>{run ? 'Continue' : 'Start'}</button></div>
    </div>
  );
}
