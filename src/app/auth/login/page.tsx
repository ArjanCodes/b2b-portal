import { config } from "@/config";
import { validateLuciaSession } from "@/lib/auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "./login-form";

export default async function Dashboard() {
  const { user, session } = await validateLuciaSession();

  if (user && session) {
    if (user.twoFactorEnabled && !session?.twoFactorVerified) {
      redirect("/auth/login/2fa");
    } else {
      redirect("/dashboard");
    }
  }

  return (
    <div className="mx-auto grid gap-4">
      <div className="grid gap-2 text-center">
        <h1 className="text-3xl font-bold">Login</h1>
        <p className="text-balance text-muted-foreground">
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
