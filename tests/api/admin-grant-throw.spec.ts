/**
 * Seat compensation when the sysadmin assignment's Kajabi grant *throws*.
 *
 * `adminAssignSeatAction` claims the seat in the database before it does any
 * external work, so every way the grant can fail has to give that claim back. A
 * grant that resolves `success: false` already did; a grant that rejects (an
 * unreachable Kajabi, a refused OAuth token, a missing Stripe product) is the
 * same outage seen from a different angle and must not leave a paid seat
 * attached to a learner who never got access.
 *
 * The failure is injected at the Kajabi token endpoint, which is the one point
 * every Kajabi call passes through and the one that rejects rather than
 * reporting. The action is driven over HTTP the way the browser runtime does,
 * because it is a server action with no other entry point.
 */

import { randomUUID } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import type { FakeServices } from "../fakes/fake-services";
import {
  disconnectTestDb,
  prisma,
  seedCourse,
  seedLearner,
  seedOrganization,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

const GRANT_ROUTE = "POST /kajabi/v1/contacts/:id/relationships/offers";
const TOKEN_ROUTE = "POST /kajabi/v1/oauth/token";

/**
 * The app caches its Kajabi OAuth token in module scope for the life of the app
 * process, which outlives every spec in a run. A token that expires in 60s is
 * already expired by the client's own 60s refresh margin, so each Kajabi call
 * asks for a fresh one and the token endpoint stays injectable no matter which
 * spec ran before this one.
 */
test.beforeEach(({ fake }) => {
  fake.kajabi.setTokenExpiresIn(60);
});

test.afterAll(disconnectTestDb);

/**
 * An approved organization whose admin is also a sysadmin (the admin surface
 * needs one), a course with a single free seat, and the fake Stripe product plus
 * Kajabi offer the grant resolves through. Seeded courses carry a `prod_test_…`
 * id the fake knows nothing about, so the product is seeded under that exact id.
 */
async function seedAdminFixture(fake: FakeServices) {
  const organization = await seedOrganization();

  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { isSysAdmin: true },
  });

  const { course, seats } = await seedCourse({
    organizationId: organization.organization.id,
    seats: 1,
  });

  const offerId = fake.kajabi.seedOffer();
  fake.stripe.seedProduct({
    id: course.stripeProductId,
    metadata: { offer_id: offerId },
  });

  const learner = await seedLearner({
    organizationId: organization.organization.id,
    name: "Grant Thrower",
    email: `admin-grant-throw-${randomUUID()}@example.com`,
  });

  return { organization, course, seat: seats[0], learner, offerId };
}

/**
 * Resolves the runtime id of a server action by name.
 *
 * Next.js compiles `useAction(adminAssignSeatAction)` down to
 * `createServerReference("<hash>", …, "adminAssignSeatAction")` in the client
 * chunk of the page that uses it. The hash changes with every build, so the page
 * is fetched and its chunks are scanned for the export name instead.
 */
async function findServerActionId(
  request: APIRequestContext,
  pagePath: string,
  cookieHeader: string,
  exportName: string,
): Promise<string> {
  const page = await request.get(pagePath, {
    headers: { cookie: cookieHeader },
  });

  expect(page.status()).toBe(200);

  const html = await page.text();
  const chunks = new Set(
    [...html.matchAll(/\/_next\/static\/chunks\/[\w./-]+\.js/g)].map(
      (match) => match[0],
    ),
  );

  const reference = new RegExp(
    `createServerReference\\)?\\("([0-9a-f]+)"[^)]*"${exportName}"`,
  );

  for (const chunk of chunks) {
    const source = await (await request.get(chunk)).text();
    const match = source.match(reference);

    if (match) {
      return match[1];
    }
  }

  throw new Error(
    `Server action "${exportName}" not found in the ${chunks.size} chunks of ${pagePath}`,
  );
}

/** Invokes a server action over HTTP, the way the browser runtime does. */
function callServerAction(
  request: APIRequestContext,
  {
    pagePath,
    actionId,
    cookieHeader,
    input,
  }: {
    pagePath: string;
    actionId: string;
    cookieHeader: string;
    input: unknown;
  },
) {
  return request.post(pagePath, {
    headers: {
      cookie: cookieHeader,
      "Next-Action": actionId,
      "Content-Type": "text/plain;charset=UTF-8",
    },
    data: JSON.stringify([input]),
  });
}

test("releases the seat when the sysadmin assignment's Kajabi grant throws", async ({
  fake,
  request,
}) => {
  const { organization, course, seat, learner } = await seedAdminFixture(fake);

  const organizationId = organization.organization.id;
  const pagePath = `/admin/organizations/${organizationId}`;

  // Scraped before the fault is armed: rendering the page must not be what
  // consumes the single armed token failure.
  const actionId = await findServerActionId(
    request,
    pagePath,
    organization.cookieHeader,
    "adminAssignSeatAction",
  );

  const input = {
    seatId: seat.id,
    courseId: course.id,
    name: learner.name,
    email: learner.email,
  };

  // Exactly one failure: the grant's first Kajabi call is a token request, and
  // arming any more would poison the retry below.
  fake.failNext(TOKEN_ROUTE);

  const failed = await callServerAction(request, {
    pagePath,
    actionId,
    cookieHeader: organization.cookieHeader,
    input,
  });

  expect(failed.status()).toBe(200);
  expect(await failed.text()).toContain("Failed to assign seat");

  // Canary: without a token request the injection proved nothing, which would
  // mean the app is still holding a cached token from an earlier spec and this
  // test never exercised a throwing grant at all.
  expect(fake.requestCount(TOKEN_ROUTE)).toBeGreaterThan(0);
  expect(fake.lastRequest(TOKEN_ROUTE)?.injectedFailure).toBe(true);

  // Nothing reached Kajabi, so nothing was granted.
  expect(fake.requestCount(GRANT_ROUTE)).toBe(0);
  const contactAfterFailure = fake.kajabi.findContactByEmail(learner.email);
  expect(
    fake.kajabi.offersForContact(contactAfterFailure?.id ?? ""),
  ).toHaveLength(0);

  // The decisive assertion: the claim taken before the grant was given back.
  const released = await prisma.seat.findFirstOrThrow({
    where: { id: seat.id, courseId: course.id, organizationId },
  });
  expect(released.learnerId).toBeNull();
  expect(released.assignedAt).toBeNull();
  expect(
    await prisma.seat.count({
      where: { courseId: course.id, organizationId, learnerId: learner.id },
    }),
  ).toBe(0);

  // With Kajabi healthy again the very same seat can be assigned, which is only
  // true if the failed attempt really released it.
  const succeeded = await callServerAction(request, {
    pagePath,
    actionId,
    cookieHeader: organization.cookieHeader,
    input,
  });

  expect(succeeded.status()).toBe(200);
  expect(await succeeded.text()).not.toContain("Failed to assign seat");

  expect(fake.requestCount(GRANT_ROUTE)).toBe(1);

  const assigned = await prisma.seat.findFirstOrThrow({
    where: { id: seat.id, courseId: course.id, organizationId },
  });
  expect(assigned.learnerId).toBe(learner.id);
  expect(assigned.assignedAt).not.toBeNull();
});
