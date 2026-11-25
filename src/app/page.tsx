import { redirect } from "next/navigation";
import {
  homeRouteFor,
  isTwoFactorPending,
  isVerifiedOrImpersonating,
} from "@/lib/auth/policy";
import { getCurrentSession } from "@/lib/auth/session";

export default async function Page() {
  const authed = await getCurrentSession();

  if (!authed) {
    return redirect("/auth/login");
  }
  if (isTwoFactorPending(authed.user, authed.session)) {
    return redirect("/auth/login/2fa");
  }
  if (!isVerifiedOrImpersonating(authed.user, authed.session)) {
    return redirect("/auth/email-verification");
  }
  return redirect(homeRouteFor(authed.user));
}
