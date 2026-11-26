import Link from "next/link";
import { ResetPasswordForm } from "@/features/auth/components/request-reset-password-form";
import { redirectIfAuthenticated } from "@/lib/auth/rsc";

export default async function Page() {
  await redirectIfAuthenticated();

  return (
    <div className="mx-auto grid w-full max-w-[350px] gap-6 xl:max-w-[410px]">
      <div className="grid gap-2">
        <h1 className="text-center text-2xl font-bold">
          Request a password reset
        </h1>
        <p className="text-muted-foreground">
          Enter the email address associated with your account and we&apos;ll
          send you a link to reset your password.
        </p>
      </div>
      <ResetPasswordForm />
      <div className="text-center text-sm">
        Changed your mind?{" "}
        <Link href="/auth/login" className="underline">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
