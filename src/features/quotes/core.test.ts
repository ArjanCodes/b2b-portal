import type { Organization } from "@prisma/client";
import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findApplicableCoupon } from "@/features/billing/core";
import {
  buildQuoteParams,
  generatedInvoiceOf,
  toQuoteView,
} from "@/features/quotes/core";
import { DomainError } from "@/lib/errors";

vi.mock("@/features/billing/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/billing/core")>()),
  findApplicableCoupon: vi.fn(),
}));

const mockFindApplicableCoupon = vi.mocked(findApplicableCoupon);

const FROZEN_NOW_ISO = "2026-01-01T00:00:00.000Z";
const NOW_SECONDS = Date.parse(FROZEN_NOW_ISO) / 1000;
const DAY_SECONDS = 86_400;

function makeOrganization(overrides: Partial<Organization> = {}): Organization {
  return {
    id: "org_1",
    name: "Acme Corp",
    stripeCustomerId: "cus_123",
    discountPercentage: 0,
    paymentTermDays: null,
    invoiceFinalizationPolicy: "AUTOMATIC",
    ...overrides,
  } as Organization;
}

function makeQuote(overrides: Partial<Stripe.Quote> = {}): Stripe.Quote {
  return {
    id: "qt_1",
    object: "quote",
    status: "open",
    number: "QT-0001",
    amount_subtotal: 100_000,
    amount_total: 90_000,
    currency: "eur",
    customer: "cus_123",
    created: NOW_SECONDS - DAY_SECONDS,
    expires_at: NOW_SECONDS + 30 * DAY_SECONDS,
    invoice: null,
    metadata: {},
    status_transitions: {
      finalized_at: NOW_SECONDS - DAY_SECONDS,
      accepted_at: null,
      canceled_at: null,
    },
    ...overrides,
  } as Stripe.Quote;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(FROZEN_NOW_ISO));
  mockFindApplicableCoupon.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("buildQuoteParams", () => {
  it("throws DomainError when the organization has no Stripe customer", async () => {
    await expect(
      buildQuoteParams({
        organization: makeOrganization({ stripeCustomerId: null }),
        priceId: "price_1",
        quantity: 5,
      }),
    ).rejects.toThrow(DomainError);
  });

  it("builds send-invoice quote params mirroring direct orders", async () => {
    const params = await buildQuoteParams({
      organization: makeOrganization(),
      priceId: "price_1",
      quantity: 3,
    });

    expect(params).toEqual(
      expect.objectContaining({
        customer: "cus_123",
        line_items: [{ price: "price_1", quantity: 3 }],
        collection_method: "send_invoice",
        automatic_tax: { enabled: true },
        invoice_settings: { days_until_due: 30 },
        expires_at: NOW_SECONDS + 30 * DAY_SECONDS,
      }),
    );
  });

  it("quotes the given price", async () => {
    const params = await buildQuoteParams({
      organization: makeOrganization(),
      priceId: "price_usd",
      quantity: 4,
    });

    expect(params.line_items).toEqual([{ price: "price_usd", quantity: 4 }]);
  });

  it("uses the organization's payment terms for days_until_due", async () => {
    const params = await buildQuoteParams({
      organization: makeOrganization({ paymentTermDays: 45 }),
      priceId: "price_1",
      quantity: 3,
    });

    expect(params.invoice_settings).toEqual({ days_until_due: 45 });
  });

  it("honors a custom expiry window", async () => {
    const params = await buildQuoteParams({
      organization: makeOrganization(),
      priceId: "price_1",
      quantity: 3,
      expiresInDays: 60,
    });

    expect(params.expires_at).toBe(NOW_SECONDS + 60 * DAY_SECONDS);
  });

  it("applies the coupon resolved by findApplicableCoupon", async () => {
    const organization = makeOrganization({ discountPercentage: 5 });
    mockFindApplicableCoupon.mockResolvedValue({
      id: "org-discount-15",
    } as Stripe.Coupon);

    const params = await buildQuoteParams({
      organization,
      priceId: "price_1",
      quantity: 10,
      promoDiscountPct: 20,
    });

    expect(mockFindApplicableCoupon).toHaveBeenCalledWith(organization, 10, 20);
    expect(params.discounts).toEqual([{ coupon: "org-discount-15" }]);
  });

  it("defaults the promo discount to 0 and omits discounts when no coupon applies", async () => {
    const organization = makeOrganization();

    const params = await buildQuoteParams({
      organization,
      priceId: "price_1",
      quantity: 2,
    });

    expect(mockFindApplicableCoupon).toHaveBeenCalledWith(organization, 2, 0);
    expect(params).not.toHaveProperty("discounts");
  });

  it("carries the reference onto the quote and its metadata", async () => {
    const params = await buildQuoteParams({
      organization: makeOrganization(),
      priceId: "price_1",
      quantity: 3,
      reference: "PO-42",
    });

    expect(params.description).toBe("PO-42");
    expect(params.metadata).toEqual(
      expect.objectContaining({ reference: "PO-42" }),
    );
  });

  it("leaves description unset without a reference", async () => {
    const params = await buildQuoteParams({
      organization: makeOrganization(),
      priceId: "price_1",
      quantity: 3,
    });

    expect(params.description).toBeUndefined();
  });
});

describe("toQuoteView", () => {
  it("maps quote fields, keeping amounts in cents and timestamps in unix seconds", () => {
    const view = toQuoteView(makeQuote());

    expect(view).toEqual({
      id: "qt_1",
      number: "QT-0001",
      statusLabel: "Open",
      amountTotal: 90_000,
      currency: "eur",
      expiresAt: NOW_SECONDS + 30 * DAY_SECONDS,
      createdAt: NOW_SECONDS - DAY_SECONDS,
      lineSummary: "No lines",
      courseName: null,
      seats: 0,
      customerId: "cus_123",
      hasPdf: true,
    });
  });

  it.each([
    ["a draft", { finalized_at: null, canceled_at: null }, false],
    [
      "a draft canceled before finalization",
      { finalized_at: null, canceled_at: NOW_SECONDS },
      false,
    ],
    [
      "a quote canceled after finalization",
      { finalized_at: NOW_SECONDS - DAY_SECONDS, canceled_at: NOW_SECONDS },
      true,
    ],
  ])("sets hasPdf from finalization for %s", (_, transitions, hasPdf) => {
    const view = toQuoteView(
      makeQuote({
        status: transitions.canceled_at ? "canceled" : "draft",
        status_transitions: { accepted_at: null, ...transitions },
      }),
    );

    expect(view.hasPdf).toBe(hasPdf);
  });

  const lineItem = (quantity: number | null, description: string) =>
    ({ quantity, description }) as Stripe.LineItem;

  const lineItems = (data: Stripe.LineItem[]) =>
    ({ object: "list", data }) as Stripe.ApiList<Stripe.LineItem>;

  it("reads the course and seat count from the line items", () => {
    const view = toQuoteView(
      makeQuote({
        line_items: lineItems([
          lineItem(3, "Pro Course"),
          lineItem(null, "Extra"),
        ]),
      }),
    );

    expect({ courseName: view.courseName, seats: view.seats }).toEqual({
      courseName: "Pro Course",
      seats: 3,
    });
  });

  it.each([
    ["one line", lineItems([lineItem(3, "Pro Course")]), "3 × Pro Course"],
    [
      "several lines",
      lineItems([lineItem(3, "Pro Course"), lineItem(null, "")]),
      "3 × Pro Course, 1 × seats",
    ],
    ["no lines", lineItems([]), "No lines"],
    ["unexpanded line items", undefined, "No lines"],
  ])("summarizes %s", (_, line_items, lineSummary) => {
    expect(toQuoteView(makeQuote({ line_items })).lineSummary).toBe(
      lineSummary,
    );
  });

  it.each([
    ["a customer id", "cus_123", "cus_123"],
    ["an expanded customer", { id: "cus_456" } as Stripe.Customer, "cus_456"],
    ["no customer", null, null],
  ])("resolves the customer id from %s", (_, customer, customerId) => {
    expect(toQuoteView(makeQuote({ customer })).customerId).toBe(customerId);
  });

  it("coerces a missing quote number to an empty string", () => {
    expect(toQuoteView(makeQuote({ number: null })).number).toBe("");
  });

  it.each([
    ["draft", "Draft"],
    ["accepted", "Accepted"],
    ["canceled", "Canceled"],
  ] as const)("labels a %s quote as %s", (status, label) => {
    expect(toQuoteView(makeQuote({ status })).statusLabel).toBe(label);
  });

  it("labels an open quote past its expiry as Expired", () => {
    const view = toQuoteView(
      makeQuote({ status: "open", expires_at: NOW_SECONDS - DAY_SECONDS }),
    );

    expect(view.statusLabel).toBe("Expired");
  });

  it("keeps an accepted quote Accepted even past its expiry", () => {
    const view = toQuoteView(
      makeQuote({ status: "accepted", expires_at: NOW_SECONDS - DAY_SECONDS }),
    );

    expect(view.statusLabel).toBe("Accepted");
  });

  it("keeps the quote's own currency", () => {
    expect(toQuoteView(makeQuote({ currency: "usd" })).currency).toBe("usd");
  });

  it("throws DomainError when the quote has no currency", () => {
    expect(() => toQuoteView(makeQuote({ currency: null }))).toThrow(
      DomainError,
    );
  });
});

describe("generatedInvoiceOf", () => {
  it("returns the expanded invoice object", () => {
    const invoice = { id: "in_1", object: "invoice" } as Stripe.Invoice;

    expect(generatedInvoiceOf(makeQuote({ invoice }))).toBe(invoice);
  });

  it("throws DomainError when no invoice was generated", () => {
    expect(() => generatedInvoiceOf(makeQuote({ invoice: null }))).toThrow(
      DomainError,
    );
  });

  it("throws DomainError when the invoice was not expanded", () => {
    expect(() => generatedInvoiceOf(makeQuote({ invoice: "in_1" }))).toThrow(
      DomainError,
    );
  });

  it("throws DomainError when the invoice was deleted", () => {
    const deleted = {
      id: "in_1",
      object: "invoice",
      deleted: true,
    } as Stripe.DeletedInvoice;

    expect(() => generatedInvoiceOf(makeQuote({ invoice: deleted }))).toThrow(
      DomainError,
    );
  });
});
