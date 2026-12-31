import { z } from 'zod';
import { otpCodeSchema } from './auth';

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const PASSWORD_MIN = 8;
const newPasswordSchema = z.string().min(PASSWORD_MIN).max(128);

/** The countries a mobile number can come from. `groups` is how the digits are spaced while typing. */
export const LANDS = [
  { id: 'IN', code: '+91', max: 10, groups: [5, 5], eg: '98765 43210', ok: /^\+91[6-9]\d{9}$/ },
  { id: 'US', code: '+1', max: 10, groups: [3, 3, 4], eg: '201 555 0123', ok: /^\+1[2-9]\d{9}$/ },
  { id: 'UK', code: '+44', max: 11, groups: [5, 6], eg: '07400 123456', ok: /^\+447\d{9}$/ },
  { id: 'AU', code: '+61', max: 10, groups: [4, 3, 3], eg: '0412 345 678', ok: /^\+614\d{8}$/ },
] as const;
export type Land = (typeof LANDS)[number];

/** The digits of a typed or pasted number, without its country code. */
export function phoneDigits(land: Land, typed: string): string {
  let digits = typed.replace(/\D/g, '');
  const code = land.code.slice(1);
  if ((typed.trim().startsWith('+') || digits.length > land.max) && digits.startsWith(code))
    digits = digits.slice(code.length);
  if (land.id === 'IN' && digits.length === 11 && digits[0] === '0') digits = digits.slice(1);
  return digits.slice(0, land.max);
}
/** With the country code, e.g. +919876543210. Null when it is not a mobile number there. */
export function toPhone(land: Land, digits: string): string | null {
  const phone = land.code + digits.replace(/^0/, '');
  return land.ok.test(phone) ? phone : null;
}
export function spacePhone(land: Land, digits: string): string {
  let at = 0;
  return land.groups
    .map((n) => digits.slice(at, (at += n)))
    .filter(Boolean)
    .join(' ');
}
export const phoneSchema = z.string().refine((v) => LANDS.some((land) => land.ok.test(v)), {
  message: 'Enter a valid mobile number',
});

const common = {
  /** They went on under the line that says this accepts the Terms and the Privacy Policy. */
  agreed: z.literal(true),
  /** Answers TWO_PLANS: which plan stays when this phone and the account both have one. */
  keep: z.enum(['phone', 'account']).optional(),
};
export const emailStartSchema = z.object({ email: emailSchema });
/** The code proves the address, so it can set a first password or replace a forgotten one. */
export const emailVerifySchema = z.object({
  email: emailSchema,
  code: otpCodeSchema,
  password: newPasswordSchema,
  ...common,
});
export const emailSignInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  ...common,
});
export const phoneStartSchema = z.object({ phone: phoneSchema });
export const phoneVerifySchema = z.object({ phone: phoneSchema, code: otpCodeSchema, ...common });
export const idTokenSchema = z.object({ idToken: z.string().min(20).max(10_000), ...common });
export type EmailVerifyInput = z.infer<typeof emailVerifySchema>;
export type EmailSignInInput = z.infer<typeof emailSignInSchema>;
export type PhoneVerifyInput = z.infer<typeof phoneVerifySchema>;
export type IdTokenInput = z.infer<typeof idTokenSchema>;

export interface AccountView {
  email: string | null;
  phone: string | null;
}
export interface SignUpResult {
  account: AccountView;
  /** True when this phone now shows the plan that was saved in the account. */
  opened: boolean;
}
