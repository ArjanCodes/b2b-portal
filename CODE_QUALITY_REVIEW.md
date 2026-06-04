# Code Quality Review — b2b-portal

> Thermo-nuclear code-quality audit of the codebase as of commit `0b17619`
> (post feature-driven reorg #58/#59, learner/seat db refactor `6533f0e`, UI colocation #60,
> and the canonical-layer / helper-consolidation series `cf0a1cf`…`0b17619`).
> Every finding below was read and confirmed in source. Status reflects the review discussion,
> including decisions the team has confirmed are **by design**.

**Verdict: changes still needed.** The feature-driven layering (`db/core/actions/api/schema`) is
a genuine improvement and the recent cleanup commits sharpened it further. Remaining work clusters
around (a) external-service atomicity/reconciliation, (b) a multi-tenant data-model bug,
(c) 2FA enforcement, and (d) a large, low-risk UI de-duplication opportunity.

---

## Severity legend

| Tag | Meaning |
|---|---|
| **BLOCKER** | Security/correctness defect; fix before shipping more on top. |
| **HIGH** | Real correctness/maintainability risk; schedule soon. |
| **MEDIUM** | Worth fixing; not urgent. |
| **BY DESIGN** | Confirmed intentional during review — recorded so it isn't re-flagged. |
| **RESOLVED** | Addressed by a cleanup commit since the audit baseline. |

---

## 1. Open — Security / Authorization

### B1 — 2FA not enforced for users who opted in — **BLOCKER (needs product confirmation)**
`twoFactorVerified` is checked only in the `/auth/*` page components (`login/page.tsx:11`,
`signup/page.tsx:17`, etc.), which redirect *toward* the 2FA step. It is checked in **neither**
place that guards authenticated work:
- `authActionClient` (`src/lib/safe-action.ts:23-48`) — gates on `user` + `emailVerified` only.
- `dashboard/layout.tsx:16` — gates on `organization` only.

`loginAction` mints a session with `twoFactorVerified: false` and redirects to `/auth/login/2fa`,
but a client holding that cookie can navigate straight to `/dashboard` and invoke every server
action. 2FA being **opt-in per user is fine**; the gap is that an opted-in user
(`twoFactorEnabled === true`) can still skip their own second factor.

**Fix (code judo):** enforce the rule once in `authActionClient`:
`if (user.twoFactorEnabled && !session.twoFactorVerified && !session.impersonatedBy) throw new ActionError("Two-factor required")`,
and mirror it in the dashboard layout.

**Open question:** is enforcement-for-opted-in-users desired, or is 2FA intentionally best-effort/
UI-nudge only? If the latter, this drops to BY DESIGN.

### B3 — `Learner.email` globally unique → cross-tenant collision — **BLOCKER (partially mitigated)**
`prisma/schema.prisma:173` — `email String @unique` (global, **not** `@@unique([email, organizationId])`).
The core model issue is **unchanged**: org B adding a learner whose email exists in org A hits the
global constraint. The misleading org-scoped query was only partly cleaned up:
- *Fixed:* `getLearnerByEmail` (`learners/db.ts:42`) now does `where: { email }` — honest about the
  global unique key.
- *Still broken:* `seats/api.ts:266-270` still upserts with `where: { email, organizationId }`. Since
  `email` is the unique locator, an email that exists in another org misses the match → tries to
  create → unique violation → throws. Cross-org collision persists at this call site.

**Fix:** decide the model. If emails are per-org (expected for B2B), switch to
`@@unique([email, organizationId])`, drop the bare `@unique`, and use the compound key everywhere
(including the `seats/api.ts` upsert). The query-level cleanup alone does not resolve this.

### B4 — Discount coupon created then silently discarded — **BLOCKER (billing feature inert)**
`organizations/actions.ts:513` — `await createCouponForPercentage(discountPercentage)` throws away
the return value. `stripe.ts:4-30` creates/returns a Stripe coupon but **nothing attaches it** to the
customer or subscription. Setting an org discount has **zero billing effect**. The lookup
`coupon.name?.includes("off")` (`stripe.ts:11`) also mis-matches any coupon whose name contains "off".

**Fix:** attach the coupon to the Stripe customer/subscription and persist its id on the org, or
remove the field. Match existing coupons by a stable `metadata` key, not a display-name substring.

---

## 2. Open — Correctness / External-service orchestration

### H1 — Grant-first ordering is by design; failure-handling & reconciliation are the open gap — **HIGH**
`seats/core.ts:28` grants the Kajabi/Stripe offer **before** `updateSeatById` (`:47`).

**The ordering is BY DESIGN** — Kajabi is the source of truth for access, so a DB failure should
err toward *access exists, accounting lags* (the safer direction for a paying customer).
That rationale is accepted; the residual risk is that nothing reconciles the two systems:

After a successful grant + failed DB write, simultaneously: (1) the learner has Kajabi access,
(2) the seat row's `learnerId` is still `null`, (3) there is no `catch`/retry/reconcile. Because
availability is computed from the DB (`api.ts:246`), that still-`null` seat **stays in
`availableSeats`** and can be popped again — by a retry or a different learner's assignment — so
total grants can drift *above* paid seats, with orphaned grants the DB can't see to revoke.

**Fix (around the chosen order, not reversing it):**
- Confirm `grantStripeOffer` is idempotent per `(email, offer)` so same-learner retries converge.
- For orphans: make the DB write durable/retryable, or add a periodic reconcile
  (Kajabi grants ↔ assigned seat rows) that revokes/flags orphans.

**Open questions:** (1) Is the Kajabi grant idempotent per learner+offer? (2) Is there any
reconciliation today, or is the seat row the only record of who's been granted?

### H2 — Seat availability is check-then-act with no DB guard — **HIGH**
`seats/api.ts:246-296` filters `availableSeats` in memory and length-checks before assigning;
`core.ts:19` `availableSeats.pop()`. Between the read and the per-row update, a concurrent request
can claim the same seats → over-allocation. (The in-process `pop()` is safe — it runs synchronously
before any `await`; the **cross-request** race is the problem.) Unchanged by the `6533f0e` cleanup.

**Fix:** make assignment atomic — `updateMany({ where: { id, learnerId: null } })` and assign only
the rows the DB confirms it updated. Let the DB arbitrate availability.

### H3 — Webhook idempotency keyed on a mutable Stripe field — **HIGH**
`billing/api.ts` dedupes via `invoice.metadata.fulfilled === "true"`, with no persisted
`event.id`. `invoice.finalized` and `invoice.paid` both call `fulfillSeats`; the `fulfilled` flag is
written *inside* the line-item loop (N items → N emails; mid-loop failure half-fulfills then blocks
the rest). Stripe retries can double-create seats.

**Fix:** persist processed `event.id` and short-circuit at ingress; carry `stripeInvoiceId` on seats
(already on the model) and check existing count before creating; write `fulfilled` once, after all
lines succeed.

### H4 — action↔API error contract mismatch: real errors never reach users — **HIGH**
Hono handlers return `c.json({ message }, status)` (`seats/api.ts:264,300,309` → "No available
seats", "All seats are already assigned", "Not enough available seats"). Actions read
`const { error } = await response.json()` (`seats/actions.ts:53,108`; `learners/actions.ts`).
`error` is always `undefined`, so everything collapses to the generic `"Failed to assign seat(s)"`.

**Fix (code judo):** one `callApi()` helper that reads the body once and throws the real `message`.
Deletes the duplicated `if (!response.ok) {...}` block in 4+ places and fixes the contract once.

### H5 — Stripe sync errors swallowed → silent billing drift — **HIGH**
`organizations/core.ts:176-196` wraps the entire Stripe customer sync in `catch { logger.error }`
and returns success. `adminUpdateOrganizationAction` relies on a `customer.updated` webhook to
round-trip billing fields back to the DB, so a swallowed failure means the admin sees "updated
successfully" while nothing changed. The `stripeCustomer.address!.country!` non-null assertions
(`core.ts:189`) also throw inside the try and get eaten.

**Fix:** let the error propagate (or return a typed failure); write billing fields to the DB in the
same transaction; treat the webhook as reconciliation, not the primary writer.

---

## 3. Open — Structural / Maintainability

### S1 — UI layer: ~1,500 lines of copy-paste (relocated, not collapsed) — **HIGH (code judo)**
The #60 commit moved components into `features/*/components/` (good colocation) but did **not**
de-duplicate them. Still outstanding:
- **9 near-identical tanstack tables** (learners, seats, members, billing-history, 4 admin tables,
  admin data-table) — same `useState` quartet, same `useReactTable` config, same pagination JSX.
  → one generic `<DataTable columns data .../>` deletes ~1,500 lines and normalizes current
  inconsistencies (column-filter vs global-filter; missing pagination guards).
- **~10 near-identical confirm/destructive `AlertDialog`s** → one `<ConfirmActionDialog>`.
- **`useAction`+`useForm`+toast triad** in every form; `error.serverError || "Failed to..."`
  duplicated 15+ times → a `useActionForm(schema, action, {...})` hook.
- **`learners/file-upload.tsx` ≈ `seats/file-upload.tsx`** byte-for-byte except action/one field →
  one `<BulkUploadForm>`.

Two real bugs hiding in this duplication, fix regardless of refactor:
- `learners/create.tsx:96` casts `(option as any).availableSeats` against a type with no such field;
  the whole `filterCourseOptions`/`seatsTaken` machinery is dead (never passed to `MultiSelect`).
- `billing/update.tsx:61-73` casts ~10 nullable Prisma fields `as string`, feeding `null` into
  controlled inputs. Use `?? ""`.
- `form.watch(...)` used directly as a `useEffect`/`useMemo` dependency
  (`billing/update.tsx:88`, `seats/.../assign.tsx:67`, `assign-line.tsx:59`) — unstable identity.
  Use the `useWatch` hook bound to a variable (as `create.tsx:74` already does).

### S2 — 1,323-line hand-maintained OpenAPI spec — **HIGH**
`src/api/routers/v0/reference/spec.ts` duplicates every Hono+zod route by hand and has **already
drifted**: documents the seats-POST 400 as `"No available seats for course."` while the code returns
`` `No available seats for course with ${courseId}` `` and omits the other variants.

**Fix (code judo):** migrate to `@hono/zod-openapi` (`createRoute` / `OpenAPIHono`) so the same zod
schemas produce both runtime validation and the OpenAPI doc. Deletes ~1,300 lines; drift becomes
structurally impossible.

Adjacent, all real: CORS is `origin: "*"` **with** `credentials: true` (`api/index.ts:11`); no
`app.onError`/`app.notFound`, so thrown errors escape as Hono default HTML instead of the documented
`{ message }`; `authMiddleware` tries the browser cookie first, so endpoints documented as
API-key-only also accept session cookies.

### S3 — God-modules to decompose before extending — **MEDIUM**
- `organizations/actions.ts` (722) spans three audiences (API-key lifecycle, self-service
  member/org, sys-admin). Split into `actions/{api-key,members,admin}.ts`. The
  `getOrganizationById → if (!org) throw` prelude is duplicated 10+ times even though
  `ctx.organization` is already populated by the middleware.
- `auth/actions.ts` (669) fuses Stripe customer creation, multi-tax-id retry branching, email
  rendering, and a Teams webhook into `signupAction`; the `createSessionCookie` + `cookies().set()`
  block is copy-pasted **6 times** → extract a `startSession(userId, attrs)` helper.

### S4 — Type / boundary cleanliness — **MEDIUM**
- `tsconfig.json` sets `"strict": true` but **`"noImplicitAny": false`** — strictness half-disabled.
- `lib/auth/session.ts:62-64` returns `result.user!`, `result.session!`, `organization!`, but
  `getOrganizationById` can return `null` → callers get a `null` typed as `Organization`.
  `core.ts` uses `@ts-expect-error` ×5; `adapter.ts:144,152` types params `any`.
- `validateMetadata` reimplemented twice and drifted: `learners/api.ts:84` rejects arrays and
  validates the parsed type; the `seats/api.ts:11` copy is `any` and lets arrays through.
  Share the hardened version.
- **Currency formatting** — `4239ae7` centralized formatters into `lib/helpers/string.ts` and
  `teams.ts` now reuses them (cross-file dup gone). But three overlapping functions remain —
  `formatPrice` (hardcoded `en-US`, whole units), `formatCurrencyFromCents` (cents, locale-param),
  `formatEuroAmountFromCents` (hardcoded `€`, no grouping) — used inconsistently (order confirmation
  uses the cents variant; `price-breakdown`/`unit-price` use `formatPrice`). Converge to one
  parameterized function so locale/symbol behavior stops diverging per call site.

### S5 — Rate limiting — **MEDIUM**
`lib/middleware/rate-limit.ts:9` caps the LRU at `max: 50` — only 50 IPs tracked, so the 51st
request evicts a legitimate counter (evasion + counter-DoS). Key derives from spoofable
`x-real-ip`/`x-forwarded-for` + deprecated `request.ip`. `middleware.ts` only covers `/auth` POST;
`/api/v0` is unprotected. Bound by `ttl` only, key on a trusted proxy IP, extend coverage.

---

## 4. By design — confirmed during review (do not re-flag)

### D1 — All org members are admins
`role` defaults to `"ADMIN"` (`schema.ts:6`), member/org actions run on `authActionClient` with no
role gate (`organizations/actions.ts:156-371`), and call sites use `role || "ADMIN"`. **Confirmed
intentional (as of June 2026).** This is not a privilege-escalation bug. (If a USER/ADMIN
distinction is introduced later, revisit `authActionClient` and the role default together.)

### D2 — Kajabi/Stripe grant happens before the DB write
Granting access before the DB write is intentional because **Kajabi is the source of truth for
access**; failing toward "access exists, accounting lags" is the desired direction. The *ordering*
is accepted — see **H1** for the residual reconciliation/idempotency work that remains open.

---

## 5. Resolved by cleanup commits since baseline

- **Canonical DB access** — `6533f0e` routed raw `db.seat.*` / `db.learner.*` calls through
  `seats/db.ts` / `learners/db.ts` helpers. Extended by `cf0a1cf`/`90c7f25`/`b6e30ba`/`0b17619`,
  which pulled raw DB/Stripe queries and computation (available-courses, `toOrderConfirmation`,
  Stripe data) out of page components into `features/*/{db,core,stripe}.ts`. Addresses the
  "logic in the canonical layer" concern across pages, not just the seat path.
- **`findUnique` with non-unique `where`** — `seats/db.ts` now exposes `getSeat` (`findFirst`) for
  non-unique compound lookups; the earlier misuse is resolved.
- **Onboarding tour logic** — `f6062a5` extracted `shouldShowTour` into `onboarding/core.ts`,
  draining tour gating out of page components.
- **Cross-file currency duplication** — `4239ae7` centralized currency/date helpers; `teams.ts` now
  reuses `formatCurrencyFromCents`. (Residual: three overlapping formatters remain — see S4.)
- **B3 query honesty (partial)** — `getLearnerByEmail` dropped the misleading `organizationId`
  filter. (The model-level cross-tenant bug and the `seats/api.ts` upsert remain — see B3.)
- **Component ownership** — #60 moved UI into `features/*/components/`. Cleaner ownership (dedup
  still pending — see S1).

---

## 6. Corrections to the audit (rejected findings)

- **"`assignSeatAction` consumes `response.json()` twice"** — **rejected.** In
  `seats/actions.ts:52-60`, line 53 is inside `if (!response.ok)` and throws; line 60 is the success
  path. They are mutually exclusive, so the body is read exactly once per path. The real issue in
  that function is **H4** (wrong key `error` vs `message`), not double consumption.

---

## 7. Suggested sequencing

1. **B1 / B3 / B4** — auth, multi-tenant data model, billing. (B3 needs a migration — plan it.)
2. **H4 + H2** — `callApi()` contract and atomic `updateMany` guard; same files, removes duplication
   while fixing correctness.
3. **H1 (reconcile/idempotency) + H3 + H5** — external-service durability.
4. **S1** — `DataTable` / `ConfirmActionDialog` / `useActionForm`; biggest line-count win, low risk.
5. **S2** — spec generation, CORS, `app.onError`.
6. **S3 / S4 / S5** — decompose god-modules, `noImplicitAny: true`, rate-limit hardening.

---

## Open questions blocking final scoring

1. **B1:** is 2FA enforcement-for-opted-in-users desired, or intentionally best-effort?
2. **H1:** is `grantStripeOffer` idempotent per `(email, offer)`?
3. **H1:** is there any Kajabi↔DB reconciliation today, or is the seat row the only grant record?
