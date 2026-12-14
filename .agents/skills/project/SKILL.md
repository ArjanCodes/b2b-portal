---

name: project
description: What the B2B portal is and how it's built — its commands (install, checks, run, updates, audit), structure and conventions, its security questions, the UI's components and tokens, how it's released, what may merge unattended, and its gotchas. Read it with the guidelines skill before any work in this repo; the other skills point here for the project's own details.
---

# B2B portal

<!-- This file belongs to the project: the other shared skills are the
     same in every repo and point here for what differs. Where this file
     says something different from another skill, this file wins. -->

A self-service portal where business customers order course seats and
assign them to learners. Admins run it from `/admin`. Next.js 16 (App
Router, server actions), React 19, Prisma 6 on MongoDB, Tailwind 4 with
shadcn/ui, Hono for the public API. Integrations: Stripe (payments),
Kajabi (course access), Scaleway (email). The repo is
`ArjanCodes/b2b-portal` (private).

The repo's own skills besides this one: `release`, `sandbox`, `ui-audit`,
`file-issue`, `file-pr`, `prototype` and `prune-tests`. The shared ones
(`guidelines`, `housekeeping`, `ui-consistency`, `architecture`,
`unattended-work`) come from `ArjanCodes/agent-baseline` through
`.github/workflows/shared-skills.yml`: change them there, never here.

## Setup

- Install the dependencies (also in a new worktree): `pnpm install && pnpm
  db:generate`. Typecheck and build fail without the generated Prisma
  client. Run `pnpm db:generate` again after you edit
  `prisma/schema.prisma`.
- The dependency manifest: `package.json` (pnpm, `pnpm-lock.yaml`).
  pnpm's own settings live in `pnpm-workspace.yaml`, not in `package.json`
  or `.npmrc`. An install fails on a new dependency's build script until
  `allowBuilds` there says `true` or `false` for it; `permissions` says
  what else a package may do (agent skills are denied).
- Before adding a dependency: the UI has shadcn/ui components in
  `src/components/ui/`, Radix underneath (the one `radix-ui` package,
  `import { Dialog as DialogPrimitive } from "radix-ui"`), `lucide-react`
  icons and no other set, `sonner` toasts, react-hook-form with zod for
  forms, and `@tanstack/react-table` for tables. knip fails on a
  dependency nothing imports.
- Components take `ref` as a normal prop (React 19): no `forwardRef`,
  props typed `React.ComponentProps<typeof X.Root>` or
  `React.ComponentProps<"div">`.
- `stripe`, `@scaleway/sdk` and `@scaleway/sdk-client` are pinned to the
  versions the fakes in `tests/fakes/` copy: an update comes with the
  fake updated to the new API version (`.github/dependabot.yml` leaves
  them out for that reason).

## Checks

Run the ones for the parts you touched. CI (`quality.yaml`) runs all but
`pnpm docker:measure`.

- `pnpm verify`: db:generate, lint, typecheck and unit tests in CI order,
  stopping at the first failure. Work is done when it passes.
  - `pnpm lint` is Biome, then knip. Biome also runs the GritQL rules in
    `lint/`: when one fires, follow its message rather than working
    around it. A rule that keeps coming up in review can become one there.
  - knip fails on unused files, exports and dependencies. Entries nothing
    imports (`src/scripts/*.ts`, the skills' scripts) are in `knip.json`.
  - `pnpm format` formats.
- `pnpm test` (Vitest, `src/**/*.test.ts` and `tests/fakes/**/*.test.ts`)
  needs no env: it boots one in-memory MongoDB, and each test file gets
  its own database and Stripe, Kajabi and Scaleway fakes. Import `db` and
  `fake` from `tests/helpers/unit` to assert stored rows and fake state;
  both reset before each test.
- `pnpm test:models` model-checks seat claims and invoice fulfillment
  under every interleaving (`tests/models/`,
  `docs/seat-fulfillment-model.md`). Run it when you touch seats, Kajabi
  grants or the Stripe webhook.
- `pnpm test:e2e` (Playwright, self-contained but slow), or the specs for
  the pages you changed, for UI and flows.
- `pnpm build` for config and routing. It reads env: CI sets
  `DATABASE_URL=test`.
- `pnpm docker:measure` (needs Docker) when you touch `Dockerfile` or
  `.dockerignore`: it times cold and cached builds and smoke-tests the
  image against an in-memory MongoDB and the fakes. No CI job builds the
  image before a merge to `main`.
- Every new test guards behaviour (`prune-tests` skill).

## Run

- **To look at a change, use the sandbox** (`sandbox` skill): `pnpm
  sandbox start|status|reset|stop` runs a seeded `next dev` with the
  fakes and no `.env`. `pnpm sandbox:shots --out <abs dir> <route>...`
  takes screenshots (desktop and mobile, light and dark), `runFlow` from
  `tests/sandbox/flow.ts` clicks through a flow; no fixed waits in
  `agent-browser`. The seeded personas and their pages are in that skill.
- `pnpm dev` (port 3000) needs a filled `.env` from `.env.example`;
  `validateEnv()` throws on startup if a value is missing.
- A PR with a visible change carries before-and-after evidence (`file-pr`
  skill).
- Maintenance scripts: `pnpm dev:scripts --env <file>` (the env file is
  required). They hit a real database, so ask first.

## Working here

What this repo adds to the `guidelines` skill.

- **Worktrees in T3 Code** (its `t3_*` tools are there): move the thread
  into one with `t3_worktree_handoff` (`startFromOrigin: true`), so T3's
  own run command starts the app from the same folder. A worktree made
  with `git worktree add` is unknown to T3: its run command then starts
  the main checkout, without the change. `t3_worktree_status` says whether
  the thread has one.
- **Ports:** each worktree gets its own sandbox and e2e ports (README,
  "Sandbox"). Never set a port variable, and never use a URL from another
  worktree.
- **Cleaning up after a merge:** also delete the branch on GitHub (`git
  push origin --delete <branch>`) if the merge didn't. In the main
  checkout, run `pnpm install` when the pull changed `pnpm-lock.yaml`, and
  `pnpm db:generate` when it changed `prisma/schema.prisma`. Clean up
  before settling or organizing the thread.
- **Issues:** how to write and split them is in the `file-issue` skill;
  PRs are opened with the `file-pr` skill. Link an issue to the thread
  (`link_issue`) when that tool is there.
- **Customer data:** the repo is private, the data is not ours. No real
  organization or learner names, email addresses or invoice details in
  issues and PRs: use the sandbox's personas.
- **Roadmap:** `docs/roadmap.md` is the order of the work, and
  `docs/decisions.md` holds the reasons for it ("Tracking work in GitHub
  issues" in `guidelines`). The MCP server it names lives in its own
  repo, `ArjanCodes/b2b-portal-mcp`.
- **Merging:** `main` has no required status checks (branch protection
  needs a paid plan for this private repo), so never use `gh pr merge
  --auto`: it merges before CI ends. Wait for every check, then merge.
  The merge deploys the devserver (`devserver.yaml`); that's expected.
- Agents never deploy or push to `main` by hand.

## Code

- `src/features/<domain>/`: one vertical per domain (seats, orders,
  quotes, billing, …). Read `src/features/README.md` before you add
  files. Files are `db.ts`, `actions.ts`, `api.ts`, `core.ts`,
  `schema.ts`, `stripe.ts`/`kajabi.ts`, `components/`; create only what
  has content.
- Features talk through small interfaces: nothing reaches into another
  feature's `db.ts`, and `core.ts` imports no surface
  (`no-surface-imports-in-core`). The `single-source-*` rules in `lint/`
  keep currency, dates and Stripe metadata in one place.
- Mutations use next-safe-action (`src/lib/safe-action.ts`).
- Cheap performance wins to look for (housekeeping question 4): a
  database call in a loop (one query with `in`), a query that reads whole
  documents for one field (`select`), the same data fetched twice for one
  page, a list without a limit, a `"use client"` higher up the tree than
  needed, an effect that reruns because its inputs aren't stable.
- The docs to keep in step with the code (housekeeping question 6):
  `README.md`, `DESIGN.md`, `docs/`, `src/features/README.md` and this
  skill.

## UI

What the `ui-consistency` questions mean here.

- **Components:** `src/components/ui/` (the list is in `DESIGN.md`):
  `Button` and its variants, `Card`, `Dialog`, `AlertDialog` and
  `ConfirmActionDialog`, `DataTable` with `SortHeader` and `Pagination`,
  `PageHeader`, `Badge`, `Form`, `Skeleton`, `sonner` toasts.
- **Colours:** the theme's tokens as Tailwind classes (`bg-primary`,
  `text-muted-foreground`, `border-input`, `text-destructive`,
  `text-stale`), never a hex, `rgb()` or a palette class (`text-gray-700`).
  The tokens are in `src/app/globals.css` and `DESIGN.md`. Emails use
  `src/lib/email-theme.ts` instead.
- **Sizes:** `DESIGN.md` lists the scale. Icons are `size-4`, body text
  `text-sm`; an arbitrary value (`text-[13px]`) needs a reason. The focus
  ring is the shadcn one (`ring`).
- **Waiting and empty:** a loading page shows a `Skeleton` in the shape of
  what comes; an empty list says so and what to do next; a pending button
  says what it's doing.
- **Results:** a mutation that worked says so in a toast; one that failed
  says what couldn't be done, then why, next to the form or in a toast.
- **Sizes and themes:** look with `sandbox:shots`, in both themes and at
  375px wide without sideways scrolling.
- **Words:** seats, learners, members, quotes, invoices, as the app
  already names them.
- **Website audit:** this is an app behind a login, not a public site, so
  the full housekeeping pass runs the `ui-audit` skill instead of
  `site-audit`.

In a full pass, count what the components use:

```sh
# Arbitrary values (sizes, radii, colours outside the scale)
grep -rhoE '\b[a-z:-]*-\[[^] "]+\]' src --include='*.tsx' |
  grep -vE '^(data|aria|group|peer|has|supports)-' | sort | uniq -c | sort -rn
# Palette colours instead of tokens (emails have their own, so not there)
grep -rhoE '\b(bg|text|border|ring|fill|stroke)-(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|pink|rose|gray|slate|zinc|neutral|stone)-[0-9]{2,3}\b' \
  src --include='*.tsx' --exclude-dir=emails | sort | uniq -c | sort -rn
# Colours written out, outside the token and email definitions
grep -rnE '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsl\(' src --include='*.tsx' --include='*.css' |
  grep -vE 'src/app/globals.css|src/emails/'
# Radii, text sizes, icon sizes
for p in 'rounded(-[a-z0-9]+)?' 'text-(xs|sm|base|lg|[0-9]?xl)' 'size-[0-9.]+|h-[0-9.]+ w-[0-9.]+'; do
  echo "== $p"; grep -rhoE "\b($p)\b" src --include='*.tsx' | sort | uniq -c | sort -rn
done
```

Some odd values are meant: a round avatar, the tour's overlay.

## Upkeep

- What has a newer version: `pnpm outdated </dev/null`.
- Known vulnerabilities: `pnpm audit --prod </dev/null` (`audit.yaml`
  runs it at `--audit-level=high` every Monday and on lockfile changes).
  Is every advisory in `audit.ignore` (`pnpm-workspace.yaml`)
  still needed?
- Dependabot opens one grouped PR a month for npm patch and minor
  versions, one for the actions and one for the Docker base image. So
  patch and minor updates get no issue: check the open Dependabot PRs
  instead (`gh pr list --author app/dependabot`), and say why one is red
  or waiting. Majors get their own issue as usual.
- Prisma 7 waits for a MongoDB driver adapter (the comment in
  `dependabot.yml`).
- The SDKs the fakes copy (Setup): an update comes with the fake.
- Node: `.node-version` and the `Dockerfile` change their major together;
  `@types/node` follows that version, not the newest.
- Suppressions here: `biome-ignore`, `@ts-expect-error`, the `ignore*`
  entries in `knip.json`, and skipped tests (`.skip`, `.fixme`).

## Security

The places this portal can be misused, for housekeeping question 7.

- **Another organization's data:** does every query for an organization's
  rows take the organization from the session, never from the input? Can
  a member of one organization read or change another's seats, learners,
  orders, quotes or invoices by changing an id?
- **Roles:** can a member do what only an organization admin may, or a
  customer reach `/admin` or an admin action? Is the check on the server,
  not only a hidden button?
- **Server actions:** made with the clients in `src/lib/safe-action.ts`
  (lint enforces it), input validated by its schema, no more returned
  than the page needs.
- **The public API** (`/api/v0`): API key checked, the key's organization
  used for every query, rate limits in place.
- **The Stripe webhook** (`src/app/api/stripe`): the signature verified
  before anything is read; handling the same event twice is harmless.
- **Secrets and personal data:** no secret in a `NEXT_PUBLIC_` variable or
  a client component (lint enforces both), and none, nor a password, a
  token or a learner's details, in a log line, an error shown to the
  user, a Teams message or an email to someone else.
- **Auth:** passwords, sessions, password reset, 2FA, email verification
  and rate limits (`src/lib/auth/`).
- **The image:** no secrets in the `Dockerfile`'s image.

## Release

- Releases are made with this repo's own `release` skill, not the shared
  one: publishing a GitHub release runs `.github/workflows/release.yaml`,
  which deploys production to Cloud Run by copying the devserver image of
  the release commit (it builds from source only when that image is
  missing). There is no `CHANGELOG.md`; the notes are the GitHub
  release's.
- So the image build takes no input that differs per environment: no
  build arguments, all config at runtime.
- What was released works when `curl -sI
  https://business.arjancodes.com/auth/login` answers 200.
- `quality.yaml` runs lint, typecheck, unit tests, build and e2e on every
  PR and push to `main`; `devserver.yaml` deploys every push to `main` to
  https://business-dev.arjancodes.com.

## Unattended work

- Always for review, here: the parts where a mistake costs money or
  access: prices, currency and tax; orders, quotes, invoices and billing
  (`src/features/{billing,orders,quotes}`); seats and Kajabi grants
  (`src/features/seats`, `src/lib/integrations/kajabi.ts`); the Stripe webhook; sign-in,
  roles and API keys (`src/lib/auth/`, `src/api/`); emails sent to
  customers; `prisma/schema.prisma` and `src/scripts/`; and the fakes in
  `tests/fakes/` (they stand for the real APIs).
- The build and deploy configuration: `Dockerfile`, `.dockerignore`,
  `next.config.ts`, `.node-version`, `.github/`.
- Dependency updates: the pinned SDKs (Setup) always go to review, and
  Dependabot's PRs are left for the maintainer.

## Architecture

- The parts: `src/app/dashboard` (the customer UI), `src/app/admin` (the
  system admin UI), `src/app/api/v0` with `src/api/` (the public REST
  API: Hono app, middleware, OpenAPI; docs at `/api/v0/reference`),
  `src/app/api/stripe` (the webhook), `src/features/<domain>/` (the
  domains), `src/lib/` (auth, `safe-action.ts`, the integration clients),
  `src/emails/`, `src/scripts/` (maintenance scripts run through
  `runner.ts`).
- Tests and tooling: `tests/fakes/` (in-process Stripe, Kajabi and
  Scaleway), `tests/sandbox/` (the seeded local app), `tests/models/`,
  `tests/helpers/`, `lint/` (GritQL rules).
- Boundaries: the database schema in `prisma/schema.prisma`; Stripe,
  Kajabi and Scaleway through their clients in `src/lib/integrations/`.
- The concepts: organization, member, learner, seat, course, order,
  quote, invoice, API key.
- The flows that matter most: ordering seats and paying (a Stripe
  invoice, then the Stripe webhook fulfills it), assigning a seat to a
  learner (the Kajabi grant), a quote accepted and paid, signing up and
  onboarding an organization. `docs/seat-fulfillment-model.md` is the
  design note for seat claims and fulfillment.
- Link `docs/architecture.md` from: `README.md`, under "General
  Architecture".

## Gotchas

- Next.js 16 differs from older versions: read the guide in
  `node_modules/next/dist/docs/` before you use a Next API. `agentRules:
  false` in `next.config.ts` stops `next dev` from writing that rule into
  `AGENTS.md`.
- `.gitignore` ignores `*.js`, so write config and code as `.ts` or
  `.mjs`.
- `STRIPE_API_BASE_URL`, `KAJABI_API_BASE_URL` and
  `SCALEWAY_API_BASE_URL` exist only for the fakes: keep them unset in
  real envs. An empty value counts as set.
- The fakes must match the real Stripe, Kajabi and Scaleway APIs at the
  SDK versions in `package.json`. When behaviour in a fake changes, change
  it to match the real API, not the app. Stripe Tax in the fake, and how
  to record real tax responses: `docs/stripe-tax-fake.md`.
- An index added to `prisma/schema.prisma` (`@unique`, `@@unique`,
  `@@index`) goes in `prisma/indexes.mts` too: that list is what the unit
  tests and every deploy create (`start.mts` runs it before the server
  starts), and `prisma/indexes.test.ts` fails when the two differ.
  `prisma/indexes.mts` and `start.mts` run in the image with plain Node, so
  no `@/` imports and no enums there.
- Money is per organization currency: prices, quotes, orders and invoices
  use the organization's currency, and Stripe locks a customer to one.
- Quotes for one-time invoices need Stripe's Invoicing Plus plan in live
  mode to finalize and accept. The live account has it; test mode works
  without it.
- Biome formats Markdown and would change the shared skills, which must
  stay as the baseline has them: their folders, and `.claude/skills`, are
  excluded in `biome.json`. A skill added to the `skills` line of
  `.github/workflows/shared-skills.yml` gets an entry there too.
- The React Compiler is on (`reactCompiler` in `next.config.ts`). It
  caches what a component reads through an object that never changes, such
  as the react-hook-form `form` or `useFormContext()`. So in render, read
  form state with `useFormState({ control })` and values with
  `useWatch({ control, name })`, never `form.formState.*` or
  `form.watch(...)`: those stop updating. Reading them in event handlers
  is fine.
