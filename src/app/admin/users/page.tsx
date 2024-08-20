import { validateLuciaSession } from "@/lib/auth";
import { notFound } from "next/navigation";

export default async function Page() {
  const { user, session } = await validateLuciaSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }
  return <div>Users</div>;
}
