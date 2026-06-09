import { validateBrowserSession } from "@/lib/auth/session";
import { findPasswordResetToken } from "@/features/auth/db";
import { isWithinExpirationDate } from "@/lib/helpers/date";
import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/features/auth/components/request-reset-password-form";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";

type Props = {
  params: Promise<{
    token: string;
  }>;
};

export default async function Page(props: Props) {
  const { token } = await props.params;
  const { user, session, organization } = await validateBrowserSession();

  if (user && session) {
    if (user.twoFactorEnabled && !session?.twoFactorVerified) {
      redirect("/auth/login/2fa");
    } else {
      redirect("/dashboard");
    }
  }

  const verificationToken = await findPasswordResetToken({
    tokenHash: encodeHexLowerCase(
      sha256(new TextEncoder().encode(token)),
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
