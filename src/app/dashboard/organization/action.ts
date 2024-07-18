"use server";

import {
  getOrganizationById,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { actionClient, ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { flattenValidationErrors } from "next-safe-action";
import { revalidatePath } from "next/cache";
import Stripe from "stripe";
import {
  updateBillingAddressActionBindArgsSchema,
  updateBillingAddressSchema,
  updateOrganizationActionBindArgsSchema,
  updateOrganizationSchema,
} from "./validation";

export const updateOrganizationAction = actionClient
  .schema(updateOrganizationSchema, {
    handleValidationErrorsShape: (ve) =>
      flattenValidationErrors(ve).fieldErrors,
  })
  .bindArgsSchemas(updateOrganizationActionBindArgsSchema)
  .action(
    async ({
      parsedInput: { name },
      bindArgsParsedInputs: [organizationId],
    }) => {
      const organization = await getOrganizationById(organizationId);

      if (!organization) {
        throw new ActionError("Organization not found");
      }

      await updateOrganizationById(organizationId, {
        name,
      });

      revalidatePath("/");
    },
  );

export const updateBillingAddressAction = authActionClient
  .schema(updateBillingAddressSchema)
  .bindArgsSchemas(updateBillingAddressActionBindArgsSchema)
  .action(async ({ parsedInput, bindArgsParsedInputs }) => {
    const [stripeCustomerId] = bindArgsParsedInputs;

    const customer = (await stripe.customers.retrieve(
      stripeCustomerId,
    )) as Stripe.Customer | null;

    if (!customer) {
      throw new ActionError("Customer not found");
    }

    await stripe.customers.update(stripeCustomerId, {
      address: parsedInput,
    });

    revalidatePath("/dashboard/organization");
  });
