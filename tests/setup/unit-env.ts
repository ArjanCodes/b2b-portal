import { randomBytes } from "node:crypto";
import { afterAll, beforeEach, inject } from "vitest";
import { fake } from "../helpers/unit-fake";

const databaseUrl = (name: string) => {
  const url = new URL(inject("mongoUri"));
  url.pathname = `/${name}`;
  return url.toString();
};

await fake.start();

Object.assign(process.env, {
  DATABASE_URL: databaseUrl(`unit_${randomBytes(6).toString("hex")}`),
  STRIPE_SECRET_KEY: "sk_test_fake",
  STRIPE_API_BASE_URL: fake.stripeUrl,
  STRIPE_ACCOUNT_ID: "acct_test",
  KAJABI_API_BASE_URL: fake.kajabiUrl,
  KAJABI_CLIENT_ID: "fake-client-id",
  KAJABI_CLIENT_SECRET: "fake-client-secret",
  KAJABI_SITE_ID: "site_1",
  SCALEWAY_API_BASE_URL: fake.scalewayUrl,
  SCALEWAY_ACCESS_KEY: "SCWXXXXXXXXXXXXXXXXX",
  SCALEWAY_SECRET_KEY: "00000000-0000-4000-8000-000000000000",
  SCALEWAY_PROJECT_ID: "00000000-0000-4000-8000-000000000001",
  SCALEWAY_ORGANIZATION_ID: "00000000-0000-4000-8000-000000000002",
});

beforeEach(() => {
  fake.reset();
});

afterAll(async () => {
  await fake.stop();
});
