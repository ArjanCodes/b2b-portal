import type { Invitation, User } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { acceptInvitation } from "@/features/auth/core";
import { createUser } from "@/features/auth/db";
import {
  deleteInvitationById,
  getInvitationByCode,
} from "@/features/organizations/db";
import { hashPassword } from "@/lib/auth/password";

vi.mock("@/features/auth/db", () => ({
  createUser: vi.fn(),
}));

vi.mock("@/features/organizations/db", () => ({
  deleteInvitationById: vi.fn(),
  getInvitationByCode: vi.fn(),
}));

vi.mock("@/lib/auth/password", () => ({
  hashPassword: vi.fn(),
}));

const mockCreateUser = vi.mocked(createUser);
const mockDeleteInvitationById = vi.mocked(deleteInvitationById);
const mockGetInvitationByCode = vi.mocked(getInvitationByCode);
const mockHashPassword = vi.mocked(hashPassword);

function makeInvitation(overrides: Partial<Invitation> = {}): Invitation {
  return {
    id: "inv_1",
    organizationId: "org_1",
    email: "invitee@example.com",
    name: "Invitee",
    code: "ABCD2345",
    role: "ADMIN",
    status: "PENDING",
    expiresAt: new Date(Date.now() + 60_000),
    ...overrides,
  } as Invitation;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetInvitationByCode.mockResolvedValue(makeInvitation());
  mockHashPassword.mockResolvedValue("hashed_password");
  mockCreateUser.mockResolvedValue({
    id: "user_1",
    email: "invitee@example.com",
  } as User);
  mockDeleteInvitationById.mockResolvedValue(makeInvitation());
});

describe("acceptInvitation", () => {
  it("creates the user before deleting the invitation", async () => {
    const events: string[] = [];
    mockCreateUser.mockImplementation(async () => {
      events.push("createUser");
      return { id: "user_1", email: "invitee@example.com" } as User;
    });
    mockDeleteInvitationById.mockImplementation(async () => {
      events.push("deleteInvitation");
      return makeInvitation();
    });

    await acceptInvitation({
      email: "invitee@example.com",
      password: "secret-password",
      code: "ABCD2345",
    });

    expect(events).toEqual(["createUser", "deleteInvitation"]);
  });

  it("keeps the invitation intact when user creation fails", async () => {
    mockCreateUser.mockRejectedValue(new Error("db write failed"));

    await expect(
      acceptInvitation({
        email: "invitee@example.com",
        password: "secret-password",
        code: "ABCD2345",
      }),
    ).rejects.toThrow("db write failed");

    expect(mockDeleteInvitationById).not.toHaveBeenCalled();
  });
});
