import { redirect } from "next/navigation";
import { validateBrowserSession } from "@/lib/auth/session";
import { TwoFactorAuthModal } from "./modal";

export default async function Page() {
  const { user, session } = await validateBrowserSession();

  if (!user || !session) {
    redirect("/auth/login");
  }

  if (!user.emailVerified && !session.impersonatedBy)
    redirect("/auth/email-verification");

  return <TwoFactorAuthModal totpUri={user?.twoFactorUri ?? ""} />;
}
