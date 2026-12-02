import { Currency } from "@prisma/client";
import type Stripe from "stripe";
import { beforeEach, describe, expect, it } from "vitest";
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
import { DomainError } from "@/lib/errors";
import { STRIPE_ROUTES } from "../../../tests/fakes/routes";
import { db, fake, seedPricedCourse } from "../../../tests/helpers/unit";

const baseInput = {
  name: "Acme Inc",
  billingAddress: {
    line1: "1 Main St",
    city: "Amsterdam",
    postalCode: "1000 AA",
    country: "NL",
  },
  taxId: "NL123456789B01",
  billingEmail: "billing@acme.test",
};

describe("updateStripeCustomer", () => {
  let customerId: string;

  beforeEach(() => {
    customerId = fake.stripe.seedCustomer({ name: "Old name" });
  });

  const taxIds = () =>
    fake.stripe.listTaxIds(customerId).map(({ type, value }) => ({
      type,
      value,
    }));

  const registerTaxId = (value: string) =>
    updateStripeCustomer(
      { stripeCustomerId: customerId, taxId: null },
      { ...baseInput, taxId: value },
    );

  const taxIdWrites = () => [
    ...fake.requests(STRIPE_ROUTES.createTaxId),
    ...fake.requests(STRIPE_ROUTES.deleteTaxId),
  ];

  it("replaces the old tax id with the new one", async () => {
    await registerTaxId("NL000000000B01");

    await updateStripeCustomer(
      { stripeCustomerId: customerId, taxId: "NL000000000B01" },
      baseInput,
    );

    expect(taxIds()).toEqual([{ type: "eu_vat", value: "NL123456789B01" }]);
    expect(fake.stripe.getCustomer(customerId)).toMatchObject({
      name: "Acme Inc",
      email: "billing@acme.test",
    });
  });

  it("sends an empty address line to Stripe so it clears the field there", async () => {
    await updateStripeCustomer(
      { stripeCustomerId: customerId, taxId: baseInput.taxId },
      {
        ...baseInput,
        billingAddress: { ...baseInput.billingAddress, line2: "", state: "" },
      },
    );

    expect(fake.requests(STRIPE_ROUTES.updateCustomer)).toEqual([
      expect.objectContaining({
        input: expect.objectContaining({
          address: expect.objectContaining({ line2: "", state: "" }),
        }),
      }),
    ]);
  });

  it("throws DomainError when the updated customer has no country and a new tax id was provided", async () => {
    await expect(
      updateStripeCustomer(
        { stripeCustomerId: customerId, taxId: null },
        {
          ...baseInput,
          billingAddress: { ...baseInput.billingAddress, country: "" },
        },
      ),
    ).rejects.toThrow(DomainError);

    expect(taxIds()).toEqual([]);
  });

  it("refuses a tax id for a country Stripe has no tax id type for, and keeps the old one", async () => {
    await registerTaxId("NL000000000B01");

    await expect(
      updateStripeCustomer(
        { stripeCustomerId: customerId, taxId: "NL000000000B01" },
        {
          ...baseInput,
          billingAddress: { ...baseInput.billingAddress, country: "XX" },
        },
      ),
    ).rejects.toThrow("not supported for tax ids");

    expect(taxIds()).toEqual([{ type: "eu_vat", value: "NL000000000B01" }]);
  });

  it("does not touch the tax id when it is unchanged", async () => {
    await registerTaxId("NL123456789B01");
    const before = taxIdWrites().length;

    await updateStripeCustomer(
      { stripeCustomerId: customerId, taxId: "NL123456789B01" },
      baseInput,
    );

    expect(taxIdWrites()).toHaveLength(before);
    expect(taxIds()).toEqual([{ type: "eu_vat", value: "NL123456789B01" }]);
  });

  it("does not touch the tax id when no new tax id is provided", async () => {
    await registerTaxId("NL000000000B01");
    const before = taxIdWrites().length;

    await updateStripeCustomer(
      { stripeCustomerId: customerId, taxId: "NL000000000B01" },
      { ...baseInput, taxId: "" },
    );

    expect(taxIdWrites()).toHaveLength(before);
    expect(taxIds()).toEqual([{ type: "eu_vat", value: "NL000000000B01" }]);
  });

  it("propagates a rejection from the customer update and leaves the tax ids alone", async () => {
    fake.failNext(STRIPE_ROUTES.updateCustomer, 1, 500, "stripe is down");

    await expect(
      updateStripeCustomer(
        { stripeCustomerId: customerId, taxId: null },
        baseInput,
      ),
    ).rejects.toThrow("stripe is down");

    expect(taxIds()).toEqual([]);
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
  const provision = (country: string, currency?: Currency) =>
    provisionOrganization({
      stripeCustomer: { existingId: fake.stripe.seedCustomer() },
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

  const storedCurrency = async (id: string) =>
    (await db.organization.findUniqueOrThrow({ where: { id } })).currency;

  it.each([
    ["US", Currency.usd],
    ["NL", Currency.eur],
  ])(
    "derives the currency from billing country %s",
    async (country, currency) => {
      const { organization } = await provision(country);

      expect(await storedCurrency(organization.id)).toBe(currency);
    },
  );

  it("keeps an explicit currency over the country default", async () => {
    const { organization } = await provision("NL", Currency.usd);

    expect(await storedCurrency(organization.id)).toBe(Currency.usd);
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

describe("currency locks in Stripe", () => {
  let customerId: string;
  let prices: Awaited<ReturnType<typeof seedPricedCourse>>["prices"];

  beforeEach(async () => {
    customerId = fake.stripe.seedCustomer();
    ({ prices } = await seedPricedCourse());
  });

  const line = () => [{ priceId: prices.eur, quantity: 1 }];

  it.each([
    ["findCurrencyLock", findCurrencyLock],
    ["findCurrencySwitchBlocker", findCurrencySwitchBlocker],
  ] as const)(
    "%s skips Stripe when the currency does not change",
    async (_name, find) => {
      fake.stripe.seedInvoiceItem(customerId, prices.eur);

      await expect(
        find(customerId, Currency.eur, Currency.eur),
      ).resolves.toBeNull();
      expect(fake.requests()).toEqual([]);
    },
  );

  it("finds no lock when nothing is in flight", async () => {
    fake.stripe.seedInvoice(customerId, line(), { status: "paid" });
    fake.stripe.seedQuote({ customerId, status: "canceled", lines: line() });

    await expect(
      findCurrencyLock(customerId, Currency.eur, Currency.usd),
    ).resolves.toBeNull();
  });

  it.each([
    [
      "an open quote",
      () =>
        fake.stripe.seedQuote({ customerId, status: "open", lines: line() }),
      "quote",
    ],
    [
      "a draft quote",
      () =>
        fake.stripe.seedQuote({ customerId, status: "draft", lines: line() }),
      "quote",
    ],
    [
      "a pending invoice item",
      () => fake.stripe.seedInvoiceItem(customerId, prices.eur),
      "invoiceItem",
    ],
    [
      "an open invoice",
      () => fake.stripe.seedInvoice(customerId, line(), { status: "open" }),
      "invoice",
    ],
  ] as const)("finds %s", async (_name, seed, kind) => {
    const id = seed();

    await expect(
      findCurrencyLock(customerId, Currency.eur, Currency.usd),
    ).resolves.toEqual({ kind, id });
  });

  it.each([
    [
      "an open invoice",
      () => fake.stripe.seedInvoice(customerId, line(), { status: "open" }),
      "An invoice in EUR is still open. Pay or cancel it before switching to USD.",
    ],
    [
      "a pending invoice item",
      () => fake.stripe.seedInvoiceItem(customerId, prices.eur),
      "A pending invoice item in EUR blocks the switch. Remove it before switching to USD.",
    ],
  ] as const)("blocks the switch with %s", async (_name, seed, message) => {
    seed();

    await expect(
      findCurrencySwitchBlocker(customerId, Currency.eur, Currency.usd),
    ).resolves.toBe(message);
  });
});
