"use server";

import { config } from "@/config";
import { generateInvitation } from "@/lib/auth";
import {
  deleteInvitationById,
  getInvitationByEmail,
} from "@/lib/crud/invitations";
import { getOrganizationById } from "@/lib/crud/organizations";
import { deleteUserById, searchUsers } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { sendMail } from "@/lib/sendgrid";
import { revalidatePath } from "next/cache";
import {
  reinviteOrganizationMemberSchema,
  removeOrganizationMemberSchema,
  uninviteOrganizationMemberSchema,
} from "./validation";

export const removeOrganizationMemberAction = authActionClient
  .schema(removeOrganizationMemberSchema)
  .action(async ({ parsedInput: { memberUserId }, ctx: { user } }) => {
    const organizationId = user?.organizationId;
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    const members = await searchUsers({
      organizationId,
    });

    // If member is not in the organization, don't remove
    if (!members.find((member) => member.id === memberUserId)) {
      throw new ActionError("Member not found in organization");
    }

    // If member is the last member, don't remove
    if (members.length === 1) {
      throw new ActionError("Cannot remove the last member");
    }

    // If member is equal to the user, don't remove
    if (memberUserId === user.id) {
      throw new ActionError("Cannot remove yourself");
    }

    // Remove member since we only support one organization per user
    const deletedUser = await deleteUserById(memberUserId);

    revalidatePath("/dashboard/organization/members");

    return { deletedUser };
  });

export const uninviteOrganizationMemberAction = authActionClient
  .schema(uninviteOrganizationMemberSchema)
  .action(async ({ parsedInput: { email }, ctx: { user } }) => {
    const organizationId = user?.organizationId;
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    // If member is not in the organization, don't uninvite
    const invitation = await getInvitationByEmail({
      organizationId,
      email,
    });

    if (!invitation) {
      throw new ActionError("This email is not invited to the organization");
    }

    if (invitation.status === "ACCEPTED") {
      throw new ActionError("This email has already accepted the invitation");
    }

    if (invitation.expiresAt < new Date()) {
      throw new ActionError("This invitation has expired");
    }

    // Remove invitation\
    const deletedInvitation = await deleteInvitationById(invitation.id);

    revalidatePath("/dashboard/organization/members");

    return { deletedInvitation };
  });

export const reinviteOrganizationMemberAction = authActionClient
  .schema(reinviteOrganizationMemberSchema)
  .action(async ({ parsedInput: { email }, ctx: { user } }) => {
    const organizationId = user?.organizationId;
    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    // If member is not in the organization, don't uninvite
    const invitation = await getInvitationByEmail({
      organizationId,
      email,
    });

    if (!invitation) {
      throw new ActionError("This email is not invited to the organization");
    }

    if (invitation.status === "ACCEPTED") {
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

    await sendMail({
      to: newInvitation.email,
      subject: "Invitation to join organization",
      text: `You have been invited to join ${organization.name} on ArjanCodes Business. Your invitation code is ${invitation.code}. Click here to accept the invitation: ${config.url}/auth/accept-invitation`,
    });

    revalidatePath("/dashboard/organization/members");

    return { newInvitation };
  });
