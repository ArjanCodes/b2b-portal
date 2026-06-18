import type { Invitation } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createInvitation,
  deleteInvitationById,
  getInvitationByEmail,
} from "@/features/organizations/db";
import { generateInvitation } from "@/lib/auth/invitation";

vi.mock("@/features/organizations/db", () => ({
  createInvitation: vi.fn(),
  deleteInvitationById: vi.fn(),
  getInvitationByEmail: vi.fn(),
}));

const mockGet = vi.mocked(getInvitationByEmail);
const mockCreate = vi.mocked(createInvitation);
const mockDelete = vi.mocked(deleteInvitationById);

const args = {
  name: "John Doe",
  email: "john@example.com",
  role: "USER" as const,
  organizationId: "org_1",
};

function makeInvitation(overrides: Partial<Invitation> = {}): Invitation {
  return {
    id: "inv_1",
    name: "John Doe",
    email: "john@example.com",
    organizationId: "org_1",
    code: "ABCD2345",
    role: "USER",
    status: "PENDING",
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    ...overrides,
  } as Invitation;
}

beforeEach(() => {
  vi.clearAllMocks();
  // Echo the generated code back so tests can assert on it.
  mockCreate.mockImplementation(async (input) =>
    makeInvitation({ code: input.code }),
  );
});

describe("generateInvitation", () => {
  it("reuses an existing invitation that is still within its expiry window", async () => {
    const existing = makeInvitation({ id: "existing" });
    mockGet.mockResolvedValue(existing);

    const result = await generateInvitation(args);

    expect(result).toBe(existing);
    expect(mockDelete).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("deletes an expired invitation and issues a fresh one", async () => {
    mockGet.mockResolvedValue(
      makeInvitation({ id: "stale", expiresAt: new Date(Date.now() - 1000) }),
    );

    const result = await generateInvitation(args);

    expect(mockDelete).toHaveBeenCalledWith("stale");
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(result.code).toHaveLength(8);
  });

  it("creates a new invitation when none exists", async () => {
    mockGet.mockResolvedValue(null);

    const result = await generateInvitation(args);

    expect(mockDelete).not.toHaveBeenCalled();
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "john@example.com",
        organizationId: "org_1",
        role: "USER",
        status: "PENDING",
      }),
    );
    expect(result.code).toHaveLength(8);
  });
});
