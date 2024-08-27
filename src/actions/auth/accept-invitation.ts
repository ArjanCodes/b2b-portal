"use server";

import { hashPassword } from "@/lib/auth";
import {
  getInvitationByCode,
  updateInvitationById,
} from "@/lib/crud/invitations";
import { createUser } from "@/lib/crud/users";
import { lucia } from "@/lib/lucia";
import { actionClient, ActionError } from "@/lib/safe-action";
import { acceptInvitationSchema } from "@/validations/auth/accept-invitation";
import { ObjectId } from "bson";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const acceptInvitationAction = actionClient
  .schema(acceptInvitationSchema)
  .action(async ({ parsedInput: { email, password, code } }) => {
    const invitation = await getInvitationByCode(code);

    if (!invitation || invitation.email !== email) {
      throw new ActionError("Invalid invitation code");
    }

    if (invitation.status !== "PENDING") {
      throw new ActionError("Invitation has already been accepted");
    }

    if (invitation.expiresAt < new Date()) {
      throw new ActionError("Invitation has expired");
    }

    await updateInvitationById(invitation.id, {
      status: "ACCEPTED",
    });

    const hashedPassword = await hashPassword(password);

    const user = await createUser({
      organizationId: invitation.organizationId,
      name: invitation.name || "",
      email,
      emailVerified: true,
      passwordHash: hashedPassword,
      role: invitation.role || "ADMIN",
    });

    const session = await lucia.createSession(
      user.id,
      {},
      {
        sessionId: new ObjectId().toString(),
      },
    );
    const sessionCookie = lucia.createSessionCookie(session.id);
    cookies().set(
      sessionCookie.name,
      sessionCookie.value,
      sessionCookie.attributes,
    );

    redirect("/dashboard");

    return {};
  });
