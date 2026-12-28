# Architecture

Describes the code as of `4c7fc15` (2026-12-28). The `architecture` skill
keeps it up to date.

## In one paragraph

The B2B portal is one Next.js app where business customers order course
seats and assign them to learners, and where system admins run the
business from `/admin`. Stripe is the system of record for money: prices,
invoices, quotes, tax and discounts live there, and the portal reads them
back. MongoDB (through Prisma) holds what Stripe doesn't: organizations,
users, learners, seats, sessions, events and the fulfillment ledger.
Kajabi is where learners take the courses; assigning a seat grants the
learner the course's Kajabi offer. Seats appear when Stripe reports an
invoice finalized or paid, through a webhook that is safe to run twice.

## Concepts

| Code name                                      | What it is                                                                                                                                                                                                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Organization`                                 | A business customer. Has a currency, a billing address, a Stripe customer, a status (`PENDING`, `ACTIVE`, `DISABLED`) and the policies that decide when seats appear (`seatAccessPolicy`) and whether invoices finalize themselves (`invoiceFinalizationPolicy`). |
| `User`                                         | A **member** of one organization, `ADMIN` or `USER` role. `isSysAdmin` marks the portal's own admins.                                                                                                                                                             |
| `Session`                                      | A signed-in browser, stored under the SHA-256 of the random token in its cookie. Records whether 2FA was passed and who is impersonating.                                                                                                                         |
| `Invitation`                                   | A pending invite of a member by email.                                                                                                                                                                                                                            |
| `Course`                                       | A course for sale: one Stripe product, its `prices` per currency. The product's `offer_id` metadata names the Kajabi offer.                                                                                                                                       |
| `Seat`                                         | One place on a course, bought by an organization. Free, **assigned** to a learner, or expired after `durationDays`.                                                                                                                                               |
| `Learner`                                      | A person in an organization who takes courses. Not a portal user.                                                                                                                                                                                                 |
| Order                                          | Not stored: a Stripe invoice with seat lines, created by `createOrderAction`.                                                                                                                                                                                     |
| Quote                                          | Not stored: a Stripe quote that becomes an invoice when accepted.                                                                                                                                                                                                 |
| `InvoiceFulfillment`, `InvoiceLineFulfillment` | The ledger that makes turning an invoice into seats happen once.                                                                                                                                                                                                  |
| `InvoiceSeatAssignment`                        | The learners an API order named, assigned to the invoice's seats once they exist: the i-th learner gets the i-th seat.                                                                                                                                            |
| `OrderIdempotencyKey`                          | An `Idempotency-Key` an API order was placed with, per organization, and the response it got: a retry with the key gets that response instead of a second order.                                                                                                  |
| `Event`                                        | A business event (`order_placed`, `quote_accepted`, …), stored once and sent to Teams and the admin activity feed.                                                                                                                                                |
| API key                                        | `Organization.apiKey` with its `appId`: the credentials of the public API.                                                                                                                                                                                        |

```mermaid
classDiagram
  class Organization
  class User
  class Session
  class Invitation
  class Learner
  class Seat
  class Course
  class Event
  class InvoiceFulfillment
  class InvoiceLineFulfillment
  class InvoiceSeatAssignment
  class OrderIdempotencyKey
  class StripeInvoice["Stripe invoice (order)"]
  class StripeQuote["Stripe quote"]
  Organization "1" *-- "*" User : users
  Organization "1" *-- "*" Invitation : invitation
  Organization "1" *-- "*" Learner : learner
  Organization "1" o-- "*" Seat : seats
  User "1" *-- "*" Session : session
  Course "1" o-- "*" Seat : seats
  Learner "0..1" <-- "*" Seat : learnerId
  Seat --> StripeInvoice : stripeInvoiceId
  StripeQuote --> StripeInvoice : accepted into
  InvoiceFulfillment --> StripeInvoice : stripeInvoiceId
  InvoiceLineFulfillment --> StripeInvoice : lineKey
  InvoiceSeatAssignment --> StripeInvoice : stripeInvoiceId
  InvoiceSeatAssignment --> Learner : learnerIds
  OrderIdempotencyKey --> Organization : organizationId
  Event --> Organization : organizationId
```

Everything is stored in MongoDB except the Stripe invoice and quote, which
the portal reads from Stripe each time. The schema is
`prisma/schema.prisma`.

## Parts

```mermaid
flowchart LR
  browser["Browser (dashboard, admin)"]
  client["API client"]
  stripeCloud["Stripe"]
  subgraph app["Next.js app (one process)"]
    pages["src/app pages (server components)"]
    actions["Server actions (src/lib/safe-action.ts)"]
    api["Public API (src/api, Hono)"]
    webhook["Stripe webhook (src/app/api/stripe)"]
    features["src/features (core, db)"]
    integrations["src/lib/integrations"]
  end
  mongo[("MongoDB")]
  kajabi["Kajabi"]
  scaleway["Scaleway email"]
  teams["Teams webhook"]

  browser -- "HTTP, RSC" --> pages
  browser -- "server action call" --> actions
  client -- "HTTP /api/v0, X-API-KEY" --> api
  stripeCloud -- "webhook POST" --> webhook
  pages -- "function call" --> features
  actions -- "function call" --> features
  api -- "function call" --> features
  webhook -- "function call" --> features
  features -- "Prisma" --> mongo
  features -- "function call" --> integrations
  integrations -- "Stripe SDK" --> stripeCloud
  integrations -- "REST" --> kajabi
  integrations -- "Scaleway SDK" --> scaleway
  integrations -- "HTTP" --> teams
```

- **Pages** (`src/app/dashboard`, `src/app/admin`, `src/app/auth`): server
  components that read through the features and render. Guards in
  `src/lib/auth/rsc.ts` (`requireUser`, `requireActiveOrganization`,
  `requireSysAdmin`, …).
- **Server actions** (`src/features/*/actions.ts`): every mutation from
  the UI, built on one of the clients in `src/lib/safe-action.ts`, which
  check the session, the organization, its status and the role.
- **Public API** (`src/api/index.ts`, mounted by
  `src/app/api/v0/[[...route]]/route.ts`): Hono with OpenAPI. Courses, their
  seats, learners, orders, quotes and the caller's organization. Rate limit, then
  `authMiddleware` (session or `X-APP-ID` and `X-API-KEY`).
- **Stripe webhook** (`src/app/api/stripe/route.ts`): verifies the
  signature, then hands invoice and customer events to
  `src/features/billing/api.ts`.
- **Features** (`src/features/<domain>/`): one folder per domain, with
  `core.ts` for the rules, `db.ts` for Prisma, `stripe.ts` for that
  domain's Stripe calls and, in a few, `load.ts` for a page's loader.
  `src/features/README.md` has the layout; `src/architecture.test.ts` and
  the rules in `lint/` enforce it.
- **Integrations** (`src/lib/integrations/`): the only clients for
  Stripe, Kajabi, Scaleway and Teams. Their base URLs can point at the
  fakes in `tests/fakes/`.
- **Maintenance scripts** (`src/scripts/`, run by `runner.ts`): one-off
  data jobs against a real database.

## Where things live

| Responsibility                                  | Where                                                                                                                                                                                       |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Customer pages                                  | `src/app/dashboard`                                                                                                                                                                         |
| Admin pages                                     | `src/app/admin`                                                                                                                                                                             |
| Sign-in, signup, reset, 2FA pages               | `src/app/auth`                                                                                                                                                                              |
| Sessions, passwords, 2FA, API keys, role checks | `src/lib/auth/`, `src/lib/authenticator.ts`                                                                                                                                                 |
| Action clients and their checks                 | `src/lib/safe-action.ts`                                                                                                                                                                    |
| Public API app, middleware, OpenAPI             | `src/api/`                                                                                                                                                                                  |
| Public API routes                               | `src/features/courses/api.ts`, `src/features/seats/api.ts`, `src/features/learners/api.ts`, `src/features/orders/api.ts`, `src/features/organizations/api.ts`, `src/features/quotes/api.ts` |
| Stripe webhook                                  | `src/app/api/stripe/route.ts`, `src/features/billing/api.ts`                                                                                                                                |
| Orders and prices                               | `src/features/orders/`                                                                                                                                                                      |
| Invoices, coupons, fulfillment                  | `src/features/billing/`                                                                                                                                                                     |
| Quotes                                          | `src/features/quotes/`                                                                                                                                                                      |
| Seats and Kajabi grants                         | `src/features/seats/`                                                                                                                                                                       |
| Learners                                        | `src/features/learners/`                                                                                                                                                                    |
| Organizations, members, invitations, status     | `src/features/organizations/`                                                                                                                                                               |
| Business events and Teams cards                 | `src/features/events/`                                                                                                                                                                      |
| Admin inbox (what waits for an admin)           | `src/features/inbox/`                                                                                                                                                                       |
| Emails                                          | `src/emails/`, sent with `src/lib/integrations/scaleway.ts`                                                                                                                                 |
| Environment and config                          | `src/env.ts`, `src/config.ts`, `instrumentation.ts`                                                                                                                                         |
| Database schema                                 | `prisma/schema.prisma`                                                                                                                                                                      |
| Lint rules for the design                       | `lint/`                                                                                                                                                                                     |
| Fakes, sandbox, models, e2e                     | `tests/fakes/`, `tests/sandbox/`, `tests/models/`, `tests/e2e/`                                                                                                                             |

## Flows

### A request to the dashboard

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as Page or action
  participant A as src/lib/auth
  participant F as Feature core/db
  participant M as MongoDB
  B->>P: request with session cookie
  P->>A: getCurrentSession()
  A->>M: find Session by the token's hash, and its User
  A-->>P: user, session (or redirect to /auth/login)
  P->>A: organization, status, role checks
  P->>F: read or mutate, organizationId from the session
  F->>M: Prisma query scoped to the organization
  P-->>B: HTML, or the action's result
```

At startup, `instrumentation.ts` runs `validateEnv()`; a missing variable
stops the app and posts a Teams card.

### Signing up and onboarding an organization

```mermaid
sequenceDiagram
  participant U as New customer
  participant S as signupAction
  participant St as Stripe
  participant M as MongoDB
  participant E as Scaleway email
  participant T as Teams
  participant Ad as System admin
  U->>S: organization, billing address, admin user
  S->>St: create customer (and tax id)
  S->>M: Organization (PENDING), User (ADMIN)
  S->>E: account in review, verify email
  S->>M: Event account_created
  S-->>T: Teams card
  S-->>U: session started
  Ad->>M: updateOrganizationStatusAction activate (ACTIVE)
  Ad-->>T: organization_approved
  Ad->>E: account activated email
```

`provisionOrganization` creates the Stripe customer and the rows. With
`featureFlags.automaticAccountApproval` the organization starts `ACTIVE`.
Ordering needs an active organization (`activeOrganizationActionClient`).
Onboarding tours are per user (`completedOnboardingTours`).

### Ordering seats and paying

```mermaid
sequenceDiagram
  participant U as Organization member
  participant O as createOrderAction
  participant St as Stripe
  participant W as Stripe webhook
  participant B as fulfillInvoiceSeats
  participant M as MongoDB
  U->>O: course, quantity, reference
  O->>St: draft invoice with a line, coupon
  O->>M: Event order_placed
  O->>St: finalize and send (if AUTOMATIC)
  St->>W: invoice.finalized or invoice.paid
  W->>W: verify signature
  W->>B: when the event matches seatAccessPolicy
  loop each invoice line
    B->>M: claim the line (InvoiceLineFulfillment)
    B->>M: create the line's empty seats, fenced on the claim
    B-->>U: seats available email
  end
  B->>M: assign the order's learners, if any (InvoiceSeatAssignment)
  B->>St: set metadata fulfilled on the invoice, once
```

There is no card checkout: every order is a Stripe invoice. With
`invoiceFinalizationPolicy` `MANUAL`, an admin finalizes it in Stripe.
`seatAccessPolicy` decides whether seats appear on `invoice.finalized`
(`INVOICE_FINALIZED`) or only on `invoice.paid` (`PAYMENT_RECEIVED`).
Stripe redelivers events, so each line is claimed with a lease
(`claimInvoiceLine`, `INVOICE_LINE_LEASE_MS`) and only the owner of the
claim can commit its seats. The model and its proof are in
[seat-fulfillment-model.md](seat-fulfillment-model.md).

An order placed through the API (`POST /api/v0/orders`) may name learners.
`placeOrder` stores them in `InvoiceSeatAssignment` before it finalizes the
invoice, and `assignOrderLearners` (`src/features/seats/order-learners.ts`)
assigns them once the lines' seats exist: the i-th learner always claims the
i-th seat of the invoice, so a redelivery gives nobody a second seat. A
failed Kajabi grant keeps the seat and fails the delivery, so Stripe's retry
grants it again. The response warns when the seats wait for review or
payment.

A client that sends an `Idempotency-Key` with the order can retry it safely.
The first request claims the key by inserting an `OrderIdempotencyKey` row
(unique per organization and key), places the order and stores its response
there; a retry gets that response back, a concurrent one a 409, and the key
sent with a different order a 422. A request that fails frees the key, and
the claim of one that died is taken over after a lease.

### A quote accepted and paid

```mermaid
sequenceDiagram
  participant C as Customer or admin
  participant Q as quotes actions
  participant St as Stripe
  participant E as Scaleway email
  participant W as Stripe webhook
  C->>Q: createCustomerQuoteAction or createQuoteAction
  Q->>St: create and finalize quote
  Q->>E: quote email to the organization admins
  C->>Q: acceptCustomerQuoteAction, acceptQuoteAction or the API accept route
  Q->>St: accept quote, Stripe makes a draft invoice
  Q->>St: update and finalize the invoice (invoiceAcceptedQuote)
  St->>W: invoice.finalized or invoice.paid
  W-->>C: seats as in "Ordering seats"
```

A customer can also decline (`declineCustomerQuoteAction`); an admin can
cancel. Quote accept and decline links in the email go through the login
page with a return path.

### Assigning a seat to a learner

```mermaid
sequenceDiagram
  participant U as Member or API client
  participant S as assignSeatsToCourse
  participant M as MongoDB
  participant St as Stripe
  participant K as Kajabi
  U->>S: course, learners (name, email)
  S->>M: seats for the course, split into free and assigned
  S->>M: upsert learners
  loop each learner, one at a time
    S->>M: claimSeatById (conditional update)
    S->>St: product metadata offer_id
    S->>K: find or create contact, grant offer
    alt grant failed
      S->>M: release the seat
    end
  end
  S-->>U: an outcome per learner
```

The same core runs for the dashboard (`src/features/seats/actions.ts`),
adding learners (`src/features/learners/core.ts`) and the API
(`src/features/seats/api.ts`). An assignment can be undone only within
the grace period (`config.seats.gracePeriodHours`): `unassignSeat` revokes
the Kajabi offer (`revokeStripeOffer`) and frees the seat.

## State and data

- **MongoDB** holds every collection in `prisma/schema.prisma`. Only the
  app writes it, through each feature's `db.ts` (`no-raw-db-import`), and
  every tenant row carries `organizationId`, which comes from the session
  or the API key, never from the input. The maintenance scripts in
  `src/scripts/` also write it, by hand and with an env file. Its indexes
  are listed in `prisma/indexes.mts`, and the container creates the ones a
  database lacks before the server starts (`start.mts`): a deploy whose
  indexes can't be created fails and leaves the previous version running.
- **Stripe** holds customers, tax ids, products and prices, invoices,
  quotes, coupons and promotion codes. The portal mirrors only what it
  needs: course prices (`Course.prices`, refreshed by
  `src/scripts/sync-prices-from-stripe.ts`) and the billing address and
  tax id, kept in step by the `customer.*` webhook events.
- **Kajabi** holds contacts and their access to offers.
- **In memory, per instance**: the rate-limit counters
  (`src/lib/middleware/rate-limit.ts`) and the Kajabi access token.
- Files: none. Invoice and quote PDFs come from Stripe on each download.

## Concurrency

The app runs as several stateless Cloud Run instances on one database, so
requests and webhook deliveries can run at the same time. There are no
locks in memory; each race is closed by a single-document conditional
write in MongoDB:

- a seat is claimed with `updateMany` where `learnerId` is null
  (`claimSeatById`); the loser tries the next free seat, except for an
  order's learners, who each pair with one seat of the invoice;
- an invoice line is claimed by inserting its `InvoiceLineFulfillment`
  row against a unique index, with a lease and a fencing token;
- an event is stored once per `dedupeKey` (unique per organization).

`pnpm test:models` checks the seat and fulfillment races under every
interleaving. The rate limit is per instance, a brake rather than a quota.

## Security boundaries

- **Customers** reach `/dashboard` with a session; every query takes the
  organization from it. Organization admins (`ADMIN` role) may also manage
  members, billing and API keys (`organizationAdminActionClient`).
- **System admins** (`isSysAdmin`) reach `/admin` and the
  `sysAdminActionClient` actions, and may impersonate a user (recorded on
  the session as `impersonatedBy`).
- **API clients** reach `/api/v0` with `X-APP-ID` and `X-API-KEY`, rate
  limited before auth; the key's organization scopes every query.
- **Stripe** reaches only the webhook, which checks `stripe-signature`
  first.
- Secrets come from Google Secret Manager at deploy time; none are in the
  image or in `NEXT_PUBLIC_` variables.

The questions to ask are under "Security" in the `project` skill and in
the `housekeeping` skill.

## Build and release

- `quality.yaml` runs lint (Biome, GritQL rules, knip), typecheck, unit
  tests, model checks, build and Playwright e2e on every PR and push to
  `main`. `audit.yaml` runs `pnpm audit`.
- `devserver.yaml` builds the Docker image (`Dockerfile`) on every push
  to `main` and deploys it to the devserver on Cloud Run.
- `release.yaml` runs when a GitHub release is published: it copies the
  devserver image of that commit and deploys it to production on Cloud
  Run. How to release is in the `release` skill.

## Known limits

- No card checkout: orders are paid by invoice only.
- The rate limit lives in each instance's memory, so the real limit grows
  with the number of instances (on purpose, see
  `src/lib/middleware/rate-limit.ts`).
- Seats are assigned one learner at a time, each with its Kajabi grant, so
  a large batch takes as long as its grants.
- Prices are copied from Stripe into `Course.prices` and refreshed by a
  script, not by a webhook.
- Prisma stays on 6 until Prisma 7 has a MongoDB driver adapter.
