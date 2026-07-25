import type { Organization } from "@prisma/client";
import type Stripe from "stripe";
import { config } from "@/config";
import { getEffectiveDiscountWithPromo } from "@/features/billing/discount";
import {
  addInvoiceLine,
  createCoupon,
  createInvoice,
  finalizeAndSendInvoice,
  retrieveCoupon,
} from "@/features/billing/stripe";
import { logger } from "@/lib/helpers/logger";
import { handleOrderPlacedEvent } from "@/lib/integrations/teams";

/**
 * Returns a Stripe coupon for the given percentage, creating it on demand.
 *
 * Coupons use a deterministic id (`org-discount-<pct>`) so a given percentage
 * always maps to the same coupon. This makes the lookup an idempotent
 * retrieve-or-create — no scanning of the (paginated) global coupon list, so it
 * can't silently miss a coupon that fell off the first page, and volume-tier
 * discounts get a coupon created on demand instead of relying on one to
 * pre-exist.
 */
async function getOrCreateCouponForPercentage(
  percentage: number,
): Promise<Stripe.Coupon> {
  const couponId = `org-discount-${String(percentage).replace(".", "-")}`;

  const existing = await retrieveCoupon(couponId);
  if (existing) {
    return existing;
  }

  try {
    return await createCoupon({
      id: couponId,
      percent_off: percentage,
      duration: "forever",
      name: `${percentage}% off`,
    });
  } catch (error) {
    // Lost a create race with a concurrent invoice — re-check before failing.
    const raced = await retrieveCoupon(couponId);
    if (raced) {
      return raced;
    }
    throw error;
  }
}

/**
 * Finds the applicable coupon based on organization, volume, and promo
 * discounts, using the same selection rule as the client-side price preview.
 * Returns the coupon with the highest discount percentage, or undefined when no
 * discount applies.
 */
export async function findApplicableCoupon(
  organization: Organization,
  quantity: number,
  promoDiscountPct: number,
): Promise<Stripe.Coupon | undefined> {
  const { discountPercentage } = getEffectiveDiscountWithPromo(
    quantity,
    organization.discountPercentage || 0,
    promoDiscountPct,
  );

  if (discountPercentage === 0) {
    return undefined;
  }

  return await getOrCreateCouponForPercentage(discountPercentage);
}

/**
 * Calculates the invoice due date based on organization payment terms.
 * Defaults to 14 days if no payment term is specified.
 */
export function calculateDueDate(paymentTermDays: number | null): number {
  const days = paymentTermDays || config.stripe.paymentTermsDays;
  return Math.floor(Date.now() / 1000) + 60 * 60 * 24 * days;
}

/**
 * Prepares the base invoice data structure with payment settings and automatic tax.
 */
export function prepareInvoiceData(
  organization: Organization,
  stripeProduct: Stripe.Product,
  quantity: number,
  reference?: string,
): Stripe.InvoiceCreateParams {
  if (!organization.stripeCustomerId) {
    throw new Error(
      `Organization ${organization.id} has no Stripe customer ID`,
    );
  }

  const invoiceData: Stripe.InvoiceCreateParams = {
    customer: organization.stripeCustomerId,
    collection_method: "send_invoice",
    due_date: calculateDueDate(organization.paymentTermDays),
    description: `${quantity} x ${stripeProduct.name}`,
    auto_advance: false,
    automatic_tax: {
      enabled: true,
    },
    payment_settings: {
      payment_method_types: [...config.stripe.supportedPaymentMethods],
    },
  };

  if (reference) {
    invoiceData.custom_fields = [
      {
        name: "Reference",
        value: reference,
      },
    ];
  }

  return invoiceData;
}

/**
 * Applies the applicable coupon discount to the invoice data.
 */
export async function applyCouponToInvoice(
  invoiceData: Stripe.InvoiceCreateParams,
  organization: Organization,
  quantity: number,
  promoDiscountPct: number,
) {
  const coupon = await findApplicableCoupon(
    organization,
    quantity,
    promoDiscountPct,
  );

  if (coupon) {
    invoiceData.discounts = [{ coupon: coupon.id }];
    logger.info(
      `Applying coupon ${coupon.id} with ${coupon.percent_off}% off to invoice for organization ${organization.id}`,
    );
  }

  return invoiceData;
}

/**
 * Creates an invoice in Stripe with the specified line items.
 */
export async function createInvoiceWithLineItems(
  invoiceData: Stripe.InvoiceCreateParams,
  stripeProduct: Stripe.Product,
  quantity: number,
): Promise<Stripe.Invoice> {
  const invoice = await createInvoice(invoiceData);

  await addInvoiceLine(
    invoice.id,
    (stripeProduct.default_price as Stripe.Price).id,
    quantity,
  );

  return invoice;
}

/**
 * Constructs a complete invoice with all necessary data, discounts, and line items.
 *
 * This function orchestrates the invoice creation process by:
 * 1. Preparing base invoice data
 * 2. Applying applicable coupons
 * 3. Creating the invoice in Stripe
 * 4. Adding line items
 */
export async function constructInvoice(params: {
  organization: Organization;
  stripeProduct: Stripe.Product;
  quantity: number;
  reference?: string;
  promoDiscountPct: number;
}): Promise<Stripe.Invoice> {
  const { organization, stripeProduct, quantity, reference, promoDiscountPct } =
    params;

  let invoiceData = prepareInvoiceData(
    organization,
    stripeProduct,
    quantity,
    reference,
  );

  invoiceData = await applyCouponToInvoice(
    invoiceData,
    organization,
    quantity,
    promoDiscountPct,
  );

  return await createInvoiceWithLineItems(invoiceData, stripeProduct, quantity);
}

/**
 * Finalizes and sends an invoice if automatic finalization is enabled.
 */
export async function finalizeAndSendInvoiceIfNeeded(
  invoice: Stripe.Invoice,
  organization: Organization,
) {
  const shouldAutoFinalize =
    config.featureFlags.automaticallyFinalizeInvoice &&
    organization.invoiceFinalizationPolicy === "AUTOMATIC";

  if (!shouldAutoFinalize) {
    return;
  }

  logger.info(`Finalizing and sending invoice ${invoice.id}`);
  await finalizeAndSendInvoice(invoice.id);
  logger.info(`Invoice ${invoice.id} sent`);
}

/**
 * Sends a notification to MS Teams about the order placement.
 */
export async function notifyOrderPlaced(
  organizationName: string,
  invoiceFinalizationPolicy: string,
  invoiceId: string,
  quantity: number,
  productName: string,
) {
  await handleOrderPlacedEvent(
    organizationName,
    invoiceFinalizationPolicy,
    invoiceId,
    quantity,
    productName,
  );
}
