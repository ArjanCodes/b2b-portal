import { updateOrganizationById } from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { hash, verify } from "@node-rs/argon2";
import { alphabet, generateRandomString } from "oslo/crypto";

export async function generateApiKey(organizationId: string): Promise<string> {
  logger.info(`Generating API key for organization ${organizationId}`);
  // Generate a random API key
  const apiKey = generateRandomString(64, alphabet("a-z", "A-Z", "0-9"));
  // Hash the API key
  const apiKeyHash = await hash(apiKey, {
    memoryCost: 65536,
    timeCost: 3,
    outputLen: 32,
    parallelism: 1,
  });

  logger.info(`Generated API key for user ${organizationId}`);
  // Save the API key to the user
  await updateOrganizationById(organizationId, {
    apiKey: apiKeyHash,
  });

  return apiKey;
}

export async function verifyApiKey(
  dbApiKey: string,
  apiKey: string,
): Promise<boolean> {
  const validApiKey = await verify(dbApiKey, apiKey, {
    memoryCost: 65536,
    timeCost: 3,
    outputLen: 32,
    parallelism: 1,
  });

  return validApiKey;
}
