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

test("switches the organization currency from EUR to USD", async ({
  context,
  fake,
  page,
}) => {
  const sysAdmin = await seedSysAdmin();
  const stripeCustomerId = fake.stripe.seedCustomer();
  const { organization } = await seedOrganization({
    stripeCustomerId,
    currency: "eur",
  });

  await context.addCookies([sysAdmin.sessionCookie]);
  await page.goto(`${BASE_URL}/admin/organizations/${organization.id}/details`);

  const currency = page.locator("#org-details").getByLabel("Currency");
  await expect(currency).toContainText("EUR");

  await currency.click();
  await page.getByRole("option", { name: "USD" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(
    page.getByText("Organization updated successfully"),
  ).toBeVisible();

  await page.reload();

  await expect(currency).toContainText("USD");
  const stored = await prisma.organization.findUniqueOrThrow({
    where: { id: organization.id },
  });
  expect(stored.currency).toBe("usd");
});

test("refuses the currency switch while a EUR quote is open", async ({
  context,
  fake,
  page,
}) => {
  const sysAdmin = await seedSysAdmin();
  const stripeCustomerId = fake.stripe.seedCustomer();
  const { organization } = await seedOrganization({
    stripeCustomerId,
    currency: "eur",
  });
  const { priceId } = fake.stripe.seedProduct({
    currency: "eur",
    unitAmount: 25_000,
  });
  fake.stripe.seedQuote({
    customerId: stripeCustomerId,
    lines: [{ priceId, quantity: 1 }],
    status: "open",
  });

  await context.addCookies([sysAdmin.sessionCookie]);
  await page.goto(`${BASE_URL}/admin/organizations/${organization.id}/details`);

  const currency = page.locator("#org-details").getByLabel("Currency");
  await currency.click();
  await page.getByRole("option", { name: "USD" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(
    page.getByText(
      "A quote in EUR is still open. Cancel it before switching to USD.",
    ),
  ).toBeVisible();

  const stored = await prisma.organization.findUniqueOrThrow({
    where: { id: organization.id },
  });
  expect(stored.currency).toBe("eur");
});

test("the organizations table shows each organization's currency", async ({
  context,
  page,
}) => {
  const sysAdmin = await seedSysAdmin();
  const { organization } = await seedOrganization({ currency: "usd" });

  await context.addCookies([sysAdmin.sessionCookie]);
  await page.goto(`${BASE_URL}/admin/organizations`);
  await page
    .getByPlaceholder("Filter by name or admin email")
    .fill(organization.name);

  await expect(
    page.getByRole("row", { name: organization.name }).getByRole("cell", {
      name: "USD",
      exact: true,
    }),
  ).toBeVisible();
});
