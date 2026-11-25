import { getUserNamesByIds } from "@/features/auth/db";
import {
  buildActivityFeed,
  RECENT_ACTIVITY_LIMIT,
} from "@/features/events/core";
import { listRecentEvents } from "@/features/events/db";
import { logger } from "@/lib/helpers/logger";

export const loadRecentActivity = async () => {
  const events = await listRecentEvents(RECENT_ACTIVITY_LIMIT);
  const actorNames = await getUserNamesByIds([
    ...new Set(events.flatMap((event) => event.actorUserId ?? [])),
  ]);

  const feed = buildActivityFeed({ events, actorNames, now: new Date() });

  for (const id of feed.invalidEventIds) {
    logger.warning(`Event ${id} has a payload that no longer parses`);
  }

  return feed.rows;
};
