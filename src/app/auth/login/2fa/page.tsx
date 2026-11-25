import { redirect } from "next/navigation";
import { VerifyTotpForm } from "@/features/auth/components/verify-totp-form";
import {
  afterLoginRoute,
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

  const pendingTwoFactor =
    authed.user.twoFactorEnabled && !authed.session.twoFactorVerified;

  if (!pendingTwoFactor) {
    redirect(afterLoginRoute(authed.user, next));
  }

  return (
    <div className="mx-auto grid w-[350px] place-content-center gap-6 xl:w-[400px]">
      <div className="grid gap-2">
        <h1 className="text-center text-2xl font-bold">
          Two-factor Authentication
        </h1>
        <p className="text-muted-foreground">
          Enter the 6-digit code from your authenticator app.
        </p>
      </div>
      <VerifyTotpForm next={next} />
    </div>
  );
}
