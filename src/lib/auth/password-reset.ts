import { generateIdFromEntropySize } from "@/lib/auth/crypto";
import { TimeSpan, createDate } from "@/lib/date";
import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";
import {
  createPasswordResetToken,
  deletePasswordResetTokensByUserId,
} from "../crud/password-reset-tokens";

export async function generatePasswordResetToken(
  userId: string,
): Promise<string> {
  await deletePasswordResetTokensByUserId(userId);

  const tokenId = generateIdFromEntropySize(25); // 40 character
  const tokenHash = encodeHexLowerCase(
    sha256(new TextEncoder().encode(tokenId)),
  );

  await createPasswordResetToken({
    tokenHash,
    userId,
    // expiresAt: createDate(new TimeSpan(2, "h")),
    expiresAt: createDate(new TimeSpan(15, "d")),
  });

  return tokenId;
}

export async function generateNewAccountResetToken(
  userId: string,
): Promise<string> {
  await deletePasswordResetTokensByUserId(userId);

  const tokenId = generateIdFromEntropySize(25); // 40 character
  const tokenHash = encodeHexLowerCase(
    sha256(new TextEncoder().encode(tokenId)),
  );

  await createPasswordResetToken({
    tokenHash,
    userId,
    expiresAt: createDate(new TimeSpan(14, "d")),
  });

  return tokenId;
}
