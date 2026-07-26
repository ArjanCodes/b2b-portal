/**
 * Partial failure of a bulk seat assignment.
 *
 * Assigning a batch of learners is one HTTP request that fans out into one
 * Kajabi grant per learner, and a third-party call failing for a single learner
 * is the normal failure mode of that shape. The batch result is what the admin
 * acts on, so it has to be trustworthy in both directions: every seat it reports
 * as assigned must really be claimed and granted, and every learner it reports
 * as failed must be left with no seat and no grant, so retrying only that
 * learner is safe.
 *
 * These specs drive `POST /api/v0/courses/:id/seats` and check the response
 * against the two sources of truth it claims to describe: the `Seat` rows in the
 * database and the offers the fake Kajabi actually holds.
 */

import { randomUUID } from "node:crypto";
import type { APIRequestContext, APIResponse } from "@playwright/test";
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

/** One entry of the assignment response, one per learner the request asked for. */
type AssignmentOutcome =
  | {
      status: "assigned";
      seat: {
        id: string;
        learner: { id: string; name: string; email: string } | null;
        assignedAt: string | null;
      };
    }
  | {
      status: "failed";
      learner: { id: string; name: string; email: string };
      reason: string;
      message: string;
    };

type LearnerInput = { name: string; email: string };

test.afterAll(disconnectTestDb);

/**
 * Seeds an approved organization, a course with `seats` free seats, and the fake
 * Stripe product plus Kajabi offer the grant resolves through. Seeded courses
 * carry a `prod_test_…` id the fake knows nothing about, so the fake product is
 * seeded under that exact id.
 */
async function seedBulkFixture(fake: FakeServices, seats: number) {
  const organization = await seedOrganization();

  const { course } = await seedCourse({
    organizationId: organization.organization.id,
    seats,
  });

  const offerId = fake.kajabi.seedOffer();
  fake.stripe.seedProduct({
    id: course.stripeProductId,
    metadata: { offer_id: offerId },
  });

  return { organization, course, offerId };
}

/** Three learners that have never been seen before, for one batch. */
function batchLearners(): LearnerInput[] {
  const run = randomUUID();

  return [
    { name: "Bulk One", email: `bulk-one-${run}@example.com` },
    { name: "Bulk Two", email: `bulk-two-${run}@example.com` },
    { name: "Bulk Three", email: `bulk-three-${run}@example.com` },
  ];
}

function assignSeats(
  request: APIRequestContext,
  {
    courseId,
    headers,
    learners,
  }: {
    courseId: string;
    headers: Record<string, string>;
    learners: LearnerInput[];
  },
): Promise<APIResponse> {
  return request.post(`/api/v0/courses/${courseId}/seats`, {
    headers,
    data: learners,
  });
}

async function readOutcomes(response: APIResponse) {
  expect(response.status()).toBe(200);
  return (await response.json()) as AssignmentOutcome[];
}

/** The seats of one course, so a shared database cannot leak into an assertion. */
function seatsOfCourse(courseId: string, organizationId: string) {
  return prisma.seat.findMany({ where: { courseId, organizationId } });
}

/** Offer ids the fake Kajabi holds for a learner, `null` when it never saw them. */
function offersFor(fake: FakeServices, email: string): string[] | null {
  const contact = fake.kajabi.findContactByEmail(email);
  return contact ? fake.kajabi.offersForContact(contact.id) : null;
}

/** Contact ids of the grant requests the fake received, in arrival order. */
function grantedContactIds(fake: FakeServices): string[] {
  return fake
    .requests(GRANT_ROUTE)
    .map((entry) => entry.path.split("/contacts/")[1].split("/")[0]);
}

test("keeps the seats whose grant succeeded when one learner's grant fails", async ({
  fake,
  request,
}) => {
  const { organization, course, offerId } = await seedBulkFixture(fake, 3);
  const learners = batchLearners();
  const [first, second, third] = learners;

  // Exactly one injected failure, aimed at the second learner: the grants leave
  // in learner order, one per learner, so the second one to arrive is theirs.
  fake.failNth(GRANT_ROUTE, 2);

  const outcomes = await readOutcomes(
    await assignSeats(request, {
      courseId: course.id,
      headers: organization.apiHeaders,
      learners,
    }),
  );

  expect(outcomes).toHaveLength(3);

  // The response is per learner: two assignments and one failure, not a single
  // verdict for the whole batch.
  expect(outcomes[0].status).toBe("assigned");
  expect(outcomes[1].status).toBe("failed");
  expect(outcomes[2].status).toBe("assigned");

  const assigned = outcomes.filter(
    (outcome) => outcome.status === "assigned",
  ) as Extract<AssignmentOutcome, { status: "assigned" }>[];
  const failed = outcomes.filter(
    (outcome) => outcome.status === "failed",
  ) as Extract<AssignmentOutcome, { status: "failed" }>[];

  expect(assigned.map((outcome) => outcome.seat.learner?.email)).toEqual([
    first.email,
    third.email,
  ]);
  expect(failed[0].learner.email).toBe(second.email);
  expect(failed[0].reason).toBe("grant_failed");

  // Every seat the response claims is assigned is assigned in the database, to
  // exactly the learner it names, and nothing else in the course is taken.
  const seats = await seatsOfCourse(course.id, organization.organization.id);
  const takenSeats = seats.filter((seat) => seat.learnerId !== null);

  expect(takenSeats).toHaveLength(2);
  expect(
    takenSeats.every((seat) => seat.assignedAt instanceof Date),
  ).toBeTruthy();
  expect(new Set(takenSeats.map((seat) => seat.id))).toEqual(
    new Set(assigned.map((outcome) => outcome.seat.id)),
  );

  const learnerRows = await prisma.learner.findMany({
    where: {
      organizationId: organization.organization.id,
      email: { in: learners.map((learner) => learner.email) },
    },
  });
  const idByEmail = new Map(learnerRows.map((row) => [row.email, row.id]));

  expect(new Set(takenSeats.map((seat) => seat.learnerId))).toEqual(
    new Set([idByEmail.get(first.email), idByEmail.get(third.email)]),
  );

  // The failed learner keeps no seat: the claim it briefly held is released.
  const secondSeats = await prisma.seat.findMany({
    where: {
      courseId: course.id,
      learnerId: idByEmail.get(second.email),
    },
  });

  expect(secondSeats).toHaveLength(0);

  // And Kajabi agrees with the database: the grant was attempted once per
  // learner, in learner order, and only the two reported as assigned hold the
  // offer.
  const grants = fake.requests(GRANT_ROUTE);

  expect(grants).toHaveLength(3);
  expect(grants.map((entry) => entry.injectedFailure)).toEqual([
    false,
    true,
    false,
  ]);
  expect(grantedContactIds(fake)).toEqual(
    learners.map(
      (learner) => fake.kajabi.findContactByEmail(learner.email)?.id,
    ),
  );

  expect(offersFor(fake, first.email)).toEqual([offerId]);
  expect(offersFor(fake, second.email)).toEqual([]);
  expect(offersFor(fake, third.email)).toEqual([offerId]);
});

test("assigns the failed learner on a retry without touching the others", async ({
  fake,
  request,
}) => {
  const { organization, course, offerId } = await seedBulkFixture(fake, 3);
  const learners = batchLearners();
  const [first, second, third] = learners;

  fake.failNth(GRANT_ROUTE, 2);

  await readOutcomes(
    await assignSeats(request, {
      courseId: course.id,
      headers: organization.apiHeaders,
      learners,
    }),
  );

  // The admin acts on the report and retries only the learner it named.
  const retry = await readOutcomes(
    await assignSeats(request, {
      courseId: course.id,
      headers: organization.apiHeaders,
      learners: [second],
    }),
  );

  expect(retry).toHaveLength(1);
  expect(retry[0].status).toBe("assigned");

  const retried = retry[0] as Extract<
    AssignmentOutcome,
    { status: "assigned" }
  >;

  expect(retried.seat.learner?.email).toBe(second.email);
  expect(retried.seat.assignedAt).not.toBeNull();

  // All three learners now hold exactly one seat each, and the two that
  // succeeded the first time were never re-granted.
  const seats = await seatsOfCourse(course.id, organization.organization.id);
  const takenSeats = seats.filter((seat) => seat.learnerId !== null);

  expect(takenSeats).toHaveLength(3);
  expect(new Set(takenSeats.map((seat) => seat.learnerId)).size).toBe(3);
  expect(takenSeats.some((seat) => seat.id === retried.seat.id)).toBeTruthy();

  // Four grant requests in total: three in the batch, one for the retry.
  expect(fake.requestCount(GRANT_ROUTE)).toBe(4);
  expect(
    fake.requests(GRANT_ROUTE).filter((entry) => entry.injectedFailure),
  ).toHaveLength(1);
  expect(grantedContactIds(fake)).toEqual([
    fake.kajabi.findContactByEmail(first.email)?.id,
    fake.kajabi.findContactByEmail(second.email)?.id,
    fake.kajabi.findContactByEmail(third.email)?.id,
    fake.kajabi.findContactByEmail(second.email)?.id,
  ]);

  for (const learner of learners) {
    expect(offersFor(fake, learner.email)).toEqual([offerId]);
  }
});

test("assigns every learner when no grant fails", async ({ fake, request }) => {
  const { organization, course, offerId } = await seedBulkFixture(fake, 3);
  const learners = batchLearners();

  const outcomes = await readOutcomes(
    await assignSeats(request, {
      courseId: course.id,
      headers: organization.apiHeaders,
      learners,
    }),
  );

  expect(outcomes).toHaveLength(3);
  expect(outcomes.map((outcome) => outcome.status)).toEqual([
    "assigned",
    "assigned",
    "assigned",
  ]);

  const assigned = outcomes as Extract<
    AssignmentOutcome,
    { status: "assigned" }
  >[];

  expect(assigned.map((outcome) => outcome.seat.learner?.email)).toEqual(
    learners.map((learner) => learner.email),
  );

  const seats = await seatsOfCourse(course.id, organization.organization.id);
  const takenSeats = seats.filter((seat) => seat.learnerId !== null);

  expect(takenSeats).toHaveLength(3);
  expect(new Set(takenSeats.map((seat) => seat.id))).toEqual(
    new Set(assigned.map((outcome) => outcome.seat.id)),
  );

  expect(fake.requestCount(GRANT_ROUTE)).toBe(3);

  for (const learner of learners) {
    expect(offersFor(fake, learner.email)).toEqual([offerId]);
  }
});

test("leaves no seat assigned when every grant fails", async ({
  fake,
  request,
}) => {
  const { organization, course } = await seedBulkFixture(fake, 3);
  const learners = batchLearners();

  fake.failNext(GRANT_ROUTE, 3);

  const outcomes = await readOutcomes(
    await assignSeats(request, {
      courseId: course.id,
      headers: organization.apiHeaders,
      learners,
    }),
  );

  expect(outcomes).toHaveLength(3);
  expect(outcomes.map((outcome) => outcome.status)).toEqual([
    "failed",
    "failed",
    "failed",
  ]);

  const failed = outcomes as Extract<AssignmentOutcome, { status: "failed" }>[];

  expect(failed.map((outcome) => outcome.learner.email)).toEqual(
    learners.map((learner) => learner.email),
  );
  expect(failed.every((outcome) => outcome.reason === "grant_failed")).toBe(
    true,
  );

  const seats = await seatsOfCourse(course.id, organization.organization.id);

  expect(seats).toHaveLength(3);
  expect(seats.every((seat) => seat.learnerId === null)).toBeTruthy();
  expect(seats.every((seat) => seat.assignedAt === null)).toBeTruthy();

  expect(fake.requestCount(GRANT_ROUTE)).toBe(3);

  for (const learner of learners) {
    expect(offersFor(fake, learner.email)).toEqual([]);
  }
});
