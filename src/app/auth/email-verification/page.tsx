import { validateBrowserSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { VerifyEmailForm } from "./form";

export default async function Page() {
  const { user, session, organization } = await validateBrowserSession();

  if (!session) {
    redirect("/auth/login");
  }

  if (!organization.active) {
    redirect("/auth/in-review");
  }

  if (user?.emailVerified) {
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
