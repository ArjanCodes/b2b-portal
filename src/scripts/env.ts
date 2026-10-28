export const conflictingKeys = (
  parsed: Record<string, string>,
  env: Partial<NodeJS.ProcessEnv>,
) =>
  Object.entries(parsed)
    .filter(([key, value]) => env[key] !== undefined && env[key] !== value)
    .map(([key]) => key);
