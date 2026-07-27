import type { Stripe } from "stripe";
import { euCountries } from "@/lib/helpers/country";

const NL_VAT_RATE = 0.21;

export type TaxCalculation = {
  amountTotal: number;
  tax: {
    amount: number;
    /** The applied rate as a display percentage, e.g. 21 for NL VAT. */
    pct: number;
    type: "exclusive" | "reverse-charge" | "zero-rated";
  };
};

/**
 * Computes VAT for an order from the customer's billing country:
 * - NL: 21% exclusive VAT.
 * - Other EU: reverse-charge (0).
 * - Outside EU: zero-rated (0).
 * Amounts are in minor units (cents).
 */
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

/**
 * Maps a Stripe invoice into a render-ready order confirmation view model.
 * Amounts are left in minor units (cents) so the view can format them with the
 * shared currency helpers; only the line-item math and status label are
 * computed here.
 */
export function toOrderConfirmation(invoice: Stripe.Invoice) {
  return {
    number: invoice.number,
    createdAt: invoice.created,
    currency: invoice.currency,
    statusLabel:
      invoice.status === "open" || invoice.status === "draft"
        ? "in review"
        : invoice.status,
    lineItems: invoice.lines.data.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      amount:
        Number(item.pricing?.unit_amount_decimal ?? 0) * (item.quantity ?? 0),
    })),
    discounts: (invoice.total_discount_amounts ?? []).map((discount) => ({
      amount: discount.amount,
    })),
    tax: (invoice.total_taxes ?? []).reduce((sum, tax) => sum + tax.amount, 0),
    total: invoice.total,
  };
}
