import { redirect } from "next/navigation";
import { VerifyEmailForm } from "@/features/auth/components/verify-email-form";
import { validateBrowserSession } from "@/lib/auth/session";

export default async function Page() {
  const { user, session } = await validateBrowserSession();

  if (!session) {
    redirect("/auth/login");
  }

  if (user?.emailVerified || session.impersonatedBy) {
    redirect("/dashboard");
  }

  return (
    <div className="mx-auto grid w-[350px] place-items-center gap-6 xl:w-[410px]">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Verify Your Email</h1>
        <p className="text-sm text-muted-foreground">
          We&apos;ve sent a one-time password to your email address. Enter the
          code below to verify your email address.
        </p>
      </div>
      <VerifyEmailForm />
    </div>
  );
}
