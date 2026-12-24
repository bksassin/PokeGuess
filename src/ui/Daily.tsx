import { useEffect, useState, type ReactNode } from 'react';
import { DAILY_CARDS } from '../game/daily';
import type { Mark, Run, Save } from '../game/rules';

const SQUARES: Record<Mark, string> = { first: '🟩', second: '🟨', miss: '🟥' };
const SAID: Record<Mark, string> = { first: 'first try', second: 'second try', miss: 'missed' };

/** Days in a row, as long as the latest was today or yesterday. */
export const streakNow = ({ dailyRecord: { last, streak } }: Save, day: number) => (last >= day - 1 ? streak : 0);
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
export function DailyDone({ save, run, day, say, children }: { save: Save; run: Run; day: number; say: (text: string) => void; children?: ReactNode }) {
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
      <div className="actions push">{children}<button className="key key-yellow" onClick={share}>Share result</button></div>
    </>
  );
}

/** Right page of the mode screen when the Daily is chosen. */
export function DailySide({ save, day, begin, say }: { save: Save; day: number; begin: () => void; say: (text: string) => void }) {
  const run = save.daily?.day === day ? save.daily : null;
  const streak = streakNow(save, day);
  if (run?.marks!.length === DAILY_CARDS) return <div className="panel daily"><h2>Daily #{day}</h2><DailyDone {...{ save, run, day, say }} /></div>;
  return (
    <div className="panel daily">
      <h2>Daily #{day} {streak > 1 && <small>{days(streak)}</small>}</h2>
      <p>Ten cards, the same ones for everyone today. You get one try, with two guesses per card and no lives to lose.</p>
      {run && run.marks!.length > 0 && <><Marks marks={run.marks!} /><p>{run.score} points so far.</p></>}
      <div className="actions push"><button className="key key-yellow" onClick={begin}>{run ? 'Continue' : 'Start'}</button></div>
    </div>
  );
}
