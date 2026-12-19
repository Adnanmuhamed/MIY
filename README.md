# MIY

Mobile app for India. Monorepo with npm workspaces.

| Path              | What                                                                |
| ----------------- | ------------------------------------------------------------------- |
| `apps/mobile`     | React Native app (Expo SDK 58, Expo Router, TypeScript)             |
| `apps/api`        | Express 5 API (TypeScript, Prisma 7, PostgreSQL)                    |
| `packages/shared` | Types and Zod schemas used by both (e.g. Indian phone number check) |

## Requirements

- Node.js 22 or newer (`.nvmrc` pins 24)
- Docker Desktop (for the local database)
- Expo Go on your phone, or an Android emulator / iOS simulator

## First-time setup

```bash
npm install                                   # installs all workspaces, generates the Prisma client
cp apps/api/.env.example apps/api/.env
cp apps/mobile/.env.example apps/mobile/.env  # set EXPO_PUBLIC_API_URL for your device (see comments)
npm run db:up                                 # starts PostgreSQL (and Adminer at http://localhost:8080)
npm run db:migrate                            # applies migrations
npm run db:seed                               # adds a dev user
```

## Daily development

```bash
npm run db:up        # if Docker was restarted
npm run dev:api      # API at http://localhost:4000 (check http://localhost:4000/health)
npm run dev:mobile   # Expo dev server; scan the QR code with Expo Go
```

## Commands

| Command                               | What it does                                        |
| ------------------------------------- | --------------------------------------------------- |
| `npm run lint`                        | ESLint in every workspace                           |
| `npm run typecheck`                   | TypeScript in every workspace                       |
| `npm test`                            | API tests (Vitest + Supertest)                      |
| `npm run format`                      | Prettier on the whole repo                          |
| `npm run db:migrate`                  | Create/apply a migration after editing the schema   |
| `npm run db:studio`                   | Browse the database in Prisma Studio                |
| `npm run db:down`                     | Stop the database (data is kept in a Docker volume) |
| `npm run build -w @miy/api`           | Production build of the API to `apps/api/dist`      |
| `npx eas-cli@latest build -p android` | Cloud build of the app (run inside `apps/mobile`)   |

A pre-commit hook (Husky + lint-staged) lints and formats staged files. CI (`.github/workflows/ci.yml`) runs format check, lint, typecheck, tests and a migration check on every push and pull request.

## Conventions

- **Money** is stored as integer paise (₹1 = 100). Format with `formatINR` in `apps/mobile/src/utils/format.ts`.
- **Times** are stored in UTC and shown in IST with `formatIST`.
- **Phone numbers** are stored in E.164 (`+919876543210`). Validate with `indianPhoneSchema` from `@miy/shared`.
- **API errors** always have the shape `{ "error": { "code", "message", "details?" } }`.
- **API routes** are versioned under `/v1`. Add a folder per feature in `apps/api/src/modules/`.
- **Screens** live in `apps/mobile/src/app/` (Expo Router: every file is a route). Other code stays outside it.
- **Mobile env vars** must start with `EXPO_PUBLIC_` and are visible to anyone with the app. Never put secrets there.
- **Text** shown to users goes in `apps/mobile/src/i18n/locales/en.json` so more languages can be added later.

## Auth (plumbing only)

Login will be phone number + OTP. What exists so far:

- JWT access/refresh token helpers: `apps/api/src/lib/jwt.ts`
- `requireAuth` middleware: `apps/api/src/middleware/require-auth.ts`
- OTP generator and a console sender that prints OTPs to the API log in development: `apps/api/src/modules/auth/otp.ts`
- A stricter rate limiter for OTP routes: `otpLimiter` in `apps/api/src/middleware/rate-limit.ts`
- Token storage in the phone's secure storage: `apps/mobile/src/stores/auth-store.ts`

Still to build as a feature: the request/verify OTP endpoints, OTP storage with expiry and attempt limits, refresh token rotation, and the login screens.

## Before launch

These are deliberately not set up yet:

- [ ] **SMS provider** for OTPs (e.g. MSG91, Twilio, Gupshup). In India, transactional SMS needs **DLT registration** of your sender ID and message templates, which takes time, so start early.
- [ ] **App identity**: replace the placeholder icons/splash in `apps/mobile/assets` (they are Expo's defaults) and confirm the bundle ID `com.miy.app` in `apps/mobile/app.json`. The bundle ID cannot be changed after publishing.
- [ ] **Real API URLs** in `apps/mobile/eas.json` (currently `example.com` placeholders).
- [ ] **Payments** (e.g. Razorpay, Cashfree; UPI support).
- [ ] **Push notifications** (`expo-notifications`).
- [ ] **Crash reporting** (Sentry: `@sentry/react-native` and `@sentry/node`).
- [ ] **Analytics** (e.g. PostHog, Firebase Analytics).
- [ ] **Hosting** for the API and a managed PostgreSQL database, ideally in an India region (e.g. AWS Mumbai `ap-south-1`).
- [ ] **Privacy policy and terms**, including compliance with India's Digital Personal Data Protection (DPDP) Act.
