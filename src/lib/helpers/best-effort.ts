import { logger } from "@/lib/helpers/logger";

export async function bestEffort(
  description: string,
  task: () => Promise<unknown>,
): Promise<void> {
  try {
    await task();
  } catch (error) {
    logger.error(
      `Best-effort step failed (${description}): ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
