# B2B Portal

Self-service portal where business customers order course seats and assign them to learners. Admins run it from `/admin`.
Next.js 16 (App Router, server actions), React 19, Prisma 6 on MongoDB, Tailwind 4 with shadcn/ui, Hono for the public API. Integrations: Stripe (payments), Kajabi (course access), Scaleway (email).

## Commands

- Install: `pnpm install`, then `pnpm db:generate`. Typecheck and build fail without the generated Prisma client. Run it again after you edit `prisma/schema.prisma`.
- Dev: `pnpm dev` (port 3000). Needs a filled `.env` from `.env.example`; `validateEnv()` throws on startup if a value is missing.
- Typecheck: `pnpm typecheck`
- Lint: `pnpm lint` (Biome). Format: `pnpm format`.
- Unit tests: `pnpm test` (Vitest, `src/**/*.test.ts` and `tests/fakes/**/*.test.ts`). No env or database needed.
- E2E: `pnpm test:e2e` (Playwright). Self-contained, but slow. CI runs the full suite.
- Models: `pnpm test:models` model-checks seat claims and invoice fulfillment under every interleaving. Run it when you touch seats, Kajabi grants or the Stripe webhook; see `.agents/skills/verify-seat-fulfillment-model`.
- Build: `pnpm build`. CI sets `DATABASE_URL=test` because the build reads env.
- Maintenance scripts: `pnpm dev:scripts --env <file>`. The env file is required. They hit a real database, so ask first.

## Structure

- `src/features/<domain>/`: one vertical per domain (seats, orders, quotes, billing, ...). Read `src/features/README.md` before you add files. Files are `db.ts`, `actions.ts`, `api.ts`, `core.ts`, `schema.ts`, `stripe.ts`/`kajabi.ts`, `components/`. Create only what has content.
- `src/app/dashboard` is the customer UI, `src/app/admin` the system admin UI, `src/app/api/v0` the public REST API, `src/app/api/stripe` the webhook.
- `src/api/`: Hono app, middleware and OpenAPI config for `/api/v0`. Docs at `/api/v0/reference`.
- `src/lib/`: shared infra (auth, `safe-action.ts`, integration clients).
- `src/scripts/`: one-off maintenance scripts, run through `runner.ts`.
- `tests/fakes/`: in-process fakes of Stripe, Kajabi and Scaleway. `tests/sandbox/`: seeded local copy of the app (`pnpm sandbox`, see README). `tests/helpers/`: shared e2e helpers.

## Conventions and gotchas

- No feature-root `index.ts` barrels. Import the file directly, e.g. `@/features/seats/core`.
- Each Prisma model has one owning feature for its `db.ts`. Others import across. Avoid import cycles; `lib` may import a feature `db.ts` because it is a leaf.
- `core.ts` holds business rules with no `revalidatePath`, `cookies()` or `c.json`, so dashboard, admin and API share it.
- Mutations use next-safe-action (`src/lib/safe-action.ts`).
- `.gitignore` ignores `*.js`. Write config and code as `.ts` or `.mjs`.
- `xlsx` comes from the SheetJS CDN, not npm. Do not swap it for the npm package.
- `STRIPE_API_BASE_URL`, `KAJABI_API_BASE_URL` and `SCALEWAY_API_BASE_URL` exist only for the fakes. Keep them unset in real envs. An empty value counts as set.
- Fakes must match the real Stripe, Kajabi and Scaleway APIs at the SDK versions in `package.json`. When behavior in a fake changes, change it to match the real API, not the app.
- Money is per organization currency. Prices, quotes, orders and invoices use the organization's currency; Stripe locks a customer to one currency.
- Quotes for one-time invoices need Stripe's Invoicing Plus plan in live mode to finalize and accept. The live account has it. Test mode works without it.
- E2E specs run serially against one shared app and fake server. Do not make them parallel.

## Shipping

- `quality.yaml`: lint, typecheck, unit tests, build and e2e on every PR and push to `main`.
- `devserver.yaml`: every push to `main` builds a Docker image and deploys the devserver to Cloud Run.
- `release.yaml`: publishing a GitHub release deploys production to Cloud Run.
- Agents never deploy, publish releases or push to `main` by hand.
