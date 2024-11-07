import { type User as AuthenticatorUser } from "@/lib/auth/core";
import { decodeHex, encodeHex } from "oslo/encoding";
import { TOTPController, createTOTPKeyURI } from "oslo/otp";
import { getUserById, updateUserById } from "../crud/users";

export async function createTwoFactorCode(
  user: AuthenticatorUser,
): Promise<string> {
  const twoFactorSecret = crypto.getRandomValues(new Uint8Array(20));
  const secret = encodeHex(twoFactorSecret);

  await updateUserById(user.id, {
    twoFactorSecret: secret,
  });

  const uri = createTOTPKeyURI(
    "ArjanCodes-Business",
    user.email,
    twoFactorSecret,
  );

  return uri;
}

export async function verifyTwoFactorCode(
  user: AuthenticatorUser,
  otp: string,
): Promise<boolean> {
  const result = await getUserById(user.id, {
    select: {
      twoFactorSecret: true,
    },
  });

  const validOTP = await new TOTPController().verify(
    otp,
    decodeHex(result?.twoFactorSecret ?? ""),
  );
  return validOTP;
}
