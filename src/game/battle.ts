/**
 * Battles: five cards against five, one each round, every round about something else. Two rounds favor strong
 * cards, two favor humble ones and one goes by type, so no single kind of team always wins.
 */
import { shuffle, type Card } from './rules';

export type Challenge = 'big' | 'fresh' | 'rare' | 'small' | 'old' | 'common' | 'type';
export const ROUNDS = 5;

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

interface Info { name: string; title: string; how: string; value: (f: Fighter) => string; by: (a: Fighter, b: Fighter) => number }
/** `by` is above zero when the first card is ahead. */
export const CHALLENGES: Record<Challenge, Info> = {
  big: { name: 'Most HP', title: 'Most HP wins', how: 'HP is how much damage a card can take.', value: (f) => `${f.hp} HP`, by: (a, b) => a.hp - b.hp },
  small: { name: 'Least HP', title: 'Least HP wins', how: 'Small Pokémon have their day here.', value: (f) => `${f.hp} HP`, by: (a, b) => b.hp - a.hp },
  old: { name: 'Oldest', title: 'Oldest card wins', how: 'The earlier it was printed, the better.', value: (f) => `${f.year}`, by: (a, b) => b.year - a.year },
  fresh: { name: 'Newest', title: 'Newest card wins', how: 'The later it was printed, the better.', value: (f) => `${f.year}`, by: (a, b) => a.year - b.year },
  rare: { name: 'Rarest', title: 'Rarest card wins', how: 'From low to high: Common, Rare, Holo, Ultra, Secret.', value: (f) => RANKS[f.rank], by: (a, b) => a.rank - b.rank },
  common: { name: 'Common', title: 'Most common card wins', how: 'From best to worst: Common, Rare, Holo, Ultra, Secret.', value: (f) => RANKS[f.rank], by: (a, b) => b.rank - a.rank },
  type: { name: 'Type', title: 'Stronger type wins', how: 'Some types beat others, like Water beats Fire.', value: (f) => f.type, by: (a, b) => Number(strong(a, b)) - Number(strong(b, a)) },
};

export function pickChallenges(rng = Math.random): Challenge[] {
  const two = (from: Challenge[]) => shuffle(from, rng).slice(0, 2);
  return shuffle<Challenge>([...two(['big', 'fresh', 'rare']), ...two(['small', 'old', 'common']), 'type'], rng);
}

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
  if (c === 'type') return `${best.name} is ${best.type}, which beats ${[...new Set(beaten.map((o) => o.type))].join(' and ')}.`;
  return beaten.length === others.length ? `${best.name} beats all of theirs here.` : `${best.name} beats ${beaten.length} of their ${others.length} here.`;
}

const ORDERS: number[][] = [];
(function fill(order: number[], left: number[]) {
  if (!left.length) ORDERS.push(order);
  left.forEach((x) => fill([...order, x], left.filter((y) => y !== x)));
})([], [0, 1, 2, 3, 4]);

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
    const same = challenge === 'type' ? `${mine.type} and ${theirs.type}: neither beats the other` : challenge === 'old' || challenge === 'fresh' ? `Both are from ${value(mine)}` : challenge === 'rare' || challenge === 'common' ? `Both are ${value(mine)}` : `Both have ${value(mine)}`;
    return `${same}. No point.`;
  }
  const [up, down] = result > 0 ? [mine, theirs] : [theirs, mine];
  const word = { big: 'is more than', small: 'is less than', old: 'is older than', fresh: 'is newer than', rare: 'is rarer than', common: 'is more common than', type: 'beats' }[challenge];
  return `${value(up)} ${word} ${value(down)}.`;
}

/** Computer players, so there is always someone to battle. Five of their cards come along each time. */
export interface Trainer { name: string; about: string; level: string; luck: number; cards: string[] }
export const TRAINERS: Trainer[] = [
  { name: 'Max', about: 'Small cards', level: 'Easy', luck: 40, cards: ['xy11-31', 'sm10-92', 'bw6-56', 'bw2-15', 'bw8-22', 'bw2-87', 'bw9-72', 'bw2-44'] },
  { name: 'Ray', about: 'Old cards', level: 'Fair', luck: 8, cards: ['neo1-5', 'gym2-26', 'gym2-1', 'gym2-55', 'gym2-49', 'gym2-42', 'gym2-53', 'gym2-28'] },
  { name: 'Vic', about: 'Rare cards', level: 'Fair', luck: 5, cards: ['sv3-216', 'sv8-216', 'sv8pt5-156', 'sv2-261', 'zsv10pt5-166', 'swsh11-199', 'swsh10-169', 'swsh4-174'] },
  { name: 'June', about: 'A clever mix', level: 'Hard', luck: 1, cards: ['swsh1-80', 'swsh6-175', 'swsh12-180', 'base1-10', 'neo2-57', 'gym2-70', 'sv3-58', 'sm8-29'] },
];
/** Lent to whoever has fewer than five starters. */
export const LOANERS = ['base1-58', 'swsh12-180', 'base1-46', 'xy11-31', 'sm10-92'];
/** Five card ids: a team's own, filled up with borrowed ones. */
export const fillUp = (team: string[]) => [...team, ...LOANERS.filter((id) => !team.includes(id))].slice(0, ROUNDS);

export interface Battles { day: number; /** Battles that paid XP that day. */ paid: number; won: number; lost: number; streak: number; best: number; /** Wins against other players, for the ranking: one a day against each. */ rank?: number; /** The players beaten that day. */ beat?: string[] }
export const noBattles: Battles = { day: 0, paid: 0, won: 0, lost: 0, streak: 0, best: 0 };
export const BATTLE_XP = { won: 30, lost: 10 };
/** Only so many battles a day pay XP. */
export const PAID_BATTLES = 5;
export const paidLeft = (b: Battles | undefined, day: number) => PAID_BATTLES - (b?.day === day ? b.paid : 0);
export const battleXp = (b: Battles | undefined, day: number, won: boolean) => (paidLeft(b, day) > 0 ? BATTLE_XP[won ? 'won' : 'lost'] : 0);
export function afterBattle(b: Battles = noBattles, day: number, won: boolean, rival?: string): Battles {
  const streak = won ? b.streak + 1 : 0;
  const today = (b.day === day && b.beat) || [], counts = won && !!rival && !today.includes(rival);
  return { rank: (b.rank ?? 0) + Number(counts), beat: counts ? [...today, rival] : today, day, paid: Math.min(PAID_BATTLES, (b.day === day ? b.paid : 0) + 1), won: b.won + Number(won), lost: b.lost + Number(!won), streak, best: Math.max(b.best, streak) };
}
/** Two records put together: added up for a guest's joining an account, or the most of both for two copies of the same one. */
export function joinBattles(newer: Battles | undefined, older: Battles | undefined, add: boolean): { battles?: Battles } {
  if (!newer || !older) return newer || older ? { battles: newer ?? older } : {};
  const both = (a: number, b: number) => (add ? a + b : Math.max(a, b));
  const day = Math.max(newer.day, older.day), paid = (b: Battles) => (b.day === day ? b.paid : 0);
  const beat = [newer, older].flatMap((b) => (b.day === day && b.beat) || []);
  return { battles: { rank: both(newer.rank ?? 0, older.rank ?? 0), beat: [...new Set(beat)], day, paid: Math.min(PAID_BATTLES, both(paid(newer), paid(older))), won: both(newer.won, older.won), lost: both(newer.lost, older.lost), streak: newer.streak, best: Math.max(newer.best, older.best) } };
}
