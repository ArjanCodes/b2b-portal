# features/

Feature-first verticals. One folder per domain concept; changing a feature touches
one place instead of scattered `actions/`, `api/`, `lib/crud/`, `validations/` dirs.

## What lives in a feature

Files are **emergent** — create only what has content.

| File          | Holds                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `db.ts`       | Prisma access for the owned entity (was `lib/crud/<x>.ts`)                                       |
| `actions.ts`  | next-safe-action mutations — dashboard + admin merged (`"use server"`)                           |
| `actions/`    | the same, split into one file per topic (organizations: `admin.ts`, `members.ts`, `api-keys.ts`) |
| `api.ts`      | Hono handler + helpers + router for the public v0 surface                                        |
| `core.ts`     | surface-agnostic business operations & rules                                                     |
| `load.ts`     | a page's server-side loader that joins this feature's reads with other features' into rows       |
| `stripe.ts`   | this feature's Stripe calls (using the `lib/` client)                                            |
| `schema.ts`   | zod validation (was `validations/<x>/*`)                                                         |
| `components/` | dialogs, tables, forms (multi-file UI units may be grouped in a subfolder with a local barrel)   |

Kajabi has no per-feature file: seats are the only feature that calls it,
from `seats/offer-fulfillment.ts`. A feature may hold other files named for
what they do (`seats/term.ts`, `orders/pricing.ts`).

A multi-file component cluster under `components/` (e.g. a table + its `columns.tsx` + row
actions) may live in its own subfolder with a one-line `index.ts` barrel re-exporting the
cluster's public component, so consumers import the folder
(`@/features/learners/components/learners-table`) while the real components keep descriptive
filenames. Keep the cluster's internal files standalone (don't name the entry `index.tsx`).

## Why `lib` may import a feature leaf

`features → lib/components/hooks` is the norm, and a `lib → features` edge is fine when the
target is a graph leaf (e.g. `lib/auth/*` importing `@/features/organizations/db` and
`@/features/auth/db`). Feature ownership, raw client boundaries, surface-agnostic `core.ts`,
barrel rules, and cycle checks are enforced by Biome plugins (`lint/`) and
`src/architecture.test.ts`.
