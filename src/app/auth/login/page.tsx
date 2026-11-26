import Link from "next/link";
import { config } from "@/config";
import { LoginForm } from "@/features/auth/components/login-form";
import { safeReturnPath } from "@/lib/auth/policy";
import { redirectIfAuthenticated } from "@/lib/auth/rsc";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function Page(props: Props) {
  const next = safeReturnPath((await props.searchParams).next) ?? undefined;

  await redirectIfAuthenticated(next);

  return (
    <div className="mx-auto grid w-full max-w-[360px] gap-6 xl:max-w-[450px]">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Login</h1>
        <p className="text-muted-foreground xl:text-center">
          Enter your email below to login to your account
        </p>
      </div>
      <LoginForm next={next} />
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
