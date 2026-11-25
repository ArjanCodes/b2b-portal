import { RecentActivity } from "@/features/events/components/recent-activity";
import { loadRecentActivity } from "@/features/events/load";
import { Inbox } from "@/features/inbox/components/inbox";
import { loadInbox } from "@/features/inbox/load";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page() {
  await requireSysAdmin();

  const [inbox, activity] = await Promise.all([
    loadInbox(),
    loadRecentActivity(),
  ]);

  return (
    <Inbox inbox={inbox}>
      <RecentActivity rows={activity} />
    </Inbox>
  );
}
