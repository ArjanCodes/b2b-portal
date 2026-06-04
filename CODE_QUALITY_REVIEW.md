# Code Quality Review — b2b-portal

> Thermo-nuclear code-quality audit of the codebase as of commit `0b17619`
> (post feature-driven reorg #58/#59, learner/seat db refactor `6533f0e`, UI colocation #60,
> and the canonical-layer / helper-consolidation series `cf0a1cf`…`0b17619`).
> Every finding below was read and confirmed in source. Status reflects the review discussion,
> including decisions the team has confirmed are **by design**.

**Verdict: changes still needed.** The feature-driven layering (`db/core/actions/api/schema`) is
a genuine improvement and the recent cleanup commits sharpened it further. The multi-tenant
data-model bug (B3) is now **fixed in code** (one `prisma db push` pending). Remaining work clusters
around (a) external-service atomicity/reconciliation, (b) 2FA enforcement, and (c) a large,
low-risk UI de-duplication opportunity.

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

### H3 — Webhook idempotency keyed on a mutable Stripe field — **HIGH**
`billing/api.ts` dedupes via `invoice.metadata.fulfilled === "true"`, with no persisted
`event.id`. `invoice.finalized` and `invoice.paid` both call `fulfillSeats`; the `fulfilled` flag is
written *inside* the line-item loop (N items → N emails; mid-loop failure half-fulfills then blocks
the rest). Stripe retries can double-create seats.

**Fix:** persist processed `event.id` and short-circuit at ingress; carry `stripeInvoiceId` on seats
(already on the model) and check existing count before creating; write `fulfilled` once, after all
lines succeed.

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

### S1 — UI layer: ~1,500 lines of copy-paste (relocated, not collapsed) — ~~HIGH (code judo)~~ **RESOLVED**
The #60 commit moved components into `features/*/components/` (good colocation) but did **not**
de-duplicate them. All four duplication clusters below are now collapsed:
- ~~**9 near-identical tanstack tables**~~ — **DONE.** Extracted `components/ui/data-table.tsx`
  (`<DataTable>` owning state/skeleton/pagination + `<DataTableSearch>` / `<DataTableViewOptions>`
  toolbar helpers); all 9 call sites now delegate to it (~1,470 → ~380 table-file lines + ~220 shared).
  Normalized the 4 inline Prev/Next tables onto the richer shared `DataTablePagination`, and fixed the
  admin-invoices empty state (was a copy-pasted "No users found.").
- ~~**~10 near-identical confirm/destructive `AlertDialog`s**~~ — **DONE.** Extracted
  `components/ui/confirm-action-dialog.tsx` — a controlled shell (`trigger`, `title`,
  `description`, Cancel / Confirm footer with in-button spinner; `stopPropagation` for
  row-click contexts). 9 call sites converted (delete user/learner/org/seats, revoke seat,
  unassign seat ×2, send invite). The `useAction` hook stays per-site (it's genuinely
  per-action); only the dialog JSX collapsed (~40 → ~12 lines each). Left two non-conforming
  dialogs alone: `api-key/dialog.tsx` (a result-display dialog, not a confirm) and
  `api-key/regenerate.tsx` (tooltip wrapper + opens a secondary credentials dialog on success).
- ~~**`useAction`+`useForm`+toast triad** in every form; `error.serverError || "Failed to..."`
  duplicated 15+ times~~ — **DONE.** Extracted `hooks/use-action-form.ts` —
  `useActionForm(schema, action, {...})` wires `react-hook-form` + next-safe-action and folds in
  the success/error toasts, returning `{ form, onSubmit, isExecuting }`. Fully generic over the
  action's next-safe-action signature (no casts; `Schema` collapses to `z.ZodType` here). Options
  cover every observed variant: `successMessage`/`errorMessage`, `toastOnError` (opt out for forms
  that show the error inline via `form.setError`), and `onSuccess`/`onError`/`onSettled` callbacks
  that receive the live `form`. **28 forms converted** (auth ×8, account ×3, the modal/child split
  pairs ×3, admin create/update dialogs, billing, learners, seats, courses, org details…). Also
  deleted a dead `useForm`+`useAction` block in `seat-management/seats-management.tsx` (declared,
  never rendered) and removed the gnarly hand-written `SafeActionResult` prop type in
  `verify-two-factor-auth-form.tsx`. Left two outliers on raw `useAction`: `orders/create.tsx`
  (4 jotai-wired callbacks incl. `onExecute`, payment path) and `orders/promo-code.tsx`
  (`useFormContext` sub-field, button-triggered validation) — neither is the common triad.
- ~~**`learners/file-upload.tsx` ≈ `seats/file-upload.tsx`** byte-for-byte except action/one field~~
  — **DONE.** Extracted `components/ui/bulk-upload-form.tsx` — `<BulkUploadForm>` owns the file
  picker, its validation, the `FormData` assembly (file + optional extra `fields` like `courseId`),
  and the toasts; both call sites are now ~20 lines of config (action, copy, onboarding-step ids).

The three bugs that were hiding in this duplication are all fixed:
- ~~`learners/create.tsx` `(option as any).availableSeats` / dead `seatsTaken` machinery~~ — the
  `add-learners/create.tsx` flow now feeds real `optionsForRow(...)` into `MultiSelect` with a live
  "N left" badge; no `as any`.
- ~~`billing/update.tsx` `as string` casts feeding `null` into inputs~~ — now uses `?? ""`.
- ~~`form.watch(...)` as a `useEffect`/`useMemo` dependency~~ — the live forms use `useWatch` bound
  to a variable.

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

### S4 — Type / boundary cleanliness — **MEDIUM**
- ~~`tsconfig.json` sets `"strict": true` but **`"noImplicitAny": false`** — strictness half-disabled.~~
  **DONE.** Removed the `"noImplicitAny": false` override (now inherited `true` from `strict`). Fixed the
  6 surfaced errors: typed `Providers` `children` as `ReactNode`; typed the `reduce` accumulators in
  `learners/api.ts` (×2) and `seats/api.ts` (×2) as `Record<string, string>`; and corrected a latent bug
  in `add-learners/create.tsx` that indexed nested `dirtyFields` with a flat dotted key
  (`` `learners.${index - 1}` `` → `dirtyFields.learners?.[index - 1]`). `tsc --noEmit` clean.
- `lib/auth/session.ts:62-64` returns `result.user!`, `result.session!`, `organization!`, but
  `getOrganizationById` can return `null` → callers get a `null` typed as `Organization`.
  `core.ts` uses `@ts-expect-error` ×5. ~~`adapter.ts:144,152` types params `any`.~~ **DONE** —
  `transformIntoDatabaseSession`/`transformIntoDatabaseUser` now type their params as the real Prisma
  `Session`/`User` rows; the unavoidable Prisma-row → registered-attribute bridge (`null`→`undefined`,
  the non-column `appId`) is an explicit, commented cast instead of a blanket `any` on the whole param.
- ~~`validateMetadata` reimplemented twice and drifted: `learners/api.ts:84` rejects arrays and
  validates the parsed type; the `seats/api.ts:11` copy is `any` and lets arrays through.
  Share the hardened version.~~ **DONE** — extracted the hardened version to
  `lib/helpers/metadata.ts` (`unknown` in, `Record<string, unknown>` out, rejects arrays/scalars);
  both `learners/api.ts` and `seats/api.ts` import it and the weak `any` copy is deleted. The seats
  metadata write now carries the same `as Prisma.InputJsonValue` bridge the learners path already used.
- **Currency formatting** — `4239ae7` centralized formatters into `lib/helpers/string.ts` and
  `teams.ts` now reuses them (cross-file dup gone). But three overlapping functions remain —
  `formatPrice` (hardcoded `en-US`, whole units), `formatCurrencyFromCents` (cents, locale-param),
  `formatEuroAmountFromCents` (hardcoded `€`, no grouping) — used inconsistently (order confirmation
  uses the cents variant; `price-breakdown`/`unit-price` use `formatPrice`). Converge to one
  parameterized function so locale/symbol behavior stops diverging per call site.

### S5 — Rate limiting — ~~MEDIUM~~ **RESOLVED**
All three weaknesses fixed; the limiter is now one shared, surface-agnostic core
(`lib/middleware/rate-limit.ts`: `checkRateLimit(key, limit)` + `getClientIp(xff)`) consumed by the
two surfaces that matter, with the broken edge middleware deleted.
- ~~`max: 50` LRU → the 51st key evicts a legitimate counter~~ — the store is now **ttl-bounded**
  (entries self-expire over the 60s window); `max` is a large memory backstop (`10_000`), not a cap
  that lets a flood of new keys reset counters.
- ~~Key derived from spoofable `x-real-ip` / `x-forwarded-for[0]` / deprecated `request.ip`~~ —
  `getClientIp` parses XFF and takes the **second-to-last** entry: on the GCP external Application
  Load Balancer that is the IP Google observed for the connection, and it is unspoofable **because
  Cloud Run ingress is locked to "Internal and Cloud Load Balancing"** (the `*.run.app` URL can't be
  hit directly to forge the chain). `x-real-ip` (never set by Google) and `request.ip` (undefined on
  Cloud Run) are gone.
- ~~Coverage: only `/auth` POST; `/api/v0` unprotected~~ — the brute-force surface (the 8
  unauthenticated auth-flow actions) now runs on a new `publicActionClient`
  (`safe-action.ts`) that rate-limits by IP in the **canonical action layer** and surfaces the reject
  as a normal `serverError` toast (limit 10/min). `/api/v0` gets a Hono `rateLimitMiddleware`
  (`api/middleware/v0/rate-limit.ts`) keyed by API key (else IP), running before auth (limit 60/min).
  Authenticated dashboard actions are intentionally **not** limited, so normal logged-in use is never
  throttled. The old edge `middleware.ts` (whose only job was the `/auth` limit) is deleted rather than
  left as a second, drifting implementation.

**By design:** the store is in-process, so on Cloud Run it is per-instance and resets on cold
start / scale events — a deliberate best-effort abuse brake, not a shared quota (no Redis/Memorystore
dependency introduced). `tsc` clean.

### S6 — Re-fetch-by-email after create instead of returning the created rows — ~~MEDIUM (code smell)~~ **RESOLVED**
Surfaced while fixing B3. Two paths created learners via the seats core and then **re-queried them by
email** to get the rows back. **Both round-trips are now deleted.** `assignSeatsToCourse`
(`seats/core.ts`) already upserts the learners (`input.map(upsertLearner)`) and held the full
`Learner[]` in hand — it now returns `{ seats, learners }`, so:
- ~~`createLearnersWithSeats` re-fetched each learner via `getLearnerByEmail`~~ — now consumes
  `assignSeatsToCourse(...).learners` directly; `getLearnerByEmail` import dropped from `learners/core.ts`.
- ~~`bulkCreateLearnersAction` did the same round-trip inline~~ — now consumes the returned `learners`
  (the `getLearnerByEmail` import stays — still used by the existing-learner checks).

The public API response shape is unchanged: the Hono `createHandler` destructures `{ seats }` and
returns the same seats body it always did; the two dashboard seat actions (`assignSeatAction`,
`bulkSeatAssignmentAction`) likewise destructure `{ seats }` so their `data` payload is byte-identical.
Removes N queries per create, deletes the only *post-create* uses of `getLearnerByEmail`, and makes the
create→return flow self-contained. `tsc` clean.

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
- **B3 — `Learner.email` per-org uniqueness — RESOLVED in code (one deploy step pending).**
  Schema changed from a global `email String @unique` to `@@unique([email, organizationId])`
  (`prisma/schema.prisma`). The compound key is now used everywhere:
  - `getLearnerByEmail(email, organizationId)` (`learners/db.ts:40`) selects on
    `email_organizationId` — the org-agnostic signature that propped up the old global unique is gone.
  - `seats/api.ts` upsert uses `where: { email_organizationId: { … } }`.
  - All 6 call sites pass their org (`ctx.user.organizationId` in `learners/actions.ts`;
    `seat.organizationId` in `seats/actions.ts`; threaded through `createLearnersWithSeats` in
    `learners/core.ts`). `tsc --noEmit` is clean.

  This also closed **two latent cross-tenant bugs** the global index had masked: "All learners
  already exist" (`learners/actions.ts:59,134`) and "Email is already in use by another learner"
  (`learners/actions.ts:251`) previously matched against *every* org; both are now org-scoped.

  **Pending:** only `prisma db push` has *not* run yet — the live Mongo index is still `email_1`,
  so composite-key queries will fail at runtime until the index is swapped to
  `email_1_organizationId_1`. The push is data-safe (the old global-unique guarantees no rows violate
  the more-permissive compound — no `--accept-data-loss`); confirm `DATABASE_URL` first.
- **Component ownership** — #60 moved UI into `features/*/components/`. Cleaner ownership; the dedup
  follow-up is now done (see S1 — RESOLVED).
- **B4 — org-discount coupon mechanism hardened — RESOLVED.** (Headline of the original B4 was a
  false positive — see §6.) The real fragility was fixed: coupon lookup no longer scans the global
  coupon list (`stripe.coupons.list()` defaulted to **10** results, so a matching coupon could fall
  off the page → discount silently dropped; volume-tier coupons also had to pre-exist by luck).
  `findApplicableCoupon` (`billing/core.ts`) now derives the coupon from the percentage via a
  deterministic id (`org-discount-<pct>`) and does an idempotent retrieve-or-create — O(1), no
  pagination, volume tiers create their coupon on demand. The fragile `name.includes("off")` dedup
  and the now-redundant admin-time `createCouponForPercentage` call are deleted (so is the dead
  `organizations/stripe.ts`). Provider/orchestration split respected: pure Stripe primitives
  (`retrieveCoupon`/`createCoupon`, plus extracted `createInvoice`/`addInvoiceLine`/
  `finalizeAndSendInvoice`) live in `billing/stripe.ts`; `billing/core.ts` is now a pure orchestrator
  with **no raw Stripe SDK calls**. No schema change. `tsc` clean.
- **S3 — god-modules decomposed — RESOLVED.** Both target modules were split by audience and the
  duplicated boilerplate they hid was deleted, not relocated.
  - `organizations/actions.ts` (716, three audiences) → `organizations/actions/{api-keys,members,admin}.ts`.
    The API-key actions now run on `activeOrganizationActionClient`, so the
    `getOrganizationById → if(!org) throw → if(!active) throw` prelude (repeated per action) collapses
    to the middleware — `ctx.organization` is consumed directly and the per-action DB re-fetch is gone.
    The self-service member/org actions likewise read `ctx.organization` instead of re-fetching.
    `reinviteOrganizationMemberAction` now reuses `createAndSendInvitation` (dropping a hand-rolled
    `generateInvitation` + `render` + `sendMail` copy). Raw `stripe.customers.*` calls in the admin
    actions were routed through new pure `createCustomer`/`deleteCustomer` primitives in
    `billing/stripe.ts`, so `organizations/actions/*` no longer imports the Stripe SDK. 13 consumers
    repointed to the split files.
  - `auth/actions.ts` (669 → 553): the `createSession` + `updateLastActive` + `createSessionCookie` +
    `cookies().set()` block (copy-pasted **6×**) is now `startSession(userId, attrs)` in
    `lib/auth/session.ts`, with `setSessionCookie`/`clearSessionCookie` siblings (also used to dedup
    the two cookie blocks inside `validateBrowserSession` and the `logout`/`endImpersonation` clears).
    `signupAction`'s ~50-line inline Stripe-customer + multi-tax-id-retry block collapses to
    `createCustomer(...)` + the canonical `updateTaxIdForCustomer(...)` helper (the retry logic already
    existed in `billing/stripe.ts` — reused instead of re-implemented). `impersonateUser` deliberately
    keeps its explicit `createSession` (it must *not* bump the impersonated user's `lastActive`).
    `tsc` + lint clean.

- **H4 + H2 — error contract + seat-assignment race fixed via a shared `core` orchestrator — RESOLVED.**
  The original H4 fix idea (a `callApi()` helper) was rejected: server actions were calling the
  internal `/api/v0` HTTP endpoint, so the action→API hop existed only to reach logic the action
  could call directly. Instead the orchestration was extracted into `seats/core.ts`
  (`assignSeatsToCourse` / `unassignSeat`), called **directly** by both the Hono handler and the
  server actions — no internal HTTP round-trip. `lib/helpers/fetch.ts` (the `serverSideFetch` /
  `callApi` round-trip helper) is deleted.
  - **H4 (error contract):** `core` throws `DomainError` subclasses (`SeatAssignmentError` /
    `SeatUnassignmentError`) carrying a `reason` discriminant. The action layer surfaces `.message`
    automatically (`handleServerError` keys on `DomainError`, the surface-agnostic base in
    `lib/errors.ts` that `ActionError` now extends); the Hono handler maps `reason → status`
    (`course_not_found → 404`, etc.). Real messages now reach users; `core` imports neither the
    action layer nor `c.json`.
  - **H2 (race):** assignment is atomic — `claimSeatById` does
    `updateMany({ where: { id, learnerId: null, assignedAt: null } })` and the DB arbitrates
    availability. The seat is claimed **before** the external Kajabi grant; a failed grant releases
    the seat. Applied to the batch path and to single-seat `assignSeatToLearnerAction`.
  - `tsc` clean.

---

## 6. Corrections to the audit (rejected findings)

- **"B4 — org discount has zero billing effect"** — **rejected (headline was wrong).** The discount
  *does* reach invoices: `constructInvoice` → `applyCouponToInvoice` → `findApplicableCoupon` matched
  a coupon by `percent_off` at invoice time and attached it via `invoiceData.discounts`. So
  `createCouponForPercentage` was load-bearing (it pre-created the coupon that got matched), not inert.
  The genuine defects underneath (limit-10 silent drop, volume coupons relying on luck, fragile
  name-substring/percent matching) were real and are now fixed — see §5.
- **"`assignSeatAction` consumes `response.json()` twice"** — **rejected.** In
  `seats/actions.ts:52-60`, line 53 is inside `if (!response.ok)` and throws; line 60 is the success
  path. They are mutually exclusive, so the body is read exactly once per path. The real issue in
  that function is **H4** (wrong key `error` vs `message`), not double consumption.

---

## 7. Suggested sequencing

1. **B1** — 2FA enforcement for opted-in users. (B3 done in code; just run `prisma db push` to swap
   the index. B4 resolved.)
2. **H1 (reconcile/idempotency) + H3 + H5** — external-service durability.
3. ~~**S1** — `DataTable` / `ConfirmActionDialog` / `useActionForm` / `BulkUploadForm`~~ — **DONE**
   (biggest line-count win, landed; tsc-clean).
4. **S2** — spec generation, CORS, `app.onError`.
5. ~~**S4 / S5**~~ — ~~`noImplicitAny: true`~~ (done), ~~rate-limit hardening~~ (done). (~~S6~~ done — seats core now returns
   the created learner rows, dropping the re-fetch-by-email round-trip. S3, H2, H4 resolved.)

---

## Open questions blocking final scoring

1. **B1:** is 2FA enforcement-for-opted-in-users desired, or intentionally best-effort?
2. **H1:** is `grantStripeOffer` idempotent per `(email, offer)`?
3. **H1:** is there any Kajabi↔DB reconciliation today, or is the seat row the only grant record?
