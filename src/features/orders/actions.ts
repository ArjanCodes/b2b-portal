"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCourseByStripeId } from "@/features/courses/db";
import { resolveOrderLine } from "@/features/orders/line";
import { placeOrder } from "@/features/orders/place";
import { createOrderActionSchema } from "@/features/orders/schema";
import { resolvePromoCode } from "@/features/orders/stripe";
import { DomainError } from "@/lib/errors";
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

    const line = await resolveOrderLine(
      organization,
      await getCourseByStripeId(parsedInput.stripeProductId),
      { promoCode: parsedInput.promoCode, invalidPromo: "ignore" },
    );

    const invoice = await placeOrder(organization, line, {
      quantity,
      reference,
    });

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
