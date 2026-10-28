"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  constructInvoice,
  finalizeAndSendInvoiceIfNeeded,
  notifyOrderPlaced,
} from "@/features/billing/core";
import { priceInCurrency } from "@/features/courses/core";
import { getCourseByStripeId } from "@/features/courses/db";
import { createOrderActionSchema } from "@/features/orders/schema";
import {
  resolvePromoCode,
  resolvePromoDiscountPct,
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

    const course = await getCourseByStripeId(stripeProductId);

    if (!course) {
      throw new ActionError("Course not found");
    }

    const price = priceInCurrency(course, organization.currency);

    if (!price) {
      throw new DomainError(
        `This course is not available in ${organization.currency.toUpperCase()}`,
      );
    }

    // Resolve the promo code server-side; the client's percentage is never
    // trusted.
    const promoDiscountPct = await resolvePromoDiscountPct(
      promoCode,
      stripeCustomerId,
    );

    logger.info(
      `Creating order for ${quantity} x ${course.name} for organization ${organization.id}`,
    );

    // Create the invoice with all necessary data
    const invoice = await constructInvoice({
      organization,
      course,
      price,
      quantity,
      reference,
      promoDiscountPct,
    });

    if (!invoice) {
      throw new ActionError("Failed to create invoice");
    }

    logger.info(
      `Order created for ${quantity} x ${course.name} for organization ${organization.id}`,
    );

    // Send Teams notification
    await notifyOrderPlaced(
      organization.name,
      organization.invoiceFinalizationPolicy,
      invoice.id,
      quantity,
      course.name,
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

      return {
        discountPercentage: resolved.percentOff,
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
