# features/

Feature-first verticals. One folder per domain concept; changing a feature touches
one place instead of scattered `actions/`, `api/`, `lib/crud/`, `validations/` dirs.

## What lives in a feature

Files are **emergent** — create only what has content.

| File | Holds |
|---|---|
| `db.ts` | Prisma access for the owned entity (was `lib/crud/<x>.ts`) |
| `actions.ts` | next-safe-action mutations — dashboard + admin merged (`"use server"`) |
| `api.ts` *(or `api/`)* | Hono handler + helpers + router for the public v0 surface |
| `core.ts` | surface-agnostic business operations & rules (no `revalidatePath`/`cookies()`/`c.json`) |
| `stripe.ts` / `kajabi.ts` | this feature's calls to that provider (using the `lib/` client) |
| `schema.ts` | zod validation (was `validations/<x>/*`) |
| `components/` | dialogs, tables, forms |
| `types.ts` | shared feature types, if any |

**No `index.ts` barrel.** Import the file you need directly (`@/features/seats/core`).

## Rules

- The real constraint is **no import cycles**, not a blanket "`lib` must never import a
  feature." `features → lib/components/hooks` is the norm, but a `lib → features` edge is
  fine when the target is a graph **leaf** — e.g. infra (`lib/auth/*`, `api/middleware/*`)
  imports `@/features/organizations/db` and `@/features/auth/db`. Those `db.ts` modules
  import only Prisma, so they can't form a cycle. A feature owning its data is the goal;
  the leaf rule is what makes that safe.
- Each Prisma model has **one owning feature** for its `db.ts`; other features (and leaf-safe
  infra) import across the boundary. (User/Session are the exception — owned by `lib/auth/`,
  still living in `lib/crud/{users,sessions}.ts`.)
