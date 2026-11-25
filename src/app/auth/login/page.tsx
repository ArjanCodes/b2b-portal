import Link from "next/link";
import { config } from "@/config";
import { LoginForm } from "@/features/auth/components/login-form";
import { redirectIfAuthenticated } from "@/lib/auth/rsc";

export default async function Page() {
  await redirectIfAuthenticated();

  return (
    <div className="mx-auto grid w-full max-w-[360px] gap-6 xl:max-w-[450px]">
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
