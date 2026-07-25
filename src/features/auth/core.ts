import { createUser } from "@/features/auth/db";
import {
  deleteInvitationById,
  getInvitationByCode,
} from "@/features/organizations/db";
import { hashPassword } from "@/lib/auth/password";
import { DomainError } from "@/lib/errors";

/**
 * Redeem an invitation: validate it, then create the invited user.
 *
 * The user is created *before* the invitation is deleted. The reverse order
 * (delete-then-create, as this once was) permanently locks the invitee out if
 * `createUser` fails — the invitation is already gone, so there is nothing left
 * to retry against. Returns the new user; the caller starts the session.
 */
export async function acceptInvitation(input: {
  email: string;
  password: string;
  code: string;
}) {
  const email = input.email.toLowerCase();
  const invitation = await getInvitationByCode(input.code);

  if (!invitation || invitation.email.toLowerCase() !== email) {
    throw new DomainError("Invalid invitation code");
  }

  if (invitation.status !== "PENDING") {
    throw new DomainError("Invitation has already been accepted");
  }

  if (invitation.expiresAt < new Date()) {
    throw new DomainError("Invitation has expired");
  }

  const user = await createUser({
    organizationId: invitation.organizationId,
    name: invitation.name || "",
    email,
    emailVerified: true,
    passwordHash: await hashPassword(input.password),
    role: invitation.role || "ADMIN",
  });

  await deleteInvitationById(invitation.id);

  return user;
}
