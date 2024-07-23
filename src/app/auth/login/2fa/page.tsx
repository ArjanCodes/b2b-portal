import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { VerifyTotpForm } from "./verify-totp-form";

const Page = async () => {
  const { user, session } = await validateLuciaSession();

  if (!session) {
    redirect("/auth/login");
  }

  if (user.twoFactorEnabled && session.twoFactorVerified) {
    redirect("/dashboard");
  }

  return (
    <div className="mt-8">
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Two-factor Authentication</CardTitle>
          <CardDescription>
            Enter the 6-digit code from your authenticator app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <VerifyTotpForm />
        </CardContent>
      </Card>
    </div>
  );
};

export default Page;
