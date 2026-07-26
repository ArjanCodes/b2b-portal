/**
 * API-key hashing for seeds.
 *
 * `src/lib/auth/api-key` cannot be imported here: `generateApiKey` writes the
 * hash through the app's Prisma client, so the module pulls `src/config` and
 * the app's env parsing into the Playwright process. The argon2 parameters are
 * therefore mirrored below and must stay identical to the ones `verifyApiKey`
 * uses, or every seeded credential would be rejected as invalid.
 */

import { hash } from "@node-rs/argon2";

/** Same parameters as `hash`/`verify` in `src/lib/auth/api-key`. */
const API_KEY_HASH_OPTIONS = {
  memoryCost: 65536,
  timeCost: 3,
  outputLen: 32,
  parallelism: 1,
} as const;

/**
 * Hashes a plaintext API key the way `generateApiKey` does, so
 * `Organization.apiKey` holds a value `verifyApiKey` accepts.
 */
export const hashApiKey = (apiKey: string): Promise<string> =>
  hash(apiKey, API_KEY_HASH_OPTIONS);
