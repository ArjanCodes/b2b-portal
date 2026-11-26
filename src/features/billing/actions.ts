"use server";

import { revalidatePath } from "next/cache";
import { stripeAddressToBillingAddress } from "@/features/billing/core";
import { updateBillingInformationSchema } from "@/features/billing/schema";
import { updateStripeCustomer } from "@/features/organizations/core";
import { updateOrganizationById } from "@/features/organizations/db";
import { logger } from "@/lib/helpers/logger";
import { ActionError, organizationAdminActionClient } from "@/lib/safe-action";

export const updateBillingInformationAction = organizationAdminActionClient
  .inputSchema(updateBillingInformationSchema)
  .action(
    async ({
      parsedInput: { address, name, billingEmail, stripeCustomerId, taxId },
      ctx: { organization },
    }) => {
      if (stripeCustomerId !== organization.stripeCustomerId) {
        throw new ActionError("Invalid stripe customer id");
      }

      const updatedCustomer = await updateStripeCustomer(
        { stripeCustomerId, taxId: organization.taxId },
        {
          name,
          billingEmail,
          billingAddress: stripeAddressToBillingAddress(address),
          taxId,
        },
        {
          tax: { validate_location: "immediately" },
          expand: ["tax_ids"],
        },
      );

      const taxIdChanged = Boolean(taxId) && taxId !== organization.taxId;
      if (taxIdChanged) {
        logger.info(
          `Successfully updated tax id for customer ${stripeCustomerId}`,
        );
      }

      // Mirror now: the `customer.updated` echo can arrive late or never.
      await updateOrganizationById(organization.id, {
        name,
        billingEmail,
        billingAddress: stripeAddressToBillingAddress(address),
        ...(taxIdChanged ? { taxId } : {}),
      });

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
