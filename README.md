# B2B Sales Portal

This project is a web application that lets business customers log in, order courses, and assign the seats they bought to learners. It is fully self-service, so we no longer deal with B2B customers directly.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 26 (see `.node-version`)
- [pnpm](https://pnpm.io/) 12 — the repo pins its exact version in the `packageManager` field, so `corepack enable` will select the right version automatically.

First, install the dependencies:

```bash
pnpm install
```

Copy `.env.example` to `.env` and fill in the values (the app validates these on startup and won't run without them):

```bash
cp .env.example .env
```

Generate prisma types:

```bash
pnpm db:generate
```

Then, run the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Sandbox

The sandbox is a running copy of the app with seeded data. It needs no `.env` file. Fakes replace Stripe, Kajabi and Scaleway, and the database is an in-memory MongoDB. The app runs with `next dev`, so code changes hot reload.

```bash
pnpm sandbox start            # boot it, or print the details if it already runs
pnpm sandbox status           # print the details, or "not running"
pnpm sandbox reset [scenario] # empty the database and seed a scenario (default: default)
pnpm sandbox stop             # stop the app, the fakes and the database
```

The details are in `.sandbox/demo.json`: the app URL, the fake services URL, the database URL, one entry per persona and the `seeded` ids (organization, courses, learners, quote, invoice). Each persona has an email, a password, a session cookie and a landing page. The log is in `.sandbox/sandbox.log`. The sandbox stops itself after 30 minutes without a request; set `SANDBOX_IDLE_MINUTES` to change that.

The app listens on `127.0.0.1` only. The sandbox refuses to start if `next dev` blocks its own assets for the app URL, because pages do not hydrate then.

In the main checkout the app runs on port 3200, the fakes on 3202 and MongoDB on 27022. A linked git worktree gets its own block of 20 ports between 34000 and 47980 from a hash of its path, for the sandbox and for `pnpm test:e2e`, so worktrees never share a server. Eggflame uses 20000 to 33980, so its worktrees never clash with these. `SANDBOX_APP_PORT`, `SANDBOX_FAKE_PORT` and `SANDBOX_MONGO_PORT` override the sandbox ports.

To look at pages, take screenshots at desktop (1440x900) and mobile (375x667) size in light and dark, as one persona:

```bash
pnpm sandbox:shots --out /abs/dir [--persona owner] /dashboard /dashboard/learners
```

It waits until each page has hydrated and shows no skeleton, expands the inner scroll area so the screenshot holds the whole page, and exits 1 when a page scrolls sideways or redirects. For a click-through, write a short Playwright script with `runFlow` from `tests/sandbox/flow.ts` in `.sandbox/flows/`. It gives a logged-in page, a `shot()` helper and a video.

The `default` scenario seeds these personas. All of them use the password `Sandbox-Passw0rd!`.

| Persona  | Email                 | Organization                                                                                                          | Landing      |
| -------- | --------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------ |
| sysadmin | sysadmin@sandbox.test | Sandbox Admin                                                                                                         | `/admin`     |
| owner    | owner@acme.test       | Acme Learning (admin, approved, two courses with seats, two learners, one paid and one draft invoice, one open quote) | `/dashboard` |
| member   | member@acme.test      | Acme Learning (user)                                                                                                  | `/dashboard` |
| pending  | pending@newco.test    | Newco (admin, awaiting approval)                                                                                      | `/dashboard` |

## General Architecture

How the parts fit together, the main flows and where things live: [docs/architecture.md](docs/architecture.md).

The application is a Next.js monolith built with Prisma and MongoDB, with the frontend and backend in the same codebase. The frontend is built with React and Tailwind CSS.

Server components fetch data from the database, and server actions mutate it — remote procedures called from the frontend, marked with the `"use server"` directive. Client components add interactivity and client-side state, and are marked with `"use client"`. See more about server components, client components, and server actions [here](https://nextjs.org/docs/app/building-your-application/data-fetching).

A public REST API (`/api/v0`) lets users interact with the application without the frontend. The routes are rate limited to prevent abuse, and callers authenticate with an API key generated in the organization settings. Interactive documentation is served via Scalar at [`/api/v0/reference`](http://localhost:3000/api/v0/reference), generated from the OpenAPI document at `/api/v0/openapi.json`.

## Technology Stack

- [Next.js](https://nextjs.org/): A React framework for building full-stack web applications.
- [Tailwind CSS](https://tailwindcss.com/): A utility-first CSS framework for rapidly building custom designs.
- [shadcn/ui](https://ui.shadcn.com): A collection of UI components for React.
- [React Hook Form](https://react-hook-form.com/): A performant, flexible and extensible forms library for React.
- [Prisma](https://www.prisma.io/): A modern database toolkit for TypeScript and Node.js.
- [MongoDB](https://www.mongodb.com/): A general purpose, document-based, distributed database built for modern application developers and for the cloud era.
- [Stripe](https://stripe.com/): A suite of payment APIs that powers commerce for online businesses of all sizes.
- [Scaleway Email Service](https://www.scaleway.com/en/email-service/): A scalable and reliable email service that provides a REST API for sending emails.
- [Scalar](https://docs.scalar.com/): An API reference platform that helps you build, manage, and distribute your API documentation.
- [GCP](https://cloud.google.com/): Google Cloud Platform, offered by Google, is a suite of cloud computing services that runs on the same infrastructure that Google uses internally for its end-user products, such as Google Search, Gmail, file storage, and YouTube.
- [GitHub Actions](https://github.com/features/actions): Automate, customize, and execute your software development workflows right in your repository.
- [Knip](https://knip.dev/): A dev tool to find unused files, dependencies and exports in JavaScript and TypeScript projects.

## Features overview

This is a list of features that are implemented and planned to be implemented in the application:

- [x] Authentication
  - [x] Registration
  - [x] Login
  - [x] Two-factor Authentication
  - [x] Email Verification
  - [x] Password Reset
- [x] Users
  - [x] Settings
  - [x] Roles (admin and user)
- [x] Learners
  - [x] List
  - [x] Add
  - [x] Edit
  - [x] Delete
- [x] Organizations
  - [x] Settings
  - [x] API Credentials
  - [x] Seats
  - [x] Billing
  - [x] Members
    - [x] Invite
    - [x] Remove
    - [x] Roles
  - [x] Billing History
- [x] Courses
  - [x] List
  - [x] Seats
    - [x] View
    - [x] Assign
    - [x] Unassign
  - [x] Order
- [x] Public API
  - [x] Rate Limiting
  - [x] Authentication
  - [x] API Key
  - [x] Revoke API Key
  - [x] Documentation
  - [x] Routes
    - [x] Courses
      - [x] List
      - [x] Get by ID
    - [x] Seats
      - [x] List
      - [x] Get by ID
      - [x] Assign
      - [x] Update
      - [x] Unassign
    - [x] Learners
      - [x] List
      - [x] Get by ID
      - [x] Create
      - [x] Update
      - [x] Delete
    - [x] Orders
      - [x] Place, or preview with `dryRun`
      - [x] Retry a placed order safely with an `Idempotency-Key`
      - [x] List invoices
      - [x] Get an invoice, with its seats
    - [x] Organization
      - [x] Read its settings
    - [x] Quotes
      - [x] List and get
      - [x] Accept

## Authentication

The application uses an email and password to authenticate users, with optional two-factor authentication. A session cookie holding a random token keeps the user logged in; the database stores the session under the token's SHA-256 hash, never the token itself. The login is throttled to prevent brute force attacks, and all authentication API routes are rate limited.

### Registration

The user can register with an email and password and an organization name. This creates the organization, with the user as its admin. A system admin approves the organization before it can order seats.

### Login

The user can log in with their email and password. The email needs to be verified before the user can log in. The user will receive an email with a code to verify their email address.

If the user has two-factor authentication enabled, they will need to enter a code from their authenticator app after they enter their password. After 5 wrong codes in 15 minutes, the code step refuses further tries for that user, from any IP or session, until the window ends.

### Password Reset

If the user forgets their password, they can reset it by entering their email address. They will receive an email with a token to reset their password.

## Users

A user of an organization has one of two roles. An admin (`ADMIN`) also manages the organization: its settings, API credentials, members and currency. A user (`USER`) works with courses, seats, learners and orders. System admins run the portal from `/admin`.

### Settings

The user can update their profile information, email address, password, and two-factor authentication settings.

## Organizations

The application is built for business customers, so the organization is the main entity in the application. The organization is created when the user registers. The organization can have multiple users, each an admin or a user (see [Users](#users)).

### Settings

You can update the organization name and generate API credentials to access the public API.
If you choose to generate API credentials, you will be given an APP ID and an API Key. You can use these credentials to access the public API. The API key is only shown once, so make sure to save it in a safe place. Otherwise, you will need to regenerate it. If you don't want to use the API anymore, you can revoke the API credentials by deleting them.

### Seats

On the organization level, you can display all seats that the organization has bought. You can see information about the seat, such as the course, the assigned person, and the expiration date.

### Billing

You can view the billing information, including the business name, billing email, tax id and billing address. This information will be collected from Stripe.

### Members

Admins can view all members of the organization and invite new ones, as an admin or a user.

## Useful Commands

Development:

- `pnpm dev`: Run the development server (Turbopack) on port 3000.
- `pnpm build`: Build the application for production.
- `pnpm start`: Start the production server.

Quality checks (CI runs these in order: `db:generate` → `lint` → `typecheck` → `test` → `test:models` → `build`, and `test:e2e` beside them):

- `pnpm lint`: Lint with Biome, then find unused files, exports and dependencies with knip.
- `pnpm format`: Format the codebase with Biome.
- `pnpm typecheck`: Type-check with `tsc --noEmit`.
- `pnpm test`: Run the test suite once (Vitest).
- `pnpm test:watch`: Run the tests in watch mode.
- `pnpm test:models`: Model-check seat claims and invoice fulfillment under every interleaving (`tests/models/`).
- `pnpm verify`: Run `db:generate`, `lint`, `typecheck` and `test` in that order, stopping at the first failure.
- `pnpm test:e2e`: Run the Playwright suites (`tests/e2e` in a browser, `tests/api` against the public API) against a self-contained sandbox.
- `pnpm test:e2e:ui`: Open the same suites in Playwright's UI mode.
- `pnpm audit`: List known vulnerabilities in the production dependencies, failing at high severity.
- `pnpm docker:measure`: Time cold and cached Docker builds and smoke-test the image (needs Docker; not in CI).

The end-to-end suite needs no `.env` and no external services. `tests/setup/server.ts`
boots an in-memory MongoDB replica set, runs `prisma db push`, builds the app and
serves the production build on port 3100 (a linked worktree uses its own port block) with dummy secrets from
`tests/setup/sandbox.ts`. First run downloads a `mongod` binary and the Chromium
build (`pnpm exec playwright install chromium`); after that it is offline.

Database (Prisma + MongoDB):

- `pnpm db:generate`: Generate the Prisma client. Required after editing `schema.prisma` or on a fresh clone.
- `pnpm db:push`: Push the schema to a local MongoDB. The devserver and production get their indexes on deploy (below).
- `pnpm db:studio`: Open Prisma Studio.

Indexes reach the devserver and production databases on every deploy, with no manual step. The container runs `start.mts`, which creates the indexes (and collections) from `prisma/indexes.mts` that the database lacks, and only then starts the server. If an index can't be created, for example because existing documents break a unique index, the container exits: the deploy fails, the previous version keeps the traffic, and the new revision's log in Cloud Run says `Could not create the index` with the name of each one.

An index added to `prisma/schema.prisma` goes in `prisma/indexes.mts` too; `prisma/indexes.test.ts` fails when the two differ. To see what a database lacks before a deploy does, uncomment `ensureDatabaseIndexes` in `src/scripts/runner.ts` (a dry run by default).

Tooling:

- `pnpm dev:scripts --env .env`: Run a maintenance script via `src/scripts/runner.ts`. The env file is required. Exported shell variables that differ from the file stop the run.
- `pnpm dev:email`: Run the React Email preview server on port 3001.
