import { requireUser } from "@/lib/auth/rsc";
import { TwoFactorAuthModal } from "./modal";

export default async function Page() {
  const { user } = await requireUser();

  return <TwoFactorAuthModal totpUri={user?.twoFactorUri ?? ""} />;
}
