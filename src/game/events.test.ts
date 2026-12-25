import { expect, it } from 'vitest';
import { dayNumber } from './daily';
import { eventProblem, featured, fromField, past, phaseOf, plain, showDay, toField, total, whenText, type GameEvent } from './events';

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
