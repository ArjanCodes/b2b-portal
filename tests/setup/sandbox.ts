/**
 * Single source of truth for the end-to-end sandbox.
 *
 * Both the Playwright process and the web-server wrapper (a separate process,
 * see `tests/setup/server.ts`) import this module, so the MongoDB port and the
 * database name are fixed rather than random. That keeps the connection string
 * derivable on both sides without passing state between processes.
 */

/** Port for the in-memory MongoDB replica set. Deliberately not 27017 so a locally running mongod is never touched. */
export const MONGO_PORT = 27021;

export const MONGO_REPLICA_SET = "rs0";

export const MONGO_DB_NAME = "b2b_portal_e2e";

/** Non-privileged port for the app under test, away from `pnpm dev` on 3000. */
export const APP_PORT = 3100;

export const BASE_URL = `http://127.0.0.1:${APP_PORT}`;

/**
 * Prisma's MongoDB connector needs a replica set (it uses transactions), so the
 * sandbox runs a single-node one and the URL names it explicitly.
 */
export const DATABASE_URL = `mongodb://127.0.0.1:${MONGO_PORT}/${MONGO_DB_NAME}?replicaSet=${MONGO_REPLICA_SET}`;

/**
 * Dummy values for every variable `src/env.ts` requires. Nothing here reaches a
 * real service: the sandbox is offline by design, and any code path that would
 * call Stripe, Scaleway or Kajabi is out of scope for the tests that use it.
 */
export const sandboxEnv: Record<string, string> = {
  APP_ENV: "development",
  PORT: String(APP_PORT),
  DATABASE_URL,
  SCALEWAY_ACCESS_KEY: "SCWXXXXXXXXXXXXXXXXX",
  SCALEWAY_SECRET_KEY: "00000000-0000-4000-8000-000000000000",
  SCALEWAY_PROJECT_ID: "00000000-0000-4000-8000-000000000001",
  SCALEWAY_ORGANIZATION_ID: "00000000-0000-4000-8000-000000000002",
  STRIPE_SECRET_KEY: "sk_test_sandbox",
  STRIPE_WEBHOOK_SECRET: "whsec_testsecret",
  NEXT_PUBLIC_STRIPE_ACCOUNT_ID: "acct_sandbox",
  KAJABI_CLIENT_ID: "kajabi-sandbox-client-id",
  KAJABI_CLIENT_SECRET: "kajabi-sandbox-client-secret",
  KAJABI_SITE_ID: "kajabi-sandbox-site-id",
};
