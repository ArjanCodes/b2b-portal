import { redirect } from "next/navigation";
import { TwoFactorLogoutButton } from "@/features/auth/components/two-factor-logout-button";
import { VerifyEmailForm } from "@/features/auth/components/verify-email-form";
import {
  isTwoFactorPending,
  isVerifiedOrImpersonating,
} from "@/lib/auth/policy";
import { getCurrentSession } from "@/lib/auth/session";

export default async function Page() {
  const authed = await getCurrentSession();

  if (!authed) {
    redirect("/auth/login");
  }

  if (isTwoFactorPending(authed.user, authed.session)) {
    redirect("/auth/login/2fa");
  }

  if (isVerifiedOrImpersonating(authed.user, authed.session)) {
    redirect("/dashboard");
  }

  return (
    <div className="mx-auto grid w-full max-w-[350px] place-items-center gap-6 xl:max-w-[410px]">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Verify your email</h1>
        <p className="text-sm text-muted-foreground">
          We&apos;ve sent a one-time password to your email address. Enter the
          code below to verify your email address.
        </p>
      </div>
      <VerifyEmailForm />
      <TwoFactorLogoutButton label="Back to sign in" />
    </div>
  );
}
