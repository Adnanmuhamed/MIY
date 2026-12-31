import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('30d'),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  OTP_PROVIDER: z.enum(['console']).default('console'),
  /** OAuth client IDs whose Google sign-ins we accept, separated by commas. */
  GOOGLE_CLIENT_IDS: z
    .string()
    .default('')
    .transform((v) =>
      v
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  /** "console" prints email codes to the log, in development only. */
  EMAIL_PROVIDER: z.enum(['console', 'resend']).default('console'),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default('Meal It Yourself <onboarding@resend.dev>'),
  /** "off" plans with the built-in rules only. */
  AI: z.enum(['on', 'off']).default('on'),
  /** Without a key, the app plans with the built-in rules only. */
  GEMINI_API_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  AI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  /** Without a token, prices are never fetched. */
  APIFY_TOKEN: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  APIFY_BLINKIT_ACTOR: z.string().default('solidcode/blinkit-scraper'),
  /** Products read for each ingredient at first. Apify charges per product. */
  APIFY_FIRST_RESULTS: z.coerce.number().int().min(1).max(50).default(3),
  /** Products read for an ingredient the first look did not find. */
  APIFY_MAX_RESULTS: z.coerce.number().int().min(1).max(50).default(8),
  /** The scraper's price. The highest one, for Apify's free plan. */
  APIFY_USD_PER_1000: z.coerce.number().positive().default(2.25),
  /** No fetch starts that could take a calendar month (UTC) past this. */
  APIFY_MONTHLY_LIMIT_USD: z.coerce.number().min(0).default(5),
  /** Needed to add recipes and refresh prices over HTTP. */
  ADMIN_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined)
    .pipe(z.string().min(24).optional()),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:\n' + z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
