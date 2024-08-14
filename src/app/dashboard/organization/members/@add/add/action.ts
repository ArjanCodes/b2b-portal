"use server";

import { config } from "@/config";
import { generateInvitation } from "@/lib/auth";
import { searchInvitations } from "@/lib/crud/invitations";
import { getOrganizationById } from "@/lib/crud/organizations";
import { searchUsers } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { sendMail } from "@/lib/sendgrid";
import { revalidatePath } from "next/cache";
import { inviteMemberSchema } from "./validation";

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
      throw new ActionError("User already exists");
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

    await sendMail({
      to: invitation.email,
      subject: "Invitation to join organization",
      text: `You have been invited to join ${organization.name} on ArjanCodes Business. Your invitation code is ${invitation.code}. Click here to accept the invitation: ${config.url}/auth/accept-invitation`,
    });

    logger.info(`Invitation sent to ${invitation.email}`);

    revalidatePath("/dashboard/organization/members");

    return { invitation };
  });
