import type { Invitation, Organization, User } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getUserByEmail,
  getUserById,
  updateUserById,
} from "@/features/auth/db";
import { sendPasswordResetLink } from "@/features/auth/password-reset-mail";
import {
  adminSendPasswordResetLinkAction,
  adminUpdateUserAction,
} from "@/features/organizations/actions/admin";
import {
  deleteInvitationById,
  getInvitationById,
  getOrganizationById,
  updateInvitationById,
} from "@/features/organizations/db";
import { createAndSendInvitation } from "@/features/organizations/invitations";

vi.mock("@/lib/safe-action", async () => {
  const { DomainError } =
    await vi.importActual<typeof import("@/lib/errors")>("@/lib/errors");

  class ActionError extends DomainError {}

  type Handler = (args: { parsedInput: unknown }) => Promise<unknown>;

  return {
    ActionError,
    sysAdminActionClient: {
      inputSchema: (schema: { parse: (value: unknown) => unknown }) => ({
        action: (handler: Handler) => async (input: unknown) => {
          const parsedInput = schema.parse(input);
          try {
            return { data: await handler({ parsedInput }) };
          } catch (error) {
            if (error instanceof DomainError) {
              return { serverError: error.message };
            }
            throw error;
          }
        },
      }),
    },
  };
});

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/features/auth/db", () => ({
  deleteUserById: vi.fn(),
  getUserByEmail: vi.fn(),
  getUserById: vi.fn(),
  updateUserById: vi.fn(),
}));

vi.mock("@/features/auth/password-reset-mail", () => ({
  sendPasswordResetLink: vi.fn(),
}));

vi.mock("@/features/organizations/db", () => ({
  deleteInvitationById: vi.fn(),
  deleteOrganization: vi.fn(),
  getInvitationByEmail: vi.fn(),
  getInvitationById: vi.fn(),
  getOrganizationById: vi.fn(),
  getOrganizationByStripeCustomerId: vi.fn(),
  updateInvitationById: vi.fn(),
  updateOrganizationById: vi.fn(),
}));

vi.mock("@/features/organizations/invitations", () => ({
  createAndSendInvitation: vi.fn(),
}));

vi.mock("@/features/organizations/core", () => ({}));
vi.mock("@/features/billing/stripe", () => ({}));
vi.mock("@/features/seats/db", () => ({}));
vi.mock("@/lib/authenticator", () => ({}));
vi.mock("@/lib/integrations/scaleway", () => ({}));

const mockGetUserById = vi.mocked(getUserById);
const mockGetUserByEmail = vi.mocked(getUserByEmail);
const mockUpdateUserById = vi.mocked(updateUserById);
const mockSendPasswordResetLink = vi.mocked(sendPasswordResetLink);
const mockGetInvitationById = vi.mocked(getInvitationById);
const mockUpdateInvitationById = vi.mocked(updateInvitationById);
const mockDeleteInvitationById = vi.mocked(deleteInvitationById);
const mockGetOrganizationById = vi.mocked(getOrganizationById);
const mockCreateAndSendInvitation = vi.mocked(createAndSendInvitation);

const makeUser = (overrides: Partial<User> = {}) =>
  ({
    id: "user_1",
    email: "jane@acme.com",
    name: "Jane",
    organizationId: "org_1",
    isSysAdmin: false,
    ...overrides,
  }) as User;

const makeInvitation = (overrides: Partial<Invitation> = {}) =>
  ({
    id: "inv_1",
    email: "joe@acme.com",
    name: "Joe",
    organizationId: "org_1",
    role: "USER",
    status: "PENDING",
    ...overrides,
  }) as Invitation;

beforeEach(() => {
  vi.clearAllMocks();
  mockGetOrganizationById.mockResolvedValue({
    id: "org_1",
    name: "Acme Corp",
  } as Organization);
});

describe("adminSendPasswordResetLinkAction", () => {
  const input = { organizationId: "org_1", userId: "user_1" };

  it("sends the reset link to a user of the organization", async () => {
    const user = makeUser();
    mockGetUserById.mockResolvedValue(user);

    const result = await adminSendPasswordResetLinkAction(input);

    expect(result?.serverError).toBeUndefined();
    expect(mockSendPasswordResetLink).toHaveBeenCalledWith(user);
  });

  it.each([
    ["is missing", null],
    ["belongs to another organization", makeUser({ organizationId: "org_2" })],
    ["is a sys admin", makeUser({ isSysAdmin: true })],
  ])("fails when the user %s", async (_, user) => {
    mockGetUserById.mockResolvedValue(user);

    const result = await adminSendPasswordResetLinkAction(input);

    expect(result?.serverError).toBe("User not found");
    expect(mockSendPasswordResetLink).not.toHaveBeenCalled();
  });
});

describe("adminUpdateUserAction for users", () => {
  const input = {
    organizationId: "org_1",
    kind: "user" as const,
    id: "user_1",
    name: "Jane Doe",
    email: "Jane.Doe@Acme.com",
  };

  it("updates the name and lowercased email", async () => {
    mockGetUserById.mockResolvedValue(makeUser());
    mockGetUserByEmail.mockResolvedValue(null);

    const result = await adminUpdateUserAction(input);

    expect(result?.data).toEqual({ invitationResent: false });
    expect(mockUpdateUserById).toHaveBeenCalledWith("user_1", {
      name: "Jane Doe",
      email: "jane.doe@acme.com",
    });
  });

  it("rejects an email another user already has", async () => {
    mockGetUserById.mockResolvedValue(makeUser());
    mockGetUserByEmail.mockResolvedValue(makeUser({ id: "user_2" }));

    const result = await adminUpdateUserAction(input);

    expect(result?.serverError).toBe("A user with this email already exists");
    expect(mockUpdateUserById).not.toHaveBeenCalled();
  });

  it("skips the duplicate check when the email is unchanged", async () => {
    mockGetUserById.mockResolvedValue(makeUser());

    const result = await adminUpdateUserAction({
      ...input,
      email: "jane@acme.com",
    });

    expect(result?.serverError).toBeUndefined();
    expect(mockGetUserByEmail).not.toHaveBeenCalled();
  });

  it.each([
    ["belongs to another organization", makeUser({ organizationId: "org_2" })],
    ["is a sys admin", makeUser({ isSysAdmin: true })],
  ])("fails when the user %s", async (_, user) => {
    mockGetUserById.mockResolvedValue(user);

    const result = await adminUpdateUserAction(input);

    expect(result?.serverError).toBe("User not found");
    expect(mockUpdateUserById).not.toHaveBeenCalled();
  });
});

describe("adminUpdateUserAction for invitations", () => {
  const input = {
    organizationId: "org_1",
    kind: "invitation" as const,
    id: "inv_1",
    name: "Joe Bloggs",
    email: "joe@acme.com",
  };

  it("only renames when the email is unchanged", async () => {
    mockGetInvitationById.mockResolvedValue(makeInvitation());

    const result = await adminUpdateUserAction(input);

    expect(result?.data).toEqual({ invitationResent: false });
    expect(mockUpdateInvitationById).toHaveBeenCalledWith("inv_1", {
      name: "Joe Bloggs",
    });
    expect(mockCreateAndSendInvitation).not.toHaveBeenCalled();
  });

  it("re-invites the new address with the old role and drops the old invitation", async () => {
    mockGetInvitationById.mockResolvedValue(makeInvitation());

    const result = await adminUpdateUserAction({
      ...input,
      email: "joseph@acme.com",
    });

    expect(result?.data).toEqual({ invitationResent: true });
    expect(mockCreateAndSendInvitation).toHaveBeenCalledWith({
      organizationId: "org_1",
      organizationName: "Acme Corp",
      email: "joseph@acme.com",
      name: "Joe Bloggs",
      role: "USER",
    });
    expect(mockDeleteInvitationById).toHaveBeenCalledWith("inv_1");
  });

  it("keeps the old invitation when the new address is taken", async () => {
    mockGetInvitationById.mockResolvedValue(makeInvitation());
    const { ActionError } = await import("@/lib/safe-action");
    mockCreateAndSendInvitation.mockRejectedValue(
      new ActionError("A user with this email already exists."),
    );

    const result = await adminUpdateUserAction({
      ...input,
      email: "jane@acme.com",
    });

    expect(result?.serverError).toBe("A user with this email already exists.");
    expect(mockDeleteInvitationById).not.toHaveBeenCalled();
  });

  it.each([
    ["is missing", null],
    [
      "belongs to another organization",
      makeInvitation({ organizationId: "org_2" }),
    ],
    ["was accepted", makeInvitation({ status: "ACCEPTED" })],
  ])("fails when the invitation %s", async (_, invitation) => {
    mockGetInvitationById.mockResolvedValue(invitation);

    const result = await adminUpdateUserAction(input);

    expect(result?.serverError).toBe("Invitation not found");
    expect(mockUpdateInvitationById).not.toHaveBeenCalled();
    expect(mockCreateAndSendInvitation).not.toHaveBeenCalled();
  });
});
