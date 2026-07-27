"use server";

import { revalidatePath } from "next/cache";
import { stripeAddressToBillingAddress } from "@/features/billing/core";
import { updateBillingInformationSchema } from "@/features/billing/schema";
import { updateStripeCustomer } from "@/features/organizations/core";
import {
  getOrganizationById,
  updateOrganizationById,
} from "@/features/organizations/db";
import { logger } from "@/lib/helpers/logger";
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

      // Customer update plus tax-id update, throwing DomainError when Stripe
      // rejects either; the action layer surfaces that message to the user.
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

      // Stripe accepted every change, so it is the truth now: mirror it onto
      // the organization in one write instead of waiting for the
      // `customer.updated` echo. The echo still arrives and writes the same
      // values; without this the dashboard shows the old address until it
      // does, and forever if the delivery is lost. Writing only after all
      // Stripe work succeeded means a rejected tax id leaves no half-written
      // mirror behind.
      await updateOrganizationById(organizationId, {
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
