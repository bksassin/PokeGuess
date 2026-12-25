import { expect, it } from 'vitest';
import { tipsFor } from './tips';

const tip = (amount: number, url: string) => ({ amount, name: 'x', url });

it('only shows players the tips that have a Stripe link', () => {
  const tips = [tip(5, 'https://buy.stripe.com/abc'), tip(10, ''), tip(20, 'https://example.com/pay')];
  expect(tipsFor('whatsthatpokemon.com', tips).map((t) => t.amount)).toEqual([5]);
  expect(tipsFor('whatsthatpokemon.com', [tip(5, '')])).toEqual([]);
  expect(tipsFor('localhost', tips)).toHaveLength(3);
});
