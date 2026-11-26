import Link from "next/link";
import { ActivateAccountForm } from "@/features/auth/components/activate-account-form";
import { redirectIfAuthenticated } from "@/lib/auth/rsc";

type Props = {
  params: Promise<{
    token: string;
  }>;
};

export default async function Page(_props: Props) {
  await redirectIfAuthenticated();

  return (
    <div className="mx-auto grid w-full max-w-[350px] gap-6 xl:max-w-[420px]">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">
          Welcome to ArjanCodes Business!
        </h1>
        <p className="text-muted-foreground">
          To activate your account, you need to set a new password. For security
          reasons, we require a strong password. Make sure it&apos;s at least 8
          characters long.
        </p>
      </div>
      <ActivateAccountForm />
      <div className="text-center text-sm">
        Changed your mind?{" "}
        <Link href="/auth/login" className="underline">
          Back to login
        </Link>
      </div>
    </div>
  );
}
