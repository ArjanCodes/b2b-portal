import { config } from "@/config";
import AccountApprovedMail from "@/emails/account-approved";
import { countryTaxIdMap } from "@/lib/country";
import { searchUsers } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { ActionError } from "@/lib/safe-action";
import { sendMail } from "@/lib/scaleway-email";
import stripe from "@/lib/stripe";
import { render } from "@react-email/components";

/**
 * Finds and validates the admin user for an organization.
 * Ensures at least one admin user exists for the organization.
 *
 * @throws {ActionError} If no admin user is found
 */
export async function getAndValidateAdminUser(organizationId: string) {
  const users = await searchUsers({
    organizationId,
  });

  const adminUser = users.find((user) => user.role === "ADMIN");

  if (!adminUser) {
    throw new ActionError("Organization must have an admin user");
  }

  return adminUser;
}

/**
 * Sends an account approval email to the admin user when an organization
 * transitions from inactive to active status.
 */
export async function sendAccountApprovalEmailIfNeeded(
  wasInactive: boolean,
  isNowActive: boolean,
  adminUser: { id: string; name: string; email: string },
) {
  if (!wasInactive || !isNowActive) {
    return;
  }

  logger.info(`Sending account approval email to user: ${adminUser.id}`);

  const emailHtml = await render(
    AccountApprovedMail({
      loginUrl: `${config.url}/auth/login`,
      name: adminUser.name,
    }),
  );

  await sendMail({
    to: adminUser.email,
    subject: "Your account has been approved",
    html: emailHtml,
  });
}

/**
 * Updates the Stripe customer information including name and billing address.
 */
export async function updateStripeCustomerInfo(
  stripeCustomerId: string,
  {
    name,
    billingAddress,
    billingEmail,
  }: {
    name: string;
    billingAddress: {
      line1: string;
      line2?: string | null;
      city: string;
      state?: string | null;
      postalCode: string;
      country: string;
    };
    billingEmail?: string;
  },
) {
  return await stripe.customers.update(stripeCustomerId, {
    name,
    email: billingEmail || undefined,
    address: {
      line1: billingAddress.line1,
      line2: billingAddress.line2 || undefined,
      city: billingAddress.city,
      state: billingAddress.state || undefined,
      postal_code: billingAddress.postalCode,
      country: billingAddress.country,
    },
  });
}

/**
 * Removes all existing tax IDs for a Stripe customer.
 */
async function removeExistingTaxIds(stripeCustomerId: string) {
  const taxIds = await stripe.customers.listTaxIds(stripeCustomerId);

  if (taxIds.data.length) {
    logger.info(`Removing existing tax ids for customer ${stripeCustomerId}`);
    for (const taxId of taxIds.data) {
      await stripe.customers.deleteTaxId(stripeCustomerId, taxId.id);
    }
  }
}

/**
 * Attempts to create a tax ID for a Stripe customer.
 * Tries multiple tax ID types based on the country until one succeeds.
 *
 * @throws {ActionError} If all tax ID types fail or country is not supported
 */
async function createTaxIdForCustomer(
  stripeCustomerId: string,
  country: string,
  taxId: string,
) {
  const taxIdTypes = countryTaxIdMap.get(country);

  if (!taxIdTypes || !taxIdTypes.length) {
    logger.error(
      `Failed to update tax id ${taxId} for customer ${stripeCustomerId} with error: country not supported`,
    );
    throw new ActionError(
      "The country provided is not supported for tax ids. Please try again with a different country or leave the tax id field empty.",
    );
  }

  for (const taxIdType of taxIdTypes) {
    try {
      await stripe.customers.createTaxId(stripeCustomerId, {
        type: taxIdType,
        value: taxId,
      });

      logger.info(
        `Successfully updated tax id ${taxId} for customer ${stripeCustomerId}`,
      );
      return; // Success, exit early
    } catch (error) {
      // If this is the last tax id type, throw the error
      if (taxIdType === taxIdTypes[taxIdTypes.length - 1]) {
        logger.error(
          `Failed to update tax id ${taxId} for customer ${stripeCustomerId} with error: ${error}`,
        );
        throw new ActionError(
          "Failed to update tax id. Please check the tax id and try again.",
        );
      } else {
        logger.info(
          `Tax id type ${taxIdType} is not correct. Trying next tax id type.`,
        );
      }
    }
  }
}

/**
 * Updates or removes tax ID for a Stripe customer if it has changed.
 *
 * @param customer - The Stripe customer information
 * @param newTaxId - The new tax ID to set
 */
export async function updateTaxIdIfChanged(
  customer: {
    id: string;
    currentTaxId: string | null | undefined;
    country: string;
  },
  newTaxId: string | null | undefined,
) {
  const { id: stripeCustomerId, currentTaxId, country } = customer;
  // Only update if tax ID has changed
  if (!newTaxId || newTaxId === currentTaxId) {
    return;
  }

  await removeExistingTaxIds(stripeCustomerId);
  await createTaxIdForCustomer(stripeCustomerId, country, newTaxId);
}

/**
 * Updates Stripe customer information including address and tax ID.
 * Wraps all Stripe operations in a try-catch to prevent failures from
 * breaking the organization update.
 */
export async function updateStripeCustomer(
  organization: {
    stripeCustomerId: string;
    taxId: string | null | undefined;
  },
  input: {
    name: string;
    billingAddress: {
      line1: string;
      line2?: string | null;
      city: string;
      state?: string | null;
      postalCode: string;
      country: string;
    };
    taxId: string | null | undefined;
    billingEmail?: string;
  },
) {
  try {
    const { stripeCustomerId, taxId } = organization;
    const { name, billingAddress, taxId: newTaxId, billingEmail } = input;
    const stripeCustomer = await updateStripeCustomerInfo(stripeCustomerId, {
      name,
      billingAddress,
      billingEmail,
    });

    await updateTaxIdIfChanged(
      {
        id: stripeCustomerId,
        currentTaxId: taxId,
        country: stripeCustomer.address!.country!,
      },
      newTaxId,
    );
  } catch (error) {
    logger.error(`Failed to update Stripe customer: ${error}`);
    // Don't throw - allow organization update to succeed even if Stripe update fails
  }
}
