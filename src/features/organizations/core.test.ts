import { Currency, type Organization, type User } from "@prisma/client";
import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createUser } from "@/features/auth/db";
import {
  listCurrencyLocks,
  updateTaxIdForCustomer,
} from "@/features/billing/stripe";
import {
  currencyLock,
  currencyLockMessage,
  findCurrencyLock,
  findCurrencySwitchBlocker,
  otherCurrency,
  provisionOrganization,
  toOrganizationDirectoryRow,
  updateStripeCustomer,
} from "@/features/organizations/core";
import { currencyForCountry } from "@/features/organizations/currency";
import { createOrganization } from "@/features/organizations/db";
import { DomainError } from "@/lib/errors";
import stripe from "@/lib/integrations/stripe";

vi.mock("@/lib/integrations/stripe", () => ({
  default: { customers: { update: vi.fn() } },
}));
vi.mock("@/features/billing/stripe", () => ({
  createCustomer: vi.fn(),
  deleteCustomer: vi.fn(),
  listCurrencyLocks: vi.fn(),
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

describe("otherCurrency", () => {
  it.each([
    [Currency.eur, Currency.usd],
    [Currency.usd, Currency.eur],
  ])("maps %s to %s", (currency, other) => {
    expect(otherCurrency(currency)).toBe(other);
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

describe("currencyLock", () => {
  const openQuote = { id: "qt_1", status: "open" } as Stripe.Quote;
  const draftQuote = { id: "qt_2", status: "draft" } as Stripe.Quote;
  const acceptedQuote = { id: "qt_3", status: "accepted" } as Stripe.Quote;
  const pendingItem = { id: "ii_1", invoice: null } as Stripe.InvoiceItem;
  const invoicedItem = { id: "ii_2", invoice: "in_9" } as Stripe.InvoiceItem;
  const openInvoice = { id: "in_1", status: "open" } as Stripe.Invoice;
  const paidInvoice = { id: "in_2", status: "paid" } as Stripe.Invoice;

  const clear = {
    quotes: [],
    invoices: [],
    invoiceItems: [],
    from: Currency.eur,
    to: Currency.usd,
  };

  it("allows keeping the same currency even with open items", () => {
    expect(
      currencyLock({
        quotes: [openQuote],
        invoices: [openInvoice],
        invoiceItems: [pendingItem],
        from: Currency.eur,
        to: Currency.eur,
      }),
    ).toBeNull();
  });

  it("allows the switch when nothing is open", () => {
    expect(currencyLock(clear)).toBeNull();
  });

  it("ignores closed quotes, invoiced items and paid invoices", () => {
    expect(
      currencyLock({
        ...clear,
        quotes: [acceptedQuote],
        invoiceItems: [invoicedItem],
        invoices: [paidInvoice],
      }),
    ).toBeNull();
  });

  it.each([
    ["open", openQuote],
    ["draft", draftQuote],
  ])("names a %s quote", (_status, quote) => {
    expect(currencyLock({ ...clear, quotes: [quote] })).toEqual({
      kind: "quote",
      id: quote.id,
    });
  });

  it("names a pending invoice item", () => {
    expect(currencyLock({ ...clear, invoiceItems: [pendingItem] })).toEqual({
      kind: "invoiceItem",
      id: "ii_1",
    });
  });

  it("names an open invoice", () => {
    expect(currencyLock({ ...clear, invoices: [openInvoice] })).toEqual({
      kind: "invoice",
      id: "in_1",
    });
  });

  it("names the quote before the invoice item and the invoice", () => {
    expect(
      currencyLock({
        ...clear,
        quotes: [openQuote],
        invoiceItems: [pendingItem],
        invoices: [openInvoice],
      }),
    ).toEqual({ kind: "quote", id: "qt_1" });
  });

  it("names the invoice item before the invoice", () => {
    expect(
      currencyLock({
        ...clear,
        invoiceItems: [pendingItem],
        invoices: [openInvoice],
      }),
    ).toEqual({ kind: "invoiceItem", id: "ii_1" });
  });
});

describe("currencyLockMessage", () => {
  it.each([
    [
      "quote",
      Currency.eur,
      Currency.usd,
      "A quote in EUR is still open. Cancel it before switching to USD.",
    ],
    [
      "invoiceItem",
      Currency.usd,
      Currency.eur,
      "A pending invoice item in USD blocks the switch. Remove it before switching to EUR.",
    ],
    [
      "invoice",
      Currency.eur,
      Currency.usd,
      "An invoice in EUR is still open. Pay or cancel it before switching to USD.",
    ],
  ] as const)("describes a %s lock", (kind, from, to, message) => {
    expect(currencyLockMessage({ kind, id: "x_1" }, from, to)).toBe(message);
  });
});

describe("findCurrencyLock", () => {
  const mockListCurrencyLocks = vi.mocked(listCurrencyLocks);

  it("skips Stripe when the currency does not change", async () => {
    await expect(
      findCurrencyLock("cus_1", Currency.eur, Currency.eur),
    ).resolves.toBeNull();
    expect(mockListCurrencyLocks).not.toHaveBeenCalled();
  });

  it("returns the first open item", async () => {
    mockListCurrencyLocks.mockResolvedValue({
      quotes: [{ id: "qt_1", status: "open" } as Stripe.Quote],
      invoices: [],
      invoiceItems: [],
    });

    await expect(
      findCurrencyLock("cus_1", Currency.eur, Currency.usd),
    ).resolves.toEqual({ kind: "quote", id: "qt_1" });
  });
});

describe("findCurrencySwitchBlocker", () => {
  const mockListCurrencyLocks = vi.mocked(listCurrencyLocks);

  it("skips Stripe when the currency does not change", async () => {
    await expect(
      findCurrencySwitchBlocker("cus_1", Currency.eur, Currency.eur),
    ).resolves.toBeNull();
    expect(mockListCurrencyLocks).not.toHaveBeenCalled();
  });

  it("decides from the customer's open items", async () => {
    mockListCurrencyLocks.mockResolvedValue({
      quotes: [],
      invoices: [{ id: "in_1", status: "open" } as Stripe.Invoice],
      invoiceItems: [],
    });

    await expect(
      findCurrencySwitchBlocker("cus_1", Currency.eur, Currency.usd),
    ).resolves.toBe(
      "An invoice in EUR is still open. Pay or cancel it before switching to USD.",
    );
    expect(mockListCurrencyLocks).toHaveBeenCalledWith("cus_1");
  });
});
