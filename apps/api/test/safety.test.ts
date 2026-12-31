import type { Answers, Diet } from '@miy/shared';
import { describe, expect, it } from 'vitest';
import { adaptRecipe, applyChanges, canRemove, SWAPS } from '../src/domain/adapt';
import { firstWeek, planWeek } from '../src/domain/planner';
import { buildProfile } from '../src/domain/profile';
import { answers, catalogue, recipe, recipes, setup } from './fixtures';

const profile = (change: Partial<Answers>) => buildProfile(answers(change), catalogue);
const adapt = (id: string, change: Partial<Answers>) => {
  const p = profile(change);
  return adaptRecipe(recipe(id), p, p.diet, catalogue);
};

/** Plain word lists, written apart from the catalogue, so a mistake there cannot hide here. */
const WORDS: Record<string, RegExp> = {
  dairy: /paneer|curd|milk(?! \()|cheese|butter(?!.*(peanut|almond))|ghee|yogurt/i,
  gluten: /atta|chapati|phulka|bread|pav\b|maida|rava|noodles|pasta|oats|soy sauce|wheat/i,
  eggs: /\begg|mayonnaise/i,
  fish: /fish|sardine|mackerel|tuna/i,
  peanuts: /peanut/i,
  tree_nuts: /cashew|walnut|almond/i,
  soy: /soy|tofu/i,
  sesame: /sesame/i,
};
const FORBIDDEN: Record<Diet, RegExp | null> = {
  vegan:
    /paneer|curd|milk|cheese|(?<!peanut |almond )butter|ghee|yogurt|\begg|mayonnaise|chicken|fish|sardine|mackerel|tuna|honey/i,
  veg: /\begg|mayonnaise|chicken|fish|sardine|mackerel|tuna/i,
  egg: /chicken|fish|sardine|mackerel|tuna/i,
  non_veg: null,
};
const PLANT_OK = /soy milk|coconut milk/i;

describe('nothing unsuitable is ever planned', () => {
  const cases: Partial<Answers>[] = [];
  for (const diet of ['vegan', 'veg', 'egg', 'non_veg'] as const) {
    cases.push({ diet }, { diet, vegDays: ['Tue', 'Thu'] });
    for (const a of [
      'dairy',
      'gluten',
      'peanuts',
      'tree_nuts',
      'eggs',
      'fish',
      'soy',
      'sesame',
    ] as const) {
      cases.push({ diet, allergies: { items: [a], otherText: '' }, vegDays: ['Mon'] });
    }
    cases.push({ diet, allergies: { items: ['dairy', 'gluten'], otherText: 'mustard' } });
  }
  it.each(cases.map((c) => [`${c.diet} ${c.allergies?.items.join('+') ?? ''}`, c] as const))(
    '%s',
    (_name, change) => {
      const a = answers({ ...change, meals: ['breakfast', 'lunch', 'snack', 'dinner'] });
      const { input } = setup(a);
      const { picks } = planWeek(input, firstWeek(a.people));
      for (const slot of input.slots) {
        const dish = picks.get(slot.slot);
        if (!dish) continue;
        const diet: Diet = slot.vegOnly && a.diet !== 'vegan' ? 'veg' : a.diet;
        for (const line of dish.recipe.ingredients) {
          const name = PLANT_OK.test(line.name) ? 'plant' : line.name;
          if (FORBIDDEN[diet]) expect(name, dish.id).not.toMatch(FORBIDDEN[diet]!);
          for (const allergen of a.allergies.items)
            expect(
              PLANT_OK.test(line.name) && allergen === 'dairy' ? 'plant' : line.name,
              dish.id,
            ).not.toMatch(WORDS[allergen]!);
        }
      }
    },
  );
});

describe('allergies', () => {
  it('finds wheat inside soy sauce', () =>
    expect(adapt('R17B', { allergies: { items: ['gluten'], otherText: '' } })).toBeNull());
  it('drops a recipe when a packaged mix cannot be cleared', () => {
    expect(
      adapt('R25', { diet: 'veg', allergies: { items: ['sesame'], otherText: '' } }),
    ).toBeNull();
    expect(adapt('R24B', { diet: 'veg', allergies: { items: [], otherText: 'kiwi' } })).toBeNull();
  });
  it('reads typed allergies', () => {
    expect(
      profile({ allergies: { items: [], otherText: 'mustard, Milk and brinjal' } }),
    ).toMatchObject({ allergens: ['mustard', 'dairy'], unknownAllergies: [] });
    expect(profile({ allergies: { items: [], otherText: 'zzxy' } }).unknownAllergies).toEqual([
      'zzxy',
    ]);
  });
});

describe('fixing a recipe before dropping it', () => {
  it('swaps paneer for tofu for vegans, everywhere in the recipe', () => {
    const made = adapt('R38B', { diet: 'vegan' })!;
    expect(made.name).toBe('Mangalore-Style Tofu Sukka');
    expect(made.changeNote).toBe('Made with tofu instead of paneer');
    expect(made.steps.join(' ')).not.toMatch(/paneer/i);
    expect(made.allergens).toContain('soy');
    expect(made.allergens).not.toContain('dairy');
  });
  it('counts bought things made with a food someone avoids', () => {
    const typed = { allergies: { items: [], otherText: 'garlic' } };
    for (const r of recipes) {
      const made = adapt(r.id, typed);
      if (made)
        expect(
          made.ingredients.map((i) => i.key),
          r.id,
        ).not.toEqual(expect.arrayContaining(['gg_paste']));
    }
    expect(profile({ dislikes: ['coriander'] }).dislikeKeys).toContain('green_chutney');
  });
  it('names a dish sensibly when ghee or butter becomes oil', () => {
    expect(adapt('R14B', { diet: 'vegan' })!.name).toBe('Kadai Tofu & Rice');
    expect(adapt('R26', { diet: 'vegan' })!.name).toBe('Tofu Masala & Chapati');
  });
  it('leaves out a garnish', () => {
    const made = adapt('R14B', {
      diet: 'veg',
      allergies: { items: [], otherText: '' },
      dislikes: ['cashews'],
    })!;
    expect(made.changeNote).toBe('Made without cashews');
    expect(made.kcal).toBeLessThan(recipe('R14B').kcal);
  });
  it('uses egg instead of chicken with its own method', () => {
    const made = adapt('R24A', { diet: 'egg' })!;
    expect(made.name).toBe('One-Pot Egg Biryani');
    expect(made.steps[0]).toContain('Boil the eggs for 10 minutes');
    expect(made.allergens).toContain('eggs');
  });
  it('cooks in a pot when there is no pressure cooker', () => {
    const made = adapt('R08', { kitchen: ['gas'] })!;
    expect(made.steps.join(' ')).not.toMatch(/whistle|pressure/i);
    expect(made.steps.join(' ')).toContain('completely soft');
  });
  it('cooks without onion and garlic where the dish still works', () => {
    const without = { dislikes: ['onion', 'garlic'], diet: 'veg' as const };
    const made = recipes.map((r) => adapt(r.id, without)).filter((r) => r !== null);
    expect(made.length).toBeGreaterThan(25);
    for (const r of made) expect(r.steps.join(' '), r.id).not.toMatch(/onion|garlic/i);
    expect(adapt('R41', without)!.steps.join(' ')).not.toMatch(/Add the cook/);
    expect(adapt('R21', without)!.steps.join(' ')).toContain('Mix with the tomato, chaat masala');
    expect(adapt('R16', without)!.changeNote).toBe('Made without garlic and onion');
    expect(adapt('R29', without)).toBeNull();
  });
  it('drops a dish that no longer works', () => {
    expect(adapt('R01', { diet: 'vegan' })).toBeNull();
    expect(adapt('R41', { dislikes: ['Brinjal'] })).toBeNull();
  });
  it('never leaves a broken sentence or a removed ingredient behind', () => {
    for (const r of recipes)
      for (const i of r.ingredients) {
        const changes = [
          ...(canRemove(r, i.key, catalogue) ? [{ op: 'remove' as const, key: i.key }] : []),
          ...(SWAPS[i.key] ?? []).map((s) => ({ op: 'swap' as const, from: i.key, to: s.to })),
        ];
        for (const change of changes) {
          const made = applyChanges(r, [change], catalogue);
          if (!made) continue;
          expect(made.ingredients.some((x) => x.key === i.key)).toBe(false);
          expect(made.steps.join(' '), `${r.id} ${made.variantKey}`).not.toMatch(
            /\b(the|with|and) (and|then)\b|,,| ,|\bthe[.,]|undefined|the the/,
          );
        }
      }
  });
});
