import { expect, it } from 'vitest';
import { pieces } from './glide';

it('keeps both ends in place and never stretches', () => {
  // Shrinking: the middle disappears, without a gap.
  expect(pieces(100, 60)).toEqual([[0, 0, 30], [70, 30, 30]]);
  // Growing: the ends move apart.
  expect(pieces(60, 100)).toEqual([[0, 0, 30], [30, 70, 30]]);
  // What is in the middle stays there.
  expect(pieces(100, 60, 10)).toEqual([[0, 0, 20], [40, 20, 20], [80, 40, 20]]);
  for (const [src, cur, mid] of [[101, 64, 7], [333, 332, 0], [90, 40, 60]]) {
    let at = 0;
    for (const [, to, n] of pieces(src, cur, mid)) { expect(Math.abs(to - at)).toBeLessThanOrEqual(1); at = to + n; }
    expect(at).toBe(cur);
  }
});
