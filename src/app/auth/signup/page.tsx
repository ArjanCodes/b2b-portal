import { config } from "@/config";
import { validateBrowserSession } from "@/lib/auth/session";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import SignupForm from "./form";

export default async function Page() {
  if (!config.featureFlags.signUpEnabled) {
    notFound();
  }

  const { user, session, organization } = await validateBrowserSession();

  if (user && session) {
    if (user.twoFactorEnabled && !session?.twoFactorVerified) {
      redirect("/auth/login/2fa");
    } else if (!organization.active) {
      redirect("/auth/in-review");
    } else {
      redirect("/dashboard");
    }
  }
  return (
    <div className="mx-auto w-full max-w-[600px] px-8 py-8">
      <div className="grid gap-4">
        <div className="grid gap-2 text-center">
          <h1 className="text-3xl font-bold">Sign Up</h1>
          <p className="text-balance text-muted-foreground">
            Enter your information to create an account
          </p>
        </div>
        <SignupForm />
        <div className="text-center text-sm">
          Already have an account?{" "}
          <Link href="/auth/login" className="underline">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
