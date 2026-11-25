import {
  countTwoFactorAttemptsSince,
  createTwoFactorAttempt,
  createUser,
  deleteTwoFactorAttempt,
  deleteTwoFactorAttemptsBefore,
  deleteTwoFactorAttemptsByUserId,
} from "@/features/auth/db";
import {
  deleteInvitationById,
  getInvitationByCode,
} from "@/features/organizations/db";
import { verifyTwoFactorCode } from "@/lib/auth/2fa";
import type { User } from "@/lib/auth/core";
import { hashPassword } from "@/lib/auth/password";
import { DomainError } from "@/lib/errors";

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

export const TWO_FACTOR_ATTEMPT_LIMIT = 5;
export const TWO_FACTOR_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
export const TWO_FACTOR_LOCKED_MESSAGE =
  "Too many wrong codes. Wait 15 minutes, then try again.";
export const TWO_FACTOR_WRONG_CODE_MESSAGE =
  "Invalid or expired code. Please try again.";

// The attempt is recorded before the code is checked, so parallel guesses each
// see the others and cannot all pass the count together.
export async function verifyTwoFactorCodeWithinLimit(user: User, code: string) {
  const windowStart = new Date(Date.now() - TWO_FACTOR_ATTEMPT_WINDOW_MS);
  await deleteTwoFactorAttemptsBefore(user.id, windowStart);

  const attempt = await createTwoFactorAttempt(user.id);
  const attempts = await countTwoFactorAttemptsSince(user.id, windowStart);

  if (attempts > TWO_FACTOR_ATTEMPT_LIMIT) {
    await deleteTwoFactorAttempt(attempt.id);
    throw new DomainError(TWO_FACTOR_LOCKED_MESSAGE);
  }

  if (!(await verifyTwoFactorCode(user, code))) {
    throw new DomainError(TWO_FACTOR_WRONG_CODE_MESSAGE);
  }

  await deleteTwoFactorAttemptsByUserId(user.id);
}
