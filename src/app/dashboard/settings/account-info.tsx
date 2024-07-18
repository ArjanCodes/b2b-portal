import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateSession } from "@/lib/auth";

export const AccountInfo = async () => {
  const { user } = await validateSession();

  return (
    <div>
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
    </div>
  );
};
