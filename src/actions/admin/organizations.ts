"use server";

import { random } from "@/lib/auth/crypto";
import { hashPassword } from "@/lib/auth/password";
import {
  createOrganization,
  deleteOrganization,
  getOrganizationById,
  searchOrganizations,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { searchSeats } from "@/features/seats/db";
import { createUser } from "@/lib/crud/users";
import {
  getAndValidateAdminUser,
  sendAccountApprovalEmailIfNeeded,
  updateStripeCustomer,
} from "@/lib/helpers/organization-update";
import { logger } from "@/lib/logger";
import { alphabet } from "@/lib/random";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { createCouponForPercentage } from "@/lib/stripe/coupon";
import {
  addOrganizationSchema,
  deleteOrganizationSchema,
  updateOrganizationSchema,
} from "@/validations/admin/organizations";
import { generateRandomString } from "@oslojs/crypto/random";
import { revalidatePath } from "next/cache";

/**
 * This action allows a sys admin to create a new organization.
 */
export const createOrganizationAction = sysAdminActionClient
  .schema(addOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { name, contactPerson, billingEmail } = parsedInput;

    if (parsedInput.stripeCustomerId) {
      const existingOrganizations = await searchOrganizations({
        where: {
          stripeCustomerId: parsedInput.stripeCustomerId,
        },
      });

      if (existingOrganizations.length > 0) {
        throw new ActionError(
          "There is already an organization for this Stripe customer ID",
        );
      }
    }

    logger.info(`Creating stripe customer for ${contactPerson.email}`);

    let stripeCustomerId = parsedInput.stripeCustomerId || "";

    if (!stripeCustomerId) {
      const stripeCustomer = await stripe.customers.create({
        email: billingEmail || contactPerson.email,
        name,
      });

      if (!stripeCustomer) {
        logger.error("Failed to create stripe customer", {
          email: contactPerson.email,
        });
        throw new ActionError("Failed to sign up. Please try again later.");
      }

      stripeCustomerId = stripeCustomer.id;
    }

    logger.info(`Stripe customer created ${stripeCustomerId}`);

    logger.info(`Creating organization ${name}`);

    const organization = await createOrganization({
      name,
      appId: generateRandomString(random, alphabet("a-z", "A-Z", "0-9"), 32),
      stripeCustomerId,
      billingEmail: billingEmail || contactPerson.email,
      billingAddress: {
        line1: "",
        line2: "",
        city: "",
        state: "",
        postalCode: "",
        country: "",
      },
      taxId: "",
    });

    logger.info(`Organization ${name} created ${organization.id}`);

    const hashedPassword = await hashPassword(
      generateRandomString(random, alphabet("a-z", "A-Z", "0-9"), 32),
    );

    // Create an admin user for the organization
    await createUser({
      organizationId: organization.id,
      email: contactPerson.email,
      role: "ADMIN",
      name: contactPerson.name,
      passwordHash: hashedPassword,
      emailVerified: true,
    });

    logger.info(`Admin user created for organization ${organization.id}`);

    revalidatePath("/admin");

    return {
      organization,
    };
  });

export const updateOrganizationAction = sysAdminActionClient
  .schema(updateOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const {
      organizationId,
      name,
      billingEmail,
      stripeCustomerId,
      seatAccessPolicy,
      invoiceFinalizationPolicy,
      paymentTermDays,
      billingAddress,
      taxId,
      active,
      discountPercentage,
      notes,
    } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    // Validate admin user exists
    const adminUser = await getAndValidateAdminUser(organizationId);

    // Send approval email if organization is being activated
    await sendAccountApprovalEmailIfNeeded(
      !organization.active,
      active,
      adminUser,
    );

    // Update organization in database
    // Billing email, address and tax ID are updated via Stripe customer update webhook
    // to keep data in sync
    logger.info(`Updating organization ${organizationId}`);
    const updatedOrganization = await updateOrganizationById(organizationId, {
      name,
      stripeCustomerId,
      seatAccessPolicy,
      invoiceFinalizationPolicy,
      paymentTermDays,
      active,
      discountPercentage,
      notes,
    });
    logger.info(`Updated organization ${organizationId}`);

    // Create discount coupon if needed
    if (discountPercentage) {
      await createCouponForPercentage(discountPercentage);
    }

    // Update Stripe customer information
    await updateStripeCustomer(
      {
        stripeCustomerId,
        taxId: organization.taxId,
      },
      {
        name,
        billingEmail,
        billingAddress,
        taxId,
      },
    );

    logger.info(`Organization updated ${organizationId}`);

    revalidatePath("/admin/");

    return {
      organization: updatedOrganization,
    };
  });

export const deleteOrganizationAction = sysAdminActionClient
  .schema(deleteOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId } = parsedInput;

    const existingOrganization = await getOrganizationById(organizationId);

    if (!existingOrganization) {
      throw new ActionError("Organization not found");
    }

    const seats = await searchSeats({
      organizationId,
    });

    if (seats.length > 0) {
      throw new ActionError("Cannot delete organization with existing seats.");
    }

    if (existingOrganization.stripeCustomerId) {
      try {
        await stripe.customers.del(existingOrganization.stripeCustomerId);
        logger.info(
          `Stripe customer ${existingOrganization.stripeCustomerId} deleted for organization ${organizationId}`,
        );
      } catch (error) {
        logger.error(
          `Error deleting stripe customer for organization ${organizationId}`,
          error,
        );
      }
    }

    logger.info(`Deleting organization ${organizationId}`);

    const deletedOrganization = await deleteOrganization(organizationId);

    logger.info(`Organization deleted ${organizationId}`);

    revalidatePath("/admin/");

    return {
      organization: deletedOrganization,
    };
  });
