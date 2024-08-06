import { validateLuciaSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { InviteMemberModal } from "./modal";

const Page = async () => {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  return <InviteMemberModal />;
};

export default Page;
