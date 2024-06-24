import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Link from "next/link";

const Page = () => {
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
          <Button className="w-fit" asChild>
            <Link href="/dashboard/settings/2fa">Enable 2FA</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
};

export default Page;
