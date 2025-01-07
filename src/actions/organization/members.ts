"use server";

import { config } from "@/config";
import OrganizationInviteMail from "@/emails/organization-invite";
import { generateInvitation } from "@/lib/auth/invitation";
import {
  deleteInvitationById,
  getInvitationByEmail,
  searchInvitations,
} from "@/lib/crud/invitations";
import { getOrganizationById } from "@/lib/crud/organizations";
import { deleteUserById, searchUsers } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { sendReactEmail } from "@/lib/sendgrid";
import {
  inviteMemberSchema,
  reinviteOrganizationMemberSchema,
  removeOrganizationMemberSchema,
  uninviteOrganizationMemberSchema,
} from "@/validations/organization/members";
import { render } from "@react-email/components";
import { revalidatePath } from "next/cache";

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

    const existingUsers = await searchUsers({
      email,
    });

    if (existingUsers.length > 0) {
      logger.error(`User already exists for ${email}`);
      throw new ActionError("A user with this email already exists.");
    }

    const existingInvitations = await searchInvitations({
      organizationId: organization.id,
      email,
    });

    if (existingInvitations.length > 0) {
      logger.error(
        `Invitation already exists for ${email} in organization ${organization.id}`,
      );
      throw new ActionError("Invitation already exists");
    }

    const invitation = await generateInvitation({
      organizationId: organization.id,
      email,
      name,
      role: role || "ADMIN",
    });

    logger.info(
      `Invitation generated for ${email} in organization ${organization.id}`,
    );

    const emailHtml = await render(
      OrganizationInviteMail({
        organizationName: organization.name,
        invitationCode: invitation.code,
        inviteeName: invitation.name || "",
        invitationUrl: `${config.url}/auth/accept-invitation?email=${encodeURIComponent(invitation.email)}&code=${invitation.code}`,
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

    await sendReactEmail({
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
