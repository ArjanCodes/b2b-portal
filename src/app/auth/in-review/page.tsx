import { config } from "@/config";
import { validateBrowserSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function Page() {
  const { user, session, organization } = await validateBrowserSession();

  if (!session) {
    redirect("/auth/login");
  }

  if (organization?.active) {
    if (!user.emailVerified) {
      return redirect("/auth/email-verification");
    }
    return redirect("/dashboard");
  }

  return (
    <div className="mx-auto grid w-[350px] place-items-center gap-6 xl:w-[410px]">
      <div className="grid gap-2">
        <h1 className="text-center text-2xl font-bold">
          Your account is in review
        </h1>
        <p className="text-center text-base text-muted-foreground">
          We are currently reviewing your information to verify your account.
          You&apos;ll receive a confirmation email as soon as the process is
          complete.
        </p>

        <p className="mt-4 text-center text-xs">
          In the meantime, if you have any questions, please contact us at{" "}
          <a href={`mailto:${config.supportEmail}`} className="text-primary">
            {config.supportEmail}
          </a>
        </p>
      </div>
    </div>
  );
}
