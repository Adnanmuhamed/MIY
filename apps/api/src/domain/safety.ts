import type { Diet } from '@miy/shared';
import type { Catalogue, FoodKind, Ingredient, Profile, Recipe } from './types';

const ALLOWED: Record<Diet, FoodKind[]> = {
  vegan: ['plant'],
  veg: ['plant', 'dairy'],
  egg: ['plant', 'dairy', 'egg'],
  non_veg: ['plant', 'dairy', 'egg', 'fish', 'meat'],
};

export type Problem =
  | { type: 'diet' | 'dislike'; key: string }
  | { type: 'allergy'; key: string; allergen: string; certain: boolean }
  | { type: 'kitchen'; tool: string };

/** "Veg-only" days leave out meat, fish and eggs, but keep dairy unless the person is vegan. */
export const dietFor = (diet: Diet, vegOnly: boolean): Diet =>
  vegOnly && diet !== 'vegan' ? 'veg' : diet;

/** Everything one ingredient brings in, following the form it is bought in: chapati is atta. */
function family(item: Ingredient, catalogue: Catalogue): Ingredient[] {
  const bought = item.buy ? catalogue.get(item.buy.key) : undefined;
  return bought ? [item, bought] : [item];
}

export function ingredientProblems(
  key: string,
  profile: Profile,
  diet: Diet,
  catalogue: Catalogue,
): Problem[] {
  const item = catalogue.get(key);
  // Not knowing what something is can never count as "fine".
  if (!item) return [{ type: 'diet', key }];
  const problems: Problem[] = [];
  const parts = family(item, catalogue);
  if (parts.some((p) => !ALLOWED[diet].includes(p.kind))) problems.push({ type: 'diet', key });
  const hasAllergy =
    profile.allergens.length + profile.allergyKeys.length + profile.unknownAllergies.length > 0;
  for (const allergen of profile.allergens) {
    if (parts.some((p) => p.allergens.includes(allergen))) {
      problems.push({ type: 'allergy', key, allergen, certain: true });
    } else if (parts.some((p) => p.unsure.includes(allergen))) {
      problems.push({ type: 'allergy', key, allergen, certain: false });
    }
  }
  if (parts.some((p) => profile.allergyKeys.includes(p.key))) {
    problems.push({ type: 'allergy', key, allergen: key, certain: true });
  } else if (
    // A typed allergy, to one food or to a word we don't know: a packaged mix could contain it.
    (profile.allergyKeys.length > 0 || profile.unknownAllergies.length > 0) &&
    parts.some((p) => p.compound)
  ) {
    problems.push({ type: 'allergy', key, allergen: 'other', certain: false });
  } else if (hasAllergy && parts.some((p) => !p.verified)) {
    problems.push({ type: 'allergy', key, allergen: 'unconfirmed', certain: false });
  }
  if (parts.some((p) => profile.dislikeKeys.includes(p.key)))
    problems.push({ type: 'dislike', key });
  return problems;
}

const has = (kitchen: string[], ...any: string[]) => any.some((tool) => kitchen.includes(tool));

export function kitchenProblems(recipe: Recipe, kitchen: string[]): Problem[] {
  const missing: Problem[] = [];
  const need = (ok: boolean, tool: string) => {
    if (!ok) missing.push({ type: 'kitchen', tool });
  };
  const stove = has(kitchen, 'gas', 'induction');
  for (const tool of recipe.equipment) {
    if (/air fryer/i.test(tool)) need(stove || has(kitchen, 'air_fryer'), tool);
    else if (/toaster/i.test(tool)) need(stove || has(kitchen, 'oven', 'air_fryer'), tool);
    else if (tool === 'Stove') {
      need(
        stove || recipe.equipment.some((t) => /air fryer/i.test(t) && has(kitchen, 'air_fryer')),
        tool,
      );
    } else if (tool === 'Pressure cooker') need(has(kitchen, 'cooker'), tool);
    else if (tool === 'Mixer') need(has(kitchen, 'mixer', 'wet_grinder'), tool);
    else if (tool === 'Idli stand') need(has(kitchen, 'idli_steamer'), tool);
    else if (tool === 'Oven') need(has(kitchen, 'oven'), tool);
  }
  return missing;
}

/** Every rule at once. A recipe may only be planned when this returns nothing. */
export function recipeProblems(
  recipe: Recipe,
  profile: Profile,
  diet: Diet,
  catalogue: Catalogue,
): Problem[] {
  const problems = recipe.ingredients.flatMap((i) =>
    ingredientProblems(i.key, profile, diet, catalogue),
  );
  // The recipe's own allergen line counts too, unless a change removed the ingredient behind it.
  for (const allergen of profile.allergens) {
    if (
      recipe.allergens.includes(allergen) &&
      !problems.some((p) => p.type === 'allergy' && p.allergen === allergen)
    ) {
      problems.push({ type: 'allergy', key: recipe.id, allergen, certain: true });
    }
  }
  return [...problems, ...kitchenProblems(recipe, profile.kitchen)];
}

/** What the recipe contains for certain, and what is worth checking on a label. Never "safe". */
export function allergenLines(recipe: Recipe, catalogue: Catalogue) {
  const contains = new Set(recipe.allergens);
  const check = new Set<string>();
  for (const line of recipe.ingredients) {
    const item = catalogue.get(line.key);
    if (!item) continue;
    for (const part of family(item, catalogue)) {
      part.allergens.forEach((a) => contains.add(a));
      if (part.compound || !part.verified) check.add(part.label);
    }
  }
  return { contains: [...contains].sort(), check: [...check].sort() };
}
