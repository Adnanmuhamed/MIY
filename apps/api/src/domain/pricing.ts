import { scaleIngredient } from './quantity';
import type { Catalogue, Pack, PriceTable, Recipe } from './types';

/** Ingredient key as bought -> grams needed. */
export type Needs = Map<string, number>;

/** What one dish needs from the shop for this many people. */
export function dishNeeds(recipe: Recipe, people: number, catalogue: Catalogue): Needs {
  const needs: Needs = new Map();
  const factor = people / recipe.serves;
  for (const line of recipe.ingredients) {
    const item = catalogue.get(line.key)!;
    const { grams } = scaleIngredient(line, item, factor);
    const key = item.buy?.key ?? item.key;
    needs.set(key, (needs.get(key) ?? 0) + grams * (item.buy?.factor ?? 1));
  }
  return needs;
}

export interface Purchase {
  cost: number;
  packs: { pack: Pack; count: number }[];
}

/** The cheapest set of full packs that covers the need. */
export function cheapestPacks(grams: number, packs: Pack[]): Purchase | null {
  if (!packs.length) return null;
  if (grams <= 0) return { cost: 0, packs: [] };
  let best: Purchase | null = null;
  const consider = (picks: { pack: Pack; count: number }[]) => {
    const used = picks.filter((p) => p.count > 0);
    const cost = used.reduce((sum, p) => sum + p.pack.price * p.count, 0);
    if (!best || cost < best.cost) best = { cost, packs: used };
  };
  for (const a of packs) {
    const most = Math.ceil(grams / a.grams - 1e-6);
    consider([{ pack: a, count: most }]);
    for (const b of packs) {
      if (b === a) continue;
      for (let n = Math.max(0, most - 3); n < most; n++) {
        consider([
          { pack: a, count: n },
          { pack: b, count: Math.ceil((grams - n * a.grams) / b.grams - 1e-6) },
        ]);
      }
    }
  }
  return best;
}

export interface Basket {
  total: number;
  lines: { key: string; grams: number; purchase: Purchase }[];
  atHome: string[];
  /** Ingredients with no price at all. A plan never contains one. */
  unpriced: string[];
}

export class Shop {
  private cache = new Map<string, Purchase | null>();

  constructor(
    private readonly prices: PriceTable,
    private readonly catalogue: Catalogue,
    /** Question 13 answers and anything marked "at home". */
    private readonly home: Set<string>,
    /** Grams left from packs bought before. */
    private readonly stock: Map<string, number> = new Map(),
  ) {}

  has(key: string): boolean {
    const item = this.catalogue.get(key);
    return this.home.has(key) || (item?.pantry != null && this.home.has(item.pantry));
  }
  canPrice(key: string): boolean {
    return this.has(key) || (this.prices.get(key)?.length ?? 0) > 0;
  }
  buy(key: string, grams: number): Purchase | null {
    if (this.has(key)) return { cost: 0, packs: [] };
    const need = Math.max(0, grams - (this.stock.get(key) ?? 0));
    // Five-gram steps keep the cache small; rounding up never under-buys.
    const rounded = Math.ceil(need / 5) * 5;
    const id = `${key}:${rounded}`;
    if (!this.cache.has(id)) this.cache.set(id, cheapestPacks(rounded, this.prices.get(key) ?? []));
    return this.cache.get(id)!;
  }
  basket(needs: Needs[]): Basket {
    const total: Needs = new Map();
    for (const need of needs) for (const [k, g] of need) total.set(k, (total.get(k) ?? 0) + g);
    const basket: Basket = { total: 0, lines: [], atHome: [], unpriced: [] };
    for (const [key, grams] of total) {
      if (this.has(key)) {
        basket.atHome.push(key);
        continue;
      }
      const purchase = this.buy(key, grams);
      if (!purchase) basket.unpriced.push(key);
      else if (!purchase.packs.length) basket.atHome.push(key);
      else {
        basket.total += purchase.cost;
        basket.lines.push({ key, grams, purchase });
      }
    }
    return basket;
  }
}
