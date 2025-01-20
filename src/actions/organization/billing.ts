"use server";

import { getOrganizationById } from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { countryTaxIdMap } from "@/lib/taxid-lookup";
import { updateBillingInformationSchema } from "@/validations/organization/billing";
import { revalidatePath } from "next/cache";

export const updateBillingInformationAction = authActionClient
  .schema(updateBillingInformationSchema)
  .action(
    async ({
      parsedInput: { address, name, email, stripeCustomerId, tax_id },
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
        tax: {
          validate_location: "immediately",
        },
      });

      if (tax_id) {
        const taxIdTypes = countryTaxIdMap.get(address.country);

        if (!taxIdTypes || !taxIdTypes.length) {
          throw new ActionError(
            "Your country is not supported, please contact support.",
          );
        }

        try {
          const taxIds = await stripe.customers.listTaxIds(stripeCustomerId);

          for (const taxId of taxIds.data) {
            await stripe.customers.deleteTaxId(stripeCustomerId, taxId.id);
          }

          await stripe.customers.createTaxId(stripeCustomerId, {
            type: taxIdTypes[0],
            value: tax_id,
          });
        } catch (error) {
          logger.error(
            "Failed to update tax id",
            JSON.stringify({ stripeCustomerId, tax_id }),
          );
          throw new ActionError(
            "Failed to update tax id. Please check the tax id and try again.",
          );
        }
      }

      revalidatePath("/dashboard/organization");

      return {
        updatedAddress: updatedCustomer.address,
      };
    },
  );
