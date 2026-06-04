# Handoff: features/README.md compliance work

Repo: `/Users/timevci/Development/b2b-portal` (branch `main`, was clean at start)

## Original task

User asked: read `src/features/README.md` and check whether the codebase abides by
it everywhere; produce a list of files to tackle. Then the user picked items to act on.

`src/features/README.md` defines a feature-first convention. Key rules:

- `db.ts` holds all Prisma access for the owned entity; other features import across the boundary.
- Each Prisma model has **one owning feature** for its `db.ts`.
- `core.ts` must be surface-agnostic (no `revalidatePath`/`cookies()`/`c.json`).
- `components/` (dialogs, tables, forms) live **inside the feature**.
- No `index.ts` barrels.

## The three deviations found (the "list to tackle")

1. **Prisma access outside `db.ts`** — raw `db.<model>` calls in `seats/api.ts`,
   `seats/core.ts`, `learners/api.ts`, some crossing feature boundaries.
2. **README Rules text (lines 31–33) is stale** — claims User/Session live in
   `lib/crud/{users,sessions}.ts`; that dir is gone, they now live in
   `src/features/auth/db.ts`.
3. **`components/` convention unused** — all feature UI is co-located next to
   App Router routes in `src/app/...`, not in `features/<x>/components/`.

## Status

### #1 — DONE and verified (`tsc --noEmit` = exit 0, prettier clean). NOT committed.

Refactored so no `import db` / raw `db.<model>.` remains under `src/features` outside `db.ts`.

- Extended `src/features/seats/db.ts`: added `getSeat(where, options?)`; added optional
  `{ select }` to `getSeatById` and `updateSeatById`.
- Extended `src/features/learners/db.ts`: added `getLearner<T extends Prisma.LearnerFindFirstArgs>(args)`
  (generic args-object form so Prisma infers the selected shape incl. the `seats` relation —
  required because `deleteOneHandler` reads `.seats`), added `upsertLearner(args)`, added
  optional `{ select }` to `getLearnerById`, `createLearner`, `updateLearnerById`.
- Rewrote `seats/api.ts`, `seats/core.ts`, `learners/api.ts` to call those db.ts functions.
  Cross-boundary access routed through owners: `getCourseById` (courses),
  `getLearnerById`/`upsertLearner` (learners).
- One intentional behavior nuance: two seat lookups that used `findUnique` with composite
  non-unique filters are now `findFirst` via `getSeat` (functionally equivalent, more correct).

Note: `npm run lint` / `next lint` is broken in this repo (ESLint 9 vs eslintrc config
mismatch) — unrelated to these changes. Rely on `npx tsc --noEmit`.

### #2 — NOT STARTED. Trivial doc edit.

Fix `src/features/README.md` lines 31–33: point the User/Session exception at
`features/auth/db.ts` instead of `lib/crud/`. User wants this done together with #3.

### #3 — BLOCKED on a user decision (in progress). NO code changed yet.

User initially chose "Move components into features" based on my ~40-file estimate.
**Real scope is 111 non-route `.tsx` files** co-located in `src/app` — the whole app is
built on App Router co-location. I surfaced this; user asked to clarify exactly what falls
in the "curated ~40" vs route-internal rest. I gave a full classification (see last
assistant turn in transcript) and ended by asking the user to choose:

- **(a)** move only ~19 clean standalone forms/dialogs/cards (low risk),
- **(b)** move the full curated ~40 incl. table clusters (more churn), or
- **(c)** reconsider and just document co-location in the README.

**Awaiting the user's (a)/(b)/(c) answer. Do not proceed on #3 until they pick.**

Critical findings that shape #3:

- Tables are 3-file clusters: `table.tsx` + `columns.tsx` (imports a type from `./table`) +
  `index.tsx` (route-section wrapper importing `./table`). Moving a table drags the cluster.
- `order/` is one cluster coupled via `atoms.ts` (`form` → `order-quantity` → `discount-card`, etc.).
- Parallel/intercepting-route pieces (`@changeEmailDialog`, `@twoFactorDialog`, `members/@add`)
  and their `modal.tsx` are routing-entangled — risky to move.
- 17 files named `form.tsx`, 9 `table.tsx`, 9 `index.tsx`, 9 `columns.tsx` → flattening into
  one `components/` per feature requires renames.
- Genuinely clean low-risk movers ≈ 19 standalone files (all of `auth/*/form.tsx`, plus
  profile-info/change-password/onboarding forms, courses card/list/markdown-dialog, admin
  courses & org-details forms, learners update-details-form).
- Ownership ambiguities to resolve if moving: `learners/[id]/seats-table.tsx` (seats vs
  learners?), `api-key/dialog.tsx` (organizations vs auth?), admin `users/table.tsx`
  (auth owns User, but it's an org-membership view), `admin/impersonation/form.tsx`
  (no owning feature). `admin/organizations/data-table.tsx` looks like a generic table
  primitive (candidate for `components/ui`).

## Suggested next steps for a fresh agent

1. Get the user's (a)/(b)/(c) decision on #3, then execute #2 + #3 together.
2. For any moves: rename to avoid collisions, rewrite both sides' imports (convert moved
   files' relative imports to `@/`), and move table/order clusters whole. Verify with
   `npx tsc --noEmit` (NOT lint).
3. Commit only when the user asks. If committing, branch off `main` first.

## Skills that may help next session

- `next-best-practices` — App Router file conventions, RSC/client boundaries, what may/may
  not move out of `src/app` (parallel/intercepting routes).
- `vercel-composition-patterns` — if reshaping component APIs while moving.
- `code-review` / `simplify` — after the moves, to sanity-check the diff.
