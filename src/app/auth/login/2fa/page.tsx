import { redirect } from "next/navigation";
import { TwoFactorLogoutButton } from "@/features/auth/components/two-factor-logout-button";
import { VerifyTotpForm } from "@/features/auth/components/verify-totp-form";
import {
  afterLoginRoute,
  isTwoFactorPending,
  safeReturnPath,
  withReturnPath,
} from "@/lib/auth/policy";
import { getCurrentSession } from "@/lib/auth/session";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function Page(props: Props) {
  const next = safeReturnPath((await props.searchParams).next) ?? undefined;
  const authed = await getCurrentSession();

  if (!authed) {
    redirect(withReturnPath("/auth/login", next));
  }

  if (!isTwoFactorPending(authed.user, authed.session)) {
    redirect(afterLoginRoute(authed.user, next));
  }

  return (
    <div className="mx-auto grid w-full max-w-[350px] place-content-center gap-6 xl:max-w-[400px]">
      <div className="grid gap-2">
        <h1 className="text-center text-2xl font-bold">
          Two-factor authentication
        </h1>
        <p className="text-muted-foreground">
          Enter the 6-digit code from your authenticator app.
        </p>
      </div>
      <VerifyTotpForm next={next} />
      <TwoFactorLogoutButton />
    </div>
  );
}
