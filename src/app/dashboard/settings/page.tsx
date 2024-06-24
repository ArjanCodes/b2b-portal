import { enableTwoFactorAuth } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { validateSession } from "@/lib/auth";
import Link from "next/link";

const Page = async () => {
  const { user } = await validateSession();

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Settings</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Two-Factor (2FA) Authentication</CardTitle>
          <CardDescription>
            Add an extra layer of security to your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Form action={enableTwoFactorAuth}>
              <SubmitButton
                className="w-fit"
                type="submit"
                disabled={user?.twoFactorEnabled}
              >
                Enable 2FA
              </SubmitButton>
            </Form>

            <Button
              className="w-fit"
              variant="outline"
              asChild
              disabled={user?.twoFactorVerified}
            >
              <Link href="/dashboard/settings/2fa">Verify 2FA</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
};

export default Page;
