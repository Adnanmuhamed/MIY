import { z } from 'zod';

/**
 * Indian mobile number. Accepts "9876543210", "+91 98765 43210", "091-9876543210" etc.
 * and normalises it to E.164 ("+919876543210").
 */
export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, '').replace(/^(\+91|0091|91|0)(?=\d{10}$)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'))
  .transform((digits) => `+91${digits}`);

export const OTP_LENGTH = 6;

export const otpCodeSchema = z
  .string()
  .trim()
  .regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `OTP must be ${OTP_LENGTH} digits`);

export const requestOtpSchema = z.object({
  phone: indianPhoneSchema,
});
export type RequestOtpInput = z.input<typeof requestOtpSchema>;

export const verifyOtpSchema = z.object({
  phone: indianPhoneSchema,
  code: otpCodeSchema,
});
export type VerifyOtpInput = z.input<typeof verifyOtpSchema>;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}
