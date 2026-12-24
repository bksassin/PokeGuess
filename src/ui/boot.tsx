import { useEffect, useState } from 'react';
import { warmUp } from '../game/cards';
import { FAN } from './Dex';
import { Ball } from './icons';

const SHOW_FOR = 2300;
const GIVE_UP = 5000;

const picture = (src: string) => new Promise<void>((done) => {
  const img = new Image();
  img.onload = img.onerror = () => done();
  img.src = src;
});

/**
 * The power-on sequence. It ends once it has played and everything is loaded, after
 * five seconds at the latest, or at once on a tap or key press.
 */
export function useBoot() {
  const [on, setOn] = useState(true);
  const [loaded, setLoaded] = useState(0);
  const total = FAN.length + 2;

  useEffect(() => {
    let live = true;
    const finish = () => live && setOn(false);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const jobs = [warmUp().catch(() => {}), picture('/logo.png'), ...FAN.map(picture)];
    jobs.forEach((job) => job.then(() => live && setLoaded((n) => n + 1)));
    const played = new Promise((r) => setTimeout(r, calm ? 0 : SHOW_FOR));
    Promise.all([played, ...jobs]).then(finish);
    const limit = setTimeout(finish, GIVE_UP);
    window.addEventListener('pointerdown', finish);
    window.addEventListener('keydown', finish);
    return () => {
      live = false;
      setLoaded(0);
      clearTimeout(limit);
      window.removeEventListener('pointerdown', finish);
      window.removeEventListener('keydown', finish);
    };
  }, []);

  return { on, progress: Math.min(1, loaded / total) };
}

export function BootScreen({ progress }: { progress: number }) {
  return (
    <div className="menu boot" role="status">
      <Ball />
      <strong>Waking up the Pokédex</strong>
      <div className="boot-bar" aria-hidden="true"><i style={{ transform: `scaleX(${progress})` }} /></div>
      <small>Tap to skip</small>
    </div>
  );
}
