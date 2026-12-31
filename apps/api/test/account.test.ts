import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LANDS,
  phoneDigits,
  spacePhone,
  toPhone,
  type MeView,
  type SignUpResult,
} from '@miy/shared';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/lib/prisma';
import { googleIdentity } from '../src/modules/auth/identity';

const { sendCode } = vi.hoisted(() => ({
  sendCode: vi.fn<(to: string, code: string) => Promise<void>>(),
}));
vi.mock('../src/modules/auth/email', () => ({ sendCode }));
vi.mock('../src/modules/auth/otp', async (real) => ({
  ...(await real<object>()),
  sendOtp: sendCode,
}));

const app = createApp();
const password = 'dal chawal 1';
const GOOGLE = 'web.apps.googleusercontent.com';

describe('tokens from Google', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const other = await generateKeyPair('RS256');
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: 'RS256' }] });
  const token = (claims: object, iss: string, aud: string, exp = '5m', key = privateKey) =>
    new SignJWT({ ...claims })
      .setProtectedHeader({ alg: 'RS256' })
      .setSubject('person-1')
      .setIssuer(iss)
      .setAudience(aud)
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(key);
  const G = 'https://accounts.google.com';
  const claims = { email: 'Asha@Example.com', email_verified: true };
  beforeAll(() => void (env.GOOGLE_CLIENT_IDS = [GOOGLE]));

  it('accepts a real one', async () => {
    expect(await googleIdentity(await token(claims, G, GOOGLE), keys)).toMatchObject({
      googleId: 'person-1',
      email: 'asha@example.com',
    });
  });
  it('does not trust an email that is not proven', async () => {
    const unproven = await token({ ...claims, email_verified: false }, G, GOOGLE);
    expect((await googleIdentity(unproven, keys)).email).toBeNull();
  });
  it('refuses another app, issuer, key or an old token', async () => {
    for (const bad of [
      await token(claims, G, 'another-app'),
      await token(claims, 'https://example.com', GOOGLE),
      await token(claims, G, GOOGLE, '-1m'),
      await token(claims, G, GOOGLE, '5m', other.privateKey),
      'x'.repeat(40),
    ])
      await expect(googleIdentity(bad, keys)).rejects.toMatchObject({ status: 400 });
  });
});

async function phone() {
  const { token } = (await request(app).post('/v1/session').expect(201)).body as { token: string };
  return (method: 'get' | 'post' | 'delete', path: string, data?: object) => {
    const asked = request(app)[method](`/v1${path}`);
    return asked.set({ authorization: `Bearer ${token}` }).send(data);
  };
}
type Phone = Awaited<ReturnType<typeof phone>>;
const lastCode = () => sendCode.mock.calls.at(-1)![1];
const later = (minutes: number) =>
  prisma.$executeRaw`UPDATE sign_in_codes SET created_at = created_at - ${minutes} * interval '1 minute', expires_at = expires_at - ${minutes} * interval '1 minute'`;
async function withEmail(call: Phone, email: string, status = 200) {
  await call('post', '/auth/email/start', { email }).expect(204);
  const data = { email, code: lastCode(), password, agreed: true };
  return call('post', '/auth/email/verify', data).expect(status);
}
const me = async (call: Phone) => (await call('get', '/me').expect(200)).body as MeView;
/** Gives a phone's home a week, marked so the test can tell which one it is. */
async function plan(call: Phone, budget: number) {
  const at = await call('get', '/me').expect(200);
  expect(at.body).toHaveProperty('account');
  const home = await prisma.household.findFirstOrThrow({ orderBy: { createdAt: 'desc' } });
  await prisma.weekPlan.create({
    data: {
      householdId: home.id,
      status: 'active',
      weekStart: new Date(),
      answers: {},
      meals: [],
      budget,
      minimum: 0,
      maximum: 0,
    },
  });
}

describe.skipIf(!process.env.TEST_DATABASE_URL)('signing up', () => {
  beforeEach(async () => {
    sendCode.mockReset().mockResolvedValue();
    await prisma.$executeRaw`TRUNCATE households, users CASCADE`;
  });
  afterAll(() => prisma.$disconnect());

  it('keeps the plan and the phone, and adds the account', async () => {
    const call = await phone();
    await plan(call, 1);
    expect((await me(call)).account).toBeNull();
    const { body } = await withEmail(call, ' Asha@Example.com ', 200);
    expect(body).toEqual({
      account: { email: 'asha@example.com', phone: null },
      opened: false,
    } satisfies SignUpResult);
    expect((await me(call)).account).toEqual({ email: 'asha@example.com', phone: null });
    expect(await prisma.weekPlan.count()).toBe(1);
  });
  it('needs the Terms to be accepted', async () => {
    const call = await phone();
    await call('post', '/auth/email/start', { email: 'a@example.com' }).expect(204);
    const data = { email: 'a@example.com', code: lastCode(), password };
    await call('post', '/auth/email/verify', data).expect(400);
    await call('post', '/auth/email/verify', { ...data, agreed: false }).expect(400);
    expect(await prisma.user.count()).toBe(0);
  });
  it('opens the saved plan on a new phone, and both phones share it', async () => {
    const old = await phone();
    await plan(old, 1);
    await withEmail(old, 'a@example.com', 200);
    const fresh = await phone();
    expect((await withEmail(fresh, 'a@example.com', 200)).body.opened).toBe(true);
    expect((await me(old)).account).toEqual((await me(fresh)).account);
    expect(await prisma.household.count()).toBe(1);
  });
  it.each([
    ['phone', 2],
    ['account', 1],
  ] as const)(
    'asks before replacing a plan, then keeps the one on the %s',
    async (keep, budget) => {
      const old = await phone();
      await plan(old, 1);
      await withEmail(old, 'a@example.com', 200);
      const fresh = await phone();
      await plan(fresh, 2);
      const asked = await withEmail(fresh, 'a@example.com', 409);
      expect(asked.body.error.code).toBe('TWO_PLANS');
      expect(await prisma.weekPlan.count()).toBe(2);
      const again = { email: 'a@example.com', code: lastCode(), password, agreed: true, keep };
      await fresh('post', '/auth/email/verify', again).expect(200);
      expect((await prisma.weekPlan.findMany()).map((p) => p.budget)).toEqual([budget]);
      // Both phones still open the plan that stayed.
      for (const call of [old, fresh])
        expect((await me(call)).account?.email).toBe('a@example.com');
    },
  );
  it('stops guessing, and does not let one home use another’s code', async () => {
    const call = await phone();
    await call('post', '/auth/email/start', { email: 'a@example.com' }).expect(204);
    const right = lastCode();
    const wrong = right === '000000' ? '000001' : '000000';
    const send = (who: Phone, code: string) =>
      who('post', '/auth/email/verify', { email: 'a@example.com', code, password, agreed: true });
    expect((await send(await phone(), right)).body.error.code).toBe('CODE_EXPIRED');
    const codes = await Promise.all(Array.from({ length: 8 }, () => send(call, wrong)));
    expect(codes.filter((r) => r.body.error.code === 'WRONG_CODE')).toHaveLength(5);
    expect((await send(call, right)).body.error.code).toBe('CODE_EXPIRED');
  });
  it('refuses an old code, and too many codes', async () => {
    const call = await phone();
    const start = () => call('post', '/auth/email/start', { email: 'a@example.com' });
    await start().expect(204);
    await start().expect(429);
    await later(11);
    await call('post', '/auth/email/verify', {
      email: 'a@example.com',
      code: lastCode(),
      password,
      agreed: true,
    }).expect(400);
    for (let i = 0; i < 4; i++) {
      await start().expect(204);
      await later(1);
    }
    await start().expect(429);
  });
  it('signs out one phone, and deletes the account from all', async () => {
    const one = await phone();
    await one('post', '/auth/sign-out').expect(409);
    await one('delete', '/auth/account').expect(409);
    await plan(one, 1);
    await withEmail(one, 'a@example.com', 200);
    const two = await phone();
    await withEmail(two, 'a@example.com', 200);
    await one('post', '/auth/sign-out').expect(204);
    await one('get', '/me').expect(401);
    expect((await me(two)).account).not.toBeNull();
    // Start again empties the plan but keeps the account.
    await two('delete', '/me').expect(204);
    expect((await me(two)).account).not.toBeNull();
    expect(await prisma.weekPlan.count()).toBe(0);
    await two('delete', '/auth/account').expect(204);
    await two('get', '/me').expect(401);
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.household.count()).toBe(0);
  });
  it('does not switch accounts by accident', async () => {
    const call = await phone();
    await withEmail(call, 'a@example.com', 200);
    const { body } = await withEmail(call, 'b@example.com', 409);
    expect(body.error.code).toBe('SIGNED_IN');
    expect((await me(call)).account).toEqual({ email: 'a@example.com', phone: null });
  });
  it('signs in with the password, and a code by email can replace it', async () => {
    const signIn = async (email: string, word: string) =>
      (await phone())('post', '/auth/email/sign-in', { email, password: word, agreed: true });
    const old = await phone();
    await plan(old, 1);
    await withEmail(old, 'a@example.com');
    const stored = await prisma.user.findFirstOrThrow();
    expect(stored.passwordHash).not.toContain(password);
    expect((await signIn('A@example.com', password)).body.opened).toBe(true);
    // The same answer for a wrong password and an unknown address.
    const wrong = await signIn('a@example.com', 'not this one');
    const unknown = await signIn('b@example.com', password);
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe('WRONG_PASSWORD');
    expect(unknown.body).toEqual(wrong.body);
    const start = { email: 'a@example.com' };
    await old('post', '/auth/email/start', start).expect(204);
    const again = { ...start, code: lastCode(), agreed: true };
    await old('post', '/auth/email/verify', { ...again, password: 'short' }).expect(400);
    await old('post', '/auth/email/verify', { ...again, password: 'a new one' }).expect(200);
    expect((await signIn('a@example.com', password)).status).toBe(400);
    expect((await signIn('a@example.com', 'a new one')).status).toBe(200);
  });
  it('signs up and in with a mobile number', async () => {
    const number = '+919876543210';
    const enter = async (call: Phone, status = 200) => {
      await call('post', '/auth/phone/start', { phone: number }).expect(204);
      const data = { phone: number, code: lastCode(), agreed: true };
      return call('post', '/auth/phone/verify', data).expect(status);
    };
    const old = await phone();
    await old('post', '/auth/phone/start', { phone: '+911234567890' }).expect(400);
    await plan(old, 1);
    const first = await enter(old);
    expect(first.body).toEqual({ account: { email: null, phone: number }, opened: false });
    expect(sendCode).toHaveBeenLastCalledWith(number, expect.any(String));
    const fresh = await phone();
    expect((await enter(fresh)).body.opened).toBe(true);
    expect((await me(fresh)).account?.phone).toBe(number);
    expect(await prisma.user.count()).toBe(1);
  });
});

describe('mobile numbers', () => {
  const [IN, , UK, AU] = LANDS;
  it('reads what people type and paste', () => {
    for (const typed of ['98765 43210', '+91 98765 43210', '09876543210', '919876543210'])
      expect(toPhone(IN, phoneDigits(IN, typed))).toBe('+919876543210');
    expect(toPhone(UK, phoneDigits(UK, '07400 123456'))).toBe('+447400123456');
    expect(toPhone(AU, phoneDigits(AU, '+61 412 345 678'))).toBe('+61412345678');
    for (const land of LANDS) expect(spacePhone(land, phoneDigits(land, land.eg))).toBe(land.eg);
  });
  it('refuses what is not a mobile number', () => {
    for (const typed of ['', '98765', '1234567890'])
      expect(toPhone(IN, phoneDigits(IN, typed))).toBeNull();
  });
});
