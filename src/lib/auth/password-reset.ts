import { generateIdFromEntropySize } from "@/lib/auth/crypto";
import { TimeSpan, createDate } from "oslo";
import { sha256 } from "oslo/crypto";
import { encodeHex } from "oslo/encoding";
import {
  createPasswordResetToken,
  deletePasswordResetTokensByUserId,
} from "../crud/password-reset-tokens";

export async function generatePasswordResetToken(
  userId: string,
): Promise<string> {
  await deletePasswordResetTokensByUserId(userId);

  const tokenId = generateIdFromEntropySize(25); // 40 character
  const tokenHash = encodeHex(await sha256(new TextEncoder().encode(tokenId)));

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
  const tokenHash = encodeHex(await sha256(new TextEncoder().encode(tokenId)));

  await createPasswordResetToken({
    tokenHash,
    userId,
    expiresAt: createDate(new TimeSpan(14, "d")),
  });

  return tokenId;
}
