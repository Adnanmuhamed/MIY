import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env';

const skip = () => env.NODE_ENV === 'test';

/** Applied to every request, except the ones an app repeats while it waits for prices. */
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) => skip() || req.path === '/v1/prices/check',
});

/**
 * For OTP endpoints: SMS costs money and is a common abuse target. Counted per address, on top of the
 * limit per home. Not lower, because phones on one mobile network can share an address.
 */
export const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
});

/** Making an anonymous home. Generous, because phones on one mobile network can share an address. */
export const sessionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
});

/** For requests that can ask AI, which costs money. Counted per home. */
export const aiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  keyGenerator: (req) => req.householdId!,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'That was a lot of changes. Try again in a few minutes.',
    },
  },
});

/** For codes and finishing sign-up. Counted per home, because phones share addresses. */
const perHome = (limit: number) =>
  rateLimit({
    windowMs: 10 * 60 * 1000,
    limit,
    keyGenerator: (req) => req.householdId!,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip,
    message: {
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'That was a lot of tries. Try again in a few minutes.',
      },
    },
  });
export const codeLimiter = perHome(5);
export const signUpLimiter = perHome(20);
export const priceLimiter = perHome(200);

/** Wrong passwords for one account, from any phone. A new password by email still works. */
export const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  // Two plans to choose from is not a wrong password.
  requestWasSuccessful: (_req, res) => res.statusCode !== 400,
  keyGenerator: (req) => (req.body as { email: string }).email,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many wrong passwords. Reset your password, or try again in 15 minutes.',
    },
  },
});
