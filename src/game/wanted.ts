/**
 * Wanted cards: three a week, the same for everyone. The player sees the card but not its set;
 * whoever knows it can go straight there. Changing the list or the arithmetic changes
 * everyone's cards, so leave both alone while a week is running.
 */
import { dayNumber } from './daily';
import type { Save } from './rules';

/**
 * Two years of weeks, after which they start over. Each has a famous Pokémon, a rare card and an odd one, from three
 * different times. None has a reprint with the same drawing, which would look like it without being it.
 */
const WEEKS = `
dp7-18 bw7-17 sv4pt5-146, sm115-36 sm8-47 pop5-15, sv6-168 sm7-40 ex1-32, det1-17 xy3-105 neo1-34,
pl2-26 hgss3-82 zsv10pt5-108, swsh12-56 hgss1-2 dp3-60, bw6-120 pop3-5 sm11-157, smp-SM103a swsh10-51 ex3-66,
xy8-50 ex6-26 swsh11-139, swsh45sv-SV042 g1-5 ex9-100, bwp-BW54 neo4-14 swsh3-29, ex15-10 bw3-64 swsh8-77,
swsh9-86 xy6-31 gym1-79, ecard2-116 swsh6-96 sm8-83, ex4-46 det1-9 xyp-XY102, ex11-66 bw8-96 sm10-133,
dp4-24 swsh5-147 hgss4-5, swshp-SWSH136 bw9-88 si1-10, smp-SM241 ex14-93 swsh2-104, dp5-20 xy4-30 zsv10pt5-167,
svp-79 pl2-20 xy8-16, ex13-7 bw10-41 sv6-52, bw11-51 swsh45sv-SV014 dp3-85, ex15-96 sm8-127 swsh35-3,
pl4-AR5 hgss3-20 swsh8-12, bw6-28 swsh6-36 ecard3-99, g1-RC6 sv3pt5-168 ex7-18, gym2-13 sma-SV34 bw2-26,
swshp-SWSH132 sm7-67 ecard2-61, swsh4-63 xy5-56 dp1-48, pl3-121 hgss1-33 swsh9-70, cel25-21 ex13-25 bw10-77,
neo4-107 hgss2-14 sv2-208, ex11-11 hgss4-1 sm11-17, ex16-9 xy8-91 swsh3-75, ex4-95 g1-13 sm12-100,
sm10-69 sm75-33 ex3-11, pop3-16 sm1-58 swshp-SWSH116, swsh10-56 bw9-10 pl2-80, basep-48 xy1-141 sv6pt5-73,
sv1-113 bw7-143 ex9-92, xy9-70 dp1-17 swsh45sv-SV093, pl1-37 sm4-23 swsh45-29, pgo-1 pl4-31 sm8-128,
gym2-88 sm35-27 sm11-137, ecard2-72 xy2-60 sv4pt5-30, dp7-3 bw6-21 swsh9-91, hgss1-61 swsh12pt5-43 ex7-62,
sv3-160 dp3-40 xy5-10, swsh6-7 ex5-10 xy6-25, pop5-1 swsh3-133 sm2-63, dp2-106 bw3-15 sv2-132,
neo4-55 bw5-19 swshp-SWSH048, pl3-50 xy1-61 swsh4-62, hgss3-17 sm12-247 dp5-35, swsh45sv-SV047 bw9-119 neo2-54,
basep-46 hgss4-30 swsh8-143, xy2-9 neo3-14 sv6-18, pl1-26 swsh6-102 bw4-35, sm9-25 sm2-17 si1-17,
ru1-9 swsh9-114 xy6-24, ex7-70 hgss2-88 sv4pt5-142, sm11-117 sm6-101 dp6-86, ex5-8 xy10-62 sv3-64,
pgo-23 sm3-58 ex12-46, ex8-108 sm1-20 sm12-122, swsh45sv-SV017 sm7-80 dp1-104, base5-48 bw4-59 swsh12pt5-29,
pl2-63 xy2-66 swshp-SWSH040, swsh12tg-TG20 bw3-29 neo1-72, ex9-1 xy8-120 swsh8-186, dp6-32 hgss4-91 sm10-131,
me2-45 bw8-93 ex15-7, pgo-29 xy9-18 pl4-65, xyp-XY156 zsv10pt5-89 pl1-20, dp5-78 sv4-18 sm2-14,
dpp-DP52 sm6-26 swsh45sv-SV041, swsh2-140 xy2-55 ecard1-112, swsh35-8 bw10-102 dp1-65, ex14-65 xy8-40 sm12-146,
swsh8-178 sm5-95 ex13-14, np-31 bw11-84 swshp-SWSH007, neo3-15 swsh12pt5-64 xyp-XY115, si1-8 xy3-20 swsh3-98,
gym2-6 sv4pt5-225 sm4-77, ex7-7 sv4-188 sm1-92, ex11-18 sm6-53 swsh5-119, svp-14 ex5-97 sm3-23,
pl4-78 xy4-115 sv3-92, sm9-90 bw1-14 dp7-35, xy11-81 ecard2-18 swsh8-280, ex12-24 sm8-134 zsv10pt5-60,
neo4-4 hgss4-98 sv6pt5-65, bw7-108 swsh2-79 gym2-7, swsh12-27 dp1-36 sm1-70, dp3-4 hgss3-85 swsh9-28,
ex5-78 sm35-8 swsh45sv-SV020, ex3-89 sv1-248 bw2-3, dp4-80 xy5-37 swsh45-40, dp5-57 bw4-7 sm9-47,
swsh10-52 sm8-103 dp7-5, ex11-77 sm7-65 zsv10pt5-113, swsh8-107 xy3-33 ex10-41, bw8-24 rsv10pt5-96 ecard2-99
`.trim().split(/,\s*/).map((week) => week.split(' '));

/** What each one pays on top of the usual, and how many packs there are for all three. */
export const WANTED_XP = 25;
export const WANTED_PACKS = 1;

/** Weeks start on Monday where the player lives. Day 5 was the first one. */
export const weekOf = (day: number) => Math.floor((day + 2) / 7);
/** Days until the next three, counting today. */
export const daysLeft = (day: number) => 7 - ((((day + 2) % 7) + 7) % 7);
/** The first and last day of a week, Monday to Sunday. */
export const weekDays = (week: number) => ({ from: week * 7 - 2, to: week * 7 + 4 });
export const wantedIn = (week: number) => WEEKS[((week % WEEKS.length) + WEEKS.length) % WEEKS.length] ?? [];

export interface Wanted { week: number; got: string[] }
export const gotIn = (save: Pick<Save, 'wanted'>, week: number) => (save.wanted?.week === week ? save.wanted.got : []);
/** The ones still to be found on a day. */
export function stillWanted(save: Pick<Save, 'wanted'>, day = dayNumber()): string[] {
  const week = weekOf(day), got = gotIn(save, week);
  return wantedIn(week).filter((id) => !got.includes(id));
}

/** Two copies of the same week put together, and the packs that are missing (or one too many) in `packs` because of it. */
export function joinWanted(a: Wanted | undefined, b: Wanted | undefined, packsAdded: boolean): { wanted?: Wanted; packs: number } {
  if (!a || !b || a.week !== b.week) return { wanted: !a || (b && b.week > a.week) ? b : a, packs: 0 };
  const got = [...new Set([...a.got, ...b.got])], all = wantedIn(a.week).length;
  const paid = [a, b].filter((w) => w.got.length >= all).length;
  const counted = packsAdded ? paid : Math.min(1, paid);
  return { wanted: { week: a.week, got }, packs: ((got.length >= all ? 1 : 0) - counted) * WANTED_PACKS };
}
