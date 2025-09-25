"use server";

import { getDiscount } from "@/app/dashboard/(home)/courses/[courseId]/order/discount";
import { config } from "@/config";
import { getOrganizationById } from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { handleOrderPlacedEvent } from "@/lib/ms-teams";
import { ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { createOrderActionSchema } from "@/validations/order";
import { Organization } from "@prisma/client";
import { revalidatePath } from "next/cache";
import Stripe from "stripe";

const SUPPORTED_PAYMENT_METHODS = [
  "card",
  "bancontact",
  "ideal",
  "sepa_debit",
  "customer_balance",
  "link",
  "revolut_pay",
  "eps",
  "giropay",
  "p24",
] as const;

const findApplicableCoupon = async (
  organization: Organization,
  quantity: number,
) => {
  const organizationDiscount = organization.discountPercentage || 0;
  const bulkDiscount = getDiscount(quantity);

  const coupon = ((await stripe.coupons.list()).data || []).find(
    (coupon) =>
      coupon.percent_off === Math.max(organizationDiscount, bulkDiscount),
  );

  return coupon;
};
const constructInvoiceData = async ({
  organization,
  stripeProduct,
  quantity,
  reference,
}: {
  organization: Organization;
  quantity: number;
  reference?: string;
  stripeProduct: Stripe.Product;
}) => {
  const invoiceData: Stripe.InvoiceCreateParams = {
    customer: organization.stripeCustomerId!,
    collection_method: "send_invoice",
    due_date:
      Math.floor(Date.now() / 1000) +
      60 * 60 * 24 * organization.paymentTermDays,
    description: `${quantity} x ${stripeProduct.name}`,
    auto_advance: false,
    automatic_tax: {
      enabled: true,
    },
    payment_settings: {
      payment_method_types: [...SUPPORTED_PAYMENT_METHODS],
    },
  };

  const coupon = await findApplicableCoupon(organization, quantity);

  if (coupon) {
    invoiceData.discounts = [{ coupon: coupon.id }];
    logger.info(
      `Applying coupon ${coupon.id} with ${coupon.percent_off}% off to invoice for organization ${organization.id}`,
    );
  }

  if (reference) {
    invoiceData.custom_fields = [
      {
        name: "Reference",
        value: reference,
      },
    ];
  }

  const invoice = await stripe.invoices.create(invoiceData);

  // Add the line item to the invoice
  await stripe.invoices.addLines(invoice.id, {
    lines: [
      {
        price: (stripeProduct.default_price as Stripe.Price).id,
        quantity,
      },
    ],
  });

  return invoice;
};

export const createOrderAction = authActionClient
  .schema(createOrderActionSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { user } = ctx;

    const organization = await getOrganizationById(user.organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    if (!organization.active) {
      throw new ActionError(
        "Your organization is not active yet. Please wait for your account to be approved to take this action.",
      );
    }

    const { stripeCustomerId } = organization;

    if (!stripeCustomerId) {
      throw new ActionError("Stripe customer ID not found");
    }

    const { stripeProductId, quantity, reference } = parsedInput;

    // Retrieve the stripe product
    const stripeProduct = await stripe.products.retrieve(stripeProductId, {
      expand: ["default_price"],
    });

    if (!stripeProduct) {
      throw new ActionError("Course not found");
    }

    logger.info(
      `Creating order for ${quantity} x ${stripeProduct.name} for organization ${organization.id}`,
    );

    // Create the invoice
    const invoice = await constructInvoiceData({
      organization,
      stripeProduct,
      quantity,
      reference,
    });

    if (!invoice) {
      throw new ActionError("Failed to create invoice");
    }

    logger.info(
      `Order created for ${quantity} x ${stripeProduct.name} for organization ${organization.id}`,
    );

    // Send Teams message
    await handleOrderPlacedEvent(organization, invoice);

    if (
      config.featureFlags.automaticallyFinalizeInvoice &&
      organization.invoiceFinalizationPolicy === "AUTOMATIC"
    ) {
      logger.info(`Finalizing and sending invoice ${invoice.id}`);
      // Finalize the invoice
      await stripe.invoices.finalizeInvoice(invoice.id);
      // Send the invoice
      await stripe.invoices.sendInvoice(invoice.id);
      logger.info(`Invoice ${invoice.id} sent`);
    }

    revalidatePath("/dashboard");

    return { invoice: JSON.parse(JSON.stringify(invoice)) };
  });
