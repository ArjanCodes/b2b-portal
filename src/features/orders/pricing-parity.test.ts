import type { Currency, Organization, Price } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PromoCodeStatus } from "@/features/orders/pricing";
import { euCountries } from "@/lib/helpers/country";
import { FakeServices } from "../../../tests/fakes/fake-services";

vi.mock("@/emails/seats-available", () => ({ default: vi.fn() }));

type PromoCase =
  | { kind: "none" }
  | { kind: "percent"; percentOff: number; validated: boolean }
  | { kind: "amount-off"; amountOff: number };

type Case = {
  currency: Currency;
  country: string;
  taxId: string | null;
  quantity: number;
  orgDiscountPct: number;
  promo: PromoCase;
};

const UNIT_PRICE: Record<Currency, number> = { eur: 49999, usd: 54999 };

const COUNTRIES = [
  { country: "NL", taxId: null },
  { country: "NL", taxId: "NL123456789B01" },
  { country: "DE", taxId: "DE123456789" },
  { country: "DE", taxId: null },
  { country: "US", taxId: null },
];
const QUANTITIES = [1, 5, 10, 25];
const ORG_DISCOUNTS = [0, 12.5];
const PROMOS: PromoCase[] = [
  { kind: "none" },
  { kind: "percent", percentOff: 0, validated: true },
  { kind: "percent", percentOff: 17, validated: true },
  { kind: "percent", percentOff: 40, validated: true },
  { kind: "percent", percentOff: 40, validated: false },
  { kind: "amount-off", amountOff: 2500 },
];

const CASES: Case[] = (["eur", "usd"] as const).flatMap((currency) =>
  COUNTRIES.flatMap(({ country, taxId }) =>
    QUANTITIES.flatMap((quantity) =>
      ORG_DISCOUNTS.flatMap((orgDiscountPct) =>
        PROMOS.map((promo) => ({
          currency,
          country,
          taxId,
          quantity,
          orgDiscountPct,
          promo,
        })),
      ),
    ),
  ),
);

function describeCase(c: Case): string {
  const promo =
    c.promo.kind === "none"
      ? "no promo"
      : c.promo.kind === "percent"
        ? `${c.promo.percentOff}% promo${c.promo.validated ? "" : " (unvalidated)"}`
        : `${c.promo.amountOff} off promo`;
  const taxId = c.taxId ? " with VAT id" : "";
  return `${c.currency} ${c.country}${taxId} qty ${c.quantity} org ${c.orgDiscountPct}% ${promo}`;
}

let fake: FakeServices;
let stripe: typeof import("@/lib/integrations/stripe").default;
let constructInvoice: typeof import("@/features/billing/core").constructInvoice;
let orderStripe: typeof import("@/features/orders/stripe");
let pricing: typeof import("@/features/orders/pricing");

beforeAll(async () => {
  fake = await new FakeServices().start();
  process.env.STRIPE_SECRET_KEY = "sk_test_fake";
  process.env.STRIPE_API_BASE_URL = fake.stripeUrl;

  stripe = (await import("@/lib/integrations/stripe")).default;
  constructInvoice = (await import("@/features/billing/core")).constructInvoice;
  orderStripe = await import("@/features/orders/stripe");
  pricing = await import("@/features/orders/pricing");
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
      country: c.country,
    },
    billingEmail: null,
    taxId: c.taxId,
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

async function validatePromo(
  code: string | undefined,
  validated: boolean,
  customerId: string,
): Promise<{ status: PromoCodeStatus; pct: number; couponId?: string }> {
  if (!code || !validated) {
    return { status: "idle", pct: 0 };
  }
  try {
    const resolved = await orderStripe.resolvePromoCode(code, customerId);
    const [promotionCode] = (
      await stripe.promotionCodes.list({ code, limit: 1 })
    ).data;
    const coupon = promotionCode.promotion.coupon;
    return {
      status: "valid",
      pct: resolved.percentOff,
      couponId: typeof coupon === "string" ? coupon : coupon?.id,
    };
  } catch {
    return { status: "invalid", pct: 0 };
  }
}

async function stripeCouponValue(
  customerId: string,
  couponId: string,
  price: Price,
  quantity: number,
): Promise<number> {
  const probe = await stripe.invoices.create({
    customer: customerId,
    currency: price.currency,
    discounts: [{ coupon: couponId }],
  });
  await stripe.invoices.addLines(probe.id, {
    lines: [{ pricing: { price: price.stripePriceId }, quantity }],
  });
  const invoice = await stripe.invoices.retrieve(probe.id);
  return (invoice.total_discount_amounts ?? []).reduce(
    (sum, discount) => sum + discount.amount,
    0,
  );
}

async function placeOrder(c: Case) {
  fake.reset();

  const customerId = fake.stripe.seedCustomer({
    name: "Parity BV",
    address: { country: c.country },
  });
  if (c.taxId) {
    await stripe.customers.createTaxId(customerId, {
      type: "eu_vat",
      value: c.taxId,
    });
  }
  const { priceId } = fake.stripe.seedProduct({
    name: "Course",
    currency: c.currency,
    unitAmount: UNIT_PRICE[c.currency],
  });
  const price: Price = {
    stripePriceId: priceId,
    amount: UNIT_PRICE[c.currency],
    currency: c.currency,
  };
  const organization = organizationFor(c, customerId);

  const typedCode = seedPromo(c.promo);
  const promo = await validatePromo(
    typedCode,
    c.promo.kind !== "percent" || c.promo.validated,
    customerId,
  );

  const preview = pricing.buildOrderPricing({
    unitPriceCents: price.amount,
    quantity: c.quantity,
    country: c.country,
    orgDiscountPct: organization.discountPercentage || 0,
    promoDiscountPct: promo.status === "valid" ? promo.pct : 0,
  });

  const promoDiscountPct = await orderStripe.resolvePromoDiscountPct(
    pricing.submittablePromoCode(promo.status, typedCode),
    customerId,
  );
  const created = await constructInvoice({
    organization,
    course: { name: "Course" },
    price,
    quantity: c.quantity,
    promoDiscountPct,
  });
  const invoice = await stripe.invoices.retrieve(created.id);

  const promoValue =
    promo.status === "valid" && promo.couponId
      ? await stripeCouponValue(customerId, promo.couponId, price, c.quantity)
      : 0;

  return { preview, invoice, promo, promoValue };
}

describe("order preview matches the Stripe invoice", () => {
  it.each(
    CASES.map((c) => [describeCase(c), c] as const),
  )("%s", async (_name, c) => {
    const { preview, invoice, promo, promoValue } = await placeOrder(c);

    const invoiceDiscount = (invoice.total_discount_amounts ?? []).reduce(
      (sum, discount) => sum + discount.amount,
      0,
    );

    expect({
      currency: invoice.currency,
      lineItem: invoice.subtotal,
      discount: invoiceDiscount,
      subtotal: invoice.total_excluding_tax,
    }).toEqual({
      currency: c.currency,
      lineItem: preview.lineItem,
      discount: preview.discount.amount,
      subtotal: preview.subtotal,
    });

    expect(invoice.automatic_tax.enabled).toBe(true);

    if (promo.status === "valid") {
      expect(
        { acceptedPromoDiscount: preview.discount.amount },
        "a promo code shown as valid must take off at least what its Stripe coupon takes off",
      ).toEqual({
        acceptedPromoDiscount: Math.max(preview.discount.amount, promoValue),
      });
    }
  });
});

function invoiceTax(
  invoice: Awaited<ReturnType<typeof placeOrder>>["invoice"],
) {
  return {
    tax: (invoice.total_taxes ?? []).reduce((sum, tax) => sum + tax.amount, 0),
    total: invoice.total,
  };
}

const isEuConsumer = (c: Case) =>
  euCountries.includes(c.country) && c.country !== "NL" && !c.taxId;

describe("order preview tax matches Stripe Tax on the invoice", () => {
  it.each(
    CASES.filter((c) => !isEuConsumer(c)).map(
      (c) => [describeCase(c), c] as const,
    ),
  )("%s", async (_name, c) => {
    const { preview, invoice } = await placeOrder(c);

    expect(invoice.automatic_tax.status).toBe("complete");
    expect(invoiceTax(invoice)).toEqual({
      tax: preview.tax.amount,
      total: preview.total,
    });
  });

  it.each(
    CASES.filter(isEuConsumer).map((c) => [describeCase(c), c] as const),
  )("EU customer without a VAT id, as it is today: %s", async (_name, c) => {
    const { preview, invoice } = await placeOrder(c);

    expect(invoice.automatic_tax.status).toBe("complete");
    expect(preview.tax.amount).toBe(0);
    expect(invoiceTax(invoice).tax).toBeGreaterThan(0);
  });

  const euConsumer = CASES.find(isEuConsumer);
  it.fails("known difference: the preview reverse charges an EU customer without a VAT id, Stripe charges VAT", async () => {
    if (!euConsumer) {
      return;
    }
    const { preview, invoice } = await placeOrder(euConsumer);

    expect(invoiceTax(invoice).tax).toBe(preview.tax.amount);
  });
});
