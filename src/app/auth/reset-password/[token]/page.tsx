import Link from "next/link";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";
import { ResetPasswordForm } from "@/features/auth/components/request-reset-password-form";
import { isUsablePasswordResetToken } from "@/lib/auth/password-reset";
import { redirectIfAuthenticated } from "@/lib/auth/rsc";

type Props = {
  params: Promise<{
    token: string;
  }>;
};

export default async function Page(props: Props) {
  const { token } = await props.params;

  await redirectIfAuthenticated();

  if (!(await isUsablePasswordResetToken(token))) {
    return (
      <div className="mx-auto grid w-full max-w-[350px] gap-6 xl:max-w-[420px]">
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
        <div className="text-center text-sm">
          <Link href="/auth/login" className="underline">
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-[350px] gap-6 xl:max-w-[420px]">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Reset your password</h1>
        <p className="text-muted-foreground">
          Enter your new password below. Make sure it&apos;s at least 8
          characters long.
        </p>
      </div>
      <ChangePasswordForm
        successMessage="Successfully changed your password. Logging you in."
        errorMessage="Something went wrong changing your password"
        submitLabel="Reset password"
      />
      <div className="text-center text-sm">
        Changed your mind?{" "}
        <Link href="/auth/login" className="underline">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
