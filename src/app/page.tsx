import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";

export default async function Page() {
  const authed = await getCurrentSession();

  if (!authed) {
    return redirect("/auth/login");
  } else if (!authed.user.emailVerified && !authed.session.impersonatedBy) {
    return redirect("/auth/email-verification");
  } else {
    return redirect("/dashboard");
  }
}
