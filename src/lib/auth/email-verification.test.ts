import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createEmailVerificationCode,
  deleteEmailVerificationCodeById,
  deleteEmailVerificationCodesByUserId,
  findEmailVerificationCodeByUserId,
} from "@/features/auth/db";
import type { User } from "@/lib/auth/core";
import {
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
    // The code is single-use: it is deleted even when expired.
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
