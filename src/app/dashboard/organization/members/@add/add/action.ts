"use server";

import { createInvitation, searchInvitations } from "@/lib/crud/invitations";
import { getOrganizationById } from "@/lib/crud/organizations";
import { ActionError, authActionClient } from "@/lib/safe-action";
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

    const existingInvitations = await searchInvitations({
      organizationId: organization.id,
      email,
    });

    if (existingInvitations.length > 0) {
      throw new ActionError("Invitation already exists");
    }

    const invitation = await createInvitation({
      organizationId: organization.id,
      email,
      name,
      role: role || "ADMIN",
    });

    // TODO: Send invitation email

    revalidatePath("/dashboard/organization/members");

    return { invitation };
  });
