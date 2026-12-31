/**
 * Fetches Blinkit prices for one area, as if someone there had opened the app:
 * npm run prices:fetch -w @miy/api -- koramangala --yes
 * Without --yes it only says what it would cost. Prices from the last two weeks are not fetched again.
 */
import { env } from '../src/config/env';
import { ZONES } from '../src/config/zones';
import { prisma } from '../src/lib/prisma';
import { mostUsd } from '../src/services/apify';
import { getBook } from '../src/services/catalogue';
import { getPrices, toBuy } from '../src/services/prices';
import { ensurePrices, settled, spentThisMonth, zoneById } from '../src/services/refresh';

const args = process.argv.slice(2);
const zone = zoneById(args.find((a) => !a.startsWith('--')) ?? '');
if (!zone) {
  console.log(`Name one area: ${ZONES.map((z) => z.id).join(', ')}`);
  process.exit(1);
}
const { catalogue } = await getBook();
const terms = new Set(toBuy(catalogue).map((i) => i.search.toLowerCase())).size;
const usd = (n: number) => `$${n.toFixed(2)}`;
console.log(
  `${zone.name}: ${terms} searches with ${env.APIFY_BLINKIT_ACTOR}. About ${usd(mostUsd(terms, env.APIFY_FIRST_RESULTS))}, plus up to ${env.APIFY_MAX_RESULTS} products for each ingredient not found at first. Spent this month: ${usd(await spentThisMonth())} of ${usd(env.APIFY_MONTHLY_LIMIT_USD)}.`,
);
if (!args.includes('--yes')) console.log('Nothing was fetched. Add --yes to fetch.');
else {
  const from = new Date();
  const state = await ensurePrices(zone, { retry: true });
  await settled();
  const last = await prisma.priceRefresh.findFirst({
    where: { zone: zone.id, startedAt: { gte: from } },
    include: { runs: true },
  });
  if (!last)
    console.log(
      state.fresh ? 'These prices are less than two weeks old.' : 'Nothing was started.',
      env.APIFY_TOKEN ? '' : 'APIFY_TOKEN is not set.',
    );
  else {
    console.log(
      JSON.stringify(
        {
          status: last.status,
          note: last.note,
          seconds: Math.round((last.finishedAt!.getTime() - last.startedAt.getTime()) / 1000),
          results: last.runs.reduce((sum, r) => sum + r.results, 0),
          usd: last.runs.reduce((sum, r) => sum + (r.costUsd ?? r.maxUsd), 0),
          ingredients: last.keys.length,
          noPrice: last.missing,
        },
        null,
        2,
      ),
    );
    for (const [key, packs] of (await getPrices(zone)).table)
      console.log(
        key,
        '|',
        packs.map((p) => `${p.name}, ${p.grams} g, Rs ${p.price / 100}`).join(' | '),
      );
  }
}
await prisma.$disconnect();
