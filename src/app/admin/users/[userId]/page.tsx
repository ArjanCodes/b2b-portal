import { validateLuciaSession } from "@/lib/auth";
import { notFound } from "next/navigation";

export default async function Page({ params }: { params: { userId: string } }) {
  const { user, session } = await validateLuciaSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }
  const { userId } = params;

  return <div>User {userId}</div>;
}
