
import { render } from "react-email";
import { config } from "@/config";
import AccountApprovedMail from "@/emails/account-approved";
import { searchUsers } from "@/features/auth/db";
import {
  updateTaxIdForCustomer,
} from "@/features/billing/stripe";
import { DomainError } from "@/lib/errors";
import { logger } from "@/lib/helpers/logger";
import { sendMail } from "@/lib/integrations/scaleway";
import stripe from "@/lib/integrations/stripe";

export async function getAndValidateAdminUser(organizationId: string) {
  const users = await searchUsers({
    organizationId,
  });

  const adminUser = users.find((user) => user.role === "ADMIN");

  if (!adminUser) {
    throw new DomainError("Organization must have an admin user");
  }

  return adminUser;
}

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

    // Only touch the tax id when it actually changed.
    if (newTaxId && newTaxId !== taxId) {
      const country = stripeCustomer.address?.country;

      if (!country) {
        logger.error(
          `Stripe customer ${stripeCustomerId} has no country; skipping tax id update`,
        );
        return;
      }

      const { success, message } = await updateTaxIdForCustomer(
        stripeCustomerId,
        newTaxId,
        country,
      );

      if (!success) {
        logger.error(
          `Failed to update tax id for customer ${stripeCustomerId}: ${message}`,
        );
      }
    }
  } catch (error) {
    logger.error(`Failed to update Stripe customer: ${error}`);
  }
}
