import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";
import {
  createPasswordResetToken,
  deletePasswordResetTokensByUserId,
  findPasswordResetToken,
} from "@/features/auth/db";
import { generateIdFromEntropySize } from "@/lib/auth/crypto";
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
  const tokenHash = encodeHexLowerCase(
    sha256(new TextEncoder().encode(tokenId)),
  );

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

export async function isUsablePasswordResetToken(
  token: string,
): Promise<boolean> {
  const stored = await findPasswordResetToken({
    tokenHash: encodeHexLowerCase(sha256(new TextEncoder().encode(token))),
  });

  return stored !== null && isWithinExpirationDate(stored.expiresAt);
}
