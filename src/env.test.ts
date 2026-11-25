import { describe, expect, test } from "vitest";
import { validateEnv } from "./env";

const validEnv = {
  APP_ENV: "production",
  DATABASE_URL: "postgres://localhost/db",
  SCALEWAY_ACCESS_KEY: "key",
  SCALEWAY_SECRET_KEY: "secret",
  SCALEWAY_PROJECT_ID: "project",
  SCALEWAY_ORGANIZATION_ID: "org",
  STRIPE_SECRET_KEY: "sk_test",
  STRIPE_WEBHOOK_SECRET: "whsec",
  STRIPE_ACCOUNT_ID: "acct",
  KAJABI_CLIENT_ID: "id",
  KAJABI_CLIENT_SECRET: "secret",
  KAJABI_SITE_ID: "site",
};

const validate = (overrides: Record<string, string>) => {
  const original = process.env;
  process.env = { ...validEnv, ...overrides } as NodeJS.ProcessEnv;
  try {
    return validateEnv();
  } finally {
    process.env = original;
  }
};

describe("validateEnv", () => {
  test("accepts a production env without overrides", () => {
    expect(validate({}).success).toBe(true);
  });

  describe.each([
    "STRIPE_API_BASE_URL",
    "KAJABI_API_BASE_URL",
    "SCALEWAY_API_BASE_URL",
  ])("%s", (key) => {
    test("is rejected in production", () => {
      const result = validate({ [key]: "http://localhost:4000" });
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((issue) => issue.path[0])).toContain(key);
    });

    test("is rejected in production when empty", () => {
      const result = validate({ [key]: "" });
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((issue) => issue.path[0])).toContain(key);
    });

    test("is allowed in development", () => {
      const result = validate({
        APP_ENV: "development",
        [key]: "http://localhost:4000",
      });
      expect(result.success).toBe(true);
    });
  });

  describe("TEAMS_WEBHOOK_URL", () => {
    test("is allowed when set to a valid URL in production", () => {
      const result = validate({
        TEAMS_WEBHOOK_URL: "https://example.logic.azure.com/workflows/abc",
      });
      expect(result.success).toBe(true);
    });

    test("is allowed when set to a valid URL in development", () => {
      const result = validate({
        APP_ENV: "development",
        TEAMS_WEBHOOK_URL: "http://127.0.0.1:3102/teams/webhook",
      });
      expect(result.success).toBe(true);
    });

    test("is rejected when not a valid URL", () => {
      const result = validate({ TEAMS_WEBHOOK_URL: "not-a-url" });
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((issue) => issue.path[0])).toContain(
        "TEAMS_WEBHOOK_URL",
      );
    });
  });
});
