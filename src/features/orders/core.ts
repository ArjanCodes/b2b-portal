import type { Stripe } from "stripe";
import { customerOrderStatus } from "@/features/billing/status";

const HEAD_OFFICE = "NL";

const EU_STANDARD_VAT_PCT: Record<string, number> = {
  AT: 20,
  BE: 21,
  BG: 20,
  CY: 19,
  CZ: 21,
  DE: 19,
  DK: 25,
  EE: 24,
  ES: 21,
  FI: 25.5,
  FR: 20,
  GR: 24,
  HR: 25,
  HU: 27,
  IE: 23,
  IT: 22,
  LT: 21,
  LU: 17,
  LV: 21,
  MT: 18,
  NL: 21,
  PL: 23,
  PT: 23,
  RO: 21,
  SE: 25,
  SI: 22,
  SK: 23,
};

const EU_VAT_FORMAT = /^([A-Z]{2})[0-9A-Z]{2,12}$/;

export type TaxCalculation = {
  amountTotal: number;
  tax: {
    amount: number;
    pct: number;
    type: "exclusive" | "reverse-charge" | "zero-rated";
  };
};

export type TaxCustomer = { country: string; vatIds: string[] };

export function taxCustomerOf(organization: {
  billingAddress: { country: string };
  taxId: string | null;
}): TaxCustomer {
  return {
    country: organization.billingAddress.country,
    vatIds: organization.taxId ? [organization.taxId] : [],
  };
}

// Mirrors Stripe Tax for the live registrations, NL standard plus Union OSS:
// docs/stripe-tax-fake.md
export function calculateTax(
  customer: TaxCustomer,
  amount: number,
): TaxCalculation {
  const pct = EU_STANDARD_VAT_PCT[customer.country];

  if (pct === undefined) {
    return {
      amountTotal: amount,
      tax: { amount: 0, pct: 0, type: "zero-rated" },
    };
  }

  if (
    customer.country !== HEAD_OFFICE &&
    customer.vatIds.some(isCrossBorderVatId)
  ) {
    return {
      amountTotal: amount,
      tax: { amount: 0, pct: 0, type: "reverse-charge" },
    };
  }

  const taxAmount = Math.round((amount * pct) / 100);
  return {
    amountTotal: amount + taxAmount,
    tax: { amount: taxAmount, pct, type: "exclusive" },
  };
}

function isCrossBorderVatId(value: string): boolean {
  const prefix = EU_VAT_FORMAT.exec(value.replace(/[\s.-]/g, ""))?.[1];
  const country = prefix === "EL" ? "GR" : prefix;
  return (
    country !== undefined &&
    country in EU_STANDARD_VAT_PCT &&
    country !== HEAD_OFFICE
  );
}

export function toOrderConfirmation(invoice: Stripe.Invoice) {
  return {
    number: invoice.number,
    createdAt: invoice.created,
    currency: invoice.currency,
    inReview: invoice.status === "draft" || invoice.status === null,
    statusLabel: customerOrderStatus(invoice.status),
    lineItems: invoice.lines.data.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      amount: item.amount,
    })),
    discounts: (invoice.total_discount_amounts ?? [])
      .filter((discount) => discount.amount > 0)
      .map((discount) => ({ amount: discount.amount })),
    tax: (invoice.total_taxes ?? []).reduce((sum, tax) => sum + tax.amount, 0),
    total: invoice.total,
  };
}
