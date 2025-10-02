"use server";

import { auth } from "@/lib/authenticator";
import {
  deleteInvitationById,
  searchInvitations,
} from "@/lib/crud/invitations";
import { getOrganizationById } from "@/lib/crud/organizations";
import { deleteUserById, searchUsers } from "@/lib/crud/users";
import { createAndSendInvitation } from "@/lib/invitations";
import { logger } from "@/lib/logger";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import { createUserSchema, deleteUserSchema } from "@/validations/admin/users";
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
