import type { AreaPrices } from '@miy/shared';
import { env } from '../config/env';
import { nearestZone, ZONES, type Zone } from '../config/zones';
import type { Ingredient } from '../domain/types';
import type { Prisma, PriceRefresh } from '../generated/prisma/client';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { ApifyRefused, mostUsd, readRun, runCost, startRun, type StoreRow } from './apify';
import { nameOf } from './areas';
import { getBook } from './catalogue';
import { forgetPrices, getPrices, matchProducts, savePrices, STORE, toBuy } from './prices';

/**
 * Prices are fetched for one area at a time, and only when someone there uses the app. Nothing here
 * runs by itself: not on a timer, and not when the server starts.
 */
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const LAST_DAYS = 14;
/** A fetch that has not moved for this long lost its server. */
const LOST = 3 * MINUTE;
/** Runs side by side, so a whole area is ready sooner. The price is per product, not per run. */
const RUNS = 4;
/** Apify settles the cost of a run a few seconds after it ends. */
const SETTLE = env.NODE_ENV === 'test' ? 0 : 12_000;

class LimitReached extends Error {}

const since = (ms: number) => new Date(Date.now() - ms);
const lock = (tx: Prisma.TransactionClient, name: string) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${name}))`;

/** What this month's runs cost. A run that has not ended counts with the most it can cost. */
export async function spentThisMonth(tx: Prisma.TransactionClient = prisma): Promise<number> {
  const now = new Date();
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const runs = await tx.apifyRun.findMany({
    where: { startedAt: { gte: month } },
    select: { costUsd: true, maxUsd: true },
  });
  return runs.reduce((sum, r) => sum + (r.costUsd ?? r.maxUsd), 0);
}

const working = new Map<string, Promise<void>>();
/** Waits for the fetches this server is doing. For tests and scripts. */
export const settled = () => Promise.all(working.values());

type Todo =
  | { do: 'nothing'; fresh: boolean; loading: boolean }
  | { do: 'resume'; fresh: boolean; refresh: PriceRefresh }
  | { do: 'fetch'; fresh: boolean; kind: 'area' | 'extra'; keys: string[] };

async function decide(
  tx: Prisma.TransactionClient,
  zone: Zone,
  retry: boolean,
  wanted: string[],
): Promise<Todo> {
  const recent = await tx.priceRefresh.findMany({
    where: { store: STORE, zone: zone.id, startedAt: { gt: since(LAST_DAYS * DAY) } },
    orderBy: { startedAt: 'desc' },
    include: { runs: { select: { costUsd: true, maxUsd: true } } },
  });
  const done = recent.find((r) => r.kind === 'area' && r.status === 'done');
  const fresh = !!done;
  const running = recent.find((r) => r.status === 'running');
  if (running) {
    if (running.heartbeatAt > since(LOST) || !env.APIFY_TOKEN)
      return {
        do: 'nothing',
        fresh,
        loading: running.kind === 'area' && running.heartbeatAt > since(LOST),
      };
    return { do: 'resume', fresh, refresh: running };
  }
  const known = new Set(
    recent
      .filter((r) => done && r.status === 'done' && r.startedAt >= done.startedAt)
      .flatMap((r) => r.keys),
  );
  // Ingredients that came with a new recipe are priced by themselves.
  const keys = done ? wanted.filter((k) => !known.has(k)) : wanted;
  const kind = done ? 'extra' : 'area';
  const failed = recent.find((r) => r.status === 'failed' && r.kind === kind);
  const paid = failed?.runs.reduce((sum, r) => sum + (r.costUsd ?? r.maxUsd), 0) ?? 0;
  // Trying again is free when nothing was fetched. A failure that cost money waits a day.
  const pause = paid > 0.02 ? DAY : retry ? MINUTE / 6 : 60 * MINUTE;
  if (!env.APIFY_TOKEN || !keys.length || (failed && failed.startedAt > since(pause)))
    return { do: 'nothing', fresh, loading: false };
  return { do: 'fetch', fresh, kind, keys };
}

/**
 * Makes sure an area's prices are at most two weeks old. Comes back at once: a fetch goes on in the
 * background, and however many people ask, there is only one.
 */
export async function ensurePrices(
  zone: Zone,
  { retry = false } = {},
): Promise<{ fresh: boolean; loading: boolean }> {
  const { catalogue } = await getBook();
  const wanted = toBuy(catalogue).map((i) => i.key);
  const first = await decide(prisma, zone, retry, wanted);
  if (first.do === 'nothing') return { fresh: first.fresh, loading: first.loading };
  const { todo, refresh } = await prisma.$transaction(async (tx) => {
    await lock(tx, `prices:${STORE}:${zone.id}`);
    // Someone else may have started it while we waited.
    const todo = await decide(tx, zone, retry, wanted);
    if (todo.do === 'nothing') return { todo, refresh: null };
    const refresh =
      todo.do === 'resume'
        ? await tx.priceRefresh.update({
            where: { id: todo.refresh.id },
            data: { heartbeatAt: new Date() },
          })
        : await tx.priceRefresh.create({
            data: {
              store: STORE,
              zone: zone.id,
              status: 'running',
              kind: todo.kind,
              keys: todo.keys,
            },
          });
    return { todo, refresh };
  });
  if (!refresh) return { fresh: todo.fresh, loading: todo.do === 'nothing' && todo.loading };
  const work = fetchArea(refresh, zone).finally(() => working.delete(refresh.id));
  working.set(refresh.id, work);
  return { fresh: todo.fresh, loading: refresh.kind === 'area' };
}

/** For a home. Outside Bengaluru nothing is ever fetched. */
export async function pricesFor(
  home: { lat: number; lng: number },
  options: { retry?: boolean } = {},
): Promise<AreaPrices> {
  const zone = nearestZone(home);
  const { inBengaluru } = nameOf(home);
  const state = inBengaluru ? await ensurePrices(zone, options) : { fresh: false, loading: false };
  const saved = await getPrices(zone);
  return { ...state, saved: !saved.updatedAt ? 'none' : saved.from ? 'nearby' : 'here' };
}
/** Starts what is needed. A problem with prices never stops what the person was doing. */
export async function touchPrices(home: { lat: number; lng: number }): Promise<void> {
  await pricesFor(home).catch((err: unknown) => logger.error({ err }, 'Could not check prices'));
}
export async function isLoading(zone: Zone): Promise<boolean> {
  const running = await prisma.priceRefresh.findFirst({
    where: {
      store: STORE,
      zone: zone.id,
      kind: 'area',
      status: 'running',
      heartbeatAt: { gt: since(LOST) },
    },
    select: { id: true },
  });
  return !!running;
}

async function fetchArea(refresh: PriceRefresh, zone: Zone): Promise<void> {
  const { id } = refresh;
  const beat = setInterval(() => {
    prisma.priceRefresh
      .updateMany({ where: { id }, data: { heartbeatAt: new Date() } })
      .catch(() => {});
  }, MINUTE / 2);
  beat.unref();
  const end = async (data: Prisma.PriceRefreshUpdateInput) => {
    await prisma.priceRefresh.update({ where: { id }, data: { ...data, finishedAt: new Date() } });
    forgetPrices();
  };
  try {
    const { catalogue } = await getBook();
    const items = refresh.keys.flatMap((k) => catalogue.get(k) ?? []);
    // A few products each first. Only what has no match yet is searched deeper.
    const rows = await search(id, 1, items, zone, env.APIFY_FIRST_RESULTS);
    if (!rows.length) throw new Error('Apify found no products');
    const pairs = await matchProducts(items, rows);
    const without = () => {
      const have = new Set(pairs.map((p) => p.item.key));
      return items.filter((i) => !have.has(i.key));
    };
    let note: string | null = null;
    if (without().length) {
      try {
        const more = await search(id, 2, without(), zone, env.APIFY_MAX_RESULTS);
        pairs.push(...(await matchProducts(without(), [...rows, ...more])));
      } catch (error) {
        // What was found first is still good.
        note = error instanceof Error ? error.message : 'The second search failed';
      }
    }
    const prices = await savePrices(zone, pairs);
    const missing = without().map((i) => i.key);
    const good = refresh.kind === 'extra' || missing.length <= items.length / 2;
    await end({
      status: good ? 'done' : 'failed',
      prices,
      missing,
      note: good ? note : (note ?? `No product for ${missing.length} of ${items.length}`),
    });
    logger.info({ zone: zone.id, prices, missing }, 'Prices fetched');
  } catch (error) {
    const note = error instanceof Error ? error.message.slice(0, 300) : 'Unknown problem';
    logger.error({ zone: zone.id, note }, 'Prices were not fetched, keeping the saved ones');
    await end({ status: 'failed', note }).catch(() => {});
  } finally {
    clearInterval(beat);
  }
  await settleCosts(id).catch(() => {});
}

/** One pass over Blinkit. After a restart it reads the runs that were already paid for. */
async function search(
  refreshId: string,
  pass: number,
  items: Ingredient[],
  zone: Zone,
  perTerm: number,
): Promise<StoreRow[]> {
  const before = await prisma.apifyRun.findMany({ where: { refreshId, pass } });
  let runs = before;
  if (!before.length) {
    const terms = [...new Set(items.map((i) => i.search.toLowerCase()))];
    const size = Math.ceil(terms.length / Math.min(RUNS, Math.ceil(terms.length / 8)));
    const groups = Array.from({ length: Math.ceil(terms.length / size) }, (_, i) =>
      terms.slice(i * size, (i + 1) * size),
    );
    // Counted against the month before anything is started, one at a time.
    runs = await prisma.$transaction(async (tx) => {
      await lock(tx, 'prices:budget');
      const most = groups.reduce((sum, g) => sum + mostUsd(g.length, perTerm), 0);
      if ((await spentThisMonth(tx)) + most > env.APIFY_MONTHLY_LIMIT_USD)
        throw new LimitReached('The monthly Apify limit is reached');
      return tx.apifyRun.createManyAndReturn({
        data: groups.map((g) => ({
          refreshId,
          pass,
          terms: g,
          maxUsd: mostUsd(g.length, perTerm),
        })),
      });
    });
  }
  const answers = await Promise.allSettled(
    runs.map(async (run) => {
      let { runId } = run;
      if (!runId) {
        // Lost while it was being started: it may have run, so its cost stays counted.
        if (before.length) return [];
        try {
          runId = await startRun(run.terms, zone, perTerm, run.maxUsd);
        } catch (error) {
          if (error instanceof ApifyRefused)
            await prisma.apifyRun.update({
              where: { id: run.id },
              data: { costUsd: 0, finishedAt: new Date() },
            });
          throw error;
        }
        await prisma.apifyRun.update({ where: { id: run.id }, data: { runId } });
      }
      const { rows, costUsd } = await readRun(runId);
      await prisma.apifyRun.update({
        where: { id: run.id },
        data: { results: rows.length, costUsd, finishedAt: new Date() },
      });
      return rows;
    }),
  );
  const failed = answers.find((a) => a.status === 'rejected');
  if (failed && answers.every((a) => a.status === 'rejected')) throw failed.reason;
  return answers.flatMap((a) => (a.status === 'fulfilled' ? a.value : []));
}

async function settleCosts(refreshId: string) {
  await new Promise((next) => setTimeout(next, SETTLE));
  const runs = await prisma.apifyRun.findMany({ where: { refreshId, runId: { not: null } } });
  for (const run of runs) {
    const cost = await runCost(run.runId!);
    if (run.finishedAt && cost > (run.costUsd ?? 0))
      await prisma.apifyRun.update({ where: { id: run.id }, data: { costUsd: cost } });
  }
}

export const zoneById = (id: string) => ZONES.find((z) => z.id === id);
