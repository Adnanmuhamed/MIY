# MIY

Meal It Yourself: an app for Bengaluru that plans a week of home cooking and shows its estimated grocery budget. Monorepo with npm workspaces.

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
npm run db:seed                               # loads the recipes and ingredients
```

## Daily development

```bash
npm run db:up        # if Docker was restarted
npm run dev:api      # API at http://localhost:4000 (check http://localhost:4000/health)
npm run dev:mobile   # Expo dev server; scan the QR code with Expo Go
```

## How it works

1. The app gets an anonymous home token (`POST /v1/session`), so nobody signs in to see their plan. Signing up afterwards joins that home to an account.
2. The person's area picks one of 12 price zones (`apps/api/src/config/zones.ts`).
3. After question 14 the API plans the week and keeps it hidden. Question 15 shows only its cost.
4. The code, not AI, enforces diet, allergies, dislikes, kitchen, quantities and prices (`apps/api/src/domain/`). AI chooses among dishes that already passed, and anything it proposes is checked again.

### Signing up

It comes after the budget, and can be skipped. Signing up and signing in are the same page with other words, drawn from `docs/app-design`: Google, email with a password, or a mobile number with a code. Every phone signed in to an account shares one plan (`apps/api/src/modules/auth/`).

- **Email** works in development at once: the 6-digit code that confirms a new account or a new password is printed in the API log. For real emails set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY` and `EMAIL_FROM` (a domain verified at Resend).
- **Mobile** also prints its code in the API log. Real text messages need an SMS company, added in `apps/api/src/modules/auth/otp.ts`. In India that also needs DLT registration.
- **Google** needs OAuth client IDs (web, iOS, Android) from Google Cloud: `GOOGLE_CLIENT_IDS` in `apps/api/.env`, and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` in `apps/mobile/.env`. It does not work in Expo Go, only in a built app.

### AI (Google Gemini)

Set `GEMINI_API_KEY` in `apps/api/.env` (from [Google AI Studio](https://aistudio.google.com/apikey)). The model is `gemini-3.5-flash-lite`; change it with `AI_MODEL`. Without a key, or with `AI=off`, the app plans with its built-in rules, and it does the same whenever Gemini fails, is slow or reaches its limit.

On Gemini's free tier Google may use what is sent to improve its products. Use the paid tier before real people use the app.

### Prices (Blinkit, through Apify)

Prices come from the Apify actor `solidcode/blinkit-scraper`. Set `APIFY_TOKEN` in `apps/api/.env`. **Fetching costs money** in your Apify account: up to $2.25 for 1,000 products, so roughly $1 for one area.

- Setting a location picks the nearest of the 12 areas. If its prices are older than two weeks, or missing, that one area is fetched in the background. Everyone there then shares them.
- Nothing is fetched on a timer, when the API starts, or outside Bengaluru. Many people opening one area start one fetch.
- Each ingredient is searched for `APIFY_FIRST_RESULTS` products, and only those not found for `APIFY_MAX_RESULTS`.
- No fetch starts that could take the calendar month past `APIFY_MONTHLY_LIMIT_USD` (5 by default). Set a limit in the Apify console too.
- While prices load, when a fetch fails and at the limit, the app uses the area's last saved prices, then the nearest area's. With none saved it says prices aren't available. It never shows made-up prices.

`npm run prices:fetch -w @miy/api -- <area>` shows what an area would cost; add `--yes` to fetch it. In production load the recipes with `npm run catalogue:load -w @miy/api`.

### Adding recipes

`npm run recipes:import -w @miy/api -- <file.json>`, or `POST /v1/admin/recipes` with the `ADMIN_KEY`. The format is that of `apps/api/data/recipes.json`. The app needs no update. A recipe with a new ingredient is used only after the ingredient has a Blinkit product and a price.

### Map

The map works in Expo Go and on iPhone. Android builds need `GOOGLE_MAPS_ANDROID_KEY` when building; without it, people search for their area or use their location. Area names in `apps/api/data/areas.json` are © OpenStreetMap contributors (ODbL), and the app must keep crediting them.

### Pictures

`node apps/mobile/scripts/build-art.mjs` rebuilds the drawings, icons and photo list from `docs/app-design`.

## Commands

| Command                                      | What it does                                             |
| -------------------------------------------- | -------------------------------------------------------- |
| `npm run lint`                               | ESLint in every workspace                                |
| `npm run typecheck`                          | TypeScript in every workspace                            |
| `npm test`                                   | API tests (Vitest + Supertest)                           |
| `npm run prices:fetch -w @miy/api -- <area>` | Show the cost of one area's prices; `--yes` fetches them |
| `npm run format`                             | Prettier on the whole repo                               |
| `npm run db:migrate`                         | Create/apply a migration after editing the schema        |
| `npm run db:studio`                          | Browse the database in Prisma Studio                     |
| `npm run db:down`                            | Stop the database (data is kept in a Docker volume)      |
| `npm run build -w @miy/api`                  | Production build of the API to `apps/api/dist`           |
| `npx eas-cli@latest build -p android`        | Cloud build of the app (run inside `apps/mobile`)        |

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

## Unused auth plumbing

Phones keep the token of their home, so these parts from the first setup are not used: JWT helpers (`apps/api/src/lib/jwt.ts`), `requireAuth` (`apps/api/src/middleware/require-auth.ts`) and `apps/mobile/src/stores/auth-store.ts`.

## Tests with a database

`npm test` skips `plans.test.ts` and most of `account.test.ts` unless `TEST_DATABASE_URL` points to an empty, migrated database. The tests delete what is in it, so never use one you care about. CI sets this up by itself.

## Before launch

These are deliberately not set up yet:

- [ ] **Real prices**: an Apify token, a monthly limit that fits the areas in use, and a comparison with the Blinkit app.
- [ ] **Sign-up keys**: Google client IDs, an email sender and an SMS company (see Signing up).
- [ ] **Apple's rule on sign-in**: App Store guideline 4.8 asks apps that offer Google to also offer a private option such as Sign in with Apple. Check it before sending the iPhone app for review.
- [ ] **A lawyer's check** of the Terms and Privacy Policy, which are plain drafts in `en.json`.
- [ ] **A food expert's check** of allergens, nutrition and the egg versions of chicken dishes (`apps/api/data/ingredients.ts`, `apps/api/src/domain/methods.ts`).
- [ ] **SMS provider** for OTPs (e.g. MSG91, Twilio, Gupshup). In India, transactional SMS needs **DLT registration** of your sender ID and message templates, which takes time, so start early.
- [ ] **App identity**: replace the placeholder icons/splash in `apps/mobile/assets` (they are Expo's defaults) and confirm the bundle ID `com.miy.app` in `apps/mobile/app.json`. The bundle ID cannot be changed after publishing.
- [ ] **Real API URLs** in `apps/mobile/eas.json` (currently `example.com` placeholders).
- [ ] **Payments** (e.g. Razorpay, Cashfree; UPI support).
- [ ] **Push notifications** (`expo-notifications`).
- [ ] **Crash reporting** (Sentry: `@sentry/react-native` and `@sentry/node`).
- [ ] **Analytics** (e.g. PostHog, Firebase Analytics).
- [ ] **Hosting** for the API and a managed PostgreSQL database, ideally in an India region (e.g. AWS Mumbai `ap-south-1`).
- [ ] **Privacy policy and terms**, including compliance with India's Digital Personal Data Protection (DPDP) Act.
