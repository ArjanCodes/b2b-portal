import { validateBrowserSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { VerifyTotpForm } from "@/features/auth/components/verify-totp-form";

export default async function Page() {
  const { user, session } = await validateBrowserSession();

  if (!session) {
    redirect("/auth/login");
  }

  if (user.twoFactorEnabled && session.twoFactorVerified) {
    redirect("/dashboard");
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
      <VerifyTotpForm />
    </div>
  );
}
