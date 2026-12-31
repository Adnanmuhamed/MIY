import { describe, expect, it } from 'vitest';
import { cheapestWeek, firstWeek, fitBudget, picksCost, planWeek } from '../src/domain/planner';
import { cheapestPacks, Shop } from '../src/domain/pricing';
import { answers, catalogue, prices, setup } from './fixtures';

const pack = (grams: number, rupees: number) => ({
  sku: `${grams}`,
  name: 'x',
  grams,
  price: rupees * 100,
});

describe('full packs', () => {
  it('counts whole packs and finds the cheapest mix', () => {
    expect(cheapestPacks(10, [pack(100, 30)])!.cost).toBe(3000);
    expect(cheapestPacks(700, [pack(500, 40), pack(200, 20)])!.cost).toBe(6000);
    expect(cheapestPacks(450, [pack(500, 40), pack(200, 20)])!.cost).toBe(4000);
    expect(cheapestPacks(10, [])).toBeNull();
  });
  it('leaves out what is at home and what is left from last week', () => {
    const needs = [
      new Map([
        ['rice', 300],
        ['onion', 400],
      ]),
    ];
    expect(new Shop(prices, catalogue, new Set()).basket(needs).total).toBe(9000);
    expect(new Shop(prices, catalogue, new Set(['rice'])).basket(needs).total).toBe(2200);
    expect(
      new Shop(prices, catalogue, new Set(['rice']), new Map([['onion', 500]])).basket(needs).total,
    ).toBe(0);
  });
});

describe('the weekly budget', () => {
  const { input, shop } = setup(answers({ pantry: ['rice', 'oil', 'masalas'] }));
  const hidden = planWeek(input, firstWeek(2));
  const lowest = cheapestWeek(input);

  it('is the exact price of the hidden meals', () => {
    expect([...hidden.picks.values()].every(Boolean)).toBe(true);
    expect(picksCost(hidden.picks, shop).total).toBe(hidden.cost);
    expect(new Set([...hidden.picks.values()].map((d) => d!.family)).size).toBeGreaterThanOrEqual(
      8,
    );
  });
  it('knows the lowest amount possible', () => {
    expect(lowest.cost).toBeLessThan(hidden.cost);
    expect(fitBudget(input, hidden.picks, 1000).fits).toBe(false);
    expect(fitBudget(input, hidden.picks, lowest.cost).fits).toBe(true);
  });
  it('stays inside any budget from the lowest up', () => {
    for (const share of [0.1, 0.4, 0.7, 1, 1.5]) {
      const budget = Math.round(lowest.cost + (hidden.cost - lowest.cost) * share);
      const fitted = fitBudget(input, hidden.picks, budget);
      expect(fitted.fits).toBe(true);
      expect(picksCost(fitted.picks, shop).total).toBeLessThanOrEqual(budget);
    }
  });
  it('keeps meals that are locked', () => {
    const first = input.slots[0]!.slot;
    const fixed = new Map([[first, hidden.picks.get(first)!]]);
    const fitted = fitBudget({ ...input, fixed }, hidden.picks, lowest.cost + 20000);
    expect(fitted.picks.get(first)!.id).toBe(hidden.picks.get(first)!.id);
  });
  it('costs more for more people', () => {
    const big = setup(answers({ people: 6, pantry: ['rice', 'oil', 'masalas'] }));
    expect(planWeek(big.input, firstWeek(6)).cost).toBeGreaterThan(hidden.cost * 1.5);
  });
  it('plans a full week quickly', () => {
    const all = setup(
      answers({
        meals: ['breakfast', 'lunch', 'snack', 'dinner'],
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      }),
    );
    const start = performance.now();
    planWeek(all.input, firstWeek(2));
    expect(performance.now() - start).toBeLessThan(4000);
  });
});
