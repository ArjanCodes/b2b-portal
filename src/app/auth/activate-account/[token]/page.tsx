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
            Invalid or expired link
          </h1>
          <p className="text-muted-foreground">
            The link you used to activate your account is invalid or has
            expired. Enter your email below and we will send you a new one.
          </p>
        </div>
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
        <h1 className="text-center text-3xl font-bold">
          Welcome to ArjanCodes Business!
        </h1>
        <p className="text-muted-foreground">
          To activate your account, you need to set a new password. For security
          reasons, we require a strong password. Make sure it&apos;s at least 8
          characters long.
        </p>
      </div>
      <ChangePasswordForm
        successMessage="Successfully set your new password"
        errorMessage="Something went wrong setting your new password"
        submitLabel="Activate account"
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
