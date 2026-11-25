import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "@/config";
import type { User } from "@/lib/auth/core";
import {
  emailVerificationUrl,
  generateEmailVerificationCode,
  verifyEmailVerificationCode,
} from "@/lib/auth/email-verification";
import { db, seedOrganization, seedUser } from "../../../tests/helpers/unit";

const TTL_MS = 15 * 60 * 1000;

let user: User;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-03-01T12:00:00.000Z"));
  const organization = await seedOrganization();
  const { id, email } = await seedUser({
    organizationId: organization.id,
    email: "john@example.com",
  });
  user = { id, email } as User;
});

afterEach(() => {
  vi.useRealTimers();
});

const codes = () => db.emailVerificationCode.findMany();

describe("generateEmailVerificationCode", () => {
  it("replaces prior codes with one 6-digit code that expires after 15 minutes", async () => {
    await generateEmailVerificationCode(user.id, user.email);

    const code = await generateEmailVerificationCode(user.id, user.email);

    expect(code).toMatch(/^\d{6}$/);
    expect(await codes()).toEqual([
      expect.objectContaining({
        userId: user.id,
        email: user.email,
        code,
        expiresAt: new Date(Date.now() + TTL_MS),
      }),
    ]);
  });
});

describe("verifyEmailVerificationCode", () => {
  it("returns false when no code exists for the user", async () => {
    expect(await verifyEmailVerificationCode(user, "123456")).toBe(false);
  });

  it("returns false for a wrong code and keeps the issued one", async () => {
    const code = await generateEmailVerificationCode(user.id, user.email);
    const wrong = code === "000000" ? "111111" : "000000";

    expect(await verifyEmailVerificationCode(user, wrong)).toBe(false);
    expect(await codes()).toHaveLength(1);
  });

  it("accepts a fresh code until just before it expires", async () => {
    const code = await generateEmailVerificationCode(user.id, user.email);
    vi.setSystemTime(Date.now() + TTL_MS - 1000);

    expect(await verifyEmailVerificationCode(user, code)).toBe(true);
  });

  it("consumes and rejects a code once it has expired", async () => {
    const code = await generateEmailVerificationCode(user.id, user.email);
    vi.setSystemTime(Date.now() + TTL_MS + 1000);

    expect(await verifyEmailVerificationCode(user, code)).toBe(false);
    expect(await codes()).toEqual([]);
  });

  it("consumes and rejects a code issued for a different email", async () => {
    const code = await generateEmailVerificationCode(
      user.id,
      "someone-else@example.com",
    );

    expect(await verifyEmailVerificationCode(user, code)).toBe(false);
    expect(await codes()).toEqual([]);
  });

  it("accepts a valid code once and consumes it", async () => {
    const code = await generateEmailVerificationCode(user.id, user.email);

    expect(await verifyEmailVerificationCode(user, code)).toBe(true);
    expect(await verifyEmailVerificationCode(user, code)).toBe(false);
    expect(await codes()).toEqual([]);
  });
});

function collectSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe("emailVerificationUrl", () => {
  it("builds the /auth/email-verification URL with the code query param", () => {
    expect(emailVerificationUrl("123456")).toBe(
      `${config.url}/auth/email-verification?code=123456`,
    );
  });

  it("is the only place in src/ that builds an email-verification code link", () => {
    const srcRoot = path.resolve(process.cwd(), "src");
    const allowed = path.join(srcRoot, "lib/auth/email-verification.ts");
    const offenders = collectSourceFiles(srcRoot)
      .filter((file) => file !== allowed && !file.endsWith(".test.ts"))
      .filter((file) =>
        readFileSync(file, "utf8").includes("email-verification?code="),
      )
      .map((file) => path.relative(srcRoot, file));

    expect(offenders).toEqual([]);
  });
});
