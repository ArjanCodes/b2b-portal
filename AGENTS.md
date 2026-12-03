# B2B Portal

Self-service portal where business customers order course seats and assign them to learners. Admins run it from `/admin`.
Next.js 16 (App Router, server actions), React 19, Prisma 6 on MongoDB, Tailwind 4 with shadcn/ui, Hono for the public API. Integrations: Stripe (payments), Kajabi (course access), Scaleway (email).

Skills for the work in this repo are in `.agents/skills/` (`.claude/skills` links there). Start with `portal-guidelines`.

## Commands

- Install: `pnpm install`, then `pnpm db:generate`. Typecheck and build fail without the generated Prisma client. Run it again after you edit `prisma/schema.prisma`.
- Dev: `pnpm dev` (port 3000). Needs a filled `.env` from `.env.example`; `validateEnv()` throws on startup if a value is missing.
- Verify: `pnpm verify` runs db:generate, lint, typecheck and unit tests in CI order and stops at the first failure. Work is done when it passes.
- Typecheck: `pnpm typecheck`
- Lint: `pnpm lint` (Biome, then knip). Format: `pnpm format`.
- Dead code: knip runs inside `pnpm lint`. It fails on unused files, exports and dependencies. Entries that nothing imports, such as `src/scripts/*.ts`, are listed in `knip.json`.
- Unit tests: `pnpm test` (Vitest, `src/**/*.test.ts` and `tests/fakes/**/*.test.ts`). No env needed: the run boots one in-memory MongoDB, and each test file gets its own database and its own Stripe, Kajabi and Scaleway fakes. Import `db` and `fake` from `tests/helpers/unit` to assert stored rows and fake state; it resets both before each test.
- E2E: `pnpm test:e2e` (Playwright). Self-contained, but slow. CI runs the full suite.
- Models: `pnpm test:models` model-checks seat claims and invoice fulfillment under every interleaving. Run it when you touch seats, Kajabi grants or the Stripe webhook; the models are in `tests/models/`.
- Sandbox: `pnpm sandbox start|status|reset|stop` runs a seeded `next dev` copy of the app with fakes, no `.env` needed. To verify UI, use `pnpm sandbox:shots --out <abs dir> <route>...` for screenshots and `runFlow` from `tests/sandbox/flow.ts` for click-throughs, not fixed waits in `agent-browser`. Each worktree gets its own ports; never set a port variable. See the `sandbox` skill.
- Build: `pnpm build`. CI sets `DATABASE_URL=test` because the build reads env.
- Image: `pnpm docker:measure` (needs Docker). It times cold and cached image builds and smoke-tests the image against an in-memory MongoDB and the fakes. Run it when you touch `Dockerfile` or `.dockerignore`. No CI job builds the image before a merge to `main`.
- Maintenance scripts: `pnpm dev:scripts --env <file>`. The env file is required. They hit a real database, so ask first.

## Structure

- `src/features/<domain>/`: one vertical per domain (seats, orders, quotes, billing, ...). Read `src/features/README.md` before you add files. Files are `db.ts`, `actions.ts`, `api.ts`, `core.ts`, `schema.ts`, `stripe.ts`/`kajabi.ts`, `components/`. Create only what has content.
- `src/app/dashboard` is the customer UI, `src/app/admin` the system admin UI, `src/app/api/v0` the public REST API, `src/app/api/stripe` the webhook.
- `DESIGN.md` holds the design tokens.
- `src/api/`: Hono app, middleware and OpenAPI config for `/api/v0`. Docs at `/api/v0/reference`.
- `src/lib/`: shared infra (auth, `safe-action.ts`, integration clients).
- `src/scripts/`: one-off maintenance scripts, run through `runner.ts`.
- `tests/fakes/`: in-process fakes of Stripe, Kajabi and Scaleway. `tests/sandbox/`: seeded local copy of the app (`pnpm sandbox`, see README). `tests/helpers/`: shared e2e helpers.

## Conventions and gotchas

- Next.js 16 differs from older versions. Read the guide in `node_modules/next/dist/docs/` before you use a Next API. `agentRules: false` in `next.config.ts` stops `next dev` from writing this rule into `AGENTS.md`.
- Mutations use next-safe-action (`src/lib/safe-action.ts`).
- `.gitignore` ignores `*.js`. Write config and code as `.ts` or `.mjs`.
- `STRIPE_API_BASE_URL`, `KAJABI_API_BASE_URL` and `SCALEWAY_API_BASE_URL` exist only for the fakes. Keep them unset in real envs. An empty value counts as set.
- Fakes must match the real Stripe, Kajabi and Scaleway APIs at the SDK versions in `package.json`. When behavior in a fake changes, change it to match the real API, not the app. Stripe Tax in the fake and how to record real tax responses: `docs/stripe-tax-fake.md`.
- Money is per organization currency. Prices, quotes, orders and invoices use the organization's currency; Stripe locks a customer to one currency.
- Quotes for one-time invoices need Stripe's Invoicing Plus plan in live mode to finalize and accept. The live account has it. Test mode works without it.

## Shipping

- `quality.yaml`: lint (Biome and knip), typecheck, unit tests, build and e2e on every PR and push to `main`.
- `devserver.yaml`: every push to `main` builds a Docker image and deploys the devserver to Cloud Run.
- `release.yaml`: publishing a GitHub release deploys production to Cloud Run. It copies the devserver image of the release commit and builds from source only when that image is missing. So the image build must take no input that differs per environment: no build arguments, and all config at runtime.
- Agents never deploy or push to `main` by hand. They merge their PRs once CI passes (which deploys the devserver) and publish a release only when the maintainer asks for one, following the `portal-guidelines` and `release` skills.
