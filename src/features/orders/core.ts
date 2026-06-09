import type { Stripe } from "stripe";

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
      amount: Number(item.unit_amount_excluding_tax!) * item.quantity!,
    })),
    discounts: (invoice.total_discount_amounts ?? []).map((discount) => ({
      amount: discount.amount,
    })),
    tax: invoice.tax,
    total: invoice.total,
  };
}
