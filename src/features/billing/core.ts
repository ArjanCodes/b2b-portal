import { config } from "@/config";
import { getVolumeDiscount } from "@/features/billing/discount";
import { logger } from "@/lib/helpers/logger";
import stripe from "@/lib/integrations/stripe";
import { handleOrderPlacedEvent } from "@/lib/integrations/teams";
import { Organization } from "@prisma/client";
import Stripe from "stripe";

/**
 * Finds the applicable coupon based on organization discount and bulk discount.
 * Returns the coupon with the highest discount percentage.
 */
export async function findApplicableCoupon(
  organization: Organization,
  quantity: number,
): Promise<Stripe.Coupon | undefined> {
  const organizationDiscount = organization.discountPercentage || 0;
  const volumeDiscount = getVolumeDiscount(quantity) || 0;
  const maxDiscount = Math.max(organizationDiscount, volumeDiscount);

  if (maxDiscount === 0) {
    return undefined;
  }

  const coupons = await stripe.coupons.list();
  return coupons.data.find((coupon) => coupon.percent_off === maxDiscount);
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
  const invoiceData: Stripe.InvoiceCreateParams = {
    customer: organization.stripeCustomerId!,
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
) {
  const coupon = await findApplicableCoupon(organization, quantity);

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
  const invoice = await stripe.invoices.create(invoiceData);

  await stripe.invoices.addLines(invoice.id, {
    lines: [
      {
        price: (stripeProduct.default_price as Stripe.Price).id,
        quantity,
      },
    ],
  });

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
}): Promise<Stripe.Invoice> {
  const { organization, stripeProduct, quantity, reference } = params;

  let invoiceData = prepareInvoiceData(
    organization,
    stripeProduct,
    quantity,
    reference,
  );

  invoiceData = await applyCouponToInvoice(invoiceData, organization, quantity);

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
  await stripe.invoices.finalizeInvoice(invoice.id);
  await stripe.invoices.sendInvoice(invoice.id);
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
