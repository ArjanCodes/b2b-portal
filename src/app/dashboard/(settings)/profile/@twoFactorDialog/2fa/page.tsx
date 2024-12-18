import { validateBrowserSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { TwoFactorAuthModal } from "./modal";

export default async function Page() {
  const { user, organization } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!organization?.active) {
    redirect("/auth/in-review");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  return <TwoFactorAuthModal totpUri={user?.twoFactorUri ?? ""} />;
}
