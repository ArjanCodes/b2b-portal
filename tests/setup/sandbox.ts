import { createHash } from "node:crypto";
import { statSync } from "node:fs";
import path from "node:path";

/**
 * Single source of truth for the end-to-end sandbox.
 *
 * Both the Playwright process and the web-server wrapper (a separate process,
 * see `tests/setup/server.ts`) import this module, so the MongoDB port and the
 * database name are fixed rather than random. That keeps the connection string
 * derivable on both sides without passing state between processes.
 */

const repoRoot = path.resolve(__dirname, "../..");

const BLOCK_SIZE = 20;
const BLOCK_COUNT = 700;
/** Eggflame takes 20000 to 33980, so a worktree of each never shares a block. */
const FIRST_BLOCK = 34_000;

export const portBlockFor = (root: string): number =>
  FIRST_BLOCK +
  (createHash("sha1").update(root).digest().readUInt32BE(0) % BLOCK_COUNT) *
    BLOCK_SIZE;

/**
 * Linked git worktrees (`.git` is a file) get their own block of ports, derived
 * from the repo path, so parallel worktrees never clash. The main checkout keeps
 * the fixed defaults.
 */
export const PORT_BLOCK: number | undefined = statSync(
  path.join(repoRoot, ".git"),
  { throwIfNoEntry: false },
)?.isFile()
  ? portBlockFor(repoRoot)
  : undefined;

/**
 * The environment variables win over the defaults. Both the Playwright process
 * and the web-server wrapper inherit them, so the derived URLs stay consistent.
 */
const portFromEnv = (name: string, fallback: number): number => {
  const raw = process.env[name];
  return raw ? Number.parseInt(raw, 10) : fallback;
};

/** Port for the in-memory MongoDB replica set. Deliberately not 27017 so a locally running mongod is never touched. */
export const MONGO_PORT = portFromEnv("E2E_MONGO_PORT", PORT_BLOCK ?? 27021);

export const MONGO_REPLICA_SET = "rs0";

export const MONGO_DB_NAME = "b2b_portal_e2e";

/** Non-privileged port for the app under test, away from `pnpm dev` on 3000. */
export const APP_PORT = portFromEnv(
  "E2E_APP_PORT",
  PORT_BLOCK === undefined ? 3100 : PORT_BLOCK + 1,
);

export const BASE_URL = `http://127.0.0.1:${APP_PORT}`;

/**
 * Fixed port for the fake Stripe/Kajabi/Scaleway server (`tests/fakes`). The
 * fake runs inside the Playwright test process (see `tests/helpers/fixtures.ts`)
 * so specs can seed state and arm faults programmatically, while the app under
 * test reaches it over HTTP via the base URL overrides below.
 */
export const FAKE_PORT = portFromEnv(
  "E2E_FAKE_PORT",
  PORT_BLOCK === undefined ? 3102 : PORT_BLOCK + 2,
);

export const FAKE_SERVICES_URL = `http://127.0.0.1:${FAKE_PORT}`;

/**
 * Prisma's MongoDB connector needs a replica set (it uses transactions), so the
 * sandbox runs a single-node one and the URL names it explicitly.
 */
export const DATABASE_URL = `mongodb://127.0.0.1:${MONGO_PORT}/${MONGO_DB_NAME}?replicaSet=${MONGO_REPLICA_SET}`;

/**
 * Dummy values for every variable `src/env.ts` requires. Nothing here reaches a
 * real service: the sandbox is offline by design, and every code path that
 * would call Stripe, Kajabi or Scaleway is redirected at the fake server by the
 * three base URL overrides below.
 */
export const sandboxEnv: Record<string, string> = {
  APP_ENV: "development",
  PORT: String(APP_PORT),
  DATABASE_URL,
  SCALEWAY_ACCESS_KEY: "SCWXXXXXXXXXXXXXXXXX",
  SCALEWAY_SECRET_KEY: "00000000-0000-4000-8000-000000000000",
  SCALEWAY_PROJECT_ID: "00000000-0000-4000-8000-000000000001",
  SCALEWAY_ORGANIZATION_ID: "00000000-0000-4000-8000-000000000002",
  // The Scaleway SDK appends the full `/transactional-email/v1alpha1/...` path
  // to this origin, so it carries no prefix of its own.
  SCALEWAY_API_BASE_URL: FAKE_SERVICES_URL,
  STRIPE_SECRET_KEY: "sk_test_sandbox",
  STRIPE_WEBHOOK_SECRET: "whsec_testsecret",
  STRIPE_ACCOUNT_ID: "acct_sandbox",
  STRIPE_API_BASE_URL: FAKE_SERVICES_URL,
  KAJABI_API_BASE_URL: `${FAKE_SERVICES_URL}/kajabi/v1`,
  KAJABI_CLIENT_ID: "kajabi-sandbox-client-id",
  KAJABI_CLIENT_SECRET: "kajabi-sandbox-client-secret",
  KAJABI_SITE_ID: "kajabi-sandbox-site-id",
  TEAMS_WEBHOOK_URL: `${FAKE_SERVICES_URL}/teams/webhook`,
};
