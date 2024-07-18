import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateSession } from "@/lib/auth";
import { UpdateAccountForm } from "./update-account";

export const AccountInfo = async () => {
  const { user } = await validateSession();

  if (!user) {
    return null;
  }

  return (
    <div>
      <Card>
        <CardHeader>
          <CardTitle>Account Information</CardTitle>
          <CardDescription>Display your account information</CardDescription>
        </CardHeader>
        <CardContent>
          <UpdateAccountForm user={user} />
        </CardContent>
      </Card>
    </div>
  );
};
