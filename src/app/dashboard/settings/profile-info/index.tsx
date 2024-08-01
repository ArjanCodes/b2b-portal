import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { UpdateProfileForm } from "./update-profile";

export const ProfileInfo = async () => {
  const { user } = await validateLuciaSession();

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
