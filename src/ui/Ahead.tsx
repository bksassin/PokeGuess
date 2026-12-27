import type { ReactNode } from 'react';
import { REGIONS } from '../game/dex';
import { nearestPrize } from '../game/regions';
import { costOf, itemById, levelOf, nextBigDay, nextPack } from '../game/rewards';
import { nextBadge, type Save } from '../game/rules';
import { daysLeft, gotIn, wantedIn, weekOf, WANTED_PACKS } from '../game/wanted';
import { streakNow } from './Daily';
import { Calendar, Cards, DexBook, Gift, Next, Star } from './icons';

const packs = (n: number) => `${n} ${n === 1 ? 'pack' : 'packs'}`;
export interface Ways { play: () => void; daily: () => void; wanted: () => void; region: (i: number) => void }

/** What there is to win next, how far along each is, and a tap to go after it. */
export function ComingUp({ save, day, ways }: { save: Save; day: number; ways: Ways }) {
  const next = nextPack(save.xp), { level, into } = levelOf(save.xp);
  // The bar covers all levels since the last pack.
  let start = level, behind = into;
  while (start > 1 && start % 3 !== 2) behind += costOf(--start);
  const streak = streakNow(save, day), big = nextBigDay(streak), item = itemById(big.item);
  const week = weekOf(day), all = wantedIn(week).length, got = gotIn(save, week).length;
  const near = nearestPrize(save), badge = nextBadge(save.bestCards);
  const row = (icon: ReactNode, title: string, prize: string, note: string, share: number, go: () => void) => (
    <li key={title}><button onClick={go}>
      {icon}<span><strong>{title}</strong><em>{prize}</em></span><Next />
      <small>{note}</small><i aria-hidden="true"><b style={{ width: `${Math.min(1, share) * 100}%` }} /></i>
    </button></li>
  );
  return (
    <ul className="coming">
      {row(<Gift />, `Level ${next.level}`, packs(1), `${next.left} XP to go`, behind / (behind + next.left), ways.play)}
      {row(<Calendar />, `Daily ${big.day} days in a row`, item ? `${packs(big.packs)} + ${item.name} ${item.kind === 'skin' ? 'color' : 'frame'}` : packs(big.packs), `${streak} of ${big.day} days`, streak / big.day, ways.daily)}
      {all > 0 && row(<Cards />, 'Wanted cards', got < all ? packs(WANTED_PACKS) : 'Done', got < all ? `${got} of ${all} found` : `New ones in ${daysLeft(day)} ${daysLeft(day) === 1 ? 'day' : 'days'}`, got / all, ways.wanted)}
      {near && row(<DexBook />, `${near.what === 'half' ? 'Half' : 'All'} of ${REGIONS[near.region].name}`, packs(near.packs), `${near.got} of ${near.need} Pokémon`, near.got / near.need, () => ways.region(near.region))}
      {badge && row(<Star />, `${badge.name} badge`, `${badge.slots} card slots`, `Best run ${save.bestCards} of ${badge.cards} cards`, save.bestCards / badge.cards, ways.play)}
    </ul>
  );
}
