import { Router } from 'express';
import {
  emailSignInSchema,
  emailStartSchema,
  emailVerifySchema,
  idTokenSchema,
  phoneStartSchema,
  phoneVerifySchema,
  type EmailSignInInput,
  type EmailVerifyInput,
  type IdTokenInput,
  type PhoneVerifyInput,
} from '@miy/shared';
import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import {
  codeLimiter,
  otpLimiter,
  passwordLimiter,
  signUpLimiter,
} from '../../middleware/rate-limit';
import { requireHousehold } from '../../middleware/require-household';
import { validateBody } from '../../middleware/validate';
import { checkCode, passwordIdentity, signUp, startCode } from './account';
import { sendCode as sendEmail } from './email';
import { googleIdentity } from './identity';
import { sendOtp } from './otp';
import { hashPassword } from './password';

/** Signing up and signing in both end the same way: a proven email, number or Google account. */
export const authRouter = Router();
authRouter.use(requireHousehold);

authRouter.post('/email/start', codeLimiter, validateBody(emailStartSchema), async (req, res) => {
  await startCode(req.householdId!, (req.body as { email: string }).email, sendEmail);
  res.status(204).end();
});
authRouter.post(
  '/email/verify',
  signUpLimiter,
  validateBody(emailVerifySchema),
  async (req, res) => {
    const { email, code, password, keep } = req.body as EmailVerifyInput;
    await checkCode(req.householdId!, email, code);
    const passwordHash = await hashPassword(password);
    res.json(await signUp(req.householdId!, { email, passwordHash }, keep));
  },
);
authRouter.post(
  '/email/sign-in',
  signUpLimiter,
  validateBody(emailSignInSchema),
  passwordLimiter,
  async (req, res) => {
    const { email, password, keep } = req.body as EmailSignInInput;
    res.json(await signUp(req.householdId!, await passwordIdentity(email, password), keep));
  },
);
authRouter.post(
  '/phone/start',
  otpLimiter,
  codeLimiter,
  validateBody(phoneStartSchema),
  async (req, res) => {
    await startCode(req.householdId!, (req.body as { phone: string }).phone, sendOtp);
    res.status(204).end();
  },
);
authRouter.post(
  '/phone/verify',
  signUpLimiter,
  validateBody(phoneVerifySchema),
  async (req, res) => {
    const { phone, code, keep } = req.body as PhoneVerifyInput;
    await checkCode(req.householdId!, phone, code);
    res.json(await signUp(req.householdId!, { phone }, keep));
  },
);
authRouter.post('/google', signUpLimiter, validateBody(idTokenSchema), async (req, res) => {
  const { idToken, keep } = req.body as IdTokenInput;
  res.json(await signUp(req.householdId!, await googleIdentity(idToken), keep));
});

/** Only this phone is signed out. The plan stays in the account. */
authRouter.post('/sign-out', async (req, res) => {
  const home = await prisma.household.findUniqueOrThrow({ where: { id: req.householdId! } });
  if (!home.userId) throw new HttpError(409, 'NOT_SIGNED_IN', 'You are not signed in');
  await prisma.device.delete({ where: { tokenHash: req.deviceHash! } });
  res.status(204).end();
});

/** The account, its answers and its weeks are all deleted, on every phone. */
authRouter.delete('/account', async (req, res) => {
  const home = await prisma.household.findUniqueOrThrow({ where: { id: req.householdId! } });
  if (!home.userId) throw new HttpError(409, 'NOT_SIGNED_IN', 'You are not signed in');
  await prisma.user.delete({ where: { id: home.userId } });
  res.status(204).end();
});
