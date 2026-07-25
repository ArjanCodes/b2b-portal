import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getUsersByOrganization } from "@/features/auth/db";
import { getInvitationsByOrganization } from "@/features/organizations/db";
import { CreateUser } from "./create";
import { Users } from "./table";

type Props = {
  organizationId: string;
};

enum UserStatus {
  Active = "Active",
  Invited = "Invited",
  Expired = "Expired",
}

export const OrganizationUsers = async (props: Props) => {
  const { organizationId } = props;

  const [users, invitations] = await Promise.all([
    getUsersByOrganization(organizationId),
    getInvitationsByOrganization(organizationId),
  ]);

  const data = (users || [])
    .map((user) => {
      return {
        id: user.id || "",
        organizationId: user.organizationId || "",
        name: user.name || "",
        email: user.email || "",
        status: "Active" as UserStatus,
        role: user.role.toLowerCase(),
        isSysAdmin: user.isSysAdmin || false,
      };
    })
    .concat(
      (invitations || []).map((invitation) => {
        return {
          id: invitation.id || "",
          organizationId: invitation.organizationId || "",
          name: invitation.name || "",
          email: invitation.email || "",
          status: (invitation.expiresAt > new Date()
            ? "Invited"
            : "Expired") as UserStatus,
          role: invitation.role.toLowerCase(),
          isSysAdmin: false,
        };
      }),
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Users</CardTitle>
        <CardDescription>View and manage users.</CardDescription>
      </CardHeader>
      <CardContent>
        <Users data={data} />
      </CardContent>
      <CardFooter>
        <CreateUser organizationId={organizationId} />
      </CardFooter>
    </Card>
  );
};
