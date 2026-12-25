import { expect, it } from 'vitest';
import { dayNumber } from './daily';
import { reconcile } from './accounts';
import { complete, eventProblem, featured, fromField, giftsFor, nameGifts, onlyGifts, past, phaseOf, plain, rarestGifts, showDay, toField, total, unclaimed, whenText, withGifts, type GameEvent } from './events';
import { emptySave, reduce } from './rules';

const event = (extra: Partial<GameEvent> = {}): GameEvent => ({ id: 'a', title: 'January', from: 9, to: 39, prizes: ['Card', 'Box', 'Plush'], rules: '', shown: true, winners: [], ...extra });
const winners = [{ uid: 'x', name: 'Ash' }];

it('counts days the way the Daily does', () => {
  expect(fromField('2027-01-01')).toBe(dayNumber(new Date(2027, 0, 1)));
  expect(toField(fromField('2027-01-31'))).toBe('2027-01-31');
  expect(showDay(fromField('2027-01-31'))).toBe('Jan 31');
});

it('runs from the first day through the last', () => {
  expect([8, 9, 39, 40].map((d) => phaseOf(event(), d))).toEqual(['soon', 'on', 'on', 'over']);
  expect([8, 9, 38, 39, 40].map((d) => whenText(event(), d))).toEqual(['Starts Jan 1', '31 days left', '2 days left', 'Last day', 'Checking scores']);
});

it('shows the event that matters most', () => {
  const on = event({ id: 'on' }), soon = event({ id: 'soon', from: 50, to: 60 }), over = event({ id: 'over', from: 1, to: 5 });
  expect(featured([over, soon, on], 20)?.id).toBe('on');
  expect(featured([over, soon], 20)?.id).toBe('soon');
  expect(featured([over], 20)?.id).toBe('over');
  expect(featured([{ ...over, winners }], 20)).toBeNull();
  expect(past([on, { ...over, winners }]).map((e) => e.id)).toEqual(['over']);
});

it('adds up only the best 20 days', () => {
  expect(total([100, 300, 200])).toBe(600);
  expect(total([...Array(20).fill(400), 10, 20, 30])).toBe(8000);
});

it('says what an event still needs', () => {
  expect(eventProblem(event())).toBeNull();
  expect(eventProblem(event({ title: ' ' }))).toMatch(/title/);
  expect(eventProblem(event({ from: NaN }))).toMatch(/date/);
  expect(eventProblem(event({ to: 8 }))).toMatch(/before/);
  expect(eventProblem(event({ to: 40 }))).toMatch(/31 days/);
  expect(eventProblem(event({ prizes: ['a', '', 'c'] }))).toMatch(/three/);
  expect(eventProblem(event({ rules: 'javascript:alert(1)' }))).toMatch(/https/);
});

it('reads the values Firestore sends', () => {
  expect(plain({ mapValue: { fields: { n: { integerValue: '3' }, on: { booleanValue: false }, list: { arrayValue: { values: [{ stringValue: 'a' }] } }, none: { arrayValue: {} } } } }))
    .toEqual({ n: 3, on: false, list: ['a'], none: [] });
});

it('offers the rarest things, different ones for each place', () => {
  const gifts = rarestGifts(), all = gifts.flatMap((g) => g.split(','));
  expect(new Set(all).size).toBe(9);
  expect(gifts[0]).toMatch(/^skin:master,frame:ember,avatar:/);
  expect(giftsFor({ gifts }, 0).map((i) => i.tier)).toEqual([3, 3, 3]);
  expect(giftsFor({ gifts }, 2).map((i) => i.kind)).toEqual(['skin', 'frame', 'avatar']);
  // It has to fit as a prize name.
  for (const n of [0, 1, 2]) expect(nameGifts(giftsFor({ gifts }, n)).length).toBeLessThanOrEqual(60);
  expect(giftsFor({}, 0)).toEqual([]);
});

it('hands prizes to the winners, once', () => {
  const gifts = rarestGifts();
  const over = event({ gifts, winners: [{ uid: 'x', name: 'Ash' }, { uid: 'y', name: 'Gary' }] });
  expect(unclaimed([over], 'z', [])).toEqual([]);
  const [mine] = unclaimed([over], 'y', []);
  expect(mine.place).toBe(1);
  const ids = mine.items.map((i) => i.id);
  expect(ids.join(',')).toBe(gifts[1]);
  const start = { ...emptySave, owner: 'y', items: [ids[0]], packs: { earned: 2, opened: 2 } };
  const after = reduce(start, { type: 'won', event: over.id, items: ids });
  expect(after.items).toEqual(ids);
  // The color was there already, so that one is a pack.
  expect(after.packs).toEqual({ earned: 3, opened: 2 });
  expect(unclaimed([over], 'y', after.won)).toEqual([]);
  expect(reduce(after, { type: 'won', event: over.id, items: ids })).toBe(after);
  // A second device that got them too doesn't double them, and an older copy doesn't lose them.
  for (const other of [after, start]) for (const newer of [true, false]) expect(reconcile(after, other, newer)).toMatchObject({ won: [over.id], items: ids, packs: { earned: 3 } });
});

it('names prizes after their gifts, but never over a real prize', () => {
  const empty = event({ prizes: ['', '', ''], gifts: ['', '', ''] }), filled = withGifts(empty, rarestGifts());
  expect(filled.prizes[0]).toMatch(/^Master color, Ember frame/);
  expect(onlyGifts(filled)).toBe(true);
  expect(withGifts(filled, ['skin:gold', '', '']).prizes).toEqual(['Solid Gold color', '', '']);
  const real = withGifts(event({ prizes: ['Graded card', '', ''] }), rarestGifts());
  expect(real.prizes[0]).toBe('Graded card');
  expect(onlyGifts(real)).toBe(false);
});

it('copes with events that were added by hand', () => {
  for (const odd of [{}, { on: true }, { title: 3, prizes: 'x', from: '2027', winners: [null, {}], gifts: [1] }, { shown: true, title: 'Half' }]) {
    const e = complete('a', odd);
    expect(e).toMatchObject({ prizes: ['', '', ''], gifts: ['', '', ''], winners: [] });
    expect(eventProblem(e)).not.toBeNull();
    expect(e).not.toHaveProperty('on');
  }
  const whole = event({ gifts: ['', '', ''], ships: true, winners });
  const { id, ...stored } = whole;
  expect(complete(id, stored)).toEqual(whole);
});
