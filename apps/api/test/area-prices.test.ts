import type { AreaPrices, HiddenPlan, WeeksView, WeekView } from '@miy/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { INGREDIENTS } from '../data/ingredients';
import { answers, inputs } from './fixtures';
import { MADE_UP_PRICES } from './made-up-prices';
import { savedPrices } from './prices';

const { createApp } = await import('../src/app');
const { env } = await import('../src/config/env');
const { ZONES } = await import('../src/config/zones');
const { prisma } = await import('../src/lib/prisma');
const { forgetBook } = await import('../src/services/catalogue');
const { loadCatalogue } = await import('../src/services/load');
const { forgetPrices, getPrices } = await import('../src/services/prices');
const { ensurePrices, settled, spentThisMonth } = await import('../src/services/refresh');

const app = createApp();
const zone = (id: string) => ZONES.find((z) => z.id === id)!;
const KORAMANGALA = { lat: 12.9352, lng: 77.6245 };
const WHITEFIELD = { lat: 12.9698, lng: 77.75 };
const day = 86_400_000;

/** Stands in for Apify. No test ever reaches the real one. */
const apify = {
  starts: [] as { terms: string[]; lat: string; perTerm: number; maxUsd: number }[],
  times: 1,
  down: false,
  /** Ingredients whose shallow search finds nothing */
  deep: new Set<string>(),
  hold: null as Promise<void> | null,
};
const byTerm = new Map<string, (typeof INGREDIENTS)[number][]>();
for (const i of INGREDIENTS)
  byTerm.set(i.search.toLowerCase(), [...(byTerm.get(i.search.toLowerCase()) ?? []), i]);
const rowsFor = (run: (typeof apify.starts)[number]) =>
  run.terms.flatMap((searchTerm) =>
    (byTerm.get(searchTerm) ?? []).flatMap((i) =>
      apify.deep.has(i.key) && run.perTerm < 8
        ? []
        : (MADE_UP_PRICES[i.key] ?? []).map(([grams, rupees]) => ({
            name: i.search,
            price: rupees * apify.times,
            unit: `${grams} g`,
            inStock: true,
            productId: `${i.key}-${grams}`,
            searchTerm,
          })),
    ),
  );
const fake = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(String(input));
  if (url.host !== 'api.apify.com') throw new Error(`Unexpected call to ${url.host}`);
  if (apify.down) return new Response('no', { status: 500 });
  if (init?.method === 'POST') {
    const body = JSON.parse(String(init.body));
    apify.starts.push({
      terms: body.searchTerms,
      lat: body.latitude,
      perTerm: body.maxResults,
      maxUsd: Number(url.searchParams.get('maxTotalChargeUsd')),
    });
  } else await apify.hold;
  const n =
    init?.method === 'POST' ? apify.starts.length - 1 : Number(/run-(\d+)/.exec(url.pathname)![1]);
  const rows = rowsFor(apify.starts[n]!);
  if (url.pathname.includes('/items')) return Response.json(rows);
  return Response.json({
    data: {
      id: `run-${n}`,
      status: 'SUCCEEDED',
      defaultDatasetId: `run-${n}`,
      usageTotalUsd: rows.length * 0.002,
      chargedEventCounts: { 'apify-default-dataset-item': rows.length },
    },
  });
});

async function home(at = KORAMANGALA) {
  const { body } = await request(app).post('/v1/session').expect(201);
  const auth = { authorization: `Bearer ${body.token}` };
  const call = (method: 'get' | 'post' | 'put', path: string, data?: object) =>
    request(app)[method](`/v1${path}`).set(auth).send(data);
  await call('put', '/me/location', at).expect(200);
  return call;
}
type Call = Awaited<ReturnType<typeof home>>;
const check = async (call: Call, retry = false) =>
  (await call('post', '/prices/check', { retry }).expect(200)).body as AreaPrices;
async function draft(call: Call) {
  await call('put', '/me/answers', answers()).expect(200);
  return (await call('post', '/plans/draft').expect(201)).body as HiddenPlan;
}
const makeOld = (days: number) =>
  prisma.priceRefresh.updateMany({ data: { startedAt: new Date(Date.now() - days * day) } });
/** Keeps Apify busy until it is let go. */
function holdApify() {
  let go = () => {};
  apify.hold = new Promise((done) => (go = done));
  return async () => {
    go();
    await settled();
  };
}

describe.skipIf(!process.env.TEST_DATABASE_URL)("prices for one person's area", () => {
  const real = globalThis.fetch;
  const limit = env.APIFY_MONTHLY_LIMIT_USD;
  beforeAll(async () => {
    await prisma.$executeRaw`TRUNCATE households, ingredients, recipes, word_meanings CASCADE`;
    await loadCatalogue(INGREDIENTS, inputs);
    forgetBook();
    globalThis.fetch = fake as typeof fetch;
  });
  beforeEach(async () => {
    await settled();
    await prisma.$executeRaw`TRUNCATE store_products, price_refreshes CASCADE`;
    forgetPrices();
    Object.assign(apify, { starts: [], times: 1, down: false, deep: new Set(), hold: null });
    env.APIFY_TOKEN = 'test-token';
    env.APIFY_MONTHLY_LIMIT_USD = limit;
    fake.mockClear();
  });
  afterAll(async () => {
    await settled();
    globalThis.fetch = real;
    env.APIFY_TOKEN = undefined;
  });

  it('starts loading the nearest area when the location is set, and reuses it for everyone there', async () => {
    const call = await home();
    await settled();
    expect(apify.starts.length).toBeGreaterThan(0);
    expect(new Set(apify.starts.map((s) => s.lat))).toEqual(
      new Set([String(zone('koramangala').lat)]),
    );
    expect(await check(call)).toEqual({ fresh: true, loading: false, saved: 'here' });
    const before = apify.starts.length;
    const other = await home();
    const plan = await draft(other);
    await settled();
    expect(apify.starts.length).toBe(before);
    expect(plan.budget.prices).toMatchObject({ from: null, loading: false });
    expect(plan.budget.estimate).toBeGreaterThan(0);
  });

  it('fetches once when many people open the same area together', async () => {
    const free = holdApify();
    await Promise.all(Array.from({ length: 12 }, () => ensurePrices(zone('hsr'))));
    await free();
    expect(await prisma.priceRefresh.count()).toBe(1);
    const terms = apify.starts
      .filter((s) => s.perTerm === env.APIFY_FIRST_RESULTS)
      .flatMap((s) => s.terms);
    expect(new Set(terms).size).toBe(terms.length);
  });

  it('reads few products first, more only where nothing was found, and caps each run', async () => {
    apify.deep.add('onion');
    await ensurePrices(zone('hsr'));
    await settled();
    const [first, second] = [3, 8].map((n) => apify.starts.filter((s) => s.perTerm === n));
    expect(first!.flatMap((s) => s.terms).length).toBeGreaterThan(100);
    expect(second!.flatMap((s) => s.terms)).toContain('onion');
    expect(second!.flatMap((s) => s.terms).length).toBeLessThan(10);
    for (const s of apify.starts) {
      expect(s.maxUsd).toBeGreaterThan(0);
      expect(s.maxUsd).toBeLessThan(((s.terms.length * s.perTerm * 2.25) / 1000) * 1.1 + 0.002);
    }
    expect((await getPrices(zone('hsr'))).table.has('onion')).toBe(true);
  });

  it('fetches again after two weeks, but only when someone there uses the app', async () => {
    const call = await home();
    await settled();
    await makeOld(13);
    const before = apify.starts.length;
    await check(call);
    await settled();
    expect(apify.starts.length).toBe(before);
    await makeOld(15);
    createApp();
    await home(WHITEFIELD);
    await settled();
    const there = apify.starts.slice(before).map((s) => s.lat);
    expect(new Set(there)).toEqual(new Set([String(zone('whitefield').lat)]));
    const after = apify.starts.length;
    await call('get', '/plans/current').expect(200);
    await settled();
    expect(new Set(apify.starts.slice(after).map((s) => s.lat))).toEqual(
      new Set([String(zone('koramangala').lat)]),
    );
  });

  it('loads the new area when the location changes', async () => {
    const call = await home();
    await settled();
    const before = apify.starts.length;
    await call('put', '/me/location', WHITEFIELD).expect(200);
    await settled();
    expect(apify.starts.length).toBeGreaterThan(before);
    expect(apify.starts.at(-1)!.lat).toBe(String(zone('whitefield').lat));
  });

  it('never fetches outside Bengaluru', async () => {
    const { body } = await request(app).post('/v1/session').expect(201);
    await request(app)
      .put('/v1/me/location')
      .set({ authorization: `Bearer ${body.token}` })
      .send({ lat: 13.0827, lng: 80.2707 });
    await settled();
    expect(fake).not.toHaveBeenCalled();
  });

  it('shows the nearest area while waiting, then the new total and why it changed', async () => {
    await savedPrices(zone('hsr'));
    await savedPrices(zone('hebbal'), 3);
    apify.times = 1.5;
    const free = holdApify();
    const call = await home();
    expect(await check(call)).toEqual({ fresh: false, loading: true, saved: 'nearby' });
    const first = await draft(call);
    expect(first.budget.prices).toMatchObject({ from: zone('hsr').name, loading: true });
    await free();
    expect(await check(call)).toEqual({ fresh: true, loading: false, saved: 'here' });
    const second = (await call('post', `/plans/${first.planId}/reprice`).expect(200))
      .body as HiddenPlan;
    expect(second.budget.prices).toMatchObject({ from: null, loading: false });
    expect(second.budget.priceChange).toEqual({
      was: first.budget.estimate,
      from: zone('hsr').name,
    });
    expect(second.budget.estimate).toBeGreaterThan(first.budget.estimate);
    expect(second.budget.mealCount).toBe(first.budget.mealCount);
    expect(second.budget.minimum).toBeLessThanOrEqual(second.budget.estimate);
  });

  it('tells someone who already accepted the week', async () => {
    await savedPrices(zone('hsr'));
    apify.times = 1.5;
    const free = holdApify();
    const call = await home();
    const { planId } = await draft(call);
    const week = (await call('post', `/plans/${planId}/accept`).expect(200)).body as WeekView;
    expect(week.budget.priceChange).toBeNull();
    await free();
    for (let i = 0; i < 2; i++) {
      const { current } = (await call('get', '/plans/current').expect(200)).body as WeeksView;
      expect(current!.budget.priceChange).toEqual({
        was: week.budget.estimate,
        from: zone('hsr').name,
      });
    }
  });

  it("uses the area's last prices when Apify fails, then the nearest area's", async () => {
    apify.down = true;
    await savedPrices(zone('hsr'));
    const call = await home();
    await settled();
    expect(await check(call)).toEqual({ fresh: false, loading: false, saved: 'nearby' });
    expect((await draft(call)).budget.prices.from).toBe(zone('hsr').name);
    await savedPrices(zone('koramangala'));
    expect(await check(call)).toEqual({ fresh: false, loading: false, saved: 'here' });
    expect((await draft(call)).budget.prices.from).toBeNull();
    expect(await spentThisMonth()).toBe(0);
  });

  it('says so when there are no prices at all, and Try again tries again', async () => {
    apify.down = true;
    const call = await home();
    await settled();
    expect(await check(call)).toEqual({ fresh: false, loading: false, saved: 'none' });
    await call('put', '/me/answers', answers()).expect(200);
    expect((await call('post', '/plans/draft').expect(503)).body.error.code).toBe('NO_PRICES');
    apify.down = false;
    await prisma.priceRefresh.updateMany({ data: { startedAt: new Date(Date.now() - 60_000) } });
    expect((await check(call)).loading).toBe(false);
    expect((await check(call, true)).loading).toBe(true);
    await settled();
    expect((await check(call)).fresh).toBe(true);
  });

  it('never uses made-up prices', async () => {
    await savedPrices(zone('koramangala'));
    await prisma.storeProduct.updateMany({ data: { source: 'sample' } });
    forgetPrices();
    expect((await getPrices(zone('koramangala'))).table.size).toBe(0);
  });

  it('stops at the monthly limit and uses the saved prices', async () => {
    env.APIFY_MONTHLY_LIMIT_USD = 0.5;
    await savedPrices(zone('hsr'));
    const call = await home();
    await settled();
    expect(apify.starts).toEqual([]);
    expect(await check(call)).toEqual({ fresh: false, loading: false, saved: 'nearby' });
    // Enough for one area, but not for two at once.
    env.APIFY_MONTHLY_LIMIT_USD = 1;
    await Promise.all([ensurePrices(zone('whitefield')), ensurePrices(zone('hebbal'))]);
    await settled();
    expect(new Set(apify.starts.map((s) => s.lat)).size).toBe(1);
    expect(await spentThisMonth()).toBeLessThanOrEqual(1);
  });

  it('starts nothing after a restart, and does not pay twice for a fetch that was cut off', async () => {
    await ensurePrices(zone('hsr'));
    await settled();
    const paid = apify.starts.length;
    await prisma.productPrice.deleteMany();
    await prisma.priceRefresh.updateMany({
      data: {
        status: 'running',
        finishedAt: null,
        heartbeatAt: new Date(Date.now() - 10 * 60_000),
      },
    });
    forgetPrices();
    fake.mockClear();
    createApp();
    expect(fake).not.toHaveBeenCalled();
    expect((await ensurePrices(zone('hsr'))).loading).toBe(true);
    await settled();
    expect(apify.starts.length).toBe(paid);
    expect((await getPrices(zone('hsr'))).table.size).toBeGreaterThan(80);
  });

  it('fetches nothing without a token', async () => {
    env.APIFY_TOKEN = undefined;
    const call = await home();
    expect(await check(call, true)).toEqual({ fresh: false, loading: false, saved: 'none' });
    expect(fake).not.toHaveBeenCalled();
  });

  it('prices only what is new when a recipe brings a new ingredient', async () => {
    await ensurePrices(zone('hsr'));
    await settled();
    const { id } = await prisma.priceRefresh.findFirstOrThrow();
    const { keys } = await prisma.priceRefresh.findUniqueOrThrow({ where: { id } });
    await prisma.priceRefresh.update({
      where: { id },
      data: { keys: keys.filter((k) => k !== 'onion') },
    });
    const before = apify.starts.length;
    expect(await ensurePrices(zone('hsr'))).toEqual({ fresh: true, loading: false });
    await settled();
    expect(apify.starts.slice(before).flatMap((s) => s.terms)).toEqual(['onion']);
  });
});
