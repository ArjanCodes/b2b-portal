import { requireUser } from "@/lib/auth/rsc";
import { InviteMemberModal } from "./modal";

export default async function Page() {
  await requireUser();

  return <InviteMemberModal />;
}
