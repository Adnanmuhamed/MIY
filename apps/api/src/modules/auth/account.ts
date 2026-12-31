import { createHmac, timingSafeEqual } from 'node:crypto';
import type { SignUpResult } from '@miy/shared';
import { env } from '../../config/env';
import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import type { Identity } from './identity';
import { generateOtpCode } from './otp';
import { checkPassword } from './password';

const MINUTE = 60_000;
const LIFE = 10 * MINUTE;
const TRIES = 5;
const PER_HOUR = 5;

/** Six digits are easy to guess from a plain hash, so the hash needs our secret. */
const hashCode = (to: string, code: string) =>
  createHmac('sha256', env.JWT_ACCESS_SECRET).update(`${to}:${code}`).digest('hex');

/** `to` is a proven-by-code address: an email, or a mobile number with its country code. */
export async function startCode(
  householdId: string,
  to: string,
  send: (to: string, code: string) => Promise<void>,
): Promise<void> {
  const now = Date.now();
  await prisma.signInCode.deleteMany({ where: { createdAt: { lt: new Date(now - 60 * MINUTE) } } });
  const sent = await prisma.signInCode.findMany({
    where: { sentTo: to },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });
  if (sent.length >= PER_HOUR || (sent[0] && now - sent[0].createdAt.getTime() < 30_000)) {
    throw new HttpError(
      429,
      'WAIT_FOR_CODE',
      'We just sent a code. Wait a little, then try again.',
    );
  }
  const code = generateOtpCode();
  const { id } = await prisma.signInCode.create({
    data: {
      sentTo: to,
      householdId,
      codeHash: hashCode(to, code),
      expiresAt: new Date(now + LIFE),
    },
  });
  try {
    await send(to, code);
  } catch (error) {
    await prisma.signInCode.delete({ where: { id } });
    throw error;
  }
}

/** Checks the newest code this home asked for. It stays valid until sign-up is finished. */
export async function checkCode(householdId: string, to: string, code: string): Promise<void> {
  const newest = await prisma.signInCode.findFirst({
    where: { sentTo: to, householdId },
    orderBy: { createdAt: 'desc' },
  });
  // Counted before comparing, so many tries at once cannot slip past the limit.
  const counted = newest
    ? await prisma.signInCode.updateMany({
        where: { id: newest.id, attempts: { lt: TRIES }, expiresAt: { gt: new Date() } },
        data: { attempts: { increment: 1 } },
      })
    : { count: 0 };
  if (!newest || !counted.count)
    throw new HttpError(400, 'CODE_EXPIRED', 'That code no longer works. Ask for a new one.');
  if (!timingSafeEqual(Buffer.from(newest.codeHash), Buffer.from(hashCode(to, code))))
    throw new HttpError(400, 'WRONG_CODE', "That code isn't right. Check it and try again.");
}

export async function passwordIdentity(email: string, password: string): Promise<Identity> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!(await checkPassword(password, user?.passwordHash)))
    throw new HttpError(
      400,
      'WRONG_PASSWORD',
      "That email and password don't match. Try again, or reset your password.",
    );
  return { email };
}

/**
 * Joins this phone's home to an account. The phone keeps its token, so nothing else changes for it.
 * When the account already has a home, one of the two stays and all phones share it.
 */
export async function signUp(
  householdId: string,
  who: Identity,
  keep?: 'phone' | 'account',
): Promise<SignUpResult> {
  return prisma.$transaction(async (tx) => {
    const plans = { where: { status: { not: 'draft' } }, take: 1, select: { id: true } } as const;
    const here = await tx.household.findUniqueOrThrow({
      where: { id: householdId },
      include: { plans },
    });
    const known = who.googleId
      ? await tx.user.findUnique({ where: { googleId: who.googleId } })
      : who.phone
        ? await tx.user.findUnique({ where: { phone: who.phone } })
        : null;
    const found =
      known ?? (who.email ? await tx.user.findUnique({ where: { email: who.email } }) : null);
    if (here.userId && here.userId !== found?.id)
      throw new HttpError(409, 'SIGNED_IN', 'Sign out first, then use another account.');

    const sets = {
      ...(who.googleId ? { googleId: who.googleId } : {}),
      ...(who.passwordHash ? { passwordHash: who.passwordHash } : {}),
    };
    const user = found
      ? await tx.user.update({
          where: { id: found.id },
          data: {
            ...sets,
            name: found.name ?? who.name ?? null,
            agreedAt: found.agreedAt ?? new Date(),
          },
        })
      : await tx.user.create({
          data: {
            ...sets,
            email: who.email,
            phone: who.phone,
            name: who.name ?? null,
            agreedAt: new Date(),
          },
        });
    const saved = await tx.household.findUnique({ where: { userId: user.id }, include: { plans } });
    let opened = false;
    if (saved && saved.id !== here.id) {
      if (here.plans.length && saved.plans.length && !keep)
        throw new HttpError(409, 'TWO_PLANS', 'This account already has a plan');
      const stays = here.plans.length && (keep === 'phone' || !saved.plans.length) ? here : saved;
      const goes = stays === here ? saved : here;
      opened = stays === saved;
      await tx.device.updateMany({
        where: { householdId: goes.id },
        data: { householdId: stays.id },
      });
      await tx.household.delete({ where: { id: goes.id } });
    }
    if (!opened) await tx.household.update({ where: { id: here.id }, data: { userId: user.id } });
    const sentTo = who.phone ?? who.email;
    if (sentTo) await tx.signInCode.deleteMany({ where: { sentTo } });
    return { account: { email: user.email, phone: user.phone }, opened };
  });
}
