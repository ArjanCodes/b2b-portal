"use server";

import { getOrganizationById } from "@/lib/crud/organizations";
import { ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { revalidatePath } from "next/cache";
import {
  updateBillingAddressActionBindArgsSchema,
  updateBillingInformationSchema,
} from "./validation";

export const updateBillingInformationAction = authActionClient
  .schema(updateBillingInformationSchema)
  .bindArgsSchemas(updateBillingAddressActionBindArgsSchema)
  .action(
    async ({
      parsedInput: { address, name, email },
      bindArgsParsedInputs,
      ctx: {
        user: { organizationId },
      },
    }) => {
      const [stripeCustomerId] = bindArgsParsedInputs;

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
