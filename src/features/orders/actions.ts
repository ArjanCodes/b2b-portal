"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  constructInvoice,
  finalizeAndSendInvoiceIfNeeded,
  notifyOrderPlaced,
} from "@/features/billing/core";
import { createOrderActionSchema } from "@/features/orders/schema";
import {
  getProductWithDefaultPrice,
  resolvePromoCode,
} from "@/features/orders/stripe";
import { DomainError } from "@/lib/errors";
import { logger } from "@/lib/helpers/logger";
import {
  ActionError,
  activeOrganizationActionClient,
  organizationActionClient,
} from "@/lib/safe-action";

export const createOrderAction = activeOrganizationActionClient
  .inputSchema(createOrderActionSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { organization } = ctx;
    const { stripeCustomerId } = organization;

    if (!stripeCustomerId) {
      throw new ActionError("Stripe customer ID not found");
    }

    const { stripeProductId, quantity, reference, promoCode } = parsedInput;

    // Retrieve the stripe product
    const stripeProduct = await getProductWithDefaultPrice(stripeProductId);

    if (!stripeProduct) {
      throw new ActionError("Course not found");
    }

    // Resolve the promo code server-side; the client's percentage is never
    // trusted. An invalid or expired code mirrors the preview's rejection:
    // the order proceeds without a promo discount.
    let promoDiscountPct = 0;
    if (promoCode?.trim()) {
      try {
        const promo = await resolvePromoCode(promoCode, stripeCustomerId);
        promoDiscountPct = promo?.percentOff ?? 0;
      } catch (error) {
        if (!(error instanceof DomainError)) {
          throw error;
        }
      }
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
      promoDiscountPct,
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

const validatePromoCodeSchema = z.object({
  promoCode: z.string().min(1, "Promotion code is required"),
});

export const validatePromoCodeAction = organizationActionClient
  .inputSchema(validatePromoCodeSchema)
  .action(async ({ parsedInput: { promoCode }, ctx }) => {
    try {
      const resolved = await resolvePromoCode(
        promoCode,
        ctx.organization.stripeCustomerId ?? undefined,
      );

      if (!resolved) {
        throw new ActionError("Invalid promotion code");
      }

      return {
        valid: true,
        promotionCodeId: resolved.promotionCodeId,
        couponId: resolved.couponId,
        discountPercentage: resolved.percentOff,
        discountAmount: resolved.amountOff,
        currency: resolved.currency,
        code: resolved.code,
      };
    } catch (error) {
      if (error instanceof DomainError) {
        throw error;
      }

      // Handle Stripe errors
      throw new ActionError("Failed to validate promotion code");
    }
  });
