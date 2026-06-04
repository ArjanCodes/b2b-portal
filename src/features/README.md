# features/

Feature-first verticals. One folder per domain concept; changing a feature touches
one place instead of scattered `actions/`, `api/`, `lib/crud/`, `validations/` dirs.

## What lives in a feature

Files are **emergent** — create only what has content.

| File                      | Holds                                                                                          |
| ------------------------- | ---------------------------------------------------------------------------------------------- |
| `db.ts`                   | Prisma access for the owned entity (was `lib/crud/<x>.ts`)                                     |
| `actions.ts`              | next-safe-action mutations — dashboard + admin merged (`"use server"`)                         |
| `api.ts` _(or `api/`)_    | Hono handler + helpers + router for the public v0 surface                                      |
| `core.ts`                 | surface-agnostic business operations & rules (no `revalidatePath`/`cookies()`/`c.json`)        |
| `stripe.ts` / `kajabi.ts` | this feature's calls to that provider (using the `lib/` client)                                |
| `schema.ts`               | zod validation (was `validations/<x>/*`)                                                       |
| `components/`             | dialogs, tables, forms (multi-file UI units may be grouped in a subfolder with a local barrel) |
| `types.ts`                | shared feature types, if any                                                                   |

**No feature-root `index.ts` barrel.** Import the file you need directly
(`@/features/seats/core`). The one exception: a multi-file component cluster under
`components/` (e.g. a table + its `columns.tsx` + row actions) may live in its own
subfolder with a one-line `index.ts` barrel re-exporting the cluster's public component,
so consumers import the folder (`@/features/learners/components/learners-table`) while the
real components keep descriptive filenames. Keep the cluster's internal files standalone
(don't name the entry `index.tsx`).

## Rules

- The real constraint is **no import cycles**, not a blanket "`lib` must never import a
  feature." `features → lib/components/hooks` is the norm, but a `lib → features` edge is
  fine when the target is a graph **leaf** — e.g. infra (`lib/auth/*`, `api/middleware/*`)
  imports `@/features/organizations/db` and `@/features/auth/db`. Those `db.ts` modules
  import only Prisma, so they can't form a cycle. A feature owning its data is the goal;
  the leaf rule is what makes that safe.
- Each Prisma model has **one owning feature** for its `db.ts`; other features (and leaf-safe
  infra) import across the boundary. (User/Session are owned by the `auth` feature —
  their Prisma access lives in `features/auth/db.ts`.)
