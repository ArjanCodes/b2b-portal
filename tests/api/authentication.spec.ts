import { randomBytes } from "node:crypto";
import { encodeHexLowerCase } from "@oslojs/encoding";
import {
  ORGANIZATION_NOT_ACTIVE_MESSAGE,
  TWO_FACTOR_REQUIRED_MESSAGE,
} from "@/lib/auth/policy";
import {
  disconnectTestDb,
  seedOrganization,
  seedPendingOrganization,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";
import { seedSession } from "../helpers/organizations";

/**
 * The credential guard in front of every organization-scoped endpoint
 * (`src/api/middleware/v0/auth`). Authentication and authorization are two
 * distinct answers: bad or missing credentials are `401`, good credentials for
 * an organization that has not been approved yet are `403`.
 *
 * `/api/v0/learners` stands in for the whole guarded surface; the middleware is
 * mounted the same way on each router.
 */

const LEARNERS = "/api/v0/learners";

test.afterAll(disconnectTestDb);

test("rejects a wrong API key as unauthorized", async ({ request }) => {
  const organization = await seedOrganization();

  const response = await request.get(LEARNERS, {
    headers: {
      "X-APP-ID": organization.appId,
      "X-API-KEY": `${organization.apiKey}-wrong`,
    },
  });

  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ message: "Invalid API credentials" });
});

test("rejects a request with no credentials as unauthorized", async ({
  request,
}) => {
  const response = await request.get(LEARNERS);

  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ message: "Invalid API credentials" });
});

test("rejects an unapproved organization as forbidden", async ({ request }) => {
  const organization = await seedPendingOrganization();

  const response = await request.get(LEARNERS, {
    headers: organization.apiHeaders,
  });

  expect(response.status()).toBe(403);
  expect(await response.json()).toEqual({
    message: ORGANIZATION_NOT_ACTIVE_MESSAGE,
  });
});

test("rejects a pending-2FA browser session on the API while allowing verified sessions and API keys", async ({
  request,
}) => {
  const organization = await seedOrganization({
    twoFactorEnabled: true,
    twoFactorSecret: encodeHexLowerCase(randomBytes(20)),
    twoFactorVerified: false,
  });

  const pendingResponse = await request.get(LEARNERS, {
    headers: { cookie: organization.cookieHeader },
  });
  expect(pendingResponse.status()).toBe(401);
  expect(await pendingResponse.json()).toEqual({
    message: TWO_FACTOR_REQUIRED_MESSAGE,
  });

  const apiKeyResponse = await request.get(LEARNERS, {
    headers: organization.apiHeaders,
  });
  expect(apiKeyResponse.status()).toBe(200);

  const verifiedSession = await seedSession(organization.admin.id, {
    twoFactorVerified: true,
  });
  const verifiedResponse = await request.get(LEARNERS, {
    headers: { cookie: verifiedSession.cookieHeader },
  });
  expect(verifiedResponse.status()).toBe(200);
});
