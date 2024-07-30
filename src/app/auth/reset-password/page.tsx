import { validateLuciaSession } from "@/lib/auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "./reset-password-form";

const Page = async () => {
  const { user, session } = await validateLuciaSession();

  if (user && session) {
    if (user.twoFactorEnabled && !session?.twoFactorVerified) {
      redirect("/auth/login/2fa");
    } else {
      redirect("/dashboard");
    }
  }
  return (
    <div className="mx-auto grid w-[350px] gap-6 xl:w-[410px]">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Reset your password</h1>
        <p className="text-muted-foreground">
          Enter the email address associated with your account and we&apos;ll
          send you a link to reset your password.
        </p>
      </div>
      <ResetPasswordForm />
      <div className="text-center text-sm">
        Changed your mind?{" "}
        <Link href="/auth/login" className="underline">
          Back to login
        </Link>
      </div>
    </div>
  );
};

export default Page;
