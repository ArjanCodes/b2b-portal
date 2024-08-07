"use server";

import { config } from "@/config";
import { generateInvitation } from "@/lib/auth";
import { searchInvitations } from "@/lib/crud/invitations";
import { getOrganizationById } from "@/lib/crud/organizations";
import { searchUsers } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { sendMail } from "@/lib/sendgrid";
import { revalidatePath } from "next/cache";
import { inviteMemberSchema } from "./validation";

export const inviteMemberAction = authActionClient
  .schema(inviteMemberSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { user } = ctx;

    if (!user) {
      throw new ActionError("User not found");
    }

    const organization = await getOrganizationById(user.organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    const { email, name, role } = parsedInput;

    const existingUsers = await searchUsers({
      email,
    });

    if (existingUsers.length > 0) {
      throw new ActionError("User already exists");
    }

    const existingInvitations = await searchInvitations({
      organizationId: organization.id,
      email,
    });

    if (existingInvitations.length > 0) {
      throw new ActionError("Invitation already exists");
    }

    const invitation = await generateInvitation({
      organizationId: organization.id,
      email,
      name,
      role: role || "ADMIN",
    });

    await sendMail({
      to: invitation.email,
      subject: "Invitation to join organization",
      text: `You have been invited to join ${organization.name} on ArjanCodes Business. Your invitation code is ${invitation.code}. Click here to accept the invitation: ${config.url}/auth/accept-invitation`,
    });

    revalidatePath("/dashboard/organization/members");

    return { invitation };
  });
