/**
 * The seat lifecycle: turning a purchased seat into course access, giving it
 * back inside the grace period, and every compensation path around a failing
 * Kajabi. Creating the learners themselves lives in `learner-creation.spec.ts`.
 *
 * Everything is asserted on three surfaces only: what the admin sees in the
 * browser, what the database holds afterwards, and what the fake Kajabi
 * received. Time is never mocked: `backdateSeatAssignment` writes the
 * assignment timestamp the run needs, which is the only deterministic option
 * with a test runner, an app server and a database all reading their own clock.
 */

import type { BrowserContext } from "@playwright/test";
import { config } from "@/config";
import type { FakeServices } from "../fakes/fake-services";
import { KAJABI_ROUTES } from "../fakes/routes";
import {
  assignSeatViaUi,
  backdateSeatAssignment,
  daysAgo,
  disconnectTestDb,
  hoursAgo,
  prisma,
  seedGrantableCourse,
  seedLearner,
  seedOrganization,
  signIn,
  unassignSeatViaUi,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

const GRACE_PERIOD_HOURS = config.seats.gracePeriodHours;

/**
 * The app's Kajabi client caches its OAuth token in module scope for the life of
 * the app process, and that process outlives every spec in a run. A token with
 * an `expires_in` of 60 is already expired by the client's own 60s refresh
 * margin, so each Kajabi call fetches a fresh token and the token endpoint stays
 * injectable no matter which test ran before this one.
 */
test.beforeEach(({ fake }) => {
  fake.kajabi.setTokenExpiresIn(60);
});

test.afterAll(disconnectTestDb);

/**
 * The preamble every test below shares: a signed-in admin, a course whose seats
 * can actually be granted, and a learner to put in one of them.
 */
async function seedSeatFixture(
  fake: FakeServices,
  context: BrowserContext,
  seats = 1,
) {
  const organization = await seedOrganization();
  await signIn(context, organization);

  const { course, offerId } = await seedGrantableCourse(fake, {
    organizationId: organization.organization.id,
    seats,
  });
  const learner = await seedLearner({
    organizationId: organization.organization.id,
    email: uniqueEmail(),
  });

  return { organization, course, offerId, learner };
}

test("assigning a seat grants the offer exactly once and updates the seat counts", async ({
  context,
  page,
  fake,
}) => {
  const { course, offerId, learner } = await seedSeatFixture(fake, context, 3);

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  expect(fake.requestCount(KAJABI_ROUTES.grantOffer)).toBe(1);
  const contact = fake.kajabi.findContactByEmail(learner.email);
  expect(contact).toBeDefined();
  expect(fake.kajabi.offersForContact(contact?.id ?? "")).toEqual([offerId]);

  const seat = await prisma.seat.findFirst({
    where: { courseId: course.id, learnerId: learner.id },
  });
  expect(seat?.assignedAt).not.toBeNull();

  await page.goto(`/dashboard/courses/${course.id}/seats`);
  await expect(page.getByText("1 of 3 seats assigned")).toBeVisible();
  await expect(
    page.getByText(learner.email).filter({ visible: true }),
  ).toBeVisible();

  // Still exactly one grant: rendering the course page must not re-grant.
  expect(fake.requestCount(KAJABI_ROUTES.grantOffer)).toBe(1);
});

test("unassigning inside the grace period frees the seat", async ({
  context,
  page,
  fake,
}) => {
  const { course, offerId, learner } = await seedSeatFixture(fake, context, 2);

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  await page.goto(`/dashboard/courses/${course.id}/seats`);
  await unassignSeatViaUi(page, learner.email);
  await expect(page.getByText("Assignment undone")).toBeVisible();

  await expect(page.getByText("0 of 2 seats assigned")).toBeVisible();

  const seat = await prisma.seat.findFirst({ where: { courseId: course.id } });
  expect(seat?.learnerId).toBeNull();
  expect(seat?.assignedAt).toBeNull();

  expect(fake.requestCount(KAJABI_ROUTES.revokeOffer)).toBe(1);
  const contact = fake.kajabi.findContactByEmail(learner.email);
  expect(fake.kajabi.offersForContact(contact?.id ?? "")).not.toContain(
    offerId,
  );
});

/**
 * The grace period is an exclusive comparison, so the only two ages that decide
 * anything are the hour before the boundary and the boundary itself.
 */
const GRACE_BOUNDARY_CASES = [
  {
    title: "unassigning just inside the grace period boundary still succeeds",
    ageInHours: GRACE_PERIOD_HOURS - 1,
    releases: true,
  },
  {
    title: "unassigning exactly at the grace period boundary is blocked",
    ageInHours: GRACE_PERIOD_HOURS,
    releases: false,
  },
] as const;

for (const boundaryCase of GRACE_BOUNDARY_CASES) {
  test(boundaryCase.title, async ({ context, page, fake }) => {
    const { course, learner } = await seedSeatFixture(fake, context);

    await assignSeatViaUi(page, learner.id, course.name);
    await expect(page.getByText("Seat assigned successfully")).toBeVisible();

    const seat = await prisma.seat.findFirstOrThrow({
      where: { courseId: course.id },
    });

    // Render the page while the seat is still fresh, so the unassign control is
    // on screen, and only then push the assignment onto the boundary. Clicking a
    // now-stale button is what puts the server-side check under test: the client
    // hides the control on its own once the grace period has elapsed, which
    // would otherwise leave the exclusive comparison uncovered.
    await page.goto(`/dashboard/courses/${course.id}/seats`);
    await expect(page.getByText("1 of 1 seat assigned")).toBeVisible();

    await backdateSeatAssignment(seat.id, hoursAgo(boundaryCase.ageInHours));

    const revokesBefore = fake.requestCount(KAJABI_ROUTES.revokeOffer);
    await unassignSeatViaUi(page, learner.email);

    if (boundaryCase.releases) {
      await expect(page.getByText("Assignment undone")).toBeVisible();

      const freed = await prisma.seat.findUniqueOrThrow({
        where: { id: seat.id },
      });
      expect(freed.learnerId).toBeNull();
      expect(freed.assignedAt).toBeNull();
      return;
    }

    await expect(
      page.getByText("This assignment can no longer be undone."),
    ).toBeVisible();

    const stillAssigned = await prisma.seat.findUniqueOrThrow({
      where: { id: seat.id },
    });
    expect(stillAssigned.learnerId).toBe(learner.id);
    expect(stillAssigned.assignedAt).not.toBeNull();
    // The seat is refused before Kajabi is touched.
    expect(fake.requestCount(KAJABI_ROUTES.revokeOffer)).toBe(revokesBefore);

    // On a fresh render the control is gone entirely.
    await page.reload();
    await expect(
      page.getByText(learner.email).filter({ visible: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Undo", exact: true }),
    ).toHaveCount(0);
    await expect(
      page
        .getByRole("row", { name: learner.email })
        .getByText("Lifetime access", { exact: true }),
    ).toBeVisible();
  });
}

test("undoing from the learner page at the grace period boundary is blocked", async ({
  context,
  page,
  fake,
}) => {
  const { course, learner } = await seedSeatFixture(fake, context);

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  const undoButton = page
    .getByRole("row", { name: course.name })
    .getByRole("button", { name: "Undo", exact: true });
  await expect(undoButton).toBeVisible();

  const seat = await prisma.seat.findFirstOrThrow({
    where: { courseId: course.id },
  });
  await backdateSeatAssignment(seat.id, hoursAgo(GRACE_PERIOD_HOURS));

  const revokesBefore = fake.requestCount(KAJABI_ROUTES.revokeOffer);
  await undoButton.click();
  await page.getByRole("button", { name: "Undo assignment" }).click();

  await expect(
    page.getByText("This assignment can no longer be undone."),
  ).toBeVisible();

  const stillAssigned = await prisma.seat.findUniqueOrThrow({
    where: { id: seat.id },
  });
  expect(stillAssigned.learnerId).toBe(learner.id);
  expect(stillAssigned.assignedAt).not.toBeNull();
  expect(fake.requestCount(KAJABI_ROUTES.revokeOffer)).toBe(revokesBefore);
});

test("an expired seat no longer locks the learner's email", async ({
  context,
  page,
  fake,
}) => {
  const { course, learner } = await seedSeatFixture(fake, context);

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  const emailField = page.getByRole("textbox", { name: "Email" });
  await expect(emailField).toBeDisabled();

  const seat = await prisma.seat.findFirstOrThrow({
    where: { courseId: course.id },
  });
  await prisma.seat.update({
    where: { id: seat.id },
    data: {
      assignedAt: daysAgo(400),
      durationDays: 365,
      expiresAt: daysAgo(35),
    },
  });

  await page.reload();
  await expect(
    page.getByRole("row", { name: course.name }).getByText(/^Expired /),
  ).toBeVisible();
  await expect(emailField).toBeEnabled();
});

test("deleting a learner whose seats are within grace releases them first", async ({
  context,
  page,
  fake,
}) => {
  const { course, offerId, learner } = await seedSeatFixture(fake, context, 2);

  // The learners table hides the delete control for a learner that holds a
  // seat, so the list is rendered while the learner is still seatless and the
  // deletion is driven from that (now stale) row afterwards. The action itself
  // runs the full release-then-delete path server-side.
  const listPage = await context.newPage();
  await listPage.goto("/dashboard/learners");
  const row = listPage.getByRole("row", { name: learner.email });
  await expect(row).toBeVisible();

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  await row.getByRole("button").click();
  await listPage.getByRole("button", { name: "Continue" }).click();
  await expect(
    listPage.getByText("Learner deleted successfully"),
  ).toBeVisible();

  expect(
    await prisma.learner.findUnique({ where: { id: learner.id } }),
  ).toBeNull();

  const seat = await prisma.seat.findFirstOrThrow({
    where: { courseId: course.id },
  });
  expect(seat.learnerId).toBeNull();
  expect(seat.assignedAt).toBeNull();

  expect(fake.requestCount(KAJABI_ROUTES.revokeOffer)).toBe(1);
  const contact = fake.kajabi.findContactByEmail(learner.email);
  expect(fake.kajabi.offersForContact(contact?.id ?? "")).not.toContain(
    offerId,
  );

  await listPage.close();
});

test("deleting a learner with a seat past grace releases nothing", async ({
  context,
  page,
  fake,
}) => {
  const {
    course: expiredCourse,
    learner,
    organization,
  } = await seedSeatFixture(fake, context);
  const { course: freshCourse } = await seedGrantableCourse(fake, {
    organizationId: organization.organization.id,
    seats: 1,
  });

  const listPage = await context.newPage();
  await listPage.goto("/dashboard/learners");
  const row = listPage.getByRole("row", { name: learner.email });
  await expect(row).toBeVisible();

  await assignSeatViaUi(page, learner.id, expiredCourse.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();
  await assignSeatViaUi(page, learner.id, freshCourse.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  const expiredSeat = await prisma.seat.findFirstOrThrow({
    where: { courseId: expiredCourse.id },
  });
  const freshSeat = await prisma.seat.findFirstOrThrow({
    where: { courseId: freshCourse.id },
  });
  await backdateSeatAssignment(expiredSeat.id, daysAgo(2));

  await row.getByRole("button").click();
  await listPage.getByRole("button", { name: "Continue" }).click();
  await expect(
    listPage.getByText(
      "Cannot delete learner: one or more of their seats can no longer be undone.",
    ),
  ).toBeVisible();

  // Fail-closed: the learner survives and *neither* seat was released, not even
  // the one that was still inside its grace period.
  expect(
    await prisma.learner.findUnique({ where: { id: learner.id } }),
  ).not.toBeNull();

  for (const seatId of [expiredSeat.id, freshSeat.id]) {
    const seat = await prisma.seat.findUniqueOrThrow({ where: { id: seatId } });
    expect(seat.learnerId).toBe(learner.id);
    expect(seat.assignedAt).not.toBeNull();
  }

  expect(fake.requestCount(KAJABI_ROUTES.revokeOffer)).toBe(0);

  await listPage.close();
});

/**
 * Assignment claims the seat in the database before it calls Kajabi, so every
 * way that call can fail has to give the claim back. The two rows are the two
 * points the call can break: the grant itself, and the token every Kajabi call
 * needs before it.
 */
const ASSIGNMENT_FAULT_CASES = [
  {
    title: "a failing Kajabi grant releases the seat it claimed",
    route: KAJABI_ROUTES.grantOffer,
    failures: 1,
    message: /Failed to assign seat/i,
    // The grant is reached, and is what fails.
    grants: 1,
  },
  {
    title: "a failing Kajabi token endpoint leaves no seat claimed",
    // Every Kajabi call in the assignment needs a token, and the short-lived
    // tokens armed in `beforeEach` guarantee the app asks for a new one.
    route: KAJABI_ROUTES.token,
    failures: 3,
    message: /failed|went wrong/i,
    // Nothing gets past the token, so the grant is never attempted.
    grants: 0,
  },
] as const;

for (const faultCase of ASSIGNMENT_FAULT_CASES) {
  test(faultCase.title, async ({ context, page, fake }) => {
    const { course, learner } = await seedSeatFixture(fake, context);

    fake.failNext(faultCase.route, faultCase.failures);

    await assignSeatViaUi(page, learner.id, course.name);
    await expect(page.getByText(faultCase.message).first()).toBeVisible();

    // Canary: with no request on the injected route the injection proved
    // nothing, which for the token would mean the app is still holding a cached
    // token from an earlier spec.
    expect(fake.requestCount(faultCase.route)).toBeGreaterThan(0);
    expect(fake.lastRequest(faultCase.route)?.injectedFailure).toBe(true);
    expect(fake.requestCount(KAJABI_ROUTES.grantOffer)).toBe(faultCase.grants);

    const seat = await prisma.seat.findFirstOrThrow({
      where: { courseId: course.id },
    });
    expect(seat.learnerId).toBeNull();
    expect(seat.assignedAt).toBeNull();
    expect(await prisma.seat.count({ where: { learnerId: learner.id } })).toBe(
      0,
    );
  });
}

/**
 * Stands apart from the fault matrix above: this is the one injected Kajabi
 * failure the app deliberately does not compensate for.
 */
test("a failing Kajabi revoke frees the seat anyway", async ({
  context,
  page,
  fake,
}) => {
  const { course, offerId, learner } = await seedSeatFixture(fake, context);

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  fake.failNext(KAJABI_ROUTES.revokeOffer);

  await page.goto(`/dashboard/courses/${course.id}/seats`);
  await unassignSeatViaUi(page, learner.email);
  await expect(page.getByText("Assignment undone")).toBeVisible();

  // Deliberate current behaviour: a Kajabi that cannot revoke must not keep a
  // paid seat hostage, so the seat is recycled even though the grant survives
  // on the Kajabi side. This test exists to make a future change to that
  // trade-off a conscious one.
  const seat = await prisma.seat.findFirstOrThrow({
    where: { courseId: course.id },
  });
  expect(seat.learnerId).toBeNull();
  expect(seat.assignedAt).toBeNull();

  expect(fake.requestCount(KAJABI_ROUTES.revokeOffer)).toBe(1);
  expect(fake.lastRequest(KAJABI_ROUTES.revokeOffer)?.injectedFailure).toBe(
    true,
  );
  const contact = fake.kajabi.findContactByEmail(learner.email);
  expect(fake.kajabi.offersForContact(contact?.id ?? "")).toContain(offerId);
});
