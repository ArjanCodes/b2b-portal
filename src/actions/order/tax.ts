"use server";

import { getOrganizationById } from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import Stripe from "stripe";
import { z } from "zod";

const euCountries = [
  "AT",
  "BE",
  "BG",
  "CY",
  "CZ",
  "DE",
  "DK",
  "EE",
  "ES",
  "FI",
  "FR",
  "GR",
  "HR",
  "HU",
  "IE",
  "IT",
  "LT",
  "LU",
  "LV",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SE",
  "SI",
  "SK",
];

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
