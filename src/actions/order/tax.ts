"use server";

import { getOrganizationById } from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { z } from "zod";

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
    const { user } = ctx;

    const organization = await getOrganizationById(user.organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    const { stripeCustomerId } = organization;

    if (!stripeCustomerId) {
      throw new ActionError("Stripe customer ID not found");
    }

    const { customerId, productId, quantity, amount, currency } = parsedInput;

    const product = await stripe.products.retrieve(productId);

    try {
      const taxCalculation = await stripe.tax.calculations.create({
        customer: customerId,
        currency: currency || "eur",
        line_items: [
          {
            product: productId,
            quantity,
            amount,
            reference: product.name,
          },
        ],
      });

      return {
        amountTotal: taxCalculation.amount_total,
        tax: taxCalculation.tax_breakdown[0]?.amount,
      };
    } catch (error) {
      console.error(error);
      logger.error(
        `Failed to calculate tax for customer ${customerId} and product ${productId}`,
      );
      return {
        amountTotal: amount,
      };
    }
  });
