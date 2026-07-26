/**
 * Reading the secrets that the app would have emailed.
 *
 * The mail integration swallows send errors by design, so there is nothing to
 * intercept and no email fake is needed: the database holds every secret a mail
 * would carry. A spec triggers the flow through the UI or the API, then reads
 * the code back from here and continues.
 *
 * One exception, called out on each function: password reset tokens are stored
 * as a SHA-256 hash, so the plaintext token in the link is *not* recoverable.
 * Use `issuePasswordResetToken` when a spec needs a usable reset link.
 */

import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";
import { generateIdFromEntropySize } from "@/lib/auth/crypto";
import { prisma } from "./db";

/**
 * The pending invitation code for an email inside an organization, as it would
 * appear in the invitation mail. Emails are matched case-insensitively.
 *
 * Throws when no invitation exists, so a spec fails on the missing invitation
 * rather than on a confusing `null` further down.
 */
export async function readInvitationCode(params: {
  email: string;
  organizationId: string;
}): Promise<string> {
  const invitation = await prisma.invitation.findFirst({
    where: {
      organizationId: params.organizationId,
      email: { equals: params.email, mode: "insensitive" },
    },
  });

  if (!invitation) {
    throw new Error(
      `No invitation found for ${params.email} in organization ${params.organizationId}`,
    );
  }

  return invitation.code;
}

/**
 * The six-digit email verification code for a user, as it would appear in the
 * verification mail and in the `/auth/email-verification?code=…` link.
 *
 * The app deletes any previous code before issuing a new one, so there is at
 * most one per user. Throws when none exists.
 */
export async function readEmailVerificationCode(
  userId: string,
): Promise<string> {
  const record = await prisma.emailVerificationCode.findFirst({
    where: { userId },
  });

  if (!record) {
    throw new Error(`No email verification code found for user ${userId}`);
  }

  return record.code;
}

/**
 * The stored SHA-256 hash of a user's password reset token.
 *
 * Useful to assert that a reset was requested (or revoked), but it cannot be
 * turned back into the token from the reset link. Use `issuePasswordResetToken`
 * for that. Throws when no token exists.
 */
export async function readPasswordResetTokenHash(
  userId: string,
): Promise<string> {
  const token = await prisma.passwordResetToken.findFirst({
    where: { userId },
  });

  if (!token) {
    throw new Error(`No password reset token found for user ${userId}`);
  }

  return token.tokenHash;
}

/**
 * Issues a password reset token for a user exactly as
 * `generatePasswordResetToken` does (replacing any existing one) and returns
 * the plaintext token, which the app itself only ever puts in an email.
 *
 * ```ts
 * const { token } = await issuePasswordResetToken(org.admin.id);
 * await page.goto(`/auth/reset-password/${token}`);
 * ```
 */
export async function issuePasswordResetToken(
  userId: string,
  options: { expiresAt?: Date } = {},
): Promise<{ token: string; tokenHash: string }> {
  const token = generateIdFromEntropySize(25);
  const tokenHash = encodeHexLowerCase(sha256(new TextEncoder().encode(token)));

  await prisma.passwordResetToken.deleteMany({ where: { userId } });
  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt:
        options.expiresAt ?? new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
    },
  });

  return { token, tokenHash };
}
