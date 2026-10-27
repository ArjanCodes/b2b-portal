import { Currency, type Organization, type User } from "@prisma/client";
import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createUser } from "@/features/auth/db";
import { updateTaxIdForCustomer } from "@/features/billing/stripe";
import {
  currencyForCountry,
  provisionOrganization,
  toOrganizationDirectoryRow,
  updateStripeCustomer,
} from "@/features/organizations/core";
import { createOrganization } from "@/features/organizations/db";
import { DomainError } from "@/lib/errors";
import stripe from "@/lib/integrations/stripe";

vi.mock("@/lib/integrations/stripe", () => ({
  default: { customers: { update: vi.fn() } },
}));
vi.mock("@/features/billing/stripe", () => ({
  createCustomer: vi.fn(),
  deleteCustomer: vi.fn(),
  updateTaxIdForCustomer: vi.fn(),
}));
vi.mock("@/lib/integrations/scaleway", () => ({ sendMail: vi.fn() }));
vi.mock("@/features/auth/db", () => ({
  createUser: vi.fn(),
  getUsersByOrganization: vi.fn(),
}));
vi.mock("./db", () => ({
  createOrganization: vi.fn(),
  deleteOrganization: vi.fn(),
}));

const mockCustomerUpdate = vi.mocked(stripe.customers.update);
const mockUpdateTaxIdForCustomer = vi.mocked(updateTaxIdForCustomer);

const baseInput = {
  name: "Acme Inc",
  billingAddress: {
    line1: "1 Main St",
    city: "Springfield",
    postalCode: "12345",
    country: "US",
  },
  taxId: "DE123456789",
  billingEmail: "billing@acme.test",
};

function makeStripeCustomer(country: string | null): Stripe.Customer {
  return {
    id: "cus_1",
    address: country ? { country } : null,
  } as Stripe.Customer;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("updateStripeCustomer", () => {
  it("throws DomainError when the updated customer has no country and a new tax id was provided", async () => {
    mockCustomerUpdate.mockResolvedValue(makeStripeCustomer(null) as never);

    await expect(
      updateStripeCustomer(
        { stripeCustomerId: "cus_1", taxId: null },
        baseInput,
      ),
    ).rejects.toThrow(DomainError);

    expect(mockUpdateTaxIdForCustomer).not.toHaveBeenCalled();
  });

  it("throws DomainError carrying the message when updateTaxIdForCustomer fails", async () => {
    mockCustomerUpdate.mockResolvedValue(makeStripeCustomer("US") as never);
    mockUpdateTaxIdForCustomer.mockResolvedValue({
      success: false,
      message: "Invalid tax ID for country US",
    });

    await expect(
      updateStripeCustomer(
        { stripeCustomerId: "cus_1", taxId: null },
        baseInput,
      ),
    ).rejects.toThrow("Invalid tax ID for country US");
  });

  it("does not touch the tax id when it is unchanged", async () => {
    mockCustomerUpdate.mockResolvedValue(makeStripeCustomer("US") as never);

    await updateStripeCustomer(
      { stripeCustomerId: "cus_1", taxId: "DE123456789" },
      baseInput,
    );

    expect(mockUpdateTaxIdForCustomer).not.toHaveBeenCalled();
  });

  it("does not touch the tax id when no new tax id is provided", async () => {
    mockCustomerUpdate.mockResolvedValue(makeStripeCustomer("US") as never);

    await updateStripeCustomer(
      { stripeCustomerId: "cus_1", taxId: null },
      { ...baseInput, taxId: "" },
    );

    expect(mockUpdateTaxIdForCustomer).not.toHaveBeenCalled();
  });

  it("propagates a rejection from stripe.customers.update", async () => {
    mockCustomerUpdate.mockRejectedValue(new Error("stripe is down") as never);

    await expect(
      updateStripeCustomer(
        { stripeCustomerId: "cus_1", taxId: null },
        baseInput,
      ),
    ).rejects.toThrow("stripe is down");
  });

  it("updates the tax id when a changed tax id and a country are present", async () => {
    mockCustomerUpdate.mockResolvedValue(makeStripeCustomer("US") as never);
    mockUpdateTaxIdForCustomer.mockResolvedValue({
      success: true,
      message: "ok",
    });

    await updateStripeCustomer(
      { stripeCustomerId: "cus_1", taxId: "OLD123" },
      baseInput,
    );

    expect(mockUpdateTaxIdForCustomer).toHaveBeenCalledWith(
      "cus_1",
      "DE123456789",
      "US",
    );
  });
});

describe("toOrganizationDirectoryRow", () => {
  const organization = {
    id: "org-1",
    name: "Acme Inc",
    status: "ACTIVE" as const,
    currency: Currency.usd,
    createdAt: new Date("2026-01-01"),
    _count: { seats: 3 },
  };

  it("picks the admin email and last login and counts users and seats", () => {
    const adminLastActive = new Date("2026-02-01");

    const row = toOrganizationDirectoryRow({
      ...organization,
      users: [
        {
          email: "user@acme.com",
          role: "USER",
          lastActive: new Date("2026-03-01"),
        },
        {
          email: "admin@acme.com",
          role: "ADMIN",
          lastActive: adminLastActive,
        },
      ],
    });

    expect(row).toEqual({
      id: "org-1",
      name: "Acme Inc",
      status: "ACTIVE",
      currency: "usd",
      createdAt: organization.createdAt,
      adminEmail: "admin@acme.com",
      lastActive: adminLastActive,
      usersCount: 2,
      seatsCount: 3,
    });
  });

  it("falls back when the organization has no admin", () => {
    const row = toOrganizationDirectoryRow({ ...organization, users: [] });

    expect(row.adminEmail).toBe("N/A");
    expect(row.lastActive).toBeNull();
    expect(row.usersCount).toBe(0);
  });
});

describe("currencyForCountry", () => {
  it.each([
    ["US", Currency.usd],
    ["us", Currency.usd],
    [" US ", Currency.usd],
    ["NL", Currency.eur],
    ["", Currency.eur],
    [null, Currency.eur],
    [undefined, Currency.eur],
  ])("maps %j to %s", (country, currency) => {
    expect(currencyForCountry(country)).toBe(currency);
  });
});

describe("provisionOrganization currency", () => {
  const mockCreateOrganization = vi.mocked(createOrganization);
  const mockCreateUser = vi.mocked(createUser);

  const provision = (
    country: string,
    currency?: Currency,
  ): ReturnType<typeof provisionOrganization> =>
    provisionOrganization({
      stripeCustomer: { existingId: "cus_1" },
      organization: {
        name: "Acme Inc",
        billingAddress: { ...baseInput.billingAddress, country },
        currency,
      },
      adminUser: {
        email: "admin@acme.test",
        name: "Admin",
        passwordHash: "hash",
      },
    });

  beforeEach(() => {
    mockCreateOrganization.mockResolvedValue({ id: "org-1" } as Organization);
    mockCreateUser.mockResolvedValue({ id: "user-1" } as User);
  });

  it.each([
    ["US", Currency.usd],
    ["NL", Currency.eur],
  ])("derives the currency from billing country %s", async (country, currency) => {
    await provision(country);

    expect(mockCreateOrganization).toHaveBeenCalledWith(
      expect.objectContaining({ currency }),
    );
  });

  it("keeps an explicit currency over the country default", async () => {
    await provision("NL", Currency.usd);

    expect(mockCreateOrganization).toHaveBeenCalledWith(
      expect.objectContaining({ currency: Currency.usd }),
    );
  });
});
