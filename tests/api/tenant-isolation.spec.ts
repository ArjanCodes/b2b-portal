import {
  disconnectTestDb,
  seedCourse,
  seedLearner,
  seedOrganization,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

/**
 * The tenant boundary of the public API. Every organization-scoped read is
 * filtered by the calling organization, so another tenant's row must look like
 * it does not exist at all: `404`, never `403`, because a `403` would confirm
 * that the id is real.
 */

test.afterAll(disconnectTestDb);

test("hides another organization's learner and seat behind not-found", async ({
  request,
}) => {
  const [caller, other] = await Promise.all([
    seedOrganization(),
    seedOrganization(),
  ]);

  const learner = await seedLearner({
    organizationId: other.organization.id,
  });
  const { course, seats } = await seedCourse({
    organizationId: other.organization.id,
    seats: 1,
  });
  const seat = seats[0];

  const learnerResponse = await request.get(`/api/v0/learners/${learner.id}`, {
    headers: caller.apiHeaders,
  });

  expect(learnerResponse.status()).toBe(404);
  expect(await learnerResponse.json()).toEqual({
    message: `Learner with id ${learner.id} not found`,
  });

  const seatResponse = await request.get(
    `/api/v0/courses/${course.id}/seats/${seat.id}`,
    { headers: caller.apiHeaders },
  );

  expect(seatResponse.status()).toBe(404);
  expect(await seatResponse.json()).toEqual({
    message: `Seat with id ${seat.id} not found`,
  });
});
