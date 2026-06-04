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

/**
 * Apply a metadata patch to an existing metadata value.
 *
 * The current value is normalized via {@link validateMetadata}. In the patch,
 * `null`/`undefined` values unset their key; every other value overwrites it.
 * Returns a plain object safe to persist as JSON.
 */
export const mergeMetadata = (
  current: unknown,
  patch: Record<string, unknown>,
): Record<string, unknown> => {
  const merged = { ...validateMetadata(current) };
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === undefined) {
      delete merged[key];
    } else {
      merged[key] = value;
    }
  }
  return merged;
};
