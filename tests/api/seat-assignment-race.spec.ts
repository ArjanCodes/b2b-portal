/**
 * Seat occupancy under concurrency.
 *
 * A seat is "taken" purely by its `learnerId` / `assignedAt` being non-null, and
 * nothing in the schema stops two writers from filling the same row, so the only
 * thing standing between two simultaneous assignments and a double-booked seat
 * is the conditional update in `claimSeatById`. These specs fire two genuinely
 * parallel HTTP requests at each assignment surface and assert the invariant
 * that matters: one seat, one winner, one Kajabi grant.
 *
 * Both surfaces are driven over HTTP from this process:
 *
 *   - the public API (`POST /api/v0/courses/:id/seats`) directly;
 *   - the sysadmin surface, which is the `adminAssignSeatAction` server action,
 *     by POSTing to the admin page with a `Next-Action` header. The action id is
 *     a build hash, so it is scraped at runtime from the client chunks the page
 *     itself references (see `findServerActionId`) rather than hardcoded.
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
  seedSysAdmin,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

/**
 * Seeds an approved organization whose admin is also a sysadmin (so the same
 * session drives both surfaces), a course with `seats` free seats, and the fake
 * Stripe product plus Kajabi offer the grant resolves through.
 */
async function seedRaceFixture(fake: FakeServices, seats: number) {
  const organization = await seedSysAdmin();

  const { course, seats: seatRows } = await seedGrantableCourse(fake, {
    organizationId: organization.organization.id,
    seats,
  });

  return { organization, course, seats: seatRows };
}

/** Two learners that have never been seen before, for one race. */
function raceLearners() {
  const run = randomUUID();

  return [
    { name: "Race One", email: `race-one-${run}@example.com` },
    { name: "Race Two", email: `race-two-${run}@example.com` },
  ];
}

test("assigns the last seat to exactly one of two simultaneous api requests", async ({
  fake,
  request,
}) => {
  const { organization, course } = await seedRaceFixture(fake, 1);
  const [first, second] = raceLearners();

  // Genuinely parallel: both requests are in flight before either can claim.
  const responses = await Promise.all(
    [first, second].map((learner) =>
      request.post(`/api/v0/courses/${course.id}/seats`, {
        headers: organization.apiHeaders,
        data: learner,
      }),
    ),
  );

  const outcomes = await Promise.all(
    responses.map(async (response) => ({
      status: response.status(),
      body: (await response.json()) as unknown,
    })),
  );

  const assignments = outcomes.flatMap((outcome) =>
    outcome.status === 200 && Array.isArray(outcome.body)
      ? outcome.body.filter((seat) => seat !== null)
      : [],
  );

  expect(assignments).toHaveLength(1);

  // The loser sees one of two shapes, depending on whether it read the seat
  // list before or after the winner's claim landed: the availability check
  // rejects it outright, or the claim is lost and no seat comes back. Both are
  // correct; over-allocating is not.
  const losers = outcomes.filter(
    (outcome) =>
      !(
        outcome.status === 200 &&
        Array.isArray(outcome.body) &&
        outcome.body.some((seat) => seat !== null)
      ),
  );

  expect(losers).toHaveLength(1);

  if (losers[0].status === 200) {
    expect(losers[0].body).toEqual([null]);
  } else {
    expect(losers[0].status).toBe(400);
    expect(losers[0].body).toEqual({
      message: expect.stringContaining("No available seats"),
    });
  }

  const assignedSeats = await prisma.seat.findMany({
    where: {
      courseId: course.id,
      organizationId: organization.organization.id,
      NOT: { learnerId: null },
    },
  });

  expect(assignedSeats).toHaveLength(1);
  expect(assignedSeats[0].assignedAt).not.toBeNull();
  expect(fake.requestCount(KAJABI_ROUTES.grantOffer)).toBe(1);
});

test("assigns a seat to exactly one of two simultaneous sysadmin requests", async ({
  fake,
  request,
}) => {
  const { organization, course, seats } = await seedRaceFixture(fake, 1);
  const seat = seats[0];
  const [first, second] = raceLearners();

  const pagePath = `/admin/organizations/${organization.organization.id}/seats`;
  const actionId = await findServerActionId(
    request,
    pagePath,
    organization.cookieHeader,
    "adminAssignSeatAction",
  );

  const responses = await Promise.all(
    [first, second].map((learner) =>
      callServerAction(request, {
        pagePath,
        actionId,
        cookieHeader: organization.cookieHeader,
        input: { ...learner, seatId: seat.id, courseId: course.id },
      }),
    ),
  );

  const bodies = await Promise.all(
    responses.map(async (response) => {
      expect(response.status()).toBe(200);
      return response.text();
    }),
  );

  // The action either assigns, or reports the seat as taken; never both.
  const rejected = bodies.filter((body) =>
    body.includes("Seat already assigned"),
  );

  expect(rejected).toHaveLength(1);

  const assignedSeats = await prisma.seat.findMany({
    where: {
      courseId: course.id,
      organizationId: organization.organization.id,
      NOT: { learnerId: null },
    },
  });

  expect(assignedSeats).toHaveLength(1);
  expect(assignedSeats[0].id).toBe(seat.id);
  expect(assignedSeats[0].assignedAt).not.toBeNull();

  // The decisive assertion: the seat is granted in Kajabi once, so the learner
  // that lost the race never gets access to the course.
  expect(fake.requestCount(KAJABI_ROUTES.grantOffer)).toBe(1);

  const winner = await prisma.learner.findFirst({
    where: { id: assignedSeats[0].learnerId ?? undefined },
  });
  const loserEmail = [first, second].find(
    (learner) => learner.email !== winner?.email,
  )?.email;

  const loserSeats = await prisma.seat.findMany({
    where: { learner: { email: loserEmail } },
  });

  expect(loserSeats).toHaveLength(0);
});
