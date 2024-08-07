"use server";

import { verifyInvitationCode } from "@/lib/auth";
import {
  getInvitationById,
  updateInvitationById,
} from "@/lib/crud/invitations";
import { actionClient, ActionError } from "@/lib/safe-action";
import { acceptInvitationSchema } from "./validation";

export const acceptInvitationAction = actionClient
  .schema(acceptInvitationSchema)
  .action(async ({ parsedInput: { code, invitationId } }) => {
    const invitation = await getInvitationById(invitationId);
    if (!invitation) {
      throw new ActionError("Invitation not found.");
    }

    const validCode = await verifyInvitationCode(invitation.id, code);
    if (!validCode) {
      throw new ActionError("Invalid verification code. Please try again.");
    }

    await updateInvitationById(invitation.id, {
      status: "ACCEPTED",
    });

    //TODO: Open dialog to set password

    return {};
  });
