import type { Ingredient } from './types';

/** "1 kg", "2 x 500 ml", "6 pcs", "1 pack (200 g)" to grams. Null when it cannot be read. */
export function packGrams(unit: string, item: Pick<Ingredient, 'piece' | 'key'>): number | null {
  const text = unit.toLowerCase().replace(/,/g, '');
  const times = /(\d+)\s*(?:x|×)\s*(?=\d)/.exec(text);
  const many = times ? Number(times[1]) : 1;
  const weight = /(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|grams?|l|ltr|litres?|liters?|ml)\b/.exec(
    times ? text.slice(times.index + times[0].length) : text,
  );
  if (weight) {
    const n = Number(weight[1]);
    const grams = /^(kg|l|ltr|lit)/.test(weight[2]!) ? n * 1000 : n;
    return grams > 0 ? grams * many : null;
  }
  const dozen = /(\d+)?\s*dozen/.exec(text);
  const count = dozen
    ? Number(dozen[1] ?? 1) * 12
    : Number(/(\d+)\s*(?:pcs?|pieces?|units?|eggs?|n\b|nos?)/.exec(text)?.[1]);
  return count > 0 && item.piece ? count * item.piece : null;
}

/** Words that mean a different product from the plain ingredient. */
const OTHER =
  /chips|biscuit|cookie|namkeen|snack|pickle|juice|shake|flavou?r|instant|ready to|noodle|soap|shampoo|face|hair|seeds for|plant|candy|chocolate|ice cream|combo|gift|baby|pet |dog|cat |cream roll|masala oats|papad|mix\b/i;

/**
 * A cautious name match, used when AI is not available: every search word must be in the name,
 * and nothing in the name may point to another kind of product.
 */
export function plainMatch(name: string, item: Ingredient): boolean {
  const low = name.toLowerCase();
  const words = item.search
    .toLowerCase()
    .split(/[\s-]+/)
    .filter((w) => w.length > 2);
  const stem = (w: string) => w.replace(/(ies|es|s)$/, '');
  if (!words.every((w) => low.includes(stem(w)))) return false;
  const odd = OTHER.exec(low);
  return !odd || item.search.toLowerCase().includes(odd[0].trim());
}
