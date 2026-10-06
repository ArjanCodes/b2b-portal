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
 * run, and nothing here truncates collections between specs. Helpers generate
 * unique identifiers instead, so a spec never sees another one's rows even
 * though the suite runs serially through them all.
 */

import { PrismaClient } from "@prisma/client";
import { DATABASE_URL } from "../setup/sandbox";

/**
 * Shared Prisma client for tests. Use it for assertions the helpers do not cover.
 *
 * `TEST_DATABASE_URL` points the same helpers at another database: the
 * long-lived sandbox (`tests/sandbox`) sets it before it seeds a scenario.
 */
export const prisma = new PrismaClient({
  datasourceUrl: process.env.TEST_DATABASE_URL ?? DATABASE_URL,
});

/**
 * Closes the shared connection. Optional: Playwright tears its workers down at
 * the end of a run either way. Call it from an `afterAll` if a spec wants to
 * leave no open handles behind.
 */
export const disconnectTestDb = () => prisma.$disconnect();
