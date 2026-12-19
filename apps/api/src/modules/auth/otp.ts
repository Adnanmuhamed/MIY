import { randomInt } from 'node:crypto';
import { OTP_LENGTH } from '@miy/shared';
import { env, isProduction } from '../../config/env';
import { logger } from '../../lib/logger';

/**
 * Plumbing for phone + OTP login. No endpoints use this yet.
 * To go live, add an SMS provider (e.g. MSG91, Twilio, Gupshup) that implements OtpSender.
 * Note: bulk/transactional SMS in India needs DLT registration of the sender ID and template.
 */
export interface OtpSender {
  send(phone: string, code: string): Promise<void>;
}

class ConsoleOtpSender implements OtpSender {
  async send(phone: string, code: string) {
    logger.info(`[DEV ONLY] OTP for ${phone}: ${code}`);
  }
}

export function createOtpSender(): OtpSender {
  switch (env.OTP_PROVIDER) {
    case 'console':
      if (isProduction) {
        throw new Error('OTP_PROVIDER=console must not be used in production');
      }
      return new ConsoleOtpSender();
  }
}

export function generateOtpCode(): string {
  return randomInt(0, 10 ** OTP_LENGTH)
    .toString()
    .padStart(OTP_LENGTH, '0');
}
