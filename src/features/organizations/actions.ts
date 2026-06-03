"use server";

import { config } from "@/config";
import ExistingCustomerInviteMail from "@/emails/existing-customer-invite";
import OrganizationInviteMail from "@/emails/organization-invite";
import {
  getAndValidateAdminUser,
  sendAccountApprovalEmailIfNeeded,
  updateStripeCustomer,
} from "@/features/organizations/core";
import {
  createOrganization,
  deleteInvitationById,
  deleteOrganization,
  getInvitationByEmail,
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
  inviteMemberSchema,
  reinviteOrganizationMemberSchema,
  removeOrganizationMemberSchema,
  sendPasswordResetSchema,
  uninviteOrganizationMemberSchema,
  updateOrganizationSchema,
} from "@/features/organizations/schema";
import { createCouponForPercentage } from "@/features/organizations/stripe";
import { searchSeats } from "@/features/seats/db";
import { generateApiKey } from "@/lib/auth/api-key";
import { random } from "@/lib/auth/crypto";
import { generateInvitation } from "@/lib/auth/invitation";
import { hashPassword } from "@/lib/auth/password";
import { generateNewAccountResetToken } from "@/lib/auth/password-reset";
import { auth } from "@/lib/authenticator";
import { createUser, deleteUserById, searchUsers } from "@/features/auth/db";
import { createAndSendInvitation } from "@/features/organizations/invitations";
import { logger } from "@/lib/helpers/logger";
import { alphabet } from "@/lib/helpers/random";
import {
  ActionError,
  authActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";
import { sendMail } from "@/lib/integrations/scaleway";
import stripe from "@/lib/integrations/stripe";
import { generateRandomString } from "@oslojs/crypto/random";
import { render } from "@react-email/components";
import { revalidatePath } from "next/cache";

export const generateApiKeyAction = authActionClient.action(async ({ ctx }) => {
  const { user } = ctx;

  if (!user) {
    throw new ActionError("User not found");
  }

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    throw new ActionError("Organization not found");
  }

  if (!organization.appId) {
    throw new ActionError("App ID not found");
  }

  if (!organization.active) {
    throw new ActionError(
      "Your organization is not active yet. Please wait for your account to be approved to take this action.",
    );
  }

  const existingApiKey = organization.apiKey || "";

  if (existingApiKey) {
    throw new ActionError("API key already exists");
  }

  logger.info(`Generating API key for organization ${organization.id}`);

  const apiKey = await generateApiKey(organization.id);

  return {
    appId: organization.appId,
    apiKey,
  };
});

export const regenerateApiKeyAction = authActionClient.action(
  async ({ ctx }) => {
    const { user } = ctx;

    if (!user) {
      throw new ActionError("User not found");
    }

    const organization = await getOrganizationById(user.organizationId);

    if (!organization || !organization.apiKey) {
      throw new ActionError("Organization not found");
    }

    if (!organization.active) {
      throw new ActionError(
        "Your organization is not active yet. Please wait for your account to be approved to take this action.",
      );
    }

    logger.info(`Regenerating API key for organization ${organization.id}`);
    const apiKey = await generateApiKey(organization.id);

    return {
      appId: organization.appId,
      apiKey,
    };
  },
);

export const deleteApiKeyAction = authActionClient.action(async ({ ctx }) => {
  const { user } = ctx;

  if (!user) {
    throw new ActionError("User not found");
  }

  const organization = await getOrganizationById(user.organizationId);

  if (!organization || !organization.apiKey) {
    throw new ActionError("Organization not found");
  }

  if (!organization.active) {
    throw new ActionError(
      "Your organization is not active yet. Please wait for your account to be approved to take this action.",
    );
  }

  logger.info(`Deleting API key for organization ${organization.id}`);

  await updateOrganizationById(organization.id, {
    apiKey: null,
  });

  revalidatePath("/dashboard/profile");

  return {};
});

export const inviteMemberAction = authActionClient
  .schema(inviteMemberSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { user } = ctx;

    if (!user) {
      logger.error("User not found");
      throw new ActionError("User not found");
    }

    const organization = await getOrganizationById(user.organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${user.organizationId}`);
      throw new ActionError("Organization not found");
    }

    const { email, name, role } = parsedInput;

    const invitation = await createAndSendInvitation({
      organizationId: organization.id,
      organizationName: organization.name,
      email,
      name,
      role: role || "ADMIN",
    });

    revalidatePath("/dashboard/organization/members");

    return { invitation };
  });

export const removeOrganizationMemberAction = authActionClient
  .schema(removeOrganizationMemberSchema)
  .action(async ({ parsedInput: { memberUserId }, ctx: { user } }) => {
    const organizationId = user?.organizationId;
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const members = await searchUsers({
      organizationId,
    });

    // If member is not in the organization, don't remove
    if (!members.find((member) => member.id === memberUserId)) {
      logger.error(`Member ${memberUserId} not found in organization`);
      throw new ActionError("Member not found in organization");
    }

    // If member is the last member, don't remove
    if (members.length === 1) {
      logger.error(
        `Cannot remove the last member in organization ${organizationId}`,
      );
      throw new ActionError("Cannot remove the last member");
    }

    // If member is equal to the user, don't remove
    if (memberUserId === user.id) {
      logger.error("Cannot remove yourself");
      throw new ActionError("Cannot remove yourself");
    }

    // Remove member since we only support one organization per user
    const deletedUser = await deleteUserById(memberUserId);

    logger.info(
      `User ${memberUserId} removed from organization ${organizationId}`,
    );

    revalidatePath("/dashboard/organization/members");

    return { deletedUser };
  });

export const uninviteOrganizationMemberAction = authActionClient
  .schema(uninviteOrganizationMemberSchema)
  .action(async ({ parsedInput: { email }, ctx: { user } }) => {
    const organizationId = user?.organizationId;
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    // If member is not in the organization, don't uninvite
    const invitation = await getInvitationByEmail({
      organizationId,
      email,
    });

    if (!invitation) {
      logger.error(`Invitation not found for ${email}`);
      throw new ActionError("This email is not invited to the organization");
    }

    if (invitation.status === "ACCEPTED") {
      logger.error(`Invitation already accepted for ${email}`);
      throw new ActionError("This email has already accepted the invitation");
    }

    if (invitation.expiresAt < new Date()) {
      logger.error(
        `Invitation expired for ${email} at ${invitation.expiresAt}`,
      );
      throw new ActionError("This invitation has expired");
    }

    // Remove invitation
    const deletedInvitation = await deleteInvitationById(invitation.id);

    logger.info(
      `Invitation ${invitation.id} removed from organization ${organizationId}`,
    );

    revalidatePath("/dashboard/organization/members");

    return { deletedInvitation };
  });

export const reinviteOrganizationMemberAction = authActionClient
  .schema(reinviteOrganizationMemberSchema)
  .action(async ({ parsedInput: { email }, ctx: { user } }) => {
    const organizationId = user?.organizationId;
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    // If member is not in the organization, don't uninvite
    const invitation = await getInvitationByEmail({
      organizationId,
      email,
    });

    if (!invitation) {
      logger.error(`Invitation not found for ${email}`);
      throw new ActionError("This email is not invited to the organization");
    }

    if (invitation.status === "ACCEPTED") {
      logger.error(`Invitation already accepted for ${email}`);
      throw new ActionError("This email has already accepted the invitation");
    }

    // Reinvite member
    await deleteInvitationById(invitation.id);

    const newInvitation = await generateInvitation({
      organizationId: organization.id,
      email,
      name: invitation.name || "",
      role: invitation.role || "ADMIN",
    });

    logger.info(
      `Sending invitation ${newInvitation.id} to ${newInvitation.email}`,
    );

    const emailHtml = await render(
      OrganizationInviteMail({
        organizationName: organization.name,
        invitationCode: newInvitation.code,
        inviteeName: newInvitation.name || "",
        invitationUrl: `${config.url}/auth/accept-invitation?email=${encodeURIComponent(newInvitation.email)}&code=${newInvitation.code}`,
      }),
    );

    await sendMail({
      to: newInvitation.email,
      subject: "Invitation to join organization",
      html: emailHtml,
    });

    logger.info(
      `Invitation ${newInvitation.id} resent to ${newInvitation.email}`,
    );

    revalidatePath("/dashboard/organization/members");

    return { newInvitation };
  });

export const updateOrganizationAction = authActionClient
  .schema(updateOrganizationSchema)
  .action(async ({ parsedInput: { organizationName }, ctx: { user } }) => {
    const organizationId = user?.organizationId;
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    logger.info(`Updating organization ${organization.id}`);

    await updateOrganizationById(organizationId, {
      name: organizationName,
    });

    logger.info(`Organization ${organization.id} updated`);

    revalidatePath("/");

    return {
      updatedOrganization: {
        name: organizationName,
      },
    };
  });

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
