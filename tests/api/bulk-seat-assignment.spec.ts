/**
 * Bulk seat assignment over the public API.
 *
 * One request assigns a batch of learners and fans out into one Kajabi grant
 * per learner. The rules for a grant that fails inside the batch live in the
 * unit tests of `assignSeats`; this spec proves the endpoint wires the batch to
 * them: every learner gets a claimed seat and a granted offer.
 */

import { randomUUID } from "node:crypto";
import type { APIRequestContext, APIResponse } from "@playwright/test";
import type { FakeServices } from "../fakes/fake-services";
import { KAJABI_ROUTES } from "../fakes/routes";
import {
  type AssignmentOutcome,
  disconnectTestDb,
  isAssigned,
  seatsFor,
  seedGrantableCourse,
  seedOrganization,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

type LearnerInput = { name: string; email: string };

test.afterAll(disconnectTestDb);

/**
 * Seeds an approved organization plus a course with `seats` free seats that a
 * grant can actually resolve through.
 */
async function seedBulkFixture(fake: FakeServices, seats: number) {
  const organization = await seedOrganization();

  const { course, offerId } = await seedGrantableCourse(fake, {
    organizationId: organization.organization.id,
    seats,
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

/** Offer ids the fake Kajabi holds for a learner, `null` when it never saw them. */
function offersFor(fake: FakeServices, email: string): string[] | null {
  const contact = fake.kajabi.findContactByEmail(email);
  return contact ? fake.kajabi.offersForContact(contact.id) : null;
}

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

  const assigned = outcomes.filter(isAssigned);

  expect(assigned.map((outcome) => outcome.seat.learner?.email)).toEqual(
    learners.map((learner) => learner.email),
  );

  const seats = await seatsFor(organization.organization.id, course.id);
  const takenSeats = seats.filter((seat) => seat.learnerId !== null);

  expect(takenSeats).toHaveLength(3);
  expect(new Set(takenSeats.map((seat) => seat.id))).toEqual(
    new Set(assigned.map((outcome) => outcome.seat.id)),
  );

  expect(fake.requestCount(KAJABI_ROUTES.grantOffer)).toBe(3);

  for (const learner of learners) {
    expect(offersFor(fake, learner.email)).toEqual([offerId]);
  }
});
