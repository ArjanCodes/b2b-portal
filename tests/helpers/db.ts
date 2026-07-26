/**
 * The test-side database handle.
 *
 * Every helper and spec writes through this one client instead of importing
 * `@/lib/db`, which would drag `src/config` (and with it the app's env parsing)
 * into the Playwright process. The connection string comes from the sandbox
 * module, so the client always points at the in-memory replica set booted by
 * `tests/setup/server.ts`.
 *
 * The database is a fresh instance per run but is shared by every spec in that
 * run, and `fullyParallel` is on. Nothing here truncates collections: helpers
 * generate unique identifiers instead, so specs never collide.
 */

import { PrismaClient } from "@prisma/client";
import { DATABASE_URL } from "../setup/sandbox";

/** Shared Prisma client for tests. Use it for assertions the helpers do not cover. */
export const prisma = new PrismaClient({ datasourceUrl: DATABASE_URL });

/**
 * Closes the shared connection. Optional: Playwright tears its workers down at
 * the end of a run either way. Call it from an `afterAll` if a spec wants to
 * leave no open handles behind.
 */
export const disconnectTestDb = () => prisma.$disconnect();
