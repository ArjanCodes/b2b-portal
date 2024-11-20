"use server";

import { getOrganizationById } from "@/lib/crud/organizations";
import { ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { updateBillingInformationSchema } from "@/validations/organization/billing";
import { revalidatePath } from "next/cache";

export const updateBillingInformationAction = authActionClient
  .schema(updateBillingInformationSchema)
  .action(
    async ({
      parsedInput: { address, name, email, stripeCustomerId },
      ctx: {
        user: { organizationId },
      },
    }) => {
      const organization = await getOrganizationById(organizationId);

      if (stripeCustomerId !== organization?.stripeCustomerId) {
        throw new ActionError("Invalid stripe customer id");
      }

      const updatedCustomer = await stripe.customers.update(stripeCustomerId, {
        name,
        email,
        address,
      });

      revalidatePath("/dashboard/organization");

      return {
        updatedAddress: updatedCustomer.address,
      };
    },
  );
