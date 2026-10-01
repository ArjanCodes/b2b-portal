import {
  daysAgo,
  disconnectTestDb,
  prisma,
  seatsFor,
  seedCourse,
  seedLearner,
  seedOrganization,
  seedSysAdmin,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";
import { BASE_URL } from "../setup/sandbox";

test.afterAll(disconnectTestDb);

test("edits and saves organization details", async ({
  context,
  fake,
  page,
}) => {
  test.slow();

  const sysAdmin = await seedSysAdmin();
  const stripeCustomerId = fake.stripe.seedCustomer();
  const { organization } = await seedOrganization({ stripeCustomerId });
  const newName = `Renamed ${organization.id}`;

  await context.addCookies([sysAdmin.sessionCookie]);
  await page.goto(`${BASE_URL}/admin/organizations/${organization.id}/details`);

  const form = page.locator("#org-details");
  const discard = page.getByRole("button", { name: "Discard" });

  await expect(page.getByRole("heading", { name: "Details" })).toBeVisible();
  await expect(discard).toBeHidden();

  await form.getByLabel("Name", { exact: true }).fill(newName);
  await form.getByLabel("Payment term").fill("45");
  await expect(discard).toBeVisible();
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(
    page.getByText("Organization updated successfully"),
  ).toBeVisible();
  await expect(discard).toBeHidden();

  await page.reload();

  await expect(form.getByLabel("Name", { exact: true })).toHaveValue(newName);
  await expect(form.getByLabel("Payment term")).toHaveValue("45");
});

test("the overview counts expired seats apart from assigned ones", async ({
  context,
  fake,
  page,
}) => {
  const sysAdmin = await seedSysAdmin();
  const stripeCustomerId = fake.stripe.seedCustomer();
  const { organization } = await seedOrganization({ stripeCustomerId });
  const { course } = await seedCourse({
    organizationId: organization.id,
    seats: 3,
  });
  const [current, expired] = await Promise.all([
    seedLearner({ organizationId: organization.id, email: uniqueEmail() }),
    seedLearner({ organizationId: organization.id, email: uniqueEmail() }),
  ]);
  const seats = await seatsFor(organization.id, course.id);

  await prisma.seat.update({
    where: { id: seats[0].id },
    data: { learnerId: current.id, assignedAt: daysAgo(10), expiresAt: null },
  });
  await prisma.seat.update({
    where: { id: seats[1].id },
    data: {
      learnerId: expired.id,
      assignedAt: daysAgo(400),
      durationDays: 365,
      expiresAt: daysAgo(35),
    },
  });

  await context.addCookies([sysAdmin.sessionCookie]);
  await page.goto(`${BASE_URL}/admin/organizations/${organization.id}`);

  await expect(
    page.getByText("1 assigned · 1 unassigned · 1 expired"),
  ).toBeVisible();
});
