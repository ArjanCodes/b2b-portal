import { validateBrowserSession } from "@/lib/auth/session";
import { findPasswordResetToken } from "@/lib/crud/password-reset-tokens";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isWithinExpirationDate } from "oslo";
import { sha256 } from "oslo/crypto";
import { encodeHex } from "oslo/encoding";
import { ResetPasswordForm } from "../form";
import { ChangePasswordForm } from "./form";

type Props = {
  params: {
    token: string;
  };
};

export default async function Page(props: Props) {
  const { user, session, organization } = await validateBrowserSession();

  if (user && session) {
    if (user.twoFactorEnabled && !session?.twoFactorVerified) {
      redirect("/auth/login/2fa");
    } else if (!organization.active) {
      redirect("/auth/in-review");
    } else {
      redirect("/dashboard");
    }
  }

  const verificationToken = await findPasswordResetToken({
    tokenHash: encodeHex(
      await sha256(new TextEncoder().encode(props.params.token)),
    ),
  });

  if (
    !verificationToken ||
    !isWithinExpirationDate(verificationToken.expiresAt)
  ) {
    return (
      <div className="mx-auto grid w-[350px] gap-6 xl:w-[420px]">
        <div className="grid gap-2">
          <h1 className="text-center text-3xl font-bold">
            Invalid or expired token
          </h1>
          <p className="text-muted-foreground">
            The token you used to reset your password is invalid or has expired.
            Please request a new one by entering your email below.
          </p>
        </div>{" "}
        <ResetPasswordForm />
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-[350px] gap-6 xl:w-[420px]">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Reset your password</h1>
        <p className="text-muted-foreground">
          Enter your new password below. Make sure it&apos;s at least 8
          characters long.
        </p>
      </div>
      <ChangePasswordForm />
      <div className="text-center text-sm">
        Changed your mind?{" "}
        <Link href="/auth/login" className="underline">
          Back to login
        </Link>
      </div>
    </div>
  );
}
