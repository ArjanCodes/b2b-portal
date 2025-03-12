import { validateBrowserSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function Page() {
  const { user, session } = await validateBrowserSession();

  if (!user || !session) {
    return redirect("/auth/login");
  } else if (!user.emailVerified && !session.impersonatedBy) {
    return redirect("/auth/email-verification");
  } else {
    return redirect("/dashboard");
  }
}
