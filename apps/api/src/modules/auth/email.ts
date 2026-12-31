import { env, isProduction } from '../../config/env';
import { HttpError } from '../../lib/http-error';
import { logger } from '../../lib/logger';

const notReady = () =>
  new HttpError(503, 'EMAIL_NOT_READY', "Email sign-up isn't available right now");

/** Sends a sign-up code. Neither the code nor the address is logged outside development. */
export async function sendCode(email: string, code: string): Promise<void> {
  if (env.EMAIL_PROVIDER === 'console') {
    if (isProduction) throw notReady();
    logger.info(`[DEV ONLY] Code for ${email}: ${code}`);
    return;
  }
  if (!env.RESEND_API_KEY) throw notReady();
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email],
      subject: `${code} is your Meal It Yourself code`,
      text: `Your code is ${code}. It works for 10 minutes.\n\nIf you didn't ask for it, you can ignore this email.`,
    }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) {
    logger.error({ status: res?.status }, 'The sign-up email was not sent');
    throw new HttpError(502, 'EMAIL_FAILED', "We couldn't send the email. Try again.");
  }
}
