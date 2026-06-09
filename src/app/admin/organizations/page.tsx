import { validateBrowserSession } from "@/lib/auth/session";
import { notFound, redirect } from "next/navigation";

export default async function Page() {
  const { user, session } = await validateBrowserSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }

  
  redirect("/admin");
}
