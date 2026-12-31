import { describe, expect, it } from 'vitest';
import { scaleIngredient } from '../src/domain/quantity';
import { scaleSteps } from '../src/domain/steps';
import { catalogue, recipe, recipes } from './fixtures';

const line = (id: string, key: string, people: number) => {
  const r = recipe(id);
  return scaleIngredient(
    r.ingredients.find((i) => i.key === key)!,
    catalogue.get(key)!,
    people / r.serves,
  );
};

describe('recipe book', () => {
  it('has all 62 recipes', () => expect(recipes).toHaveLength(62));
});

describe('quantities for the number of people', () => {
  it('leaves the book untouched at its own servings', () => {
    for (const r of recipes) {
      for (const i of r.ingredients)
        expect(scaleIngredient(i, catalogue.get(i.key)!, 1).quantity).toBe(i.quantity);
      expect(
        scaleSteps(r, r.serves).steps.map((s) => s.text.replace(/ Cook it in .*$/, '')),
      ).toEqual(r.steps.map((s) => s.replace(/(\d)\.5 (?=cups?|tsp|tbsp)/g, '$1½ ')));
    }
  });
  it('gives amounts a cook can use', () => {
    expect(line('R14A', 'onion', 2).quantity).toBe('2, chopped');
    expect(line('R01', 'egg', 4).quantity).toBe('12');
    expect(line('R11A', 'onion', 3).quantity).toBe('1½, sliced');
    // Every number is whole or a kitchen fraction, never "1.7".
    for (const r of recipes)
      for (const people of [1, 2, 3, 5, 7, 12])
        for (const i of r.ingredients) {
          if (people === r.serves) continue;
          const { quantity, grams } = scaleIngredient(i, catalogue.get(i.key)!, people / r.serves);
          expect(quantity).not.toMatch(/^\d+\.\d+(?! (kg|litre))/);
          expect(grams).toBeGreaterThan(0);
        }
  });
  it('grows salt, spices, oil and water more slowly than food', () => {
    const f = 6;
    expect(line('R14A', 'chicken', f).grams).toBeCloseTo(180 * f, 0);
    expect(line('R14A', 'oil', f).grams).toBeLessThan(9 * f * 0.8);
    expect(line('R14A', 'garam_masala', f).grams).toBeLessThan(2.5 * f * 0.85);
    expect(scaleSteps(recipe('R14A'), 4).steps[2]!.text).toContain('1¾ cups water');
  });
  it('makes one portion of a recipe written for two', () => {
    expect(line('R08', 'rajma', 1).quantity).toBe('¼ cup, soaked overnight');
    expect(scaleSteps(recipe('R08'), 1).activeMin).toBe(60);
  });
});

describe('steps for the number of people', () => {
  it('changes pieces, batches and the size of the cooker', () => {
    const bhakri = scaleSteps(recipe('R43'), 4);
    expect(bhakri.steps[2]!.text).toContain('into 12 balls');
    expect(bhakri.activeMin).toBeGreaterThan(30);
    expect(scaleSteps(recipe('R09A'), 6).steps[1]!.text).toContain('2 batches');
    expect(scaleSteps(recipe('R08'), 8).tools).toContain('Pressure cooker, 8 litre');
    expect(scaleSteps(recipe('R34'), 3).steps[4]!.text).toContain('the 3 raw eggs');
  });
  it('never shortens a cooking time', () => {
    const times = (text: string) =>
      [...text.matchAll(/(\d+)(?:–(\d+))? (?:more )?minutes?/g)].map((m) => Number(m[1]));
    for (const r of recipes)
      for (const people of [1, 2, 4, 9, 12]) {
        const scaled = scaleSteps(r, people);
        scaled.steps.forEach((s, i) =>
          times(r.steps[i]!).forEach((t, k) => expect(times(s.text)[k]).toBeGreaterThanOrEqual(t)),
        );
        expect(scaled.activeMin).toBeGreaterThanOrEqual(r.activeMin);
        expect(scaled.steps.map((s) => s.text).join(' ')).not.toMatch(/NaN|undefined|\$1/);
      }
  });
});
