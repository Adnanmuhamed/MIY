import { z } from 'zod';
import { distance, ZONES, type Zone } from '../config/zones';
import { packGrams, plainMatch } from '../domain/products';
import type { Catalogue, Ingredient, PriceTable } from '../domain/types';
import { prisma } from '../lib/prisma';
import { aiReady, askAi } from './ai';
import type { StoreRow } from './apify';

export const STORE = 'blinkit';
const DAY = 86_400_000;

export interface Match {
  item: Ingredient;
  row: StoreRow;
  grams: number;
}

/** Only things you buy: cooked rice is bought as rice. */
export const toBuy = (catalogue: Catalogue) =>
  [...catalogue.values()].filter((i) => !i.buy && i.key !== 'water');

const matchSchema = z.object({
  products: z.array(
    z.object({ line: z.number().int(), ingredient: z.string(), right: z.boolean() }),
  ),
});

/** Dried methi is not the fresh leaves, and a search for sardines finds cat food. */
const NEVER = /kasuri|kitten|puppy|\b(?:cat|dog|pet) food/i;
/** Checked by hand, because the name misleads: Blinkit calls fresh methi leaves "Fenugreek (Menthe Kalu)". */
const CHECKED = ['methi:3322072'];

/** Decides which products really are our ingredient. AI when it is there, a cautious name check when not. */
export async function matchProducts(items: Ingredient[], rows: StoreRow[]): Promise<Match[]> {
  const pairs: Match[] = [];
  const unsure: Match[] = [];
  const known = new Set([
    ...CHECKED,
    ...(
      await prisma.storeProduct.findMany({
        where: { ingredientKey: { in: items.map((i) => i.key) } },
        select: { sku: true, ingredientKey: true },
      })
    ).map((p) => `${p.ingredientKey}:${p.sku}`),
  ]);
  const unique = [...new Map(rows.map((r) => [`${r.searchTerm}:${r.sku}`, r])).values()];
  for (const item of items) {
    const seen = new Set<string>();
    for (const row of unique) {
      // The scraper lists a product once, under the first word that found it. "Greek yogurt" can
      // sit under "curd", so a clear name counts as well.
      const mine =
        row.searchTerm.toLowerCase() === item.search.toLowerCase() || plainMatch(row.name, item);
      const grams = mine && !seen.has(row.sku) ? packGrams(row.unit, item) : null;
      if (!grams) continue;
      if (NEVER.test(row.name) && !NEVER.test(item.search)) continue;
      seen.add(row.sku);
      (known.has(`${item.key}:${row.sku}`) ? pairs : unsure).push({ item, row, grams });
    }
  }
  const batches = Array.from({ length: Math.ceil(unsure.length / 40) }, (_, i) =>
    unsure.slice(i * 40, (i + 1) * 40),
  );
  // Two at a time: a burst runs into Gemini's limit.
  const checked: Match[] = [];
  for (let i = 0; i < batches.length; i += 2)
    checked.push(...(await Promise.all(batches.slice(i, i + 2).map(checkBatch))).flat());
  return [...pairs, ...checked];
}
async function checkBatch(batch: Match[]): Promise<Match[]> {
  const answer = aiReady()
    ? await askAi({
        task: 'match products',
        schema: matchSchema,
        timeoutMs: 60_000,
        patient: true,
        prompt: `Match grocery products from an Indian store to recipe ingredients. For every line say whether a home cook would buy that product for that ingredient.
Right: any brand, pack size or grade of the same food, organic, frozen, peeled or cut too, also when the maker calls a dried herb a "seasoning", or a sauce or chutney by its Hindi name.
Wrong: another vegetable, bean, fish or grain that only shares a word (cluster beans are not french beans, a cooking cucumber is not a salad cucumber); another form (milk powder is not coconut milk, seeds are not leaves, garlic powder is not garlic, dried leaves are not fresh leaves, tinned fish is not fresh fish unless the ingredient is tinned); flavoured, marinated or ready-made versions; mixes and combos of several foods; pet food.
Names of fresh vegetables and herbs are short: "Fenugreek" is the fresh leaves and "Coriander" the fresh bunch, unless the name says seeds, dried or powder. Ignore the Kannada in brackets.

${batch
  .map(
    (p, n) =>
      `${n}. ingredient ${p.item.key} (${p.item.label}, searched as "${p.item.search}") <- product ${JSON.stringify(p.row.name)}, ${p.row.unit}`,
  )
  .join('\n')}

Answer for every line, in order: its number, its ingredient key, and right true or false.`,
      })
    : null;
  // Every line should have an answer. One it skipped gets the name check.
  const verdict = new Map(
    answer?.products.flatMap((p) =>
      batch[p.line]?.item.key === p.ingredient ? [[p.line, p.right] as const] : [],
    ),
  );
  return batch.filter((p, n) => verdict.get(n) ?? plainMatch(p.row.name, p.item));
}

/** A price far from the last one is more likely a wrong product than a real change. */
const believable = (price: number, before: number | undefined) =>
  !before || (price < before * 4 && price > before / 4);

/** Saves an area's prices all at once, so nobody plans with half of them. */
export async function savePrices(zone: Zone, pairs: Match[]): Promise<number> {
  const fresh: { productId: string; zone: string; price: number; inStock: boolean }[] = [];
  for (const { item, row, grams } of pairs) {
    const product = await prisma.storeProduct.upsert({
      where: { store_sku_ingredientKey: { store: STORE, sku: row.sku, ingredientKey: item.key } },
      create: {
        store: STORE,
        sku: row.sku,
        ingredientKey: item.key,
        name: row.name.slice(0, 200),
        grams,
        source: 'blinkit',
      },
      update: { name: row.name.slice(0, 200), grams },
      include: { prices: { where: { zone: zone.id }, orderBy: { seenAt: 'desc' }, take: 1 } },
    });
    const price = Math.round(row.price * 100);
    if (believable(price, product.prices[0]?.price))
      fresh.push({ productId: product.id, zone: zone.id, price, inStock: row.inStock });
  }
  await prisma.productPrice.createMany({ data: fresh });
  forgetPrices();
  return fresh.length;
}

export interface ZonePrices {
  /** Empty when no area has a price yet. */
  table: PriceTable;
  /** Set when these are another area's prices, because this one has none. */
  from: Zone | null;
  updatedAt: Date | null;
  /** Changes when the prices do. */
  key: string;
}
interface PriceRow {
  sku: string;
  name: string;
  grams: number;
  key: string;
  zone: string;
  price: number;
  in_stock: boolean;
  seen_at: Date;
}
let cache = new Map<string, Promise<ZonePrices>>();
let version = '';
export const forgetPrices = () => {
  cache = new Map();
};

/** The last saved prices for an area. What it has no price for comes from the nearest area that does. */
export async function getPrices(zone: Zone): Promise<ZonePrices> {
  // Another server may have saved new ones.
  const { _max } = await prisma.priceRefresh.aggregate({ _max: { finishedAt: true } });
  const now = _max.finishedAt?.toISOString() ?? '';
  if (now !== version) {
    forgetPrices();
    version = now;
  }
  let found = cache.get(zone.id);
  if (!found) {
    found = loadPrices(zone).catch((error) => {
      cache.delete(zone.id);
      throw error;
    });
    cache.set(zone.id, found);
  }
  return found;
}

async function loadPrices(zone: Zone): Promise<ZonePrices> {
  const rows = await prisma.$queryRaw<PriceRow[]>`
    SELECT DISTINCT ON (pp.product_id, pp.zone)
      sp.sku, sp.name, sp.grams, sp.ingredient_key AS key, pp.zone, pp.price, pp.in_stock, pp.seen_at
    FROM product_prices pp JOIN store_products sp ON sp.id = pp.product_id
    WHERE sp.store = ${STORE} AND sp.source <> 'sample'
    ORDER BY pp.product_id, pp.zone, pp.seen_at DESC`;
  const nearest = [...ZONES].sort((a, b) => distance(zone, a) - distance(zone, b));
  const main = nearest.find((z) => rows.some((r) => r.zone === z.id));
  if (!main) return { table: new Map(), from: null, updatedAt: null, key: '' };
  const byKey = new Map<string, PriceRow[]>();
  for (const row of rows) byKey.set(row.key, [...(byKey.get(row.key) ?? []), row]);
  const table: PriceTable = new Map();
  for (const [key, all] of byKey) {
    const place = nearest.find((z) => all.some((r) => r.zone === z.id));
    const here = all.filter((r) => r.zone === place?.id);
    // Packs that were not seen last time may be gone from the store.
    const last = Math.max(...here.map((r) => r.seen_at.getTime()));
    const seen = here.filter((r) => r.seen_at.getTime() > last - DAY);
    const inStock = seen.filter((r) => r.in_stock);
    const use = inStock.length ? inStock : seen;
    if (use.length)
      table.set(
        key,
        use.map((r) => ({ sku: r.sku, name: r.name, grams: r.grams, price: r.price })),
      );
  }
  const updatedAt = new Date(
    Math.max(...rows.filter((r) => r.zone === main.id).map((r) => r.seen_at.getTime())),
  );
  return {
    table,
    from: main.id === zone.id ? null : main,
    updatedAt,
    key: `${main.id}:${updatedAt.toISOString()}`,
  };
}
