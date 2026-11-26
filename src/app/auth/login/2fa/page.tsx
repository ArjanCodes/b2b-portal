import { redirect } from "next/navigation";
import { TwoFactorLogoutButton } from "@/features/auth/components/two-factor-logout-button";
import { VerifyTotpForm } from "@/features/auth/components/verify-totp-form";
import { homeRouteFor, isTwoFactorPending } from "@/lib/auth/policy";
import { getCurrentSession } from "@/lib/auth/session";

export default async function Page() {
  const authed = await getCurrentSession();

  if (!authed) {
    redirect("/auth/login");
  }

  if (!isTwoFactorPending(authed.user, authed.session)) {
    redirect(homeRouteFor(authed.user));
  }

  return (
    <div className="mx-auto grid w-full max-w-[350px] place-content-center gap-6 xl:max-w-[400px]">
      <div className="grid gap-2">
        <h1 className="text-center text-2xl font-bold">
          Two-factor Authentication
        </h1>
        <p className="text-muted-foreground">
          Enter the 6-digit code from your authenticator app.
        </p>
      </div>
      <VerifyTotpForm />
      <TwoFactorLogoutButton />
    </div>
  );
}
