import { randomInt } from 'node:crypto';
import { OTP_LENGTH } from '@miy/shared';
import { env, isProduction } from '../../config/env';
import { HttpError } from '../../lib/http-error';
import { logger } from '../../lib/logger';

/**
 * Sends a code to a mobile number. To go live, add an SMS provider here (e.g. MSG91, Twilio, Gupshup).
 * Note: bulk/transactional SMS in India needs DLT registration of the sender ID and template.
 */
export async function sendOtp(phone: string, code: string): Promise<void> {
  switch (env.OTP_PROVIDER) {
    case 'console':
      if (isProduction)
        throw new HttpError(503, 'SMS_NOT_READY', "Mobile sign-in isn't available right now");
      logger.info(`[DEV ONLY] Code for ${phone}: ${code}`);
  }
}

export function generateOtpCode(): string {
  return randomInt(0, 10 ** OTP_LENGTH)
    .toString()
    .padStart(OTP_LENGTH, '0');
}
