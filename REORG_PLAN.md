# Feature-Driven Reorganization Plan

A pure **structural** migration from layer-first folders (`actions/`, `api/`, `lib/crud/`,
`validations/`) to feature-first folders (`features/<domain>/`). This document covers folder
organization only.

## Goal & non-goals

**Goal:** one folder per domain concept, so changing a feature touches one place instead of
8 directories.

**Non-goals (explicitly out of scope here):**
- No logic deduplication, no merging of duplicated functions.
- No behavior changes. Every move is `git mv` + import rewiring only.
- No type fixes, no transaction additions, no component extraction.
- No fixing the server-action-calls-its-own-HTTP-API pattern (relocate as-is).

Keeping it move-only makes every step reviewable as a no-op diff and trivially reversible.

---

## Target structure

```
src/
  app/                       # Next routing ONLY (unchanged) — pages import from features
  api/                       # Hono root app + middleware + reference/spec; mounts feature routers
  features/                  # <-- the ONLY new top-level folder
    auth/                    # login/signup/reset/verify/2fa flows
    account/                 # profile, change email/password, 2fa settings
    organizations/           # org profile/settings, api keys, members & invitations
    courses/                 # catalog + content
    learners/
    seats/                   # entitlements + Kajabi grant/revoke
    orders/                  # checkout: tax, promo, pay (Stripe-only)
    billing/                 # Stripe customer, invoices, history, tax ids
    onboarding/              # product tours

  # --- conventional top-level infra, KEPT IN PLACE (shadcn/Next aliases pin these) ---
  components/
    ui/                      # shadcn primitives — pinned by components.json, untouched
    providers/               # app-global providers (theme, etc.)
  lib/
    auth/                    # session/cookie/adapter primitives + identity (User/Session) db
    integrations/            # stripe client init, low-level kajabi client (or keep stripe/, kajabi.ts)
    db.ts  logger.ts  config.ts  fetch.ts  utils.ts  safe-action.ts
  hooks/                     # pinned by components.json
  emails/                    # email render infra + templates
```

**No `shared/` folder.** `components.json` pins `components` → `@/components`, `ui` →
`@/components/ui`, `lib` → `@/lib`, `utils` → `@/lib/utils`, `hooks` → `@/hooks`. Wrapping those
in `shared/` fights the shadcn CLI and forces a 135-file import rewrite for no gain. Cross-cutting
infra **stays in its conventional homes**; `features/` is the only structural addition.

`app/`, `api/`, `components/`, `lib/`, `hooks/`, `emails/` keep their current shape. Only
feature-owned code (actions, validations, crud, feature components, v0 handlers) moves into
`features/`. The dependency direction is `features → lib/components/hooks`, never the reverse.

---

## What lives in a feature

Concrete, technology-honest filenames. **Files are emergent — create only what has content.**

| File | Holds |
|---|---|
| `db.ts` | Prisma access for the owned entity (was `lib/crud/<x>.ts`) |
| `actions.ts` | next-safe-action mutations — dashboard + admin merged (`"use server"`) |
| `api.ts` *(or `api/`)* | Hono handler + helpers + router for the public v0 surface |
| `core.ts` | **surface-agnostic** business operations & rules shared across actions/api/scripts. Only when there's real orchestration or a rule. No `revalidatePath`/`cookies()`/`c.json`. |
| `stripe.ts` / `kajabi.ts` | this feature's calls to that provider (using the `lib/` client) |
| `schema.ts` | zod validation (was `validations/<x>/*`) |
| `components/` | dialogs, tables, forms (was scattered in `app/` and `components/`) |
| `types.ts` | shared feature types, if any |

**No `index.ts` barrel.** Import the file you need directly (`@/features/seats/core`). Enforce
cross-feature boundaries with lint if desired, not a hand-maintained re-export file.

---

## Feature → current files (move map)

> `git mv` each file to preserve history. Merge multiple sources into the target file noted.

### seats  *(pilot — most scattered)*  ✅ DONE (logic slice; components/email deferred)
- `lib/crud/seats.ts` → `features/seats/db.ts`
- `actions/seat/index.ts` + `actions/admin/seats.ts` → `features/seats/actions.ts`
- `validations/seat/index.ts` + `validations/admin/seats.ts` → `features/seats/schema.ts`
- `api/handlers/v0/seats.ts` + `api/helpers/v0/seats.ts` + `api/routers/v0/seats.ts` → `features/seats/api.ts`
- `assignSeats` + grace-period check (from `api/helpers/v0/seats.ts`) → `features/seats/core.ts`
- `grantStripeOffer`/`revokeStripeOffer` (from `lib/kajabi.ts`) → `features/seats/kajabi.ts`
- `app/dashboard/(home)/learners/[id]/{assign,unassign,seats-table,seats-management}.tsx` + `app/dashboard/(home)/courses/[courseId]/seats/*` → `features/seats/components/`
- `emails/seats-available.tsx` → `features/seats/components/` (or keep in `shared/emails`)
- `scripts/seats.ts` → stays in `src/scripts/`, imports updated

### learners  ✅ DONE (logic slice; components deferred)
- [x] `lib/crud/learners.ts` → `features/learners/db.ts`
- [x] `actions/learner/index.ts` + `actions/admin/learners.ts` → `features/learners/actions.ts` *(admin `createLearnerAction`/`deleteLearnerAction` renamed → `adminCreateLearnerAction`/`adminDeleteLearnerAction` to avoid collision with dashboard variants; 2 importers updated)*
- [x] `validations/learner/index.ts` + `validations/admin/learners.ts` → `features/learners/schema.ts` *(no name collisions)*
- [x] `api/handlers/v0/learners.ts` + `api/helpers/v0/learners.ts` + `api/routers/v0/learners.ts` → `features/learners/api.ts` *(handlers de-exported, helpers inlined as locals, `learnersRouter` co-located)*
- [x] `lib/helpers/learner-creation.ts` → `features/learners/core.ts` *(moved as-is, HTTP self-call intact)*
- [ ] `app/dashboard/(home)/learners/*` (table, columns, create) → `features/learners/components/` *(deferred)*

### courses  ✅ DONE (logic slice; components/content deferred)
- [x] `lib/crud/courses.ts` → `features/courses/db.ts`
- [x] `actions/admin/courses.ts` → `features/courses/actions.ts`
- [x] `validations/admin/courses.ts` → `features/courses/schema.ts`
- [x] `api/handlers/v0/courses.ts` + `api/routers/v0/courses.ts` → `features/courses/api.ts` *(handlers de-exported, `courseRouter` co-located; routes `/:id/seats` → `@/features/seats/api`)*
- [ ] `content/courses/*` → `features/courses/content/` *(deferred)*
- [ ] `app/admin/courses/*`, course-catalog parts of `app/dashboard/(home)/courses/*` → `features/courses/components/` *(deferred)*

### organizations  *(includes members & invitations)*  ✅ DONE (logic slice; components deferred)
- [x] `lib/crud/organizations.ts` + `lib/crud/invitations.ts` → `features/organizations/db.ts` *(both are pure Prisma-only leaf modules; relative `../db` → `@/lib/db`. **Dependency-direction decision:** moving these into the feature means `lib/auth/session.ts`, `lib/auth/api-key.ts`, and `api/middleware/v0/auth.ts` now import `@/features/organizations/db`. This crosses the `lib → features` line the plan warned about, but is safe: `db.ts` imports only the Prisma client, so it's a graph leaf and cannot form a cycle. The real constraint is "no import cycles," not "no lib→feature edge ever." All 20+ external importers rewired.)*
- [x] `actions/organization/{api-key,members,update}.ts` + `actions/admin/{organizations,users,send-password-reset}.ts` → `features/organizations/actions.ts` *(6 files merged, 14 actions; admin `updateOrganizationAction` → `adminUpdateOrganizationAction` to avoid collision with the dashboard variant; admin importer `app/admin/organizations/[organizationId]/details/form.tsx` updated)*
- [x] `validations/organization/{members,update}.ts` + `validations/admin/{organizations,users,send-password-reset}.ts` → `features/organizations/schema.ts` *(admin `updateOrganizationSchema` → `adminUpdateOrganizationSchema`; same importer updated)*
- [x] `lib/helpers/organization-update.ts` → `features/organizations/core.ts` *(uses `@/lib/*` absolute imports — no rewrites needed)*
- [x] `lib/stripe/coupon.ts` → `features/organizations/stripe.ts` *(per the orders-section correction: `createCouponForPercentage` is used only by the admin org action; `../logger` → `@/lib/logger`. `lib/stripe/` dir now empty & removed)*
- [ ] `app/admin/organizations/*`, `app/dashboard/(settings)/organization/members/*` → `features/organizations/components/` *(deferred)*

### billing  ✅ DONE (logic slice; components deferred)
- [x] `actions/organization/billing.ts` → `features/billing/actions.ts`
- [x] `validations/organization/billing.ts` → `features/billing/schema.ts`
- [x] `api/handlers/stripe/{customer,invoice}.ts` + `api/helpers/stripe/invoice.ts` → `features/billing/api.ts` *(6 webhook handlers exported; `fulfillSeats`/`sendSeatsAvailableEmail` inlined as locals; `app/api/stripe/route.ts` updated to import all 6 from `@/features/billing/api`)*
- [x] `lib/helpers/invoice-creation.ts` → `features/billing/core.ts` *(moved as-is; `features/orders/actions.ts` importer updated)*; whole `lib/stripe/tax.ts` (`updateTaxIdForCustomer`/`removeTaxIdFromCustomer`, both tax-id mgmt) → `features/billing/stripe.ts` *(relative `../` imports rewritten to `@/lib/*`)*
- [ ] `app/dashboard/(settings)/organization/{billing,billing-history}/*` → `features/billing/components/` *(deferred)*

### orders ✅ DONE (logic slice; components deferred)
- [x] `actions/order/{create,tax,validate-promo-code}.ts` → `features/orders/actions.ts` (3 files merged; inline `calculateTaxSchema`/`validatePromoCodeSchema` kept inline as they were never in `validations/`; `calculateTaxAction` is pre-existing dead code — zero importers before & after)
- [x] `validations/order/index.ts` → `features/orders/schema.ts` (just `createOrderActionSchema`)
- [ ] ~~`lib/stripe/{coupon,tax}.ts` → `features/orders/stripe.ts`~~ **CORRECTION: not order-side.** `coupon.ts` (`createCouponForPercentage`) is used only by `actions/admin/organizations.ts` → belongs to **organizations**; `tax.ts` (`updateTaxIdForCustomer`/`removeTaxIdFromCustomer`) is tax-ID mgmt used only by `actions/organization/billing.ts` → belongs to **billing**. Left in `lib/stripe/` for those verticals. Moving here would create organizations→orders / billing→orders back-deps.
- [ ] ~~pricing/tax computation → `features/orders/core.ts`~~ no separate core: order-side tax math is inline in `actions.ts`; invoice construction (`lib/helpers/invoice-creation.ts`) + stripe invoice handlers are **billing** per billing section, not orders.
- [ ] DEFERRED: `app/dashboard/(home)/courses/[courseId]/order/*` → `features/orders/components/`

### auth  ✅ DONE (logic slice; components deferred)
- [x] `actions/auth/{login,logout,signup,accept-invitation,change-password,reset-password,verify-email,verify-totp}.ts` → `features/auth/actions.ts` *(8 files merged; 10 actions exported — verify-email contributes both `verifyEmailAction` and `resendEmailVerificationAction`; no name collisions)*
- [x] `actions/admin/impersonation.ts` → `features/auth/actions.ts` *(decision: impersonation is fundamentally a session-creation/logout flow — `createSession`/`createSessionCookie`/`invalidateSession`/redirect to `/auth/login` — so it lives with the auth flows rather than getting its own admin feature. Adds `impersonateUser` + `endImpersonation`. `validations/admin/impersonation.ts` → `features/auth/schema.ts`.)*
- [x] `validations/auth/*` → `features/auth/schema.ts` *(7 files merged; all schemas distinct, only `import { z }` needed)*
- [x] `lib/crud/{email-verification-codes,password-reset-tokens}.ts` → `features/auth/db.ts` *(both Prisma leaves; `../db` → `@/lib/db`)*
- [x] **no `core.ts`** — signup/session-creation orchestration is inline in the actions; consistent with account/onboarding, no standalone orchestration file existed to move and we don't extract logic during a structural migration.
- [ ] DEFERRED: `app/auth/*` forms → `features/auth/components/`
- *(session validation, adapter, cookie primitives stay in `lib/auth` — see below. Accepted leaf `lib → features` edges: `lib/auth/email-verification.ts` and `lib/auth/password-reset.ts` now import `@/features/auth/db` — safe, `db.ts` is a Prisma-only graph leaf, same rationale as `organizations/db.ts`.)*

### account  ✅ DONE (logic slice; components deferred)
- [x] `actions/user/{change-email,change-password,two-factor-auth,update}.ts` → `features/account/actions.ts` *(4 files merged; 6 actions exported; no name collisions)*
- [x] `validations/user/*` → `features/account/schema.ts` *(4 files merged; change-email's internal `baseEmailSchema`/`passwordSchema`/`codeSchema` kept as locals)*
- [ ] `app/dashboard/(settings)/profile/*` → `features/account/components/` *(deferred; 6 profile importers rewired to `@/features/account/{actions,schema}`)*

### onboarding  ✅ DONE (logic slice; components deferred)
- [x] `actions/onboarding/{index,update-settings}.ts` → `features/onboarding/actions.ts`
- [x] `validations/onboarding/*` → `features/onboarding/schema.ts`
- [ ] `components/onborda/*` → `features/onboarding/components/` *(deferred — incl. generic-tour-lib vs onboarding-domain boundary call for `Onborda`/`OnbordaContext`/`types` vs `card`/`steps`)*
- [x] *(no `core.ts` / no `db.ts` — tour state is a field flip on `User`, owned by `lib/auth/`; actions call `updateUserById` from `@/lib/crud/users`)*

---

## Entity-ownership rule

Each Prisma model has **one owning feature** for its `db.ts`; other features import across the
boundary (e.g. `seats/core.ts` imports `@/features/learners/db`).

| Model | Owner |
|---|---|
| Organization, Invitation | `features/organizations/db.ts` |
| Course | `features/courses/db.ts` |
| Learner | `features/learners/db.ts` |
| Seat | `features/seats/db.ts` |
| EmailVerificationCode, PasswordResetToken | `features/auth/db.ts` |
| **User, Session** | **`lib/auth/`** (see below) |

**User/Session are the one genuinely cross-cutting case.** Every feature's middleware calls
`validateBrowserSession`, which reads User + Session + Organization. That plumbing belongs in the
infra layer (`lib/auth/`), which features import from — not in a feature, which would force
`lib → features` (the wrong direction). So:

- `lib/auth/` owns session validation, the cookie/adapter primitives (`lib/auth/*`,
  `lib/middleware/*`), and the **User/Session data access** they require. *(Stays in place — no move.)*
- `features/auth/` owns the user-facing **flows** (login/signup/reset actions, components) and
  imports `lib/auth` primitives.

Infra that **stays put** (no move — only imports may be touched as features migrate):
- `components/ui/*`, `components/providers/*`
- `lib/auth/*`, `lib/middleware/*`, `lib/{db,logger,config,fetch,utils,safe-action}.ts`
- `lib/kajabi.ts` (low-level client) and `lib/stripe/` client init — optionally regrouped under
  `lib/integrations/`, but not required
- `hooks/*`, `emails/*` infra

---

## Migration phases

### Phase 0 — scaffolding (no moves)
- [x] Create `src/features/`. *(seeded with `README.md` documenting the per-feature convention)*
- [x] Add the `@/features/*` path alias to `tsconfig.json`. *(already covered by the existing
      `@/*` → `./src/*` wildcard under `moduleResolution: "bundler"` — no change needed.)*
- [ ] (Optional) add the eslint `no-restricted-imports` boundary rule, disabled until Phase 2.
      *(deferred to Phase 2)*

> No "shared-first" phase. Infra (`components/ui`, `lib/*`, `hooks/`, `emails/`) **stays in place**,
> so there is nothing to move before features. `lib/crud/*` is distributed into features as each
> one's `db.ts` during Phase 1.

### Phase 1 — features, one vertical slice at a time
Recommended order (pilot first, then low → high coupling):

`seats` (pilot) → `courses` → `learners` → `onboarding` → `orders` → `billing` →
`account` → `organizations` → `auth` (most central, last)

Per feature, follow the recipe below. Verify green before starting the next.

### Phase 2 — cleanup
- [ ] Delete all re-export shims.
- [ ] Remove now-empty `actions/`, `lib/crud/`, `validations/`, `api/handlers/`, `api/helpers/`, `components/{admin,dashboard,onborda}`.
- [ ] Enable the eslint boundary rule.
- [ ] Run `pnpm dev:knip` to catch orphaned exports.
- [ ] Update `README.md` / `CLAUDE.md` with the new structure.

---

## Per-feature migration recipe (repeatable)

1. Create `features/<x>/` with the concrete files it needs.
2. `git mv` each source file in; merge admin+dashboard actions → `actions.ts`, validations →
   `schema.ts`, crud → `db.ts`, api layers → `api.ts`, orchestration → `core.ts`.
3. Move any `"use client"` / `"use server"` directives **with** the code (top of file).
4. Rewire imports inside the moved files: feature code → `@/features/*`; infra stays
   `@/components/*`, `@/lib/*`, `@/hooks/*` (unchanged).
5. Leave a thin **re-export shim** at every old path:
   `export * from "@/features/<x>/<file>";`
6. Update `app/` pages and the `api/` root router to import from the feature.
7. Verify: `pnpm tsc --noEmit && pnpm lint && pnpm build`.
8. Once all importers point at the new paths, delete that feature's shims.

---

## Verification & rollback

**Per step:** `pnpm tsc --noEmit`, `next lint`, `next build`. Because moves are behavior-neutral,
a green typecheck + build is strong evidence of correctness.

**Catch leftovers:** `pnpm dev:knip` flags unused shims/exports after each feature.

**Rollback:** each feature is its own PR; shims keep old paths working, so a revert is isolated
to one feature and never leaves the tree half-broken.

---

## Risks & mitigations

| Risk | Mitigation |
|---|---|
| `lib → features` import sneaks in (esp. via User/Session) | Ownership rule above; lint boundary rule in Phase 2 |
| Cross-feature circular imports (auth ↔ organizations) | Keep `core.ts` surface-agnostic; cross-feature via `db.ts` reads only |
| `"use client"`/`"use server"` lost in a move | Step 3 of the recipe; grep for directives post-move |
| Tree-shaking regressions from shims | Shims are temporary — all removed in Phase 3 |
| Path aliases missed by tooling | Update `tsconfig` (and any test/jest config) in Phase 0 |
| Prisma singleton duplicated | Single `shared/db.ts`; everything imports it |
