import { validateBrowserSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function Page() {
  const { user } = await validateBrowserSession();

  if (!user) {
    return redirect("/auth/login");
  } else if (!user.emailVerified) {
    return redirect("/auth/email-verification");
  } else {
    return redirect("/dashboard");
  }
}
