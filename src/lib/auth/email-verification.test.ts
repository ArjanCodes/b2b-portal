import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "@/config";
import {
  createEmailVerificationCode,
  deleteEmailVerificationCodeById,
  deleteEmailVerificationCodesByUserId,
  findEmailVerificationCodeByUserId,
} from "@/features/auth/db";
import type { User } from "@/lib/auth/core";
import {
  emailVerificationUrl,
  generateEmailVerificationCode,
  verifyEmailVerificationCode,
} from "@/lib/auth/email-verification";

vi.mock("@/features/auth/db", () => ({
  createEmailVerificationCode: vi.fn(),
  deleteEmailVerificationCodeById: vi.fn(),
  deleteEmailVerificationCodesByUserId: vi.fn(),
  findEmailVerificationCodeByUserId: vi.fn(),
}));

const mockCreate = vi.mocked(createEmailVerificationCode);
const mockDeleteById = vi.mocked(deleteEmailVerificationCodeById);
const mockDeleteByUserId = vi.mocked(deleteEmailVerificationCodesByUserId);
const mockFind = vi.mocked(findEmailVerificationCodeByUserId);

const user = { id: "user_1", email: "john@example.com" } as unknown as User;

function makeDbCode(
  overrides: Partial<{
    id: string;
    code: string;
    email: string;
    expiresAt: Date;
  }> = {},
) {
  return {
    id: "code_1",
    userId: "user_1",
    code: "123456",
    email: "john@example.com",
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    ...overrides,
  } as Awaited<ReturnType<typeof findEmailVerificationCodeByUserId>>;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("generateEmailVerificationCode", () => {
  it("clears prior codes, then persists and returns a 6-digit code", async () => {
    const code = await generateEmailVerificationCode(
      "user_1",
      "john@example.com",
    );

    expect(code).toMatch(/^\d{6}$/);
    expect(mockDeleteByUserId).toHaveBeenCalledWith("user_1");
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user_1",
        email: "john@example.com",
        code,
      }),
    );
  });
});

describe("verifyEmailVerificationCode", () => {
  it("returns false when no code exists for the user", async () => {
    mockFind.mockResolvedValue(null);

    expect(await verifyEmailVerificationCode(user, "123456")).toBe(false);
    expect(mockDeleteById).not.toHaveBeenCalled();
  });

  it("returns false when the submitted code does not match", async () => {
    mockFind.mockResolvedValue(makeDbCode({ code: "654321" }));

    expect(await verifyEmailVerificationCode(user, "123456")).toBe(false);
    expect(mockDeleteById).not.toHaveBeenCalled();
  });

  it("consumes and rejects an expired code", async () => {
    mockFind.mockResolvedValue(
      makeDbCode({ expiresAt: new Date(Date.now() - 1000) }),
    );

    expect(await verifyEmailVerificationCode(user, "123456")).toBe(false);
    expect(mockDeleteById).toHaveBeenCalledWith("code_1");
  });

  it("returns false when the code was issued for a different email", async () => {
    mockFind.mockResolvedValue(
      makeDbCode({ email: "someone-else@example.com" }),
    );

    expect(await verifyEmailVerificationCode(user, "123456")).toBe(false);
    expect(mockDeleteById).toHaveBeenCalledWith("code_1");
  });

  it("returns true and consumes a valid, matching, in-date code", async () => {
    mockFind.mockResolvedValue(makeDbCode());

    expect(await verifyEmailVerificationCode(user, "123456")).toBe(true);
    expect(mockDeleteById).toHaveBeenCalledWith("code_1");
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
