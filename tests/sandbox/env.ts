import path from "node:path";
import * as e2e from "../setup/sandbox";

const portFromEnv = (name: string, fallback: number): number => {
  const raw = process.env[name];
  return raw ? Number.parseInt(raw, 10) : fallback;
};

const block = e2e.PORT_BLOCK;

export const MONGO_PORT = portFromEnv(
  "SANDBOX_MONGO_PORT",
  block === undefined ? e2e.MONGO_PORT + 1 : block + 10,
);
export const APP_PORT = portFromEnv(
  "SANDBOX_APP_PORT",
  block === undefined ? e2e.APP_PORT + 100 : block + 11,
);
export const FAKE_PORT = portFromEnv(
  "SANDBOX_FAKE_PORT",
  block === undefined ? e2e.FAKE_PORT + 100 : block + 12,
);

export const MONGO_REPLICA_SET = e2e.MONGO_REPLICA_SET;
export const MONGO_DB_NAME = "b2b_portal_sandbox";

export const APP_HOST = "127.0.0.1";
export const BASE_URL = `http://${APP_HOST}:${APP_PORT}`;
export const LOGIN_URL = `${BASE_URL}/auth/login`;
export const FAKE_SERVICES_URL = `http://127.0.0.1:${FAKE_PORT}`;
export const DATABASE_URL = `mongodb://127.0.0.1:${MONGO_PORT}/${MONGO_DB_NAME}?replicaSet=${MONGO_REPLICA_SET}`;

export const sandboxEnv: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(e2e.sandboxEnv).map(([key, value]) => [
      key,
      value.replace(e2e.FAKE_SERVICES_URL, FAKE_SERVICES_URL),
    ]),
  ),
  PORT: String(APP_PORT),
  DATABASE_URL,
};

export const SANDBOX_DIR = path.resolve(".sandbox");
export const DEMO_FILE = path.join(SANDBOX_DIR, "demo.json");
export const PID_FILE = path.join(SANDBOX_DIR, "daemon.pid");
export const LOG_FILE = path.join(SANDBOX_DIR, "sandbox.log");
export const RESET_FILE = path.join(SANDBOX_DIR, "reset.json");

export const DEFAULT_SCENARIO = "default";

export const targetSandboxDatabase = () => {
  process.env.TEST_DATABASE_URL = DATABASE_URL;
};
