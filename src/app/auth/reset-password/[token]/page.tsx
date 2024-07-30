import { validateLuciaSession } from "@/lib/auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChangePasswordForm } from "./change-password-form";

type Props = {
  params: {
    token: string;
  };
};

const Page = async (props: Props) => {
  const { token } = props.params;

  const { user, session } = await validateLuciaSession();

  if (user && session) {
    if (user.twoFactorEnabled && !session?.twoFactorVerified) {
      redirect("/auth/login/2fa");
    } else {
      redirect("/dashboard");
    }
  }

  return (
    <div className="mx-auto grid w-[350px] gap-6 xl:w-[420px]">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Reset your password</h1>
        <p className="text-muted-foreground">
          Enter your new password below. Make sure it&apos;s at least 8
          characters long.
        </p>
      </div>
      <ChangePasswordForm token={token} />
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
