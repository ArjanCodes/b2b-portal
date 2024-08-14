import { validateLuciaSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { OTP } from "./form";

const Page = async () => {
  const { user } = await validateLuciaSession();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="mx-auto grid max-w-sm place-items-center gap-6">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Accept Invitation</h1>
        <p className="text-muted-foreground">
          We&apos;ve sent a one-time password to your email address. Enter the
          code below to verify your invitation.
        </p>
      </div>
      <OTP />
    </div>
  );
};

export default Page;
