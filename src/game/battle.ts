/**
 * Battles: five cards against five, one each round. The rounds are always the same five: two favor strong
 * cards, two favor humble ones and one goes by type, so no single kind of team always wins.
 */
import type { Card } from './rules';

export type Challenge = 'big' | 'old' | 'type' | 'small' | 'rare';
/** What each round is about, in order. */
export const ORDER: Challenge[] = ['big', 'old', 'type', 'small', 'rare'];
export const ROUNDS = ORDER.length;

export interface Fighter { id: string; name: string; type: string; hp: number; year: number; /** 1 for common cards up to 5 for the rarest. */ rank: number; image: string; imageLarge: string }

function rankOf(rarity: string): number {
  if (/secret|rainbow|special|hyper|\bstar\b|legend|amazing|prism|shiny (ultra|gx)|mega.attack/i.test(rarity)) return 5;
  if (/ultra|illustration|shiny|radiant|vmax|vstar/i.test(rarity)) return 4;
  if (/holo|double|break/i.test(rarity)) return 3;
  return /rare|promo/i.test(rarity) ? 2 : 1;
}
const RANKS = ['', 'Common', 'Rare', 'Holo', 'Ultra', 'Secret'];

export const fighterOf = (c: Card): Fighter => ({ id: c.id, name: c.name, type: c.types[0], hp: Number(c.hp) || 0, year: Number(c.year) || 0, rank: rankOf(c.rarity), image: c.image, imageLarge: c.imageLarge });

/** What each type is strong against, as printed on most cards. */
const BEATS: Record<string, string[]> = {
  Fire: ['Grass', 'Metal'], Water: ['Fire'], Grass: ['Water', 'Fighting'], Lightning: ['Water', 'Colorless'], Psychic: ['Fighting'],
  Fighting: ['Lightning', 'Darkness', 'Colorless'], Darkness: ['Psychic'], Metal: ['Fairy', 'Psychic'], Fairy: ['Dragon', 'Darkness'],
};
const strong = (a: Fighter, b: Fighter) => !!BEATS[a.type]?.includes(b.type);

interface Info { name: string; title: string; value: (f: Fighter) => string; by: (a: Fighter, b: Fighter) => number }
/** `by` is above zero when the first card is ahead. */
export const CHALLENGES: Record<Challenge, Info> = {
  big: { name: 'High HP', title: 'Highest HP wins', value: (f) => `${f.hp} HP`, by: (a, b) => a.hp - b.hp },
  small: { name: 'Low HP', title: 'Lowest HP wins', value: (f) => `${f.hp} HP`, by: (a, b) => b.hp - a.hp },
  old: { name: 'Oldest', title: 'Oldest card wins', value: (f) => `${f.year}`, by: (a, b) => b.year - a.year },
  rare: { name: 'Rarest', title: 'Rarest card wins', value: (f) => RANKS[f.rank], by: (a, b) => a.rank - b.rank },
  type: { name: 'Type', title: 'Stronger type wins', value: (f) => f.type, by: (a, b) => Number(strong(a, b)) - Number(strong(b, a)) },
};

const beatenBy = (f: Fighter, others: Fighter[], c: Challenge) => others.filter((o) => CHALLENGES[c].by(f, o) > 0);
/** How well a card does in a round against whichever of the others comes: cards beaten minus cards lost to. */
const worth = (f: Fighter, others: Fighter[], c: Challenge) => others.reduce((sum, o) => sum + Math.sign(CHALLENGES[c].by(f, o)), 0);
export const beatsHowMany = (f: Fighter, others: Fighter[], c: Challenge) => beatenBy(f, others, c).length;

/** The card to point out for a round, out of those still free: none when nothing they have can be beaten. */
export function bestFor(free: Fighter[], others: Fighter[], c: Challenge): Fighter | null {
  const best = [...free].sort((a, b) => worth(b, others, c) - worth(a, others, c) || CHALLENGES[c].by(b, a))[0];
  return best && beatsHowMany(best, others, c) ? best : null;
}

/** The hint in words. */
export function advice(best: Fighter | null, others: Fighter[], c: Challenge): string {
  if (!best) return "None of these can win here. Send one you won't miss.";
  const beaten = beatenBy(best, others, c);
  if (c === 'type') return `${best.name}: ${best.type} beats ${[...new Set(beaten.map((o) => o.type))].join(' and ')}.`;
  return `${best.name} beats ${beaten.length === others.length ? 'all' : `${beaten.length}`} of their cards.`;
}

/** A team with something for every round: the best card for each, out of those not taken yet. */
export function balanced(cards: Fighter[]): Fighter[] {
  const team: Fighter[] = [];
  for (const c of ['rare', 'old', 'small', 'big', 'type'] as const) {
    const free = cards.filter((f) => !team.includes(f));
    const types = new Set(team.map((f) => f.type));
    const best = c === 'type' ? free.find((f) => !types.has(f.type) && BEATS[f.type]) ?? free[0] : [...free].sort((a, b) => CHALLENGES[c].by(b, a))[0];
    if (best) team.push(best);
  }
  return team;
}

const ORDERS: number[][] = [];
(function fill(order: number[], left: number[]) {
  if (!left.length) ORDERS.push(order);
  left.forEach((x) => fill([...order, x], left.filter((y) => y !== x)));
})([], [0, 1, 2, 3, 4]);

/** How well a card suits a round whoever it meets, from 0 to 1. */
function suits(f: Fighter, c: Challenge): number {
  const share = { big: f.hp / 340, small: (130 - f.hp) / 100, old: (2026 - f.year) / 27, rare: (f.rank - 1) / 4, type: BEATS[f.type] ? 0.45 : 0.1 }[c];
  return Math.max(0, Math.min(1, share));
}
/** The round one card suits best. */
export const roleOf = (f: Fighter) => ORDER.reduce((best, c) => (suits(f, c) > suits(f, best) ? c : best));
/** Which card of a team suits which round, one each. A round nobody is left for stays open. */
export function rolesIn(team: Fighter[]): (Fighter | undefined)[] {
  const total = (order: number[]) => order.reduce((sum, card, round) => sum + (team[card] ? suits(team[card], ORDER[round]) : 0), 0);
  return ORDERS.reduce((best, order) => (total(order) > total(best) ? order : best)).map((card) => team[card]);
}

/** The round a card has in a team, or would get if it joined. Next to a full team, the one it suits best. */
export function roundFor(f: Fighter, team: Fighter[]): Challenge {
  const on = team.some((t) => t.id === f.id);
  return !on && team.length >= ROUNDS ? roleOf(f) : ORDER[rolesIn(on ? team : [...team, f]).findIndex((p) => p?.id === f.id)];
}

/** Sends every card where it does best on the whole: for each round, which card. The more `luck`, the less it is thought through. */
export function planFor(team: Fighter[], others: Fighter[], rounds: Challenge[], luck = 0, rng = Math.random): number[] {
  const values = team.map((f) => rounds.map((c) => worth(f, others, c) + (rng() - 0.5) * luck));
  const total = (order: number[]) => order.reduce((sum, card, round) => sum + values[card][round], 0);
  return ORDERS.reduce((best, order) => (total(order) > total(best) ? order : best));
}

export interface Round { challenge: Challenge; mine: Fighter; theirs: Fighter; /** 1 won, -1 lost, 0 a tie. */ result: number }
export function playOut(mine: Fighter[], theirs: Fighter[], rounds: Challenge[], myPlan: number[], theirPlan: number[]): Round[] {
  return rounds.map((challenge, i) => {
    const a = mine[myPlan[i]], b = theirs[theirPlan[i]];
    return { challenge, mine: a, theirs: b, result: Math.sign(CHALLENGES[challenge].by(a, b)) };
  });
}
export const tally = (rounds: Round[]) => ({ mine: rounds.filter((r) => r.result > 0).length, theirs: rounds.filter((r) => r.result < 0).length });
/** Most rounds wins, and a coin flip decides a tie, as in the card game. */
export function isWon(rounds: Round[], rng = Math.random): boolean {
  const { mine: a, theirs: b } = tally(rounds);
  return a === b ? rng() < 0.5 : a > b;
}

/** Why a round went the way it did. */
export function story({ challenge, mine, theirs, result }: Round): string {
  const { value } = CHALLENGES[challenge];
  if (!result) {
    const same = challenge === 'type' ? `${mine.type} and ${theirs.type}: neither beats the other` : challenge === 'old' ? `Both are from ${value(mine)}` : challenge === 'rare' ? `Both are ${value(mine)}` : `Both have ${value(mine)}`;
    return `${same}. No point.`;
  }
  const [up, down] = result > 0 ? [mine, theirs] : [theirs, mine];
  const word = { big: 'is more than', small: 'is less than', old: 'is older than', rare: 'is rarer than', type: 'beats' }[challenge];
  return `${value(up)} ${word} ${value(down)}.`;
}

/** Bots to practice with. Five of their cards come along each time. The more `luck`, the worse they plan. */
export interface Bot { level: string; luck: number; cards: string[] }
export const BOTS: Bot[] = [
  { level: 'Easy', luck: 40, cards: ['xy11-31', 'gym2-70', 'gym2-42', 'bw2-15', 'swsh12-180', 'gym2-53'] },
  { level: 'Medium', luck: 6, cards: ['neo2-57', 'gym2-53', 'xy11-31', 'swsh6-175', 'swsh10-169', 'sm8-29', 'neo1-5'] },
  { level: 'Hard', luck: 6, cards: ['swsh1-80', 'swsh6-175', 'swsh12-180', 'base1-10', 'neo2-57', 'gym2-70'] },
];
/** Lent to whoever has fewer than five starters. */
export const LOANERS = ['base1-58', 'swsh12-180', 'base1-46', 'xy11-31', 'sm10-92'];
/** Five card ids: a team's own, filled up with borrowed ones. */
export const fillUp = (team: string[]) => [...team, ...LOANERS.filter((id) => !team.includes(id))].slice(0, ROUNDS);

/** Won, lost and streaks are against real players only; bots pay XP but leave no mark. */
export interface Battles { /** Kept without bots from the start. */ real?: true; day: number; /** Battles that paid XP that day. */ paid: number; won: number; lost: number; streak: number; best: number; /** Wins against other players, for the ranking: one a day against each. */ rank?: number; /** The players beaten that day. */ beat?: string[] }
export const noBattles: Battles = { real: true, day: 0, paid: 0, won: 0, lost: 0, streak: 0, best: 0 };
export const BATTLE_XP = { won: 30, lost: 10 };
/** Only so many battles a day pay XP. */
export const PAID_BATTLES = 5;
export const paidLeft = (b: Battles | undefined, day: number) => PAID_BATTLES - (b?.day === day ? b.paid : 0);
export const battleXp = (b: Battles | undefined, day: number, won: boolean) => (paidLeft(b, day) > 0 ? BATTLE_XP[won ? 'won' : 'lost'] : 0);
/** Records from when bots counted too can't be told apart, except for the wins behind the ranking: those stay. */
export const withoutBots = (b: Battles): Battles => (b.real ? b : { ...b, real: true, won: b.rank ?? 0, lost: 0, streak: 0, best: 0 });
export function afterBattle(b: Battles = noBattles, day: number, won: boolean, rival?: string): Battles {
  if (!rival) return { ...b, beat: b.day === day ? b.beat : [], day, paid: PAID_BATTLES - Math.max(0, paidLeft(b, day) - 1) };
  const streak = won ? b.streak + 1 : 0;
  const today = (b.day === day && b.beat) || [], counts = won && !today.includes(rival);
  return { real: true, rank: (b.rank ?? 0) + Number(counts), beat: counts ? [...today, rival] : today, day, paid: Math.min(PAID_BATTLES, (b.day === day ? b.paid : 0) + 1), won: b.won + Number(won), lost: b.lost + Number(!won), streak, best: Math.max(b.best, streak) };
}
/** Two records put together: added up for a guest's joining an account, or the most of both for two copies of the same one. */
export function joinBattles(newer: Battles | undefined, older: Battles | undefined, add: boolean): { battles?: Battles } {
  if (!newer || !older) return newer || older ? { battles: newer ?? older } : {};
  const both = (a: number, b: number) => (add ? a + b : Math.max(a, b));
  const day = Math.max(newer.day, older.day), paid = (b: Battles) => (b.day === day ? b.paid : 0);
  const beat = [newer, older].flatMap((b) => (b.day === day && b.beat) || []);
  return { battles: { real: true, rank: both(newer.rank ?? 0, older.rank ?? 0), beat: [...new Set(beat)], day, paid: Math.min(PAID_BATTLES, both(paid(newer), paid(older))), won: both(newer.won, older.won), lost: both(newer.lost, older.lost), streak: newer.streak, best: Math.max(newer.best, older.best) } };
}
