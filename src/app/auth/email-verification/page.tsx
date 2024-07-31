import { validateLuciaSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { OTP } from "./otp";

const Page = async () => {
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
          the code below to verify your account.
        </p>
      </div>
      <OTP />
    </div>
  );
};

export default Page;
