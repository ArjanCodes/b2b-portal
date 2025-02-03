import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateBrowserSession } from "@/lib/auth/session";
import { DisableTFA } from "./disable";
import { EnableTFA } from "./enable";

export const TwoFactorAuth = async () => {
  const { user } = await validateBrowserSession();

  return (
    <div>
      <Card>
        <CardHeader>
          <CardTitle>Two-Factor (2FA) Authentication</CardTitle>
          <CardDescription>
            Add an extra layer of security to your account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            {user?.twoFactorEnabled ? <DisableTFA /> : <EnableTFA />}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
