"use server";

import { revalidatePath } from "next/cache";
import {
  deleteUserWithSessions,
  getUsersByOrganization,
} from "@/features/auth/db";
import { findCurrencySwitchBlocker } from "@/features/organizations/core";
import {
  deleteInvitationById,
  getInvitationByEmail,
  updateOrganizationById,
} from "@/features/organizations/db";
import { createAndSendInvitation } from "@/features/organizations/invitations";
import {
  inviteMemberSchema,
  reinviteOrganizationMemberSchema,
  removeOrganizationMemberSchema,
  setOrganizationCurrencySchema,
  uninviteOrganizationMemberSchema,
  updateOrganizationSchema,
} from "@/features/organizations/schema";
import { logger } from "@/lib/helpers/logger";
import { ActionError, organizationAdminActionClient } from "@/lib/safe-action";

export const inviteMemberAction = organizationAdminActionClient
  .inputSchema(inviteMemberSchema)
  .action(async ({ parsedInput, ctx: { organization } }) => {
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

export const removeOrganizationMemberAction = organizationAdminActionClient
  .inputSchema(removeOrganizationMemberSchema)
  .action(
    async ({ parsedInput: { memberUserId }, ctx: { user, organization } }) => {
      const members = await getUsersByOrganization(organization.id);

      // If member is not in the organization, don't remove
      if (!members.find((member) => member.id === memberUserId)) {
        logger.error(`Member ${memberUserId} not found in organization`);
        throw new ActionError("Member not found in organization");
      }

      // If member is the last member, don't remove
      if (members.length === 1) {
        logger.error(
          `Cannot remove the last member in organization ${organization.id}`,
        );
        throw new ActionError("Cannot remove the last member");
      }

      // If member is equal to the user, don't remove
      if (memberUserId === user.id) {
        logger.error("Cannot remove yourself");
        throw new ActionError("Cannot remove yourself");
      }

      // Remove member since we only support one organization per user
      const deletedUser = await deleteUserWithSessions(memberUserId);

      logger.info(
        `User ${memberUserId} removed from organization ${organization.id}`,
      );

      revalidatePath("/dashboard/organization/members");

      return { deletedUser };
    },
  );

export const uninviteOrganizationMemberAction = organizationAdminActionClient
  .inputSchema(uninviteOrganizationMemberSchema)
  .action(async ({ parsedInput: { email }, ctx: { organization } }) => {
    // If member is not in the organization, don't uninvite
    const invitation = await getInvitationByEmail({
      organizationId: organization.id,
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
      `Invitation ${invitation.id} removed from organization ${organization.id}`,
    );

    revalidatePath("/dashboard/organization/members");

    return { deletedInvitation };
  });

export const reinviteOrganizationMemberAction = organizationAdminActionClient
  .inputSchema(reinviteOrganizationMemberSchema)
  .action(async ({ parsedInput: { email }, ctx: { organization } }) => {
    // If member is not in the organization, don't reinvite
    const invitation = await getInvitationByEmail({
      organizationId: organization.id,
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

    // Drop the stale invitation and re-issue it through the shared helper
    await deleteInvitationById(invitation.id);

    const newInvitation = await createAndSendInvitation({
      organizationId: organization.id,
      organizationName: organization.name,
      email,
      name: invitation.name || "",
      role: invitation.role || "ADMIN",
    });

    revalidatePath("/dashboard/organization/members");

    return { newInvitation };
  });

export const updateOrganizationAction = organizationAdminActionClient
  .inputSchema(updateOrganizationSchema)
  .action(
    async ({ parsedInput: { organizationName }, ctx: { organization } }) => {
      logger.info(`Updating organization ${organization.id}`);

      await updateOrganizationById(organization.id, {
        name: organizationName,
      });

      logger.info(`Organization ${organization.id} updated`);

      revalidatePath("/");

      return {
        updatedOrganization: {
          name: organizationName,
        },
      };
    },
  );

export const setOrganizationCurrencyAction = organizationAdminActionClient
  .inputSchema(setOrganizationCurrencySchema)
  .action(async ({ parsedInput: { currency }, ctx: { organization } }) => {
    if (organization.stripeCustomerId) {
      const blocker = await findCurrencySwitchBlocker(
        organization.stripeCustomerId,
        organization.currency,
        currency,
      );

      if (blocker) {
        throw new ActionError(blocker);
      }
    }

    logger.info(
      `Switching organization ${organization.id} currency from ${organization.currency} to ${currency}`,
    );
    await updateOrganizationById(organization.id, { currency });

    revalidatePath("/dashboard", "layout");

    return { currency };
  });
