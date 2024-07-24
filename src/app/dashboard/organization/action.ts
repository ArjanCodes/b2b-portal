"use server";

import {
  getOrganizationById,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { revalidatePath } from "next/cache";
import Stripe from "stripe";
import {
  updateBillingAddressActionBindArgsSchema,
  updateBillingAddressSchema,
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

    const updatedCustomer = await stripe.customers.update(stripeCustomerId, {
      address: parsedInput,
    });

    revalidatePath("/dashboard/organization");

    return {
      updatedAddress: updatedCustomer.address,
    };
  });
