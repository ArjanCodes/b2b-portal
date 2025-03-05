"use server";

import { getDiscount } from "@/app/dashboard/(home)/courses/[courseId]/order/discount";
import { config } from "@/config";
import { getOrganizationById } from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { handleOrderPlacedEvent } from "@/lib/ms-teams";
import { ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { createOrderActionSchema } from "@/validations/order";
import { revalidatePath } from "next/cache";
import Stripe from "stripe";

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
    const invoiceData: Stripe.InvoiceCreateParams = {
      customer: stripeCustomerId,
      collection_method: "send_invoice",
      due_date:
        Math.floor(Date.now() / 1000) +
        60 * 60 * 24 * (organization.paymentTermDays || 14), // 14 days
      description: `${quantity} x ${stripeProduct.name}`,
      auto_advance: false,
      automatic_tax: {
        enabled: true,
      },
      payment_settings: {
        payment_method_types: [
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
        ],
      },
    };

    const coupons = (await stripe.coupons.list()).data;

    if (!config.featureFlags.seatDiscountTiersEnabled && quantity >= 2) {
      invoiceData.discounts = [
        {
          coupon: coupons.find((coupon) => coupon.name === "EARLYBIRD")?.id,
        },
      ];
    }

    if (config.featureFlags.seatDiscountTiersEnabled && quantity >= 5) {
      const discountPercentage = getDiscount(quantity);

      if (!discountPercentage) {
        return;
      }

      const coupon = coupons.find(
        (coupon) => coupon.percent_off === discountPercentage,
      );

      if (coupon) {
        invoiceData.discounts = [
          {
            coupon: coupon.id,
          },
        ];
      }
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

    logger.info(
      `Order created for ${quantity} x ${stripeProduct.name} for organization ${organization.id}`,
    );

    // Send Teams message
    await handleOrderPlacedEvent(organization, invoice);

    if (config.featureFlags.automaticallyFinalizeInvoice) {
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
