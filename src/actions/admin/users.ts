"use server";

import { config } from "@/config";
import OrganizationInviteMail from "@/emails/organization-invite";
import { generateInvitation } from "@/lib/auth/invitation";
import { auth } from "@/lib/authenticator";
import {
  deleteInvitationById,
  searchInvitations,
} from "@/lib/crud/invitations";
import { getOrganizationById } from "@/lib/crud/organizations";
import { deleteUserById, searchUsers } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import { sendReactEmail } from "@/lib/sendgrid";
import stripe from "@/lib/stripe";
import { createUserSchema, deleteUserSchema } from "@/validations/admin/users";
import { render } from "@react-email/components";
import { revalidatePath } from "next/cache";

export const createUserAction = sysAdminActionClient
  .schema(createUserSchema)
  .action(async ({ parsedInput }) => {
    const { email, name, role, organizationId } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const existingUsers = await searchUsers({
      email,
    });

    if (existingUsers.length > 0) {
      logger.error(`User already exists for ${email}`);
      throw new ActionError("A user with this email already exists.");
    }

    const existingInvitations = await searchInvitations({
      organizationId,
      email,
    });

    if (existingInvitations.length > 0) {
      logger.error(
        `Invitation already exists for ${email} in organization ${organizationId}`,
      );
      throw new ActionError("Invitation already exists");
    }

    const invitation = await generateInvitation({
      organizationId,
      email,
      name,
      role: role || "ADMIN",
    });

    logger.info(
      `Invitation generated for ${email} in organization ${organizationId}`,
    );

    const emailHtml = await render(
      OrganizationInviteMail({
        organizationName: organization.name,
        invitationCode: invitation.code,
        inviteeName: invitation.name || "",
        invitationUrl: `${config.url}/auth/accept-invitation?email=${encodeURIComponent(
          invitation.email,
        )}&code=${invitation.code}`,
      }),
    );

    await sendReactEmail({
      to: invitation.email,
      subject: "Invitation to join organization",
      html: emailHtml,
    });

    logger.info(`Invitation sent to ${invitation.email}`);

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

    if (organization.stripeCustomerId) {
      try {
        await stripe.customers.del(organization.stripeCustomerId);
        logger.info(
          `Stripe customer deleted for organization ${organizationId}`,
        );
      } catch (error) {
        logger.error(
          `Error deleting stripe customer for organization ${organizationId}`,
          error,
        );
      }
    }

    revalidatePath("/dashboard");
    return {};
  });
