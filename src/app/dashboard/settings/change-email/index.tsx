import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { ChangeEmailForm } from "./form";

export const ChangeEmail = async () => {
  const { user } = await validateLuciaSession();

  if (!user) {
    return null;
  }
  return (
    <div>
      <Card>
        <CardHeader>
          <CardTitle>Email Address</CardTitle>
          <CardDescription>
            You can change your email address by clicking the button below. A
            dialog will appear where you can enter your new email address. When
            you change your email address, you will need to verify the new email
            address.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChangeEmailForm email={user.email} />
        </CardContent>
      </Card>
    </div>
  );
};
