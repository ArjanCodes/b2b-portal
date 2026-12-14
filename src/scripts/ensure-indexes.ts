import db from "@/lib/db";
import { logger } from "@/lib/helpers/logger";
import { ensureIndexes, missingIndexes } from "../../prisma/indexes.mts";

/**
 * Every deploy does this when the container starts (start.mts). Run it by hand
 * to see what a database lacks before a deploy finds out.
 */
export const ensureDatabaseIndexes = async (dryRun: boolean = true) => {
  const run = (command: Parameters<typeof db.$runCommandRaw>[0]) =>
    db.$runCommandRaw(command);

  if (dryRun) {
    const missing = await missingIndexes(run);
    logger.info(
      missing.length === 0
        ? "No index is missing."
        : `Dry run. Missing: ${missing.map(({ name }) => name).join(", ")}`,
    );
    return;
  }

  const created = await ensureIndexes(run);
  logger.info(
    created.length === 0
      ? "No index was missing."
      : `Created: ${created.join(", ")}`,
  );
};
