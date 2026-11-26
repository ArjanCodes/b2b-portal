import type { Stripe } from "stripe";
import { customerOrderStatus } from "@/features/billing/status";
import { euCountries } from "@/lib/helpers/country";

const NL_VAT_RATE = 0.21;

export type TaxCalculation = {
  amountTotal: number;
  tax: {
    amount: number;
    pct: number;
    type: "exclusive" | "reverse-charge" | "zero-rated";
  };
};

export function calculateTax(country: string, amount: number): TaxCalculation {
  if (country === "NL") {
    const taxAmount = Math.round(amount * NL_VAT_RATE);
    return {
      amountTotal: amount + taxAmount,
      tax: { amount: taxAmount, pct: NL_VAT_RATE * 100, type: "exclusive" },
    };
  }

  if (euCountries.includes(country)) {
    return {
      amountTotal: amount,
      tax: { amount: 0, pct: 0, type: "reverse-charge" },
    };
  }

  return {
    amountTotal: amount,
    tax: { amount: 0, pct: 0, type: "zero-rated" },
  };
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
