"use server";

import {
  constructInvoice,
  finalizeAndSendInvoiceIfNeeded,
  notifyOrderPlaced,
} from "@/lib/helpers/invoice-creation";
import { logger } from "@/lib/logger";
import { ActionError, activeOrganizationActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { createOrderActionSchema } from "@/validations/order";
import { revalidatePath } from "next/cache";

export const createOrderAction = activeOrganizationActionClient
  .schema(createOrderActionSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { organization } = ctx;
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

    // Create the invoice with all necessary data
    const invoice = await constructInvoice({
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

    // Send Teams notification
    await notifyOrderPlaced(
      organization.name,
      organization.invoiceFinalizationPolicy,
      invoice.id,
      quantity,
      stripeProduct.name,
    );

    // Finalize and send invoice if automatic finalization is enabled
    await finalizeAndSendInvoiceIfNeeded(invoice, organization);

    revalidatePath("/dashboard");

    return { invoice: JSON.parse(JSON.stringify(invoice)) };
  });
