import { config } from "@/config";
import { validateBrowserSession } from "@/lib/auth/session";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "./form";

export default async function Page() {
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
    <div className="mx-auto grid w-[360px] gap-6 xl:w-[450px]">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Login</h1>
        <p className="text-muted-foreground xl:text-center">
          Enter your email below to login to your account
        </p>
      </div>
      <LoginForm />
      {config.featureFlags.signUpEnabled ? (
        <div className="text-center text-sm">
          Don&apos;t have an account?{" "}
          <Link href="/auth/signup" className="underline">
            Sign up
          </Link>
        </div>
      ) : null}
    </div>
  );
}
