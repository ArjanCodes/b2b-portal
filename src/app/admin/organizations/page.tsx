import { redirect } from "next/navigation";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page() {
  await requireSysAdmin();

  redirect("/admin");
}
