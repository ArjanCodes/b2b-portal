import { validateLuciaSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { VerifyEmailForm } from "./form";

export default async function VerifyEmailPage() {
  const { user, session } = await validateLuciaSession();

  if (!session) {
    redirect("/auth/login");
  }

  if (user?.emailVerified) {
    redirect("/dashboard");
  }

  return (
    <div className="mx-auto grid w-[350px] place-items-center gap-6 xl:w-[410px]">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Verify Your Email</h1>
        <p className="text-muted-foreground">
          We&apos;ve sent a one-time password (OTP) to your email address. Enter
          the code below to verify your email address.
        </p>
      </div>
      <VerifyEmailForm />
    </div>
  );
}
