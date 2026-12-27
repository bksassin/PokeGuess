import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AVATARS } from '../game/accounts';
import { drawPack, itemById, ITEMS, levelOf, nextPack, packsLeft, PACK_SIZE, XP, type Item } from '../game/rewards';
import type { Save } from '../game/rules';
import { play } from '../sound';
import { Avatar } from './Account';
import { ComingUp, type Ways } from './Ahead';
import { SkinLook } from './Drawn';
import { Lock } from './icons';

const packs = (n: number) => `${n} ${n === 1 ? 'pack' : 'packs'}`;

/** Level and progress to the next one, as a thin bar. It can name the next level with a pack. */
export function LevelBar({ xp, ahead }: { xp: number; ahead?: boolean }) {
  const { level, into, need } = levelOf(xp);
  return (
    <div className="level" role="progressbar" aria-label={`Level ${level}`} aria-valuenow={into} aria-valuemin={0} aria-valuemax={need} aria-valuetext={`${need - into} XP to level ${level + 1}`}>
      <b>Lv {level}</b><i><span key={level} style={{ width: `${(into / need) * 100}%` }} /></i>
      {ahead && <b>Pack at Lv {nextPack(xp).level}</b>}
    </div>
  );
}

export interface Reveal { items: { id: string; fresh: boolean }[]; shown: number }

/** Opens a pack: it is torn, then its three things turn over one by one. */
export function usePackOpening(save: Save, open: (got: string[]) => void) {
  /** What is in the pack being torn, before any of it is face up. */
  const [torn, setTorn] = useState<Reveal['items'] | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const tearing = !!torn;
  const timers = useRef<number[]>([]);
  const later = (ms: number, what: () => void) => timers.current.push(window.setTimeout(what, ms));
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => stop, []);
  const busy = tearing || (!!reveal && reveal.shown < PACK_SIZE);
  return {
    tearing, reveal, busy,
    /** New things still face down, which the collection shouldn't give away. */
    unseen: (torn ?? reveal?.items.slice(reveal.shown) ?? []).filter((i) => i.fresh).map((i) => i.id),
    start: () => {
      if (busy || !packsLeft(save)) return;
      const got = drawPack(save.items);
      const items = got.map((id) => ({ id, fresh: !save.items.includes(id) }));
      // Kept from here on, even if the game is closed halfway.
      open(got);
      setReveal(null);
      setTorn(items);
      play('tear');
      later(750, () => { setTorn(null); setReveal({ items, shown: 0 }); });
      items.forEach(({ id }, i) => later(1100 + i * 550, () => { setReveal({ items, shown: i + 1 }); play('prize', 0, itemById(id)!.tier); }));
    },
    clear: useCallback(() => { stop(); setTorn(null); setReveal(null); }, []),
  };
}
export type Opening = ReturnType<typeof usePackOpening>;

const RARITY = { 1: 'Common', 2: 'Rare', 3: 'Very rare' };
const KIND = { avatar: 'Avatar', skin: 'Pokédex color', frame: 'Frame' };
/** What something looks like; a frame is shown around the player's own avatar. */
export function Look({ item, avatar }: { item: Item; avatar: string | null }) {
  if (item.kind === 'avatar') return <Avatar src={item.look} />;
  if (item.kind === 'frame') return <Avatar src={avatar} frame={item.id} />;
  return <SkinLook item={item} />;
}

/** An avatar that only fetches its picture once it is scrolled into view: there are many. */
function LateAvatar({ src }: { src: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) { setNear(true); watch.disconnect(); } });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return <span className="late" ref={ref}><Avatar src={near ? src : null} /></span>;
}

/** Left page: the pack, and what was in it. */
export function PacksMain({ save, opening, use, avatar, peek }: { save: Save; opening: Opening; use: (item: Item) => void; avatar: string | null; /** A prize not unlocked yet, being looked at. */ peek: Item | null }) {
  const left = packsLeft(save);
  const { reveal, tearing, start } = opening;
  if (reveal) {
    return (
      <div className="screen packs-main">
        <ul className="prizes" aria-live="polite">
          {reveal.items.map(({ id, fresh }, i) => {
            const item = itemById(id)!;
            const up = i < reveal.shown;
            return (
              <li key={id} className={up ? 'is-up' : ''} data-tier={item.tier}>
                {up ? (
                  <button onClick={() => use(item)}>
                    <Look item={item} avatar={avatar} />
                    <strong>{item.name}</strong><small>{KIND[item.kind]}</small>
                    <em className={fresh ? 'fresh' : ''}>{fresh ? 'New!' : `Double: +${XP.duplicate} XP`}</em>
                  </button>
                ) : <span className="prize-back" aria-hidden="true" />}
              </li>
            );
          })}
        </ul>
        <p>{opening.busy ? '\u00a0' : 'Tap one to use it, or find it on this page later.'}</p>
      </div>
    );
  }
  if (peek && !tearing) {
    return (
      <div className="screen packs-main peek" key={peek.id} aria-live="polite">
        <Look item={peek} avatar={avatar ?? AVATARS[0]} />
        <div>
          <h2>{peek.name}</h2>
          <p>{RARITY[peek.tier]} {peek.kind === 'skin' ? 'Pokédex color' : peek.kind}</p>
          <p className="peek-how">{peek.kind === 'skin' && 'Trying it on! '}{peek.only ? `Get it: ${peek.only}.` : 'Find it in packs.'}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="screen packs-main">
      <button className={`pack ${tearing ? 'is-tearing' : ''} ${left || tearing ? '' : 'is-empty'}`} disabled={!left || tearing} onClick={start} aria-label="Open a pack">
        <i className="pack-top" /><i className="pack-body"><span className="pack-ball" /><b>PokéGuess</b></i>
      </button>
      <p>{tearing ? '\u00a0' : left ? `You have ${packs(left)}. Tap to open!` : 'No packs right now.'}</p>
    </div>
  );
}

interface PacksSideProps { save: Save; opening: Opening; use: (item: Item) => void; reset: (what: 'skin' | 'frame') => void; avatar: string | null; dailyDone: boolean; day: number; ways: Ways; peek: Item | null; setPeek: (item: Item | null) => void }

/** Right page: everything there is to find, and what is being used. */
export function PacksSide({ save, opening, use, reset, avatar, dailyDone, day, ways, peek, setPeek }: PacksSideProps) {
  const left = packsLeft(save);
  const next = nextPack(save.xp);
  const has = (item: Item) => save.items.includes(item.id) && !opening.unseen.includes(item.id);
  const [tab, setTab] = useState<Item['kind'] | 'next'>(left > 0 || opening.busy ? 'skin' : 'next');
  /** Every prize of a kind: the player's own first, then what is still to find, the rarest first. */
  const list = (kind: Item['kind']) => {
    const all = ITEMS.filter((i) => i.kind === kind), own = all.filter(has);
    const cell = (item: Item) => {
      const mine = has(item);
      return (
        <button key={item.id} className={mine ? '' : 'is-locked'} aria-label={mine ? item.name : `${item.name}, not unlocked yet. Preview it`}
          aria-pressed={mine ? kind === 'avatar' ? item.look === avatar : save[kind] === item.id : peek?.id === item.id}
          onClick={() => { setPeek(mine || peek?.id === item.id ? null : item); if (mine) use(item); else play('tap'); }}>
          {kind === 'avatar' ? <LateAvatar src={item.look} /> : <Look item={item} avatar={avatar ?? AVATARS[0]} />}<span>{item.name}</span>{!mine && <em><Lock /></em>}
        </button>
      );
    };
    const group = (title: string, items: ReactNode[]) => items.length > 0 && <Fragment key={title}><h3>{title}</h3>{items}</Fragment>;
    return (
      <div className="looks">
        {group('Yours', [
          ...(kind === 'avatar' ? [] : [<button key="none" aria-pressed={!save[kind]} onClick={() => { setPeek(null); reset(kind); }}>
            {kind === 'skin' ? <SkinLook /> : <Avatar src={avatar ?? AVATARS[0]} />}<span>{kind === 'skin' ? 'Classic red' : 'No frame'}</span>
          </button>]),
          ...own.map(cell),
        ])}
        {([3, 2, 1] as const).map((tier) => group(`${RARITY[tier]}, still to find`, all.filter((i) => i.tier === tier && !has(i)).map(cell)))}
      </div>
    );
  };
  return (
    <div className="panel packs-side">
      <h2>Prizes {left > 0 && <small>{packs(left)} to open</small>}</h2>
      <LevelBar xp={save.xp} ahead />
      <div className="books kinds" role="group" aria-label="Kind of prize">
        <button aria-pressed={tab === 'next'} onClick={() => { setTab('next'); setPeek(null); }}>Next up</button>
        {([['skin', 'Colors'], ['frame', 'Frames'], ['avatar', 'Avatars']] as const).map(([kind, name]) => {
          const all = ITEMS.filter((i) => i.kind === kind);
          return <button key={kind} aria-pressed={tab === kind} onClick={() => { setTab(kind); setPeek(null); }}>{name} <small>{all.filter(has).length}/{all.length}</small></button>;
        })}
      </div>
      <div className="wardrobe scroll" tabIndex={0} key={tab}>
        {tab === 'next' ? <ComingUp {...{ save, day, ways }} /> : <>
        <p>{tab === 'skin' ? 'Tap a color to use it, or a locked one to try it on.' : tab === 'frame' ? 'Frames go around your avatar and caught cards. Tap a locked one to see it up close.' : avatar ? 'Tap one of yours to make it your avatar, or a locked one to see it up close.' : 'Tap one to see it up close. Sign in to use one as your avatar.'}</p>
        {list(tab)}
        {tab !== 'avatar' && <p><strong>Special prize, not found in packs:</strong> {tab === 'skin' ? 'finish the Daily Challenge 30 days in a row for the Master color.' : 'finish the Daily Challenge 7 days in a row for the Ember frame.'}</p>}
        </>}
      </div>
      {left > 0 || opening.busy
        ? <button className="key key-yellow" disabled={opening.busy} onClick={() => { setPeek(null); opening.start(); }}>{opening.reveal ? 'Open another' : 'Open a pack'}</button>
        : dailyDone ? <p>Next pack at level {next.level}: {next.left} XP to go, or play tomorrow's Daily.</p>
        : <button className="key key-yellow" onClick={ways.daily}>Play the Daily for a pack</button>}
    </div>
  );
}
