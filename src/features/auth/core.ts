import { generateRandomString } from "@oslojs/crypto/random";
import type { Prisma } from "@prisma/client";
import type { Stripe } from "stripe";
import { createUser } from "@/features/auth/db";
import {
  createCustomer,
  deleteCustomer,
  updateTaxIdForCustomer,
} from "@/features/billing/stripe";
import {
  createOrganization,
  deleteInvitationById,
  deleteOrganization,
  getInvitationByCode,
} from "@/features/organizations/db";
import { random } from "@/lib/auth/crypto";
import { hashPassword } from "@/lib/auth/password";
import { DomainError } from "@/lib/errors";
import { logger } from "@/lib/helpers/logger";
import { alphabet } from "@/lib/helpers/random";

/**
 * Either reuse an existing Stripe customer, or create a new one. Only a customer
 * this call creates is eligible for rollback — an existing one is never deleted.
 */
type StripeCustomerInput =
  | { create: Stripe.CustomerCreateParams }
  | { existingId: string };

/**
 * Provision a new organization together with its first admin user.
 *
 * This is the single home for the Stripe-customer → organization → admin-user
 * saga that both signup (self-serve) and the sys-admin "create organization"
 * flow perform. Because the steps span Stripe and the database — which cannot
 * share a transaction — failures are handled with compensating cleanup:
 *
 *   - if a step fails after we created a *new* Stripe customer, that customer is
 *     deleted (an existing, caller-supplied customer is left alone);
 *   - if the admin user cannot be created after the organization row exists, the
 *     organization is deleted so we never leave an org with no admin.
 *
 * The caller owns everything *after* provisioning (emails, sessions, events).
 */
export async function provisionOrganization(input: {
  stripeCustomer: StripeCustomerInput;
  /** When set, the customer's tax id is registered after creation. */
  taxId?: { value: string; country: string } | null;
  organization: Omit<
    Prisma.OrganizationCreateInput,
    "appId" | "stripeCustomerId"
  >;
  adminUser: Omit<Prisma.UserUncheckedCreateInput, "organizationId">;
}) {
  let stripeCustomerId: string;
  let createdStripeCustomer = false;

  if ("existingId" in input.stripeCustomer) {
    stripeCustomerId = input.stripeCustomer.existingId;
  } else {
    logger.info(
      `Creating stripe customer for ${input.stripeCustomer.create.email}`,
    );
    const customer = await createCustomer(input.stripeCustomer.create);

    if (!customer) {
      throw new DomainError("Failed to sign up. Please try again later.");
    }

    stripeCustomerId = customer.id;
    createdStripeCustomer = true;
  }

  // From here on, any failure must undo the Stripe customer we just created.
  try {
    if (input.taxId) {
      const { success, message } = await updateTaxIdForCustomer(
        stripeCustomerId,
        input.taxId.value,
        input.taxId.country,
      );

      if (!success) {
        throw new DomainError(message);
      }
    }

    logger.info(`Creating organization ${input.organization.name}`);
    const organization = await createOrganization({
      ...input.organization,
      appId: generateRandomString(random, alphabet("a-z", "A-Z", "0-9"), 32),
      stripeCustomerId,
    });
    logger.info(`Created organization ${organization.id}`);

    try {
      logger.info(`Creating admin user for organization ${organization.id}`);
      const user = await createUser({
        ...input.adminUser,
        organizationId: organization.id,
      });
      logger.info(`Created admin user ${user.id}`);

      return { stripeCustomerId, organization, user };
    } catch (error) {
      // The org row was written but the admin user could not be created — drop
      // the org so we don't strand an organization with no admin.
      logger.error(
        `Admin user creation failed; rolling back organization ${organization.id}`,
      );
      await deleteOrganization(organization.id).catch((cleanupError) => {
        logger.error(
          `Failed to roll back organization ${organization.id}: ${cleanupError}`,
        );
      });
      throw error;
    }
  } catch (error) {
    if (createdStripeCustomer) {
      logger.error(
        `Provisioning failed; rolling back stripe customer ${stripeCustomerId}`,
      );
      await deleteCustomer(stripeCustomerId).catch((cleanupError) => {
        logger.error(
          `Failed to roll back stripe customer ${stripeCustomerId}: ${cleanupError}`,
        );
      });
    }
    throw error;
  }
}

/**
 * Redeem an invitation: validate it, then create the invited user.
 *
 * The user is created *before* the invitation is deleted. The reverse order
 * (delete-then-create, as this once was) permanently locks the invitee out if
 * `createUser` fails — the invitation is already gone, so there is nothing left
 * to retry against. Returns the new user; the caller starts the session.
 */
export async function acceptInvitation(input: {
  email: string;
  password: string;
  code: string;
}) {
  const invitation = await getInvitationByCode(input.code);

  if (!invitation || invitation.email !== input.email) {
    throw new DomainError("Invalid invitation code");
  }

  if (invitation.status !== "PENDING") {
    throw new DomainError("Invitation has already been accepted");
  }

  if (invitation.expiresAt < new Date()) {
    throw new DomainError("Invitation has expired");
  }

  const user = await createUser({
    organizationId: invitation.organizationId,
    name: invitation.name || "",
    email: input.email,
    emailVerified: true,
    passwordHash: await hashPassword(input.password),
    role: invitation.role || "ADMIN",
  });

  await deleteInvitationById(invitation.id);

  return user;
}
