"use server";

import { revalidatePath } from "next/cache";
import { updateBillingInformationSchema } from "@/features/billing/schema";
import { updateTaxIdForCustomer } from "@/features/billing/stripe";
import {
  getOrganizationById,
  updateOrganizationById,
} from "@/features/organizations/db";
import { logger } from "@/lib/helpers/logger";
import stripe from "@/lib/integrations/stripe";
import { ActionError, authActionClient } from "@/lib/safe-action";

export const updateBillingInformationAction = authActionClient
  .inputSchema(updateBillingInformationSchema)
  .action(
    async ({
      parsedInput: { address, name, billingEmail, stripeCustomerId, taxId },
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
        email: billingEmail,
        address,
        tax: {
          validate_location: "immediately",
        },
        expand: ["tax_ids"],
      });

      // Stripe accepted the change, so it is the truth now: mirror it onto the
      // organization straight away instead of waiting for the `customer.updated`
      // echo. The echo still arrives and writes the same values; without this
      // the dashboard shows the old address until it does, and forever if the
      // delivery is lost.
      await updateOrganizationById(organizationId, {
        name,
        billingEmail,
        billingAddress: {
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          postalCode: address.postal_code,
          country: address.country,
        },
      });

      if (taxId && taxId !== organization?.taxId) {
        const { success, message } = await updateTaxIdForCustomer(
          stripeCustomerId,
          taxId,
          address.country,
        );

        if (!success) {
          throw new ActionError(message);
        }

        await updateOrganizationById(organizationId, { taxId });

        logger.info(
          `Successfully updated tax id for customer ${stripeCustomerId}`,
        );
      }

      revalidatePath("/dashboard/organization");

      return {
        updatedAddress: updatedCustomer.address,
        updatedBillingEmail: updatedCustomer.email,
        updatedName: updatedCustomer.name,
        taxIdVerificationStatus:
          updatedCustomer.tax_ids?.data[0]?.verification?.status || null,
      };
    },
  );
