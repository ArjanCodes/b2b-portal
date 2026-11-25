import { hash, verify } from "@node-rs/argon2";
import { generateRandomString } from "@oslojs/crypto/random";
import { updateOrganizationById } from "@/features/organizations/db";
import { logger } from "@/lib/helpers/logger";
import { alphabet } from "@/lib/helpers/random";
import { random } from "./crypto";

export async function generateApiKey(organizationId: string): Promise<string> {
  logger.info(`Generating API key for organization ${organizationId}`);

  const apiKey = generateRandomString(
    random,
    alphabet("a-z", "A-Z", "0-9"),
    64,
  );
  const apiKeyHash = await hash(apiKey, {
    memoryCost: 65536,
    timeCost: 3,
    outputLen: 32,
    parallelism: 1,
  });

  logger.info(`Generated API key for user ${organizationId}`);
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
