import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { advice, balanced, bestFor, CHALLENGES, fighterOf, fillUp, isWon, joinBattles, LOANERS, ORDER, PAID_BATTLES, roleOf, rolesIn, withoutBots, planFor, playOut, story, tally, BOTS, type Challenge, type Fighter } from './battle';
import { emptySave, reduce, shuffle } from './rules';
import { SETS, setIdOf } from './sets';
import { unpack, type Row } from './stored';

const cards = SETS.flatMap((s) => (JSON.parse(readFileSync(`public/cards/${s.id}.json`, 'utf8')) as Row[]).map(unpack));
const byId = new Map(cards.map((c) => [c.id, c]));
const get = (id: string) => fighterOf(byId.get(id)!);
const pikachu = get('base1-58'), charizard = get('base1-4'), umbreon = get('swsh7-215');

test('knows the cards of all bots and the borrowed ones', () => {
  for (const id of [...LOANERS, ...BOTS.flatMap((t) => t.cards)]) {
    expect(byId.has(id) && setIdOf(id), id).toBeTruthy();
    expect(get(id).hp).toBeGreaterThan(0);
  }
});

test('has the same five rounds every time', () => {
  expect(ORDER.map((c) => CHALLENGES[c].name)).toEqual(['High HP', 'Oldest', 'Type', 'Low HP', 'Rarest']);
});

test('sends every card to one round only', () => {
  const mine = LOANERS.map(get), theirs = BOTS[2].cards.slice(0, 5).map(get);
  for (let i = 0; i < 50; i++) expect([...planFor(mine, theirs, ORDER, 40)].sort()).toEqual([0, 1, 2, 3, 4]);
});

test('puts together a team with something for every round', () => {
  const own = ['swsh7-188', 'base1-4', 'base1-58', 'base1-2', 'base1-15', 'swsh7-215', 'sm8-29'].map(get), team = balanced(own);
  expect(new Set(team).size).toBe(5);
  expect(team.map((f) => f.id)).toEqual(expect.arrayContaining(['swsh7-215', 'base1-58']));
  expect(balanced(own.slice(0, 2))).toHaveLength(2);
});

test('tells which round each card is for', () => {
  expect(roleOf(get('swsh7-215'))).toBe('rare');
  const own = ['swsh7-188', 'base1-4', 'base1-58', 'base1-2', 'base1-15'].map(get), roles = rolesIn(own);
  expect(new Set(roles).size).toBe(5);
  expect(roles[3]?.id).toBe('base1-58');
  const two = rolesIn([own[0], own[2]]);
  expect(two.filter(Boolean)).toHaveLength(2);
});

test('hints at the best card, and says so when nothing can win', () => {
  expect(bestFor([pikachu, charizard], [umbreon], 'small')).toBe(pikachu);
  expect(bestFor([pikachu, charizard], [umbreon], 'big')).toBeNull();
  expect(advice(charizard, [get('bw2-15')], 'type')).toBe('Charizard: Fire beats Grass.');
  expect(advice(pikachu, [umbreon], 'old')).toBe('Pikachu beats all of their cards.');
});

test('explains wins, losses and ties', () => {
  const round = (challenge: Challenge, mine: Fighter, theirs: Fighter) => story({ challenge, mine, theirs, result: Math.sign(CHALLENGES[challenge].by(mine, theirs)) });
  expect(round('old', pikachu, umbreon)).toBe('1999 is older than 2021.');
  expect(round('big', pikachu, umbreon)).toBe('310 HP is more than 40 HP.');
  expect(round('old', pikachu, charizard)).toBe('Both are from 1999. No point.');
});

test('fills a team up to five without doubles', () => {
  expect(fillUp([])).toEqual(LOANERS);
  expect(fillUp(['base1-58', 'base1-4'])).toHaveLength(5);
  expect(new Set(fillUp(['base1-58', 'base1-4'])).size).toBe(5);
});

test('is fair to humble teams and rewards some thought', () => {
  const all = cards.filter((c) => Number(c.hp)).map(fighterOf);
  const some = (ok: (f: Fighter) => boolean) => { const l = all.filter(ok); return () => shuffle(l).slice(0, 5); };
  const rate = (a: () => Fighter[], b: () => Fighter[], la: number, lb: number) => {
    let won = 0;
    for (let i = 0; i < 400; i++) {
      const x = a(), y = b(), c = ORDER, rounds = playOut(x, y, c, planFor(x, y, c, la), planFor(y, x, c, lb));
      expect(tally(rounds).mine + tally(rounds).theirs).toBeLessThanOrEqual(5);
      if (isWon(rounds)) won++;
    }
    return won / 400;
  };
  // Both ways to call a tie.
  expect([0, 0.9].map((r) => isWon([], () => r))).toEqual([true, false]);
  const common = rate(some((f) => f.rank === 1), some((f) => f.rank >= 4 && f.hp >= 200), 3, 3);
  expect(common).toBeGreaterThan(0.3);
  expect(common).toBeLessThan(0.8);
  expect(rate(some(() => true), some(() => true), 0, 200)).toBeGreaterThan(0.7);
}, 20000);

test('has bots that get harder', () => {
  const mine = ['swsh7-188', 'base1-4', 'base1-58', 'base1-2', 'base1-15'].map(get);
  const rates = BOTS.map((bot) => {
    let won = 0;
    for (let i = 0; i < 1500; i++) {
      const theirs = shuffle(bot.cards).slice(0, 5).map(get);
      if (isWon(playOut(mine, theirs, ORDER, planFor(mine, theirs, ORDER), planFor(theirs, mine, ORDER, bot.luck)))) won++;
    }
    return won / 1500;
  });
  expect(rates[0]).toBeGreaterThan(rates[1]);
  expect(rates[1]).toBeGreaterThan(rates[2]);
}, 20000);

test('pays XP for only so many battles a day and keeps the record', () => {
  let save = emptySave;
  for (let i = 0; i < PAID_BATTLES + 2; i++) save = reduce(save, { type: 'battled', won: true, day: 9 });
  expect(save.xp).toBe(PAID_BATTLES * 30);
  // Bots leave no mark on the record.
  expect(save.battles).toMatchObject({ won: 0, lost: 0, streak: 0, best: 0 });
  save = reduce(save, { type: 'battled', won: false, day: 10 });
  expect(save.xp).toBe(PAID_BATTLES * 30 + 10);
  expect(save.battles).toMatchObject({ won: 0, lost: 0 });
  for (const rival of ['a', 'a', 'b']) save = reduce(save, { type: 'battled', won: true, day: 10, rival });
  save = reduce(save, { type: 'battled', won: false, day: 10, rival: 'c' });
  expect(save.battles).toMatchObject({ rank: 2, won: 3, lost: 1, streak: 0, best: 3 });
  save = reduce(save, { type: 'battled', won: true, day: 11, rival: 'a' });
  expect(save.battles!.rank).toBe(3);
  expect(joinBattles(save.battles, save.battles, false).battles).toEqual(save.battles);
  expect(joinBattles(save.battles, save.battles, true).battles!.won).toBe(8);
  expect(withoutBots({ day: 5, paid: 2, won: 9, lost: 4, streak: 3, best: 6, rank: 2 })).toMatchObject({ won: 2, lost: 0, streak: 0, best: 0, rank: 2, paid: 2 });
});
