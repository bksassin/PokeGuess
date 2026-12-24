import { useCallback, useEffect, useRef, useState } from 'react';
import { AVATARS } from '../game/accounts';
import { warmUp } from '../game/cards';
import { FAN } from './Dex';
import { Ball } from './icons';
import { bootScale, type Layout } from './layout';

/** Cards that circle the Pokédex. The last few wait until everything has loaded. */
const DECK = AVATARS;
const HELD_BACK = 3;
const GIVE_UP = 6000;
const LONGEST = 11000;

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const picture = (src: string) => new Promise<void>((done) => {
  const img = new Image();
  img.onload = img.onerror = () => done();
  img.src = src;
});

/**
 * The opening scene. It ends when every card has gone into the Pokédex, which needs the
 * game to have loaded (or six seconds to have passed), or at once on a tap or key press.
 */
export function useBoot() {
  const [on, setOn] = useState(true);
  /** Stays a moment longer than `on`, so the scene can fade. */
  const [staged, setStaged] = useState(() => !calm());
  const [ready, setReady] = useState(false);
  const [fed, setFed] = useState(0);
  const finish = useCallback(() => setOn(false), []);

  useEffect(() => {
    let live = true;
    const load = () => live && setReady(true);
    Promise.all([warmUp().catch(() => {}), picture('/logo.png'), ...FAN.map(picture)]).then(load);
    const limit = setTimeout(load, GIVE_UP);
    const last = setTimeout(finish, LONGEST);
    window.addEventListener('pointerdown', finish);
    window.addEventListener('keydown', finish);
    return () => {
      live = false;
      clearTimeout(limit);
      clearTimeout(last);
      window.removeEventListener('pointerdown', finish);
      window.removeEventListener('keydown', finish);
    };
  }, [finish]);

  useEffect(() => { if (ready && !staged) finish(); }, [ready, staged, finish]);
  useEffect(() => {
    if (on) return;
    document.body.classList.remove('waking');
    const timer = setTimeout(() => setStaged(false), 450);
    return () => clearTimeout(timer);
  }, [on]);

  return { on, staged, ready, fed, setFed, finish, progress: on ? fed / DECK.length : 1 };
}


const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (k: number) => 1 - (1 - k) ** 3;
const easeInOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);

// Seconds.
const FIRST_FEED = 1.3;
const FEED_GAP = 0.2;
const FLY = 0.55;
const DROP = 0.2;
const REST = 0.45;

interface Pose { x: number; y: number; tilt: number; flip: number; size: number }
interface StageProps { layout: Layout; ready: boolean; leaving: boolean; onFed: (n: number) => void; onDone: () => void }

/** Cards spiral in, circle the Pokédex, then drop into its top one at a time. */
export function BootStage({ layout, ready, leaving, onFed, onDone }: StageProps) {
  const stage = useRef<HTMLDivElement>(null);
  const now = useRef({ layout, ready, onFed, onDone });
  now.current = { layout, ready, onFed, onDone };

  useEffect(() => {
    const el = stage.current!;
    const cards = [...el.querySelectorAll<HTMLElement>('.boot-card')];
    const glow = el.querySelector<HTMLElement>('.boot-glow')!;
    const dex = el.parentElement!.querySelector<HTMLElement>('.dex');
    const lens = dex?.querySelector<HTMLElement>('.lens');
    const left: ({ at: number; from: Pose } | null)[] = cards.map(() => null);
    let clock = 0;
    let before = performance.now();
    let nextFeed = FIRST_FEED;
    let fed = 0;
    let doneAt = 0;
    let frame = 0;

    const draw = (time: number) => {
      // A stalled frame slows the scene down instead of skipping part of it.
      clock += Math.min(0.05, (time - before) / 1000);
      before = time;
      const { layout: { width, height, portrait }, ready: loaded } = now.current;
      const [w, h] = [el.clientWidth, el.clientHeight];
      const s = bootScale(portrait);
      const [dw, dh] = [(width * s) / 2, (height * s) / 2];
      const cw = Math.min(104, Math.max(44, dw * 0.52), ((h / 2 - dh) * 1.15) / 1.396);
      const ch = cw * 1.396;
      const rx = Math.min(dw + cw * (portrait ? 0.95 : 1.5), w / 2 - cw * 0.15);
      const ry = Math.min(dh + ch * 0.75, h / 2 - ch * 0.1);
      const mouth = -dh - ch * 0.62;
      el.style.setProperty('--card', `${cw}px`);
      glow.style.transform = `translate(-50%, -50%) translateY(${-dh}px)`;
      glow.style.width = `${dw * 1.5}px`;

      const next = left.indexOf(null);
      if (next >= 0 && clock >= nextFeed && (loaded || next < cards.length - HELD_BACK)) nextFeed = clock + FEED_GAP;
      else if (next >= 0 && clock >= nextFeed) nextFeed = clock;

      cards.forEach((card, i) => {
        const arrive = easeOut(clamp((clock - i * 0.05) / 1.1));
        const angle = (i / cards.length) * Math.PI * 2 + clock * 1.35 - (1 - arrive) * 1.6;
        const far = 1 + (1 - arrive) * 1.5;
        let pose: Pose = {
          x: Math.cos(angle) * rx * far,
          y: Math.sin(angle) * ry * far + Math.sin(clock * 2.4 + i * 2) * 5,
          tilt: Math.cos(angle) * 14 + Math.sin(clock * 1.7 + i) * 5,
          flip: clock * 95 + i * 67,
          size: 0.92 + Math.sin(angle) * 0.12,
        };
        if (i === next && nextFeed === clock + FEED_GAP) left[i] = { at: clock, from: pose };
        const go = left[i];
        let alpha = clamp((clock - i * 0.05) * 4);
        if (go) {
          const { from } = go;
          const t = clock - go.at;
          const k = easeInOut(clamp(t / FLY));
          const drop = clamp((t - FLY) / DROP) ** 2;
          const bend = 2 * k * (1 - k);
          const flat = Math.round(from.flip / 360 + 0.5) * 360;
          pose = {
            x: (1 - k) ** 2 * from.x + bend * from.x * 0.7,
            y: (1 - k) ** 2 * from.y + bend * (mouth - ch * 0.5) + k * k * mouth + drop * ch * 1.2,
            tilt: from.tilt * (1 - k),
            flip: from.flip + (flat - from.flip) * k,
            size: from.size + (1 - from.size) * k - drop * 0.12,
          };
          if (drop === 1) {
            alpha = 0;
            if (i >= fed) {
              fed = i + 1;
              now.current.onFed(fed);
              dex?.animate({ translate: ['0 0', '0 6px', '0 0'] }, { duration: 190, easing: 'ease-out' });
              lens?.animate({ filter: ['brightness(1.8)', 'brightness(1)'] }, { duration: 300 });
              glow.animate({ opacity: [1, 0.35] }, { duration: 320 });
              if (fed === cards.length) doneAt = clock + REST;
            }
          }
        }
        card.style.opacity = String(alpha);
        card.style.zIndex = go ? '2' : '1';
        card.style.transform = `translate(-50%, -50%) translate(${pose.x}px, ${pose.y}px) perspective(700px) rotate(${pose.tilt}deg) rotateY(${pose.flip}deg) scale(${pose.size})`;
      });

      if (doneAt && clock >= doneAt) { doneAt = Infinity; now.current.onDone(); }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="boot-stage" ref={stage} data-leaving={leaving} aria-hidden="true">
      <div className="boot-glow" />
      {DECK.map((src) => (
        <div className="boot-card" key={src}>
          <span className="boot-back"><Ball /></span>
          <img src={src} alt="" draggable={false} onLoad={(e) => { e.currentTarget.dataset.in = 'true'; }} />
        </div>
      ))}
    </div>
  );
}

export function BootScreen({ fed, progress }: { fed: number; progress: number }) {
  return (
    <div className="menu boot" role="status">
      <span className="boot-ball" key={fed}><Ball /></span>
      <strong>Loading</strong>
      <div className="boot-bar" aria-hidden="true"><i style={{ transform: `scaleX(${progress})` }} /></div>
    </div>
  );
}
