import { validateSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { OTP } from "./otp";

const Page = async () => {
  const { user, session } = await validateSession();

  if (!session) {
    redirect("/auth/login");
  }

  if (user?.emailVerified) {
    redirect("/dashboard");
  }

  return (
    <div className="flex items-center justify-center w-full mt-8">
      <div className="mx-auto max-w-md space-y-6 py-12">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-bold">Verify Your Email</h1>
          <p className="text-muted-foreground">
            We&apos;ve sent a one-time password (OTP) to your email address.
            Enter the code below to verify your account.
          </p>
        </div>
        <OTP />
      </div>
    </div>
  );
};

export default Page;
