import db from "@/lib/db";
import { logger } from "@/lib/helpers/logger";

// Sessions from before session tokens were hashed have an ObjectId as their
// id. No cookie can reach them any more; this deletes them.
const legacy = { _id: { $type: "objectId" } };

export const endLegacySessions = async (dryRun: boolean = true) => {
  if (dryRun) {
    const { n } = (await db.$runCommandRaw({
      count: "sessions",
      query: legacy,
    })) as { n: number };
    logger.info(`Dry run. ${n} legacy sessions would be deleted.`);
    return;
  }

  const { n } = (await db.$runCommandRaw({
    delete: "sessions",
    deletes: [{ q: legacy, limit: 0 }],
  })) as { n: number };
  logger.info(`Deleted ${n} legacy sessions.`);
};
