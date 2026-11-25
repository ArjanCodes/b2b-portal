import { requireOrganizationAdmin } from "@/lib/auth/rsc";
import { InviteMemberModal } from "./modal";

export default async function Page() {
  await requireOrganizationAdmin("/dashboard/organization/members");

  return <InviteMemberModal />;
}
