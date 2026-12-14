import type { Organization } from "@prisma/client";
import type Stripe from "stripe";
import {
  constructInvoice,
  finalizeAndSendInvoiceIfNeeded,
  notifyOrderPlaced,
} from "@/features/billing/core";
import { retrieveInvoice } from "@/features/billing/stripe";
import type { OrderLine } from "@/features/orders/line";
import {
  buildOrderPricing,
  type OrderPricing,
} from "@/features/orders/pricing";
import { getOrderCustomer } from "@/features/orders/stripe";
import { DomainError } from "@/lib/errors";
import { logger } from "@/lib/helpers/logger";

/** The amounts the order page shows, from the same customer details. */
export async function previewOrder(
  organization: Organization,
  line: OrderLine,
  quantity: number,
): Promise<OrderPricing> {
  const customer = organization.stripeCustomerId
    ? await getOrderCustomer(organization.stripeCustomerId)
    : null;

  if (!customer) {
    throw new DomainError("Stripe customer not found");
  }

  return buildOrderPricing({
    unitPriceCents: line.price.amount,
    quantity,
    country: customer.address?.country ?? null,
    vatIds: (customer.tax_ids?.data ?? [])
      .filter((taxId) => taxId.type === "eu_vat")
      .map((taxId) => taxId.value),
    orgDiscountPct: organization.discountPercentage || 0,
    promoDiscountPct: line.promoDiscountPct,
  });
}

/**
 * Invoices the order, tells the team, and finalizes it when the organization's
 * policy says so. Returns the invoice as it stands after that, with its line.
 */
export async function placeOrder(
  organization: Organization,
  line: OrderLine,
  { quantity, reference }: { quantity: number; reference?: string },
): Promise<Stripe.Invoice> {
  const { course, price, promoDiscountPct } = line;

  logger.info(
    `Creating order for ${quantity} x ${course.name} for organization ${organization.id}`,
  );

  const invoice = await constructInvoice({
    organization,
    course,
    price,
    quantity,
    reference,
    promoDiscountPct,
  });

  logger.info(
    `Order created for ${quantity} x ${course.name} for organization ${organization.id}`,
  );

  await notifyOrderPlaced({
    organizationId: organization.id,
    organizationName: organization.name,
    invoiceFinalizationPolicy: organization.invoiceFinalizationPolicy,
    invoiceId: invoice.id,
    quantity,
    productName: course.name,
  });

  await finalizeAndSendInvoiceIfNeeded(invoice, organization);

  return await retrieveInvoice(invoice.id);
}
