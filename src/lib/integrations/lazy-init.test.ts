import { afterEach, beforeEach, expect, test, vi } from "vitest";

const secrets = [
  "STRIPE_SECRET_KEY",
  "STRIPE_ACCOUNT_ID",
  "KAJABI_CLIENT_ID",
  "KAJABI_CLIENT_SECRET",
  "KAJABI_SITE_ID",
  "SCALEWAY_ACCESS_KEY",
  "SCALEWAY_SECRET_KEY",
  "SCALEWAY_PROJECT_ID",
  "SCALEWAY_ORGANIZATION_ID",
  "TEAMS_WEBHOOK_URL",
];

beforeEach(() => {
  vi.resetModules();
  for (const key of secrets) {
    vi.stubEnv(key, undefined);
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
});

test.each(["./stripe", "./kajabi", "./scaleway", "./teams"])(
  "%s can be imported without runtime secrets, as during next build",
  async (path) => {
    await expect(import(path)).resolves.toBeDefined();
  },
);
