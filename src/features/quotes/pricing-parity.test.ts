import type { Course, Currency, Organization } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FakeServices } from "../../../tests/fakes/fake-services";

vi.mock("@/emails/seats-available", () => ({ default: vi.fn() }));

const { courses } = vi.hoisted(() => ({
  courses: new Map<string, unknown>(),
}));

vi.mock("@/features/courses/db", () => ({
  getCourseByStripeId: async (stripeProductId: string) =>
    courses.get(stripeProductId) ?? null,
}));

type PromoCase =
  | { kind: "none" }
  | { kind: "percent"; percentOff: number }
  | { kind: "amount-off"; amountOff: number };

type Case = {
  currency: Currency;
  quantity: number;
  orgDiscountPct: number;
  promo: PromoCase;
};

const UNIT_PRICE: Record<Currency, number> = { eur: 49999, usd: 54999 };

const QUANTITIES = [1, 5, 10, 25];
const ORG_DISCOUNTS = [0, 12.5];
const PROMOS: PromoCase[] = [
  { kind: "none" },
  { kind: "percent", percentOff: 0 },
  { kind: "percent", percentOff: 17 },
  { kind: "percent", percentOff: 40 },
  { kind: "amount-off", amountOff: 2500 },
];

const CASES: Case[] = (["eur", "usd"] as const).flatMap((currency) =>
  QUANTITIES.flatMap((quantity) =>
    ORG_DISCOUNTS.flatMap((orgDiscountPct) =>
      PROMOS.map((promo) => ({ currency, quantity, orgDiscountPct, promo })),
    ),
  ),
);

function describeCase(c: Case): string {
  const promo =
    c.promo.kind === "none"
      ? "no promo"
      : c.promo.kind === "percent"
        ? `${c.promo.percentOff}% promo`
        : `${c.promo.amountOff} off promo`;
  return `${c.currency} qty ${c.quantity} org ${c.orgDiscountPct}% ${promo}`;
}

let fake: FakeServices;
let stripe: typeof import("@/lib/integrations/stripe").default;
let constructInvoice: typeof import("@/features/billing/core").constructInvoice;
let resolveOrderLine: typeof import("@/features/orders/line").resolveOrderLine;
let quotes: typeof import("@/features/quotes/core");

beforeAll(async () => {
  fake = await new FakeServices().start();
  process.env.STRIPE_SECRET_KEY = "sk_test_fake";
  process.env.STRIPE_API_BASE_URL = fake.stripeUrl;

  stripe = (await import("@/lib/integrations/stripe")).default;
  constructInvoice = (await import("@/features/billing/core")).constructInvoice;
  resolveOrderLine = (await import("@/features/orders/line")).resolveOrderLine;
  quotes = await import("@/features/quotes/core");
});

afterAll(async () => {
  await fake.stop();
});

function organizationFor(c: Case, stripeCustomerId: string): Organization {
  return {
    id: "org_parity",
    name: "Parity BV",
    stripeCustomerId,
    appId: "app_parity",
    apiKey: null,
    seatAccessPolicy: "INVOICE_FINALIZED",
    invoiceFinalizationPolicy: "MANUAL",
    paymentTermDays: 30,
    currency: c.currency,
    billingAddress: {
      line1: "Main 1",
      line2: null,
      city: "City",
      state: null,
      postalCode: "1000",
      country: "NL",
    },
    billingEmail: null,
    taxId: null,
    discountPercentage: c.orgDiscountPct || null,
    status: "ACTIVE",
    createdAt: null,
    notes: null,
  };
}

function seedPromo(promo: PromoCase): string | undefined {
  if (promo.kind === "none") {
    return undefined;
  }
  const code = "PARITY";
  if (promo.kind === "percent") {
    fake.stripe.seedPromotionCode({ code, percentOff: promo.percentOff });
  } else {
    const couponId = fake.stripe.seedCoupon({ amountOff: promo.amountOff });
    fake.stripe.seedPromotionCode({ code, couponId });
  }
  return code;
}

function seedCase(c: Case) {
  fake.reset();
  courses.clear();

  const customerId = fake.stripe.seedCustomer({
    name: "Parity BV",
    address: { country: "NL" },
  });
  const { productId, priceId } = fake.stripe.seedProduct({
    name: "Course",
    currency: c.currency,
    unitAmount: UNIT_PRICE[c.currency],
  });
  courses.set(productId, {
    id: "course_parity",
    name: "Course",
    stripeProductId: productId,
    archived: false,
    prices: [
      {
        stripePriceId: priceId,
        amount: UNIT_PRICE[c.currency],
        currency: c.currency,
      },
    ],
  } as Course);

  return {
    organization: organizationFor(c, customerId),
    input: { stripeProductId: productId, promoCode: seedPromo(c.promo) },
  };
}

async function directOrder(c: Case) {
  const { organization, input } = seedCase(c);
  const { course, price, promoDiscountPct } = await resolveOrderLine(
    organization,
    input,
  );
  const created = await constructInvoice({
    organization,
    course,
    price,
    quantity: c.quantity,
    promoDiscountPct,
  });
  const invoice = await stripe.invoices.retrieve(created.id);
  const discount = (invoice.total_discount_amounts ?? []).reduce(
    (sum, amount) => sum + amount.amount,
    0,
  );

  return {
    currency: invoice.currency,
    lineItem: invoice.subtotal,
    discount,
    subtotal: invoice.total_excluding_tax,
    tax: invoice.total - (invoice.total_excluding_tax ?? 0),
    automaticTax: invoice.automatic_tax.enabled,
  };
}

async function customerQuote(c: Case) {
  const { organization, input } = seedCase(c);
  const { price, promoDiscountPct } = await resolveOrderLine(
    organization,
    input,
  );
  const finalized = await quotes.createFinalizedQuote(
    await quotes.buildQuoteParams({
      organization,
      priceId: price.stripePriceId,
      quantity: c.quantity,
      promoDiscountPct,
    }),
  );
  const quote = await stripe.quotes.retrieve(finalized.id);

  return {
    currency: quote.currency,
    lineItem: quote.amount_subtotal,
    discount: quote.total_details.amount_discount,
    subtotal: quote.amount_total - quote.total_details.amount_tax,
    tax: quote.total_details.amount_tax,
    automaticTax: quote.automatic_tax.enabled,
  };
}

describe("a customer quote costs the same as a direct order", () => {
  it.each(CASES.map((c) => [describeCase(c), c] as const))(
    "%s",
    async (_name, c) => {
      const order = await directOrder(c);
      const quote = await customerQuote(c);

      expect(quote).toEqual(order);
      expect(order.lineItem).toBe(UNIT_PRICE[c.currency] * c.quantity);
      expect(order.tax).toBeGreaterThan(0);
    },
  );
});
