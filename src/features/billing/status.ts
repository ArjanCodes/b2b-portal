import type Stripe from "stripe";

const CUSTOMER_ORDER_STATUS: Record<Stripe.Invoice.Status, string> = {
  draft: "In review",
  open: "Awaiting payment",
  paid: "Paid",
  void: "Cancelled",
  uncollectible: "Unpaid",
};

export const customerOrderStatus = (status: Stripe.Invoice.Status | null) =>
  CUSTOMER_ORDER_STATUS[status ?? "draft"];
