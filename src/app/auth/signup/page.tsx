import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { config } from "@/config";
import { validateBrowserSession } from "@/lib/auth/session";
import { AlertCircle } from "lucide-react";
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
    <div className="mx-auto w-full max-w-[650px]">
      <div className="grid gap-4">
        <div className="grid gap-2 text-center">
          <h1 className="text-3xl font-bold">Sign Up</h1>
          <p className="text-balance text-muted-foreground">
            Enter your business information to create an account.
          </p>
        </div>
        <Alert>
          <AlertCircle className="size-4" />
          <AlertTitle>
            For businesses with{" "}
            <span className="font-semibold text-primary">
              2 or more people only
            </span>
          </AlertTitle>
          <AlertDescription>
            Individual users and sole proprietors should refer to{" "}
            <Link
              href="https://arjancodes.com/courses"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2"
            >
              https://arjancodes.com/courses
            </Link>{" "}
            instead.
          </AlertDescription>
        </Alert>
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
