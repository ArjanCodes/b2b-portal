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
import type { FakeServices } from "../fakes/fake-services";
import { KAJABI_ROUTES } from "../fakes/routes";
import {
  callServerAction,
  disconnectTestDb,
  findServerActionId,
  prisma,
  seedGrantableCourse,
  seedLearner,
  seedSysAdmin,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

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
 * Kajabi offer the grant resolves through.
 */
async function seedAdminFixture(fake: FakeServices) {
  const organization = await seedSysAdmin();

  const { course, seats } = await seedGrantableCourse(fake, {
    organizationId: organization.organization.id,
    seats: 1,
  });

  const learner = await seedLearner({
    organizationId: organization.organization.id,
    name: "Grant Thrower",
    email: `admin-grant-throw-${randomUUID()}@example.com`,
  });

  return { organization, course, seat: seats[0], learner };
}

test("releases the seat when the sysadmin assignment's Kajabi grant throws", async ({
  fake,
  request,
}) => {
  const { organization, course, seat, learner } = await seedAdminFixture(fake);

  const organizationId = organization.organization.id;
  const pagePath = `/admin/organizations/${organizationId}/seats`;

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
  fake.failNext(KAJABI_ROUTES.token);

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
  expect(fake.requestCount(KAJABI_ROUTES.token)).toBeGreaterThan(0);
  expect(fake.lastRequest(KAJABI_ROUTES.token)?.injectedFailure).toBe(true);

  // Nothing reached Kajabi, so nothing was granted.
  expect(fake.requestCount(KAJABI_ROUTES.grantOffer)).toBe(0);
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

  expect(fake.requestCount(KAJABI_ROUTES.grantOffer)).toBe(1);

  const assigned = await prisma.seat.findFirstOrThrow({
    where: { id: seat.id, courseId: course.id, organizationId },
  });
  expect(assigned.learnerId).toBe(learner.id);
  expect(assigned.assignedAt).not.toBeNull();
});
