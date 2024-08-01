"use server";

import {
  getOrganizationById,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { revalidatePath } from "next/cache";
import {
  updateBillingAddressActionBindArgsSchema,
  updateBillingInformationSchema,
  updateOrganizationSchema,
} from "./validation";

export const updateOrganizationAction = authActionClient
  .schema(updateOrganizationSchema)
  .action(async ({ parsedInput: { organizationName }, ctx: { user } }) => {
    const organizationId = user?.organizationId;
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    await updateOrganizationById(organizationId, {
      name: organizationName,
    });

    revalidatePath("/");

    return {
      updatedOrganization: {
        name: organizationName,
      },
    };
  });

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
