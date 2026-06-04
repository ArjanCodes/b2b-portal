"use server";

import { config } from "@/config";
import ExistingCustomerInviteMail from "@/emails/existing-customer-invite";
import { createCustomer, deleteCustomer } from "@/features/billing/stripe";
import {
  getAndValidateAdminUser,
  sendAccountApprovalEmailIfNeeded,
  updateStripeCustomer,
} from "@/features/organizations/core";
import {
  createOrganization,
  deleteInvitationById,
  deleteOrganization,
  getOrganizationById,
  searchInvitations,
  searchOrganizations,
  updateOrganizationById,
} from "@/features/organizations/db";
import {
  addOrganizationSchema,
  adminUpdateOrganizationSchema,
  createUserSchema,
  deleteOrganizationSchema,
  deleteUserSchema,
  sendPasswordResetSchema,
} from "@/features/organizations/schema";
import { createAndSendInvitation } from "@/features/organizations/invitations";
import { createUser, deleteUserById, searchUsers } from "@/features/auth/db";
import { searchSeats } from "@/features/seats/db";
import { random } from "@/lib/auth/crypto";
import { hashPassword } from "@/lib/auth/password";
import { generateNewAccountResetToken } from "@/lib/auth/password-reset";
import { auth } from "@/lib/authenticator";
import { logger } from "@/lib/helpers/logger";
import { alphabet } from "@/lib/helpers/random";
import {
  ActionError,
  sysAdminActionClient,
} from "@/lib/safe-action";
import { sendMail } from "@/lib/integrations/scaleway";
import { generateRandomString } from "@oslojs/crypto/random";
import { render } from "@react-email/components";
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
      const stripeCustomer = await createCustomer({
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

export const adminUpdateOrganizationAction = sysAdminActionClient
  .schema(adminUpdateOrganizationSchema)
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
        await deleteCustomer(existingOrganization.stripeCustomerId);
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

export const createUserAction = sysAdminActionClient
  .schema(createUserSchema)
  .action(async ({ parsedInput }) => {
    const { email, name, role, organizationId } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const invitation = await createAndSendInvitation({
      organizationId,
      organizationName: organization.name,
      email,
      name,
      role: role || "ADMIN",
    });

    revalidatePath("/dashboard/organization/members");

    return { invitation };
  });

export const deleteUserAction = sysAdminActionClient
  .schema(deleteUserSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, email } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    // Check invitations in organization
    const existingInvitations = await searchInvitations(
      {
        organizationId,
        email,
      },
      {
        take: 1,
      },
    );

    const existingUsers = await searchUsers(
      {
        email,
        organizationId,
      },
      { take: 1 },
    );

    if (existingUsers.length === 0 && existingInvitations.length === 0) {
      logger.error(`User not found for ${email}`);
      throw new ActionError("User not found");
    }

    if (existingUsers.length > 0) {
      logger.info(`Deleting user ${existingUsers[0].id}`);
      const userId = existingUsers[0].id;

      // Invalidate all user sessions
      await auth.invalidateUserSessions(userId);
      // Delete user
      const deletedUser = await deleteUserById(userId);

      logger.info(`User deleted ${userId}`);

      revalidatePath("/dashboard");

      return { user: deletedUser };
    }

    if (existingInvitations.length > 0) {
      logger.info(`Deleting invitation ${existingInvitations[0].id}`);
      const invitationId = existingInvitations[0].id;

      // Delete invitation
      const deletedInvitation = await deleteInvitationById(invitationId);

      logger.info(`Invitation deleted ${invitationId}`);

      revalidatePath("/dashboard");

      return { invitation: deletedInvitation };
    }

    revalidatePath("/dashboard");
    return {};
  });

export const sendPasswordResetAction = sysAdminActionClient
  .schema(sendPasswordResetSchema)
  .action(async ({ parsedInput }) => {
    const { users } = parsedInput;
    for (const u of users) {
      const users = await searchUsers(
        {
          organizationId: u.organizationId,
          email: u.adminEmail,
          role: "ADMIN",
        },
        { take: 1 },
      );

      const user = users[0];

      if (!user) {
        logger.error(`User not found for organization: ${u.organizationId}`);
        throw new ActionError("User not found");
      }

      logger.info(`Activating organization: ${user.organizationId}`);
      await updateOrganizationById(user.organizationId, {
        active: true,
      });
      logger.info(`Organization activated: ${user.organizationId}`);

      logger.info(`Generating password reset token for user: ${user.id}`);
      const passwordResetToken = await generateNewAccountResetToken(user.id);

      const emailHtml = await render(
        ExistingCustomerInviteMail({
          resetPasswordUrl: `${config.url}/auth/activate-account/${passwordResetToken}`,
        }),
      );

      await sendMail({
        to: user.email,
        subject: "Join ArjanCodes Business",
        html: emailHtml,
      });
    }
  });
