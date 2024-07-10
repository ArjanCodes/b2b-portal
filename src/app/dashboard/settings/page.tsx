import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { DisableTFA } from "./disable-2fa";
import { EnableTFA } from "./enable-2fa";

const Page = async () => {
  const { user } = await validateSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Settings</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account Information</CardTitle>
          <CardDescription>Display your account information</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-sm">
            <span className="font-semibold">Name: </span>
            <span>{user?.name}</span>
          </div>
          <div className="text-sm">
            <span className="font-semibold">Email: </span>
            <span>{user?.email}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Two-Factor (2FA) Authentication</CardTitle>
          <CardDescription>
            Add an extra layer of security to your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            {user?.twoFactorEnabled ? <DisableTFA /> : <EnableTFA />}
          </div>
        </CardContent>
      </Card>
    </main>
  );
};

export default Page;
