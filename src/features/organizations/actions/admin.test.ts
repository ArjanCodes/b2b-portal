import {
  Currency,
  type Invitation,
  type Organization,
  type User,
} from "@prisma/client";
import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getUserByEmail,
  getUserById,
  updateUserById,
} from "@/features/auth/db";
import { sendPasswordResetLink } from "@/features/auth/password-reset-mail";
import { listCurrencyLocks } from "@/features/billing/stripe";
import {
  adminCurrencySwitchBlockerAction,
  adminSendPasswordResetLinkAction,
  adminSetOrganizationCurrencyAction,
  adminUpdateOrganizationAction,
  adminUpdateUserAction,
  createOrganizationAction,
} from "@/features/organizations/actions/admin";
import { provisionOrganization } from "@/features/organizations/core";
import {
  deleteInvitationById,
  getInvitationById,
  getOrganizationById,
  updateInvitationById,
  updateOrganizationById,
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

vi.mock("@/features/organizations/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/organizations/core")>()),
  provisionOrganization: vi.fn(),
  updateStripeCustomer: vi.fn(),
}));
vi.mock("@/lib/auth/password", () => ({ hashPassword: vi.fn() }));
vi.mock("@/features/billing/stripe", () => ({ listCurrencyLocks: vi.fn() }));
vi.mock("@/lib/integrations/stripe", () => ({ default: {} }));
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
const mockProvisionOrganization = vi.mocked(provisionOrganization);
const mockUpdateOrganizationById = vi.mocked(updateOrganizationById);
const mockListCurrencyLocks = vi.mocked(listCurrencyLocks);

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

describe("createOrganizationAction currency", () => {
  const input = {
    name: "Acme Corp",
    contactPerson: { name: "Jane Doe", email: "jane@acme.com" },
    billingEmail: "billing@acme.com",
  };

  beforeEach(() => {
    mockProvisionOrganization.mockResolvedValue({
      organization: { id: "org_1" } as Organization,
      stripeCustomerId: "cus_1",
      user: makeUser(),
    });
  });

  it("passes the chosen currency to provisioning", async () => {
    await createOrganizationAction({ ...input, currency: Currency.usd });

    expect(mockProvisionOrganization).toHaveBeenCalledWith(
      expect.objectContaining({
        organization: expect.objectContaining({ currency: Currency.usd }),
      }),
    );
  });

  it("defaults to EUR when no currency is chosen", async () => {
    await createOrganizationAction(input);

    expect(mockProvisionOrganization).toHaveBeenCalledWith(
      expect.objectContaining({
        organization: expect.objectContaining({ currency: Currency.eur }),
      }),
    );
  });

  it("rejects an unknown currency", async () => {
    await expect(
      createOrganizationAction({ ...input, currency: "gbp" as Currency }),
    ).rejects.toThrow();
    expect(mockProvisionOrganization).not.toHaveBeenCalled();
  });
});

describe("adminUpdateOrganizationAction currency", () => {
  const input = {
    organizationId: "org_1",
    name: "Acme Corp",
    stripeCustomerId: "cus_12345678901234",
    billingAddress: {
      line1: "1 Main St",
      line2: null,
      city: "Springfield",
      postalCode: "12345",
      state: null,
      country: "NL",
    },
  };

  beforeEach(() => {
    mockGetOrganizationById.mockResolvedValue({
      id: "org_1",
      name: "Acme Corp",
      currency: Currency.eur,
    } as Organization);
    mockListCurrencyLocks.mockResolvedValue({
      quotes: [],
      invoices: [],
      invoiceItems: [],
    });
  });

  it("persists the currency when nothing blocks the switch", async () => {
    await adminUpdateOrganizationAction({ ...input, currency: Currency.usd });

    expect(mockListCurrencyLocks).toHaveBeenCalledWith(input.stripeCustomerId);
    expect(mockUpdateOrganizationById).toHaveBeenCalledWith(
      "org_1",
      expect.objectContaining({ currency: Currency.usd }),
    );
  });

  it("refuses the switch and names the blocker", async () => {
    mockListCurrencyLocks.mockResolvedValue({
      quotes: [{ id: "qt_1", status: "open" } as Stripe.Quote],
      invoices: [],
      invoiceItems: [],
    });

    const result = await adminUpdateOrganizationAction({
      ...input,
      currency: Currency.usd,
    });

    expect(result).toEqual({
      serverError:
        "A quote in EUR is still open. Cancel it before switching to USD.",
    });
    expect(mockUpdateOrganizationById).not.toHaveBeenCalled();
  });

  it("skips the guard when the currency is unchanged", async () => {
    await adminUpdateOrganizationAction({ ...input, currency: Currency.eur });

    expect(mockListCurrencyLocks).not.toHaveBeenCalled();
    expect(mockUpdateOrganizationById).toHaveBeenCalledWith(
      "org_1",
      expect.objectContaining({ currency: Currency.eur }),
    );
  });

  it("rejects an unknown currency", async () => {
    await expect(
      adminUpdateOrganizationAction({ ...input, currency: "gbp" as Currency }),
    ).rejects.toThrow();
    expect(mockUpdateOrganizationById).not.toHaveBeenCalled();
  });
});

describe("adminSetOrganizationCurrencyAction", () => {
  const organization = {
    id: "org_1",
    name: "Acme Corp",
    currency: Currency.eur,
    stripeCustomerId: "cus_12345678901234",
  } as Organization;

  beforeEach(() => {
    mockGetOrganizationById.mockResolvedValue(organization);
    mockListCurrencyLocks.mockResolvedValue({
      quotes: [],
      invoices: [],
      invoiceItems: [],
    });
  });

  it("persists the currency when nothing blocks the switch", async () => {
    const result = await adminSetOrganizationCurrencyAction({
      organizationId: "org_1",
      currency: Currency.usd,
    });

    expect(result).toEqual({ data: { currency: Currency.usd } });
    expect(mockListCurrencyLocks).toHaveBeenCalledWith("cus_12345678901234");
    expect(mockUpdateOrganizationById).toHaveBeenCalledWith("org_1", {
      currency: Currency.usd,
    });
  });

  it("refuses the switch and names the blocker", async () => {
    mockListCurrencyLocks.mockResolvedValue({
      quotes: [{ id: "qt_1", status: "draft" } as Stripe.Quote],
      invoices: [],
      invoiceItems: [],
    });

    const result = await adminSetOrganizationCurrencyAction({
      organizationId: "org_1",
      currency: Currency.usd,
    });

    expect(result).toEqual({
      serverError:
        "A quote in EUR is still open. Cancel it before switching to USD.",
    });
    expect(mockUpdateOrganizationById).not.toHaveBeenCalled();
  });

  it("skips the guard without a Stripe customer", async () => {
    mockGetOrganizationById.mockResolvedValue({
      ...organization,
      stripeCustomerId: null,
    });

    await adminSetOrganizationCurrencyAction({
      organizationId: "org_1",
      currency: Currency.usd,
    });

    expect(mockListCurrencyLocks).not.toHaveBeenCalled();
    expect(mockUpdateOrganizationById).toHaveBeenCalledWith("org_1", {
      currency: Currency.usd,
    });
  });

  it("reports a missing organization", async () => {
    mockGetOrganizationById.mockResolvedValue(null);

    const result = await adminSetOrganizationCurrencyAction({
      organizationId: "org_1",
      currency: Currency.usd,
    });

    expect(result).toEqual({ serverError: "Organization not found" });
    expect(mockUpdateOrganizationById).not.toHaveBeenCalled();
  });
});

describe("adminCurrencySwitchBlockerAction", () => {
  const organization = {
    id: "org_1",
    name: "Acme Corp",
    currency: Currency.usd,
    stripeCustomerId: "cus_12345678901234",
  } as Organization;

  beforeEach(() => {
    mockGetOrganizationById.mockResolvedValue(organization);
    mockListCurrencyLocks.mockResolvedValue({
      quotes: [],
      invoices: [],
      invoiceItems: [],
    });
  });

  it("returns no lock when nothing is in flight", async () => {
    const result = await adminCurrencySwitchBlockerAction({
      organizationId: "org_1",
    });

    expect(result).toEqual({
      data: { currency: Currency.usd, lock: null },
    });
  });

  it.each([
    [
      "quote",
      { quotes: [{ id: "qt_1", status: "open" } as Stripe.Quote] },
      "/quotes/qt_1",
    ],
    [
      "invoiceItem",
      { invoiceItems: [{ id: "ii_1", invoice: null } as Stripe.InvoiceItem] },
      "/customers/cus_12345678901234",
    ],
    [
      "invoice",
      { invoices: [{ id: "in_1", status: "open" } as Stripe.Invoice] },
      "/invoices/in_1",
    ],
  ])("links a %s lock to the Stripe dashboard", async (kind, open, path) => {
    mockListCurrencyLocks.mockResolvedValue({
      quotes: [],
      invoices: [],
      invoiceItems: [],
      ...open,
    });

    const result = await adminCurrencySwitchBlockerAction({
      organizationId: "org_1",
    });

    expect(result.data?.currency).toBe(Currency.usd);
    expect(result.data?.lock?.kind).toBe(kind);
    expect(result.data?.lock?.url).toMatch(
      new RegExp(`^https://dashboard\\.stripe\\.com/.*${path}$`),
    );
  });

  it("returns no lock without a Stripe customer", async () => {
    mockGetOrganizationById.mockResolvedValue({
      ...organization,
      stripeCustomerId: null,
    });

    const result = await adminCurrencySwitchBlockerAction({
      organizationId: "org_1",
    });

    expect(result).toEqual({
      data: { currency: Currency.usd, lock: null },
    });
    expect(mockListCurrencyLocks).not.toHaveBeenCalled();
  });
});
