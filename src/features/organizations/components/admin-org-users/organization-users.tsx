import { InitialsAvatar } from "@/components/admin/initials-avatar";
import {
  EmptyRow,
  ListCard,
  type PillTone,
  ROW,
  RowDate,
  StatusPill,
} from "@/components/admin/list-rows";
import { PageHeader } from "@/components/admin/page";
import { getUsersByOrganization } from "@/features/auth/db";
import {
  getOrganizationById,
  getUnacceptedInvitationsByOrganization,
} from "@/features/organizations/db";
import { INVITATION_TTL_DAYS } from "@/lib/auth/invitation";
import { formatDateShort } from "@/lib/helpers/date";
import { cn } from "@/lib/utils";
import { CreateUser } from "./create";
import { RemoveUser } from "./delete";
import { EditUser } from "./edit";
import { ImpersonateUser } from "./impersonate";
import { ReinviteUser } from "./reinvite";
import { ResetUserPassword } from "./reset-password";

const GRID =
  "grid-cols-[minmax(0,1fr)_auto] gap-y-1.5 xl:grid-cols-[minmax(0,1fr)_150px_120px_160px_256px]";
const HEADER = `hidden xl:grid ${GRID}`;

const DAY_MS = 24 * 60 * 60 * 1000;

type Status = "Active" | "Invited" | "Expired";

const STATUS_TONES: Record<Status, PillTone> = {
  Active: "success",
  Invited: "attention",
  Expired: "neutral",
};

type Row = {
  kind: "user" | "invitation";
  id: string;
  name: string;
  email: string;
  role: "Admin" | "Member";
  status: Status;
  date: Date;
  isSysAdmin: boolean;
};

const roleLabel = (role: "ADMIN" | "USER") =>
  role === "ADMIN" ? "Admin" : "Member";

const countLabel = (count: number, singular: string, many: string) =>
  `${count} ${count === 1 ? singular : many}`;

const UserRow = (props: {
  row: Row;
  organizationId: string;
  organizationName: string;
}) => {
  const { row, organizationId, organizationName } = props;
  const invited = row.kind === "invitation";
  const displayName = row.name || row.email;

  return (
    <li className={cn(ROW, GRID)}>
      <div className="flex min-w-0 items-center gap-3">
        <InitialsAvatar name={displayName} invited={invited} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{displayName}</p>
          <p className="truncate text-[13px] text-muted-foreground">
            {row.email}
          </p>
        </div>
      </div>
      <span className="order-3 text-sm xl:order-none">{row.role}</span>
      <StatusPill
        tone={STATUS_TONES[row.status]}
        className="order-2 justify-self-end xl:order-none xl:justify-self-auto"
      >
        {row.status}
      </StatusPill>
      <RowDate className="order-4 text-right xl:order-none xl:text-left">
        {invited ? "Invited" : "Joined"} {formatDateShort(row.date)}
      </RowDate>
      <div className="order-5 col-span-2 flex justify-end gap-0.5 empty:hidden xl:order-none xl:col-span-1 xl:empty:flex">
        {row.isSysAdmin ? null : (
          <>
            {invited ? (
              <ReinviteUser organizationId={organizationId} email={row.email} />
            ) : (
              <>
                <ImpersonateUser userId={row.id} name={displayName} />
                <ResetUserPassword
                  organizationId={organizationId}
                  userId={row.id}
                  email={row.email}
                />
              </>
            )}
            <EditUser
              organizationId={organizationId}
              kind={row.kind}
              id={row.id}
              name={row.name}
              email={row.email}
            />
            <RemoveUser
              organizationId={organizationId}
              organizationName={organizationName}
              email={row.email}
              name={row.name}
            />
          </>
        )}
      </div>
    </li>
  );
};

type Props = {
  organizationId: string;
};

export const OrganizationUsers = async (props: Props) => {
  const { organizationId } = props;

  const [organization, users, invitations] = await Promise.all([
    getOrganizationById(organizationId),
    getUsersByOrganization(organizationId),
    getUnacceptedInvitationsByOrganization(organizationId),
  ]);

  if (!organization) {
    return (
      <p className="text-sm text-muted-foreground">Organization not found.</p>
    );
  }

  const now = Date.now();

  const userRows = users
    .map(
      (user): Row => ({
        kind: "user",
        id: user.id,
        name: user.name,
        email: user.email,
        role: roleLabel(user.role),
        status: "Active",
        date: user.createdAt,
        isSysAdmin: user.isSysAdmin ?? false,
      }),
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  const invitationRows = invitations
    .map(
      (invitation): Row => ({
        kind: "invitation",
        id: invitation.id,
        name: invitation.name ?? "",
        email: invitation.email,
        role: roleLabel(invitation.role),
        status: invitation.expiresAt.getTime() > now ? "Invited" : "Expired",
        date: new Date(
          invitation.expiresAt.getTime() - INVITATION_TTL_DAYS * DAY_MS,
        ),
        isSysAdmin: false,
      }),
    )
    .sort((a, b) => a.email.localeCompare(b.email));

  const rows = [...userRows, ...invitationRows];
  const pendingCount = invitationRows.filter(
    (row) => row.status === "Invited",
  ).length;

  return (
    <>
      <PageHeader
        title="Users"
        description={`People who can sign in to the ${organization.name} portal.`}
        action={<CreateUser organizationId={organizationId} />}
      />
      <ListCard
        title="Users"
        count={rows.length}
        columns={{
          className: HEADER,
          headers: ["User", "Role", "Status", "Joined", ""],
        }}
        empty={<EmptyRow>No users yet.</EmptyRow>}
        footer={
          <>
            <span>
              {countLabel(userRows.length, "user", "users")} ·{" "}
              {countLabel(pendingCount, "invite pending", "invites pending")}
            </span>
            <span>Invites expire after {INVITATION_TTL_DAYS} days</span>
          </>
        }
      >
        {rows.map((row) => (
          <UserRow
            key={row.id}
            row={row}
            organizationId={organizationId}
            organizationName={organization.name}
          />
        ))}
      </ListCard>
    </>
  );
};
