import { logger } from "@/lib/helpers/logger";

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
