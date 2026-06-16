import { requireUser } from "@/lib/auth/rsc";
import { ChangeEmailModal } from "./modal";

export default async function Page() {
  const { user } = await requireUser();

  return (
    <ChangeEmailModal email={user.email} tfaEnabled={user.twoFactorEnabled} />
  );
}
