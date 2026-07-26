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
import type { APIRequestContext } from "@playwright/test";
import type { FakeServices } from "../fakes/fake-services";
import {
  disconnectTestDb,
  prisma,
  seedCourse,
  seedOrganization,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

/** Route key of the Kajabi offer grant, the external effect of an assignment. */
const GRANT_ROUTE = "POST /kajabi/v1/contacts/:id/relationships/offers";

test.afterAll(disconnectTestDb);

/**
 * Seeds an approved organization whose admin is also a sysadmin (so the same
 * session drives both surfaces), a course with `seats` free seats, and the fake
 * Stripe product plus Kajabi offer the grant resolves through. Seeded courses
 * carry a `prod_test_…` id that the fake knows nothing about, so the fake
 * product is seeded under that exact id.
 */
async function seedRaceFixture(fake: FakeServices, seats: number) {
  const organization = await seedOrganization();

  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { isSysAdmin: true },
  });

  const { course, seats: seatRows } = await seedCourse({
    organizationId: organization.organization.id,
    seats,
  });

  const offerId = fake.kajabi.seedOffer();
  fake.stripe.seedProduct({
    id: course.stripeProductId,
    metadata: { offer_id: offerId },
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

/**
 * Resolves the runtime id of a server action by name.
 *
 * Next.js compiles `useAction(adminAssignSeatAction)` down to
 * `createServerReference("<hash>", …, "adminAssignSeatAction")` in the client
 * chunk of the page that uses it. The hash changes with every build, so the
 * page is fetched and its chunks are scanned for the export name instead.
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
  expect(fake.requestCount(GRANT_ROUTE)).toBe(1);
});

test("assigns a seat to exactly one of two simultaneous sysadmin requests", async ({
  fake,
  request,
}) => {
  const { organization, course, seats } = await seedRaceFixture(fake, 1);
  const seat = seats[0];
  const [first, second] = raceLearners();

  const pagePath = `/admin/organizations/${organization.organization.id}`;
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
  expect(fake.requestCount(GRANT_ROUTE)).toBe(1);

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
