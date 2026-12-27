import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { drawPack, itemById, ITEMS, levelOf, nextPack, packsLeft, PACK_SIZE, XP, type Item } from '../game/rewards';
import type { Save } from '../game/rules';
import { play } from '../sound';
import { Avatar } from './Account';
import { ComingUp, type Ways } from './Ahead';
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

const KIND = { avatar: 'Avatar', skin: 'Pokédex color', frame: 'Frame' };
/** What something looks like; a frame is shown around the player's own avatar. */
export function Look({ item, avatar }: { item: Item; avatar: string | null }) {
  if (item.kind === 'avatar') return <Avatar src={item.look} />;
  if (item.kind === 'frame') return <Avatar src={avatar} frame={item.id} />;
  return <span className={`look look-${item.kind}`} data-fx={item.fx} style={{ '--look': item.look } as CSSProperties} aria-hidden="true" />;
}

/** Left page: the pack, and what was in it. */
export function PacksMain({ save, opening, use, avatar }: { save: Save; opening: Opening; use: (item: Item) => void; avatar: string | null }) {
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
  return (
    <div className="screen packs-main">
      <button className={`pack ${tearing ? 'is-tearing' : ''} ${left || tearing ? '' : 'is-empty'}`} disabled={!left || tearing} onClick={start} aria-label="Open a pack">
        <i className="pack-top" /><i className="pack-body"><span className="pack-ball" /><b>PokéGuess</b></i>
      </button>
      <p>{tearing ? '\u00a0' : left ? `You have ${packs(left)}. Tap to open!` : 'No packs right now.'}</p>
    </div>
  );
}

interface PacksSideProps { save: Save; opening: Opening; use: (item: Item) => void; reset: (what: 'skin' | 'frame') => void; avatar: string | null; dailyDone: boolean; day: number; ways: Ways }

/** Right page: everything there is to find, and what is being used. */
export function PacksSide({ save, opening, use, reset, avatar, dailyDone, day, ways }: PacksSideProps) {
  const left = packsLeft(save);
  const next = nextPack(save.xp);
  const has = (item: Item) => save.items.includes(item.id) && !opening.unseen.includes(item.id);
  const [tab, setTab] = useState<Item['kind'] | 'next'>(left > 0 || opening.busy ? 'skin' : 'next');
  const list = (kind: Item['kind'], title: string) => {
    // What is unlocked comes first.
    const items = ITEMS.filter((i) => i.kind === kind).sort((a, b) => +has(b) - +has(a));
    return (
        <div className="looks" role="group" aria-label={title}>
          {kind !== 'avatar' && <button aria-label={kind === 'skin' ? 'Classic red' : 'No frame'} aria-pressed={!save[kind]} onClick={() => reset(kind)}>{kind === 'skin' ? <span className="look look-skin" style={{ '--look': '#d9232e' } as CSSProperties} /> : <Avatar src={avatar} />}</button>}
          {items.map((item) => (has(item) ? (
            <button key={item.id} aria-label={item.name} title={item.name} aria-pressed={kind === 'avatar' ? item.look === avatar : save[kind] === item.id} onClick={() => use(item)}><Look item={item} avatar={avatar} /></button>
          ) : (
            <span key={item.id} className="look look-locked" role="img" aria-label={`Not found yet${item.only ? `: ${item.only}` : ''}`} title={item.only}><Lock /></span>
          )))}
        </div>
    );
  };
  return (
    <div className="panel packs-side">
      <h2>Prizes {left > 0 && <small>{packs(left)} to open</small>}</h2>
      <LevelBar xp={save.xp} ahead />
      <div className="books kinds" role="group" aria-label="Kind of prize">
        <button aria-pressed={tab === 'next'} onClick={() => setTab('next')}>Next up</button>
        {([['skin', 'Colors'], ['frame', 'Frames'], ['avatar', 'Avatars']] as const).map(([kind, name]) => {
          const all = ITEMS.filter((i) => i.kind === kind);
          return <button key={kind} aria-pressed={tab === kind} onClick={() => setTab(kind)}>{name} <small>{all.filter(has).length}/{all.length}</small></button>;
        })}
      </div>
      <div className="wardrobe scroll" tabIndex={0} key={tab}>
        {tab === 'next' ? <ComingUp {...{ save, day, ways }} /> : <>
        <p>{tab === 'skin' ? 'Tap a color to change your Pokédex.' : tab === 'frame' ? 'Tap a frame to put it on your avatar and caught cards.' : avatar ? 'Tap a picture to make it your avatar.' : 'Sign in to use one as your avatar.'}</p>
        {tab === 'skin' ? list('skin', 'Pokédex colors') : tab === 'frame' ? list('frame', 'Frames') : list('avatar', 'Avatars')}
        {tab !== 'avatar' && <p><strong>Special prize, not found in packs:</strong> {tab === 'skin' ? 'finish the Daily Challenge 30 days in a row for the Master color.' : 'finish the Daily Challenge 7 days in a row for the Ember frame.'}</p>}
        </>}
      </div>
      {left > 0 || opening.busy
        ? <button className="key key-yellow" disabled={opening.busy} onClick={() => { opening.start(); }}>{opening.reveal ? 'Open another' : 'Open a pack'}</button>
        : dailyDone ? <p>Next pack at level {next.level}: {next.left} XP to go, or play tomorrow's Daily.</p>
        : <button className="key key-yellow" onClick={ways.daily}>Play the Daily for a pack</button>}
    </div>
  );
}
