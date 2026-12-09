import { decodeHex, encodeHexLowerCase } from "@oslojs/encoding";
import { getUserById, updateUserById } from "@/features/auth/db";
import type { User } from "@/lib/auth/core";
import { createTOTPKeyURI, verifyTOTPWithGracePeriod } from "@/lib/auth/totp";

const digits = 6;
const periodInSeconds = 30;

export async function createTwoFactorCode(user: User): Promise<string> {
  const twoFactorSecret = crypto.getRandomValues(new Uint8Array(20));
  const secret = encodeHexLowerCase(twoFactorSecret);

  await updateUserById(user.id, {
    twoFactorSecret: secret,
  });

  const uri = createTOTPKeyURI(
    "ArjanCodes-Business",
    user.email,
    twoFactorSecret,
    periodInSeconds,
    digits,
  );

  return uri;
}

export async function verifyTwoFactorCode(
  user: User,
  otp: string,
): Promise<boolean> {
  const result = await getUserById(user.id, {
    select: {
      twoFactorSecret: true,
    },
  });

  const validOTP = verifyTOTPWithGracePeriod(
    decodeHex(result?.twoFactorSecret ?? ""),
    periodInSeconds,
    digits,
    otp,
    periodInSeconds,
  );
  return validOTP;
}
