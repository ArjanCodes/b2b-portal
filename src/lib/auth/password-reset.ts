import {
  createPasswordResetToken,
  deletePasswordResetTokensByUserId,
  findPasswordResetToken,
} from "@/features/auth/db";
import { generateIdFromEntropySize, sha256Hex } from "@/lib/auth/crypto";
import {
  createDate,
  isWithinExpirationDate,
  TimeSpan,
} from "@/lib/helpers/date";

export async function generatePasswordResetToken(
  userId: string,
): Promise<string> {
  await deletePasswordResetTokensByUserId(userId);

  const tokenId = generateIdFromEntropySize(25);
  const tokenHash = sha256Hex(tokenId);

  await createPasswordResetToken({
    tokenHash,
    userId,
    expiresAt: createDate(new TimeSpan(15, "d")),
  });

  return tokenId;
}

export async function generateNewAccountResetToken(
  userId: string,
): Promise<string> {
  await deletePasswordResetTokensByUserId(userId);

  const tokenId = generateIdFromEntropySize(25);
  const tokenHash = sha256Hex(tokenId);

  await createPasswordResetToken({
    tokenHash,
    userId,
    expiresAt: createDate(new TimeSpan(14, "d")),
  });

  return tokenId;
}

export async function isUsablePasswordResetToken(
  token: string,
): Promise<boolean> {
  const stored = await findPasswordResetToken({
    tokenHash: sha256Hex(token),
  });

  return stored !== null && isWithinExpirationDate(stored.expiresAt);
}
