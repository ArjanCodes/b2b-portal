"use server";

import { revalidatePath } from "next/cache";
import type Stripe from "stripe";
import { z } from "zod";
import {
  constructInvoice,
  finalizeAndSendInvoiceIfNeeded,
  notifyOrderPlaced,
} from "@/features/billing/core";
import { createOrderActionSchema } from "@/features/orders/schema";
import { euCountries } from "@/lib/helpers/country";
import { logger } from "@/lib/helpers/logger";
import stripe from "@/lib/integrations/stripe";
import {
  ActionError,
  activeOrganizationActionClient,
  authActionClient,
} from "@/lib/safe-action";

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

// --- tax (was actions/order/tax.ts) ---

const calculateTaxSchema = z.object({
  customerId: z.string(),
  productId: z.string(),
  quantity: z.number().int().positive(),
  amount: z.number().int().positive(),
  currency: z.string().length(3),
});

export const calculateTaxAction = authActionClient
  .schema(calculateTaxSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { organization } = ctx;

    const { stripeCustomerId } = organization;

    if (!stripeCustomerId) {
      throw new ActionError("Stripe customer ID not found");
    }

    const { customerId, productId, amount } = parsedInput;

    const product = await stripe.products.retrieve(productId);
    const customer = (await stripe.customers.retrieve(
      customerId,
    )) as Stripe.Customer;

    if (!product) {
      throw new ActionError("Product not found");
    }

    if (!customer) {
      throw new ActionError("Customer not found");
    }

    const country = customer.address?.country || "NL";

    if (country === "NL") {
      logger.info(`Calculating tax for customer in NL`);
      const taxRate = 0.21;
      const taxAmount = Math.round(amount * taxRate);

      return {
        amountTotal: amount + taxAmount,
        tax: {
          amount: taxAmount,
          type: "exclusive" as const,
        },
      };
    } else if (euCountries.includes(country)) {
      logger.info(`Calculating tax for customer in EU`);
      return {
        amountTotal: amount,
        tax: {
          amount: 0,
          type: "reverse-charge" as const,
        },
      };
    } else {
      logger.info(`Calculating tax for customer outside EU`);
      return {
        amountTotal: amount,
        tax: {
          amount: 0,
          type: "zero-rated" as const,
        },
      };
    }
  });

// --- promo code (was actions/order/validate-promo-code.ts) ---

const validatePromoCodeSchema = z.object({
  promoCode: z.string().min(1, "Promotion code is required"),
  customerId: z.string().optional(),
});

export const validatePromoCodeAction = authActionClient
  .schema(validatePromoCodeSchema)
  .action(async ({ parsedInput: { promoCode, customerId }, ctx }) => {
    try {
      // Search for the promotion code in Stripe
      const promotionCodes = await stripe.promotionCodes.list({
        code: promoCode,
        active: true,
        limit: 1,
      });

      if (promotionCodes.data.length === 0) {
        throw new ActionError("Invalid promotion code");
      }

      const promotionCode = promotionCodes.data[0];

      // Check if the promotion code is active
      if (!promotionCode.active) {
        throw new ActionError("This promotion code is no longer active");
      }

      // Get the associated coupon
      const coupon =
        typeof promotionCode.coupon === "string"
          ? await stripe.coupons.retrieve(promotionCode.coupon)
          : promotionCode.coupon;

      // Check if coupon is valid
      if (!coupon.valid) {
        throw new ActionError("This promotion code has expired");
      }

      // Check expiration date
      if (coupon.redeem_by && coupon.redeem_by * 1000 < Date.now()) {
        throw new ActionError("This promotion code has expired");
      }

      // Check if customer-specific restrictions apply
      if (
        customerId &&
        promotionCode.restrictions?.first_time_transaction &&
        ctx.organization?.stripeCustomerId
      ) {
        // Check if customer has previous invoices
        const invoices = await stripe.invoices.list({
          customer: ctx.organization.stripeCustomerId,
          limit: 1,
        });

        if (invoices.data.length > 0) {
          throw new ActionError(
            "This promotion code is only valid for first-time purchases",
          );
        }
      }

      // Check minimum amount if specified
      if (
        promotionCode.restrictions?.minimum_amount &&
        promotionCode.restrictions.minimum_amount_currency
      ) {
        // We'll validate this on the client side when we have the total amount
        // For now, just return the info
      }

      // Return the discount information
      return {
        valid: true,
        promotionCodeId: promotionCode.id,
        couponId: coupon.id,
        discountPercentage: coupon.percent_off || null,
        discountAmount: coupon.amount_off || null,
        currency: coupon.currency || null,
        code: promotionCode.code,
      };
    } catch (error) {
      if (error instanceof ActionError) {
        throw error;
      }

      // Handle Stripe errors
      throw new ActionError("Failed to validate promotion code");
    }
  });
