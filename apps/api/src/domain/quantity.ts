import type { Ingredient, RecipeIngredient, Scaling } from './types';

const FRACTIONS: Record<string, number> = {
  '¼': 0.25,
  '½': 0.5,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
};
export const NUMBER = String.raw`(?:\d+(?:\.\d+)?|[¼½¾⅓⅔])`;

export const toNumber = (text: string) => FRACTIONS[text] ?? Number(text);

/** "1½", "¾", "2" */
export function showNumber(value: number): string {
  const whole = Math.floor(value + 1e-6);
  const rest = value - whole;
  const mark = Object.entries(FRACTIONS).find(([, n]) => Math.abs(n - rest) < 0.04)?.[0];
  if (mark) return whole ? `${whole}${mark}` : mark;
  return String(Math.round(value * 10) / 10);
}

const step = (value: number, size: number) => Math.max(size, Math.round(value / size) * size);

/**
 * How an amount grows with the number of people. Food doubles when people double.
 * Salt, spices and cooking oil grow more slowly, because a bigger pan needs less of them per person.
 */
const POWER: Record<Scaling, number> = { linear: 1, salt: 0.9, spice: 0.85, fat: 0.8 };
/** Water also covers what boils away, which hardly changes with the size of the pot. */
const WATER_POWER = 0.92;
export const growth = (factor: number, scaling: Scaling | 'water') =>
  factor <= 0 ? 0 : factor ** (scaling === 'water' ? WATER_POWER : POWER[scaling]);

/** Spoons and cups as a cook would measure them. */
export function showSpoons(tsp: number): string {
  if (tsp < 2.9) return `${showNumber(step(tsp, 0.25))} tsp`;
  if (tsp < 11.5) return `${showNumber(step(tsp / 3, 0.5))} tbsp`;
  const cups = step(tsp / 48, 0.25);
  return `${showNumber(cups)} cup${cups > 1 ? 's' : ''}`;
}

export function showGrams(grams: number, unit: 'g' | 'ml' = 'g'): string {
  const size = grams < 20 ? 1 : grams < 100 ? 5 : grams < 500 ? 10 : grams < 1000 ? 25 : 50;
  const rounded = step(grams, size);
  if (rounded >= 1000)
    return `${showNumber(Math.round(rounded / 100) / 10)} ${unit === 'g' ? 'kg' : 'litre'}`;
  return `${rounded} ${unit}`;
}

const SPOONS: Record<string, number> = { tsp: 1, tbsp: 3, cup: 48, cups: 48 };
/** Things that cannot be bought or cooked in halves. */
const WHOLE = new Set([
  'egg',
  'chapati',
  'jowar_roti',
  'bread',
  'multigrain',
  'pav',
  'mackerel',
  'tuna',
]);
const HEAD = new RegExp(
  `^(${NUMBER})(?:–(${NUMBER}))?\\s*(cups?|tbsp|tsp|ml|g|inch|slices?|pieces|halves|can|lemon)?(?![a-z])\\s*(small|medium|large)?(.*)$`,
);

/** Scales one line of a recipe. The words after the amount ("chopped", "soaked overnight") stay. */
export function scaleIngredient(
  line: RecipeIngredient,
  ingredient: Ingredient,
  factor: number,
): { quantity: string; grams: number } {
  if (Math.abs(factor - 1) < 0.001) return { quantity: line.quantity, grams: line.grams };
  const grow = growth(factor, ingredient.scaling);
  const plain = { quantity: line.quantity, grams: line.grams * grow };
  if (/^(to taste|a pinch)/.test(line.quantity)) {
    return line.quantity === 'a pinch' && factor >= 4 ? { ...plain, quantity: '¼ tsp' } : plain;
  }
  const match = HEAD.exec(line.quantity);
  if (!match) return { quantity: showGrams(line.grams * grow), grams: line.grams * grow };
  const [, low = '1', high, unit = '', size, tail = ''] = match;
  // Notes such as "drained" stay, but not a size that no longer describes the new amount.
  const note = tail.trimEnd();
  const base = high ? (toNumber(low) + toNumber(high)) / 2 : toNumber(low);
  const amount = base * grow;
  const done = (text: string, made: number) => ({
    quantity: text + (note && !/^[,\s(]/.test(note) ? ` ${note}` : note),
    grams: (line.grams * made) / base,
  });

  if (SPOONS[unit]) {
    const text = showSpoons(amount * SPOONS[unit]!);
    return { ...done(text, amount), grams: line.grams * grow };
  }
  if (unit === 'g' || unit === 'ml') return done(showGrams(amount, unit), amount);
  if (unit === 'inch') return done(`${showNumber(step(amount, 0.5))} inch`, amount);
  // Counted things: whole eggs and rotis, halves for vegetables, whole numbers from 4 up.
  const made = WHOLE.has(ingredient.key)
    ? Math.max(1, Math.ceil(amount - 0.05))
    : unit === 'pieces' || unit === 'halves' || ingredient.scaling === 'spice' || amount >= 4
      ? Math.max(1, Math.round(amount))
      : step(amount, 0.5);
  const noun =
    unit === 'slice' || unit === 'slices'
      ? made === 1
        ? ' slice'
        : ' slices'
      : unit === 'can'
        ? made === 1
          ? ' can'
          : ' cans'
        : unit === 'lemon'
          ? made > 1
            ? ' lemons'
            : ' lemon'
          : unit
            ? ` ${unit}`
            : '';
  return done(`${showNumber(made)}${noun}${size ? ` ${size}` : ''}`, made);
}
