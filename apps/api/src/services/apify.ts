import { z } from 'zod';
import type { Zone } from '../config/zones';
import { env } from '../config/env';

/** One product as Blinkit shows it. */
export interface StoreRow {
  sku: string;
  name: string;
  unit: string;
  /** Rupees */
  price: number;
  inStock: boolean;
  searchTerm: string;
}
const rowSchema = z.object({
  name: z.string().min(1),
  price: z.number().positive(),
  unit: z.string().min(1),
  inStock: z.boolean().default(true),
  productId: z.union([z.string(), z.number()]).transform(String),
  searchTerm: z.string(),
});
const runSchema = z.object({
  data: z.object({
    id: z.string(),
    status: z.string(),
    defaultDatasetId: z.string(),
    usageTotalUsd: z.number().nullish(),
    chargedEventCounts: z.record(z.string(), z.number()).nullish(),
  }),
});
type Run = z.infer<typeof runSchema>['data'];

/** Apify answered no, so nothing was started and nothing is charged. */
export class ApifyRefused extends Error {}

async function call(path: string, init?: RequestInit) {
  const res = await fetch(`https://api.apify.com/v2${path}`, {
    ...init,
    headers: { authorization: `Bearer ${env.APIFY_TOKEN}`, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new ApifyRefused(`Apify answered ${res.status}`);
  return res.json() as Promise<unknown>;
}

export const usdFor = (results: number) => (results * env.APIFY_USD_PER_1000) / 1000;
/** The most a run can cost, with a little for starting it. */
export const mostUsd = (terms: number, perTerm: number) =>
  Math.ceil((usdFor(terms * perTerm) + 0.001) * 10_000) / 10_000;

/** Starts a paid run. Apify itself stops it at `maxUsd`. */
export async function startRun(
  terms: string[],
  zone: Zone,
  perTerm: number,
  maxUsd: number,
): Promise<string> {
  const actor = env.APIFY_BLINKIT_ACTOR.replace('/', '~');
  const answer = await call(`/acts/${actor}/runs?maxTotalChargeUsd=${maxUsd}&timeout=900`, {
    method: 'POST',
    body: JSON.stringify({
      searchTerms: terms,
      city: 'custom',
      latitude: String(zone.lat),
      longitude: String(zone.lng),
      maxResults: perTerm,
    }),
  });
  return runSchema.parse(answer).data.id;
}

const costOf = (run: Run) =>
  Math.max(
    run.usageTotalUsd ?? 0,
    usdFor(run.chargedEventCounts?.['apify-default-dataset-item'] ?? 0),
  );
/** What a finished run cost. Exact about ten seconds after it ends. */
export async function runCost(runId: string): Promise<number> {
  return costOf(runSchema.parse(await call(`/actor-runs/${runId}`)).data);
}

/** Waits for a run and reads what it found, also when it stopped early: that part was paid for. */
export async function readRun(
  runId: string,
): Promise<{ rows: StoreRow[]; ok: boolean; costUsd: number }> {
  const until = Date.now() + 18 * 60_000;
  let run: Run | null = null;
  let misses = 0;
  while (!run || ['READY', 'RUNNING', 'TIMING-OUT', 'ABORTING'].includes(run.status)) {
    if (Date.now() > until) {
      await call(`/actor-runs/${runId}/abort`, { method: 'POST' }).catch(() => {});
      throw new Error('Apify took too long');
    }
    try {
      run = runSchema.parse(await call(`/actor-runs/${runId}?waitForFinish=60`)).data;
      misses = 0;
    } catch (error) {
      // The run goes on without us, so a lost connection is worth another try.
      if (++misses > 5) throw error;
      await new Promise((next) => setTimeout(next, 2000));
    }
  }
  const items = z
    .array(z.unknown())
    .parse(await call(`/datasets/${run.defaultDatasetId}/items?clean=true&format=json`));
  const rows = items.flatMap((item) => {
    const read = rowSchema.safeParse(item);
    if (!read.success) return [];
    const { productId, ...rest } = read.data;
    return [{ sku: productId, ...rest }];
  });
  return {
    rows,
    ok: run.status === 'SUCCEEDED',
    costUsd: costOf(run) || usdFor(items.length),
  };
}
