import { randomUUID } from "node:crypto";
import type { BrowserContext, Page } from "@playwright/test";
import type { FakeServices } from "../fakes/fake-services";
import {
  backdateSeatAssignment,
  daysAgo,
  disconnectTestDb,
  prisma,
  type SeededOrganization,
  seedCourse,
  seedLearner,
  seedOrganization,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

/**
 * The learner and seat lifecycle: creating learners, turning a purchased seat
 * into course access, giving it back inside the grace period, and every
 * compensation path around a failing Kajabi.
 *
 * Everything is asserted on three surfaces only: what the admin sees in the
 * browser, what the database holds afterwards, and what the fake Kajabi
 * received. Time is never mocked — `backdateSeatAssignment` writes the
 * assignment timestamp the run needs, which is the only deterministic option
 * with a test runner, an app server and a database all reading their own clock.
 */

/** Mirrors `config.seats.gracePeriodHours`. */
const GRACE_PERIOD_HOURS = 24;

const GRANT_ROUTE = "POST /kajabi/v1/contacts/:id/relationships/offers";
const REVOKE_ROUTE = "DELETE /kajabi/v1/contacts/:id/relationships/offers";
const TOKEN_ROUTE = "POST /kajabi/v1/oauth/token";

const hoursAgo = (hours: number): Date =>
  new Date(Date.now() - hours * 60 * 60 * 1000);

const uniqueEmail = () => `${randomUUID()}@example.com`;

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
 * A course whose seats can actually be granted: the seeded `Course` row carries
 * a `stripeProductId` that is just a string, so the fake Stripe gets a product
 * under that exact id carrying the `offer_id` metadata the app resolves, and the
 * fake Kajabi gets the offer that id points at.
 */
async function seedGrantableCourse(
  fake: FakeServices,
  organizationId: string,
  seatCount: number,
) {
  const { course, seats } = await seedCourse({
    organizationId,
    seats: seatCount,
    name: `Grantable Course ${randomUUID()}`,
  });

  const offerId = fake.kajabi.seedOffer();
  fake.stripe.seedProduct({
    id: course.stripeProductId,
    metadata: { offer_id: offerId },
  });

  return { course, seats, offerId };
}

/**
 * Logs the seeded admin into the browser context.
 *
 * A freshly seeded admin has never seen the onboarding tours, and the dashboard
 * greets them with a full-screen tour overlay that swallows every click. These
 * specs are about seats, not onboarding, so the admin opts out of the tours.
 */
async function signIn(
  context: BrowserContext,
  organization: SeededOrganization,
) {
  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { isOnboardingEnabled: false },
  });
  await context.addCookies([organization.sessionCookie]);
}

/** Assigns a seat through the learner detail page and waits for the toast. */
async function assignSeatViaUi(
  page: Page,
  learnerId: string,
  courseName: string,
) {
  await page.goto(`/dashboard/learners/${learnerId}`);
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: courseName }).click();
  await page.getByRole("button", { name: "Assign seat", exact: true }).click();
}

/** Unassigns a seat from the course seats page and confirms the dialog. */
async function unassignSeatViaUi(page: Page, learnerEmail: string) {
  await page
    .getByRole("row", { name: learnerEmail })
    .getByRole("button", { name: "Unassign seat" })
    .click();
  await page.getByRole("button", { name: "Continue" }).click();
}

test("creates a single learner and a cohort from a CSV, rejecting a malformed row", async ({
  context,
  page,
}) => {
  const organization = await seedOrganization();
  await signIn(context, organization);

  await page.goto("/dashboard/learners");

  const singleEmail = uniqueEmail();
  await page.getByPlaceholder("Full name").fill("Solo Learner");
  await page.getByPlaceholder("Email address").fill(singleEmail);
  await page.getByRole("button", { name: "Add learner(s)" }).click();

  await expect(
    page.getByText("Learner(s) created successfully."),
  ).toBeVisible();

  const cohort = [
    { name: "Cohort One", email: uniqueEmail() },
    { name: "Cohort Two", email: uniqueEmail() },
  ];
  const cohortCsv = [
    "name,email,courseIds",
    ...cohort.map((learner) => `${learner.name},${learner.email},`),
  ].join("\n");

  await page.locator("#learner-step7").setInputFiles({
    name: "cohort.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(cohortCsv),
  });
  await page.getByRole("button", { name: "Add learners" }).click();

  await expect(page.getByText("Learners created successfully")).toBeVisible();

  await page.reload();
  await expect(page.getByText(singleEmail)).toBeVisible();
  for (const learner of cohort) {
    await expect(page.getByText(learner.email)).toBeVisible();
  }

  // A row with fewer fields than the header is rejected by the parser, so the
  // whole upload is refused and nothing is written.
  const malformedEmail = uniqueEmail();
  const malformedCsv = [
    "name,email,courseIds",
    `Valid Row,${uniqueEmail()},`,
    `Malformed Row,${malformedEmail}`,
  ].join("\n");

  await page.locator("#learner-step7").setInputFiles({
    name: "malformed.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(malformedCsv),
  });
  await page.getByRole("button", { name: "Add learners" }).click();

  await expect(
    page.getByText("Something went wrong while executing the operation."),
  ).toBeVisible();

  const created = await prisma.learner.count({
    where: { organizationId: organization.organization.id },
  });
  expect(created).toBe(1 + cohort.length);
  expect(
    await prisma.learner.findFirst({ where: { email: malformedEmail } }),
  ).toBeNull();
});

test("assigning a seat grants the offer exactly once and updates the seat counts", async ({
  context,
  page,
  fake,
}) => {
  const organization = await seedOrganization();
  await signIn(context, organization);

  const { course, offerId } = await seedGrantableCourse(
    fake,
    organization.organization.id,
    3,
  );
  const learner = await seedLearner({
    organizationId: organization.organization.id,
    name: "Seat Holder",
    email: uniqueEmail(),
  });

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  expect(fake.requestCount(GRANT_ROUTE)).toBe(1);
  const contact = fake.kajabi.findContactByEmail(learner.email);
  expect(contact).toBeDefined();
  expect(fake.kajabi.offersForContact(contact?.id ?? "")).toEqual([offerId]);

  const seat = await prisma.seat.findFirst({
    where: { courseId: course.id, learnerId: learner.id },
  });
  expect(seat?.assignedAt).not.toBeNull();

  await page.goto(`/dashboard/courses/${course.id}/seats`);
  await expect(page.getByText("1 seat assigned")).toBeVisible();
  await expect(page.getByText("2 seats remaining")).toBeVisible();
  await expect(page.getByText(learner.email)).toBeVisible();

  // Still exactly one grant: rendering the course page must not re-grant.
  expect(fake.requestCount(GRANT_ROUTE)).toBe(1);
});

test("unassigning inside the grace period frees the seat", async ({
  context,
  page,
  fake,
}) => {
  const organization = await seedOrganization();
  await signIn(context, organization);

  const { course, offerId } = await seedGrantableCourse(
    fake,
    organization.organization.id,
    2,
  );
  const learner = await seedLearner({
    organizationId: organization.organization.id,
    email: uniqueEmail(),
  });

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  await page.goto(`/dashboard/courses/${course.id}/seats`);
  await unassignSeatViaUi(page, learner.email);
  await expect(page.getByText("Seat unassigned successfully")).toBeVisible();

  await expect(page.getByText("No seats assigned")).toBeVisible();
  await expect(page.getByText("2 seats remaining")).toBeVisible();

  const seat = await prisma.seat.findFirst({ where: { courseId: course.id } });
  expect(seat?.learnerId).toBeNull();
  expect(seat?.assignedAt).toBeNull();

  expect(fake.requestCount(REVOKE_ROUTE)).toBe(1);
  const contact = fake.kajabi.findContactByEmail(learner.email);
  expect(fake.kajabi.offersForContact(contact?.id ?? "")).not.toContain(
    offerId,
  );
});

test("unassigning just inside the grace period boundary still succeeds", async ({
  context,
  page,
  fake,
}) => {
  const organization = await seedOrganization();
  await signIn(context, organization);

  const { course } = await seedGrantableCourse(
    fake,
    organization.organization.id,
    1,
  );
  const learner = await seedLearner({
    organizationId: organization.organization.id,
    email: uniqueEmail(),
  });

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  const seat = await prisma.seat.findFirstOrThrow({
    where: { courseId: course.id },
  });
  await backdateSeatAssignment(seat.id, hoursAgo(GRACE_PERIOD_HOURS - 1));

  await page.goto(`/dashboard/courses/${course.id}/seats`);
  await unassignSeatViaUi(page, learner.email);
  await expect(page.getByText("Seat unassigned successfully")).toBeVisible();

  const freed = await prisma.seat.findUniqueOrThrow({ where: { id: seat.id } });
  expect(freed.learnerId).toBeNull();
  expect(freed.assignedAt).toBeNull();
});

test("unassigning exactly at the grace period boundary is blocked", async ({
  context,
  page,
  fake,
}) => {
  const organization = await seedOrganization();
  await signIn(context, organization);

  const { course } = await seedGrantableCourse(
    fake,
    organization.organization.id,
    1,
  );
  const learner = await seedLearner({
    organizationId: organization.organization.id,
    email: uniqueEmail(),
  });

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  const seat = await prisma.seat.findFirstOrThrow({
    where: { courseId: course.id },
  });

  // Render the page while the seat is still fresh, so the unassign control is
  // on screen, and only then push the assignment onto the boundary. Clicking a
  // now-stale button is what puts the server-side check under test: the client
  // hides the control on its own once the grace period has elapsed, which would
  // otherwise leave the exclusive comparison uncovered.
  await page.goto(`/dashboard/courses/${course.id}/seats`);
  await expect(page.getByText("1 seat assigned")).toBeVisible();

  await backdateSeatAssignment(seat.id, hoursAgo(GRACE_PERIOD_HOURS));

  const revokesBefore = fake.requestCount(REVOKE_ROUTE);
  await unassignSeatViaUi(page, learner.email);
  await expect(page.getByText(/after 24 hours/i)).toBeVisible();

  const stillAssigned = await prisma.seat.findUniqueOrThrow({
    where: { id: seat.id },
  });
  expect(stillAssigned.learnerId).toBe(learner.id);
  expect(stillAssigned.assignedAt).not.toBeNull();
  // The seat is refused before Kajabi is touched.
  expect(fake.requestCount(REVOKE_ROUTE)).toBe(revokesBefore);

  // On a fresh render the control is gone entirely.
  await page.reload();
  await expect(page.getByText(learner.email)).toBeVisible();
  await expect(page.getByRole("button", { name: "Unassign seat" })).toHaveCount(
    0,
  );
});

test("deleting a learner whose seats are within grace releases them first", async ({
  context,
  page,
  fake,
}) => {
  const organization = await seedOrganization();
  await signIn(context, organization);

  const { course, offerId } = await seedGrantableCourse(
    fake,
    organization.organization.id,
    2,
  );
  const learner = await seedLearner({
    organizationId: organization.organization.id,
    name: "Deletable Learner",
    email: uniqueEmail(),
  });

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

  expect(fake.requestCount(REVOKE_ROUTE)).toBe(1);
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
  const organization = await seedOrganization();
  await signIn(context, organization);

  const organizationId = organization.organization.id;
  const expired = await seedGrantableCourse(fake, organizationId, 1);
  const fresh = await seedGrantableCourse(fake, organizationId, 1);
  const learner = await seedLearner({
    organizationId,
    name: "Undeletable Learner",
    email: uniqueEmail(),
  });

  const listPage = await context.newPage();
  await listPage.goto("/dashboard/learners");
  const row = listPage.getByRole("row", { name: learner.email });
  await expect(row).toBeVisible();

  await assignSeatViaUi(page, learner.id, expired.course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();
  await assignSeatViaUi(page, learner.id, fresh.course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  const expiredSeat = await prisma.seat.findFirstOrThrow({
    where: { courseId: expired.course.id },
  });
  const freshSeat = await prisma.seat.findFirstOrThrow({
    where: { courseId: fresh.course.id },
  });
  await backdateSeatAssignment(expiredSeat.id, daysAgo(2));

  await row.getByRole("button").click();
  await listPage.getByRole("button", { name: "Continue" }).click();
  await expect(
    listPage.getByText(/past the unassignment grace period/i),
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

  expect(fake.requestCount(REVOKE_ROUTE)).toBe(0);

  await listPage.close();
});

test("a failing Kajabi grant releases the seat it claimed", async ({
  context,
  page,
  fake,
}) => {
  const organization = await seedOrganization();
  await signIn(context, organization);

  const { course } = await seedGrantableCourse(
    fake,
    organization.organization.id,
    1,
  );
  const learner = await seedLearner({
    organizationId: organization.organization.id,
    email: uniqueEmail(),
  });

  fake.failNext(GRANT_ROUTE);

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText(/Failed to assign seat/i)).toBeVisible();

  expect(fake.requestCount(GRANT_ROUTE)).toBe(1);
  expect(fake.lastRequest(GRANT_ROUTE)?.injectedFailure).toBe(true);

  const seat = await prisma.seat.findFirstOrThrow({
    where: { courseId: course.id },
  });
  expect(seat.learnerId).toBeNull();
  expect(seat.assignedAt).toBeNull();
  expect(await prisma.seat.count({ where: { learnerId: learner.id } })).toBe(0);
});

test("a failing Kajabi revoke frees the seat anyway", async ({
  context,
  page,
  fake,
}) => {
  const organization = await seedOrganization();
  await signIn(context, organization);

  const { course, offerId } = await seedGrantableCourse(
    fake,
    organization.organization.id,
    1,
  );
  const learner = await seedLearner({
    organizationId: organization.organization.id,
    email: uniqueEmail(),
  });

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  fake.failNext(REVOKE_ROUTE);

  await page.goto(`/dashboard/courses/${course.id}/seats`);
  await unassignSeatViaUi(page, learner.email);
  await expect(page.getByText("Seat unassigned successfully")).toBeVisible();

  // Deliberate current behaviour: a Kajabi that cannot revoke must not keep a
  // paid seat hostage, so the seat is recycled even though the grant survives
  // on the Kajabi side. This test exists to make a future change to that
  // trade-off a conscious one.
  const seat = await prisma.seat.findFirstOrThrow({
    where: { courseId: course.id },
  });
  expect(seat.learnerId).toBeNull();
  expect(seat.assignedAt).toBeNull();

  expect(fake.requestCount(REVOKE_ROUTE)).toBe(1);
  expect(fake.lastRequest(REVOKE_ROUTE)?.injectedFailure).toBe(true);
  const contact = fake.kajabi.findContactByEmail(learner.email);
  expect(fake.kajabi.offersForContact(contact?.id ?? "")).toContain(offerId);
});

test("a failing Kajabi token endpoint leaves no seat claimed", async ({
  context,
  page,
  fake,
}) => {
  const organization = await seedOrganization();
  await signIn(context, organization);

  const { course } = await seedGrantableCourse(
    fake,
    organization.organization.id,
    1,
  );
  const learner = await seedLearner({
    organizationId: organization.organization.id,
    email: uniqueEmail(),
  });

  // Every Kajabi call in the assignment needs a token, and the short-lived
  // tokens armed in `beforeEach` guarantee the app asks for a new one.
  fake.failNext(TOKEN_ROUTE, 3);

  await assignSeatViaUi(page, learner.id, course.name);
  await expect(page.getByText(/failed|went wrong/i).first()).toBeVisible();

  // Canary: without a token request the injection above proved nothing, which
  // would mean the app is still holding a cached token from an earlier spec.
  expect(fake.requestCount(TOKEN_ROUTE)).toBeGreaterThan(0);
  expect(fake.lastRequest(TOKEN_ROUTE)?.injectedFailure).toBe(true);
  expect(fake.requestCount(GRANT_ROUTE)).toBe(0);

  const seat = await prisma.seat.findFirstOrThrow({
    where: { courseId: course.id },
  });
  expect(seat.learnerId).toBeNull();
  expect(seat.assignedAt).toBeNull();
});
