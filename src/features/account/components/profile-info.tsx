import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateBrowserSession } from "@/lib/auth/session";
import { UpdateProfileForm } from "./update-profile-form";

export const ProfileInfo = async () => {
  const { user } = await validateBrowserSession();

  if (!user) {
    return null;
  }

  return (
    <div>
      <Card>
        <CardHeader>
          <CardTitle>Profile Information</CardTitle>
          <CardDescription>
            You can update your profile information here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UpdateProfileForm name={user.name} email={user.email} />
        </CardContent>
      </Card>
    </div>
  );
};
