import { Inbox } from "@/features/inbox/components/inbox";
import { loadInbox } from "@/features/inbox/load";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page() {
  await requireSysAdmin();

  const inbox = await loadInbox();

  return <Inbox inbox={inbox} />;
}
