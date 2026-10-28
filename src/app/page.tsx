import { redirect } from "next/navigation";
import { homeRouteFor } from "@/lib/auth/policy";
import { getCurrentSession } from "@/lib/auth/session";

export default async function Page() {
  const authed = await getCurrentSession();

  if (!authed) {
    return redirect("/auth/login");
  } else if (!authed.user.emailVerified && !authed.session.impersonatedBy) {
    return redirect("/auth/email-verification");
  } else {
    return redirect(homeRouteFor(authed.user));
  }
}
