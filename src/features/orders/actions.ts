"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  constructInvoice,
  finalizeAndSendInvoiceIfNeeded,
  notifyOrderPlaced,
} from "@/features/billing/core";
import { resolveOrderLine } from "@/features/orders/line";
import { createOrderActionSchema } from "@/features/orders/schema";
import { resolvePromoCode } from "@/features/orders/stripe";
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
    const { quantity, reference } = parsedInput;

    const { course, price, promoDiscountPct } = await resolveOrderLine(
      organization,
      parsedInput,
    );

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

    if (!invoice) {
      throw new ActionError("Failed to create invoice");
    }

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

      throw new ActionError("Failed to validate promotion code");
    }
  });
