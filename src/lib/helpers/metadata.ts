import { logger } from "@/lib/helpers/logger";

/**
 * Normalize a metadata value into a plain object.
 *
 * Accepts an already-parsed object, or a JSON string to parse. Arrays, scalars,
 * and unparseable strings are rejected (returns `{}`) so callers always get a
 * safe `Record<string, unknown>` to spread/merge into.
 */
export const validateMetadata = (
  metadata: unknown,
): Record<string, unknown> => {
  if (!metadata) {
    return {};
  }
  if (
    typeof metadata === "object" &&
    metadata !== null &&
    !Array.isArray(metadata)
  ) {
    return metadata as Record<string, unknown>;
  }
  if (typeof metadata === "string") {
    try {
      const parsed = JSON.parse(metadata);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      logger.warning("Could not parse metadata:", metadata);
      return {};
    }
  }
  return {};
};
