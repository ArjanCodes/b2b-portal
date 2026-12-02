import {
  disconnectTestDb,
  prisma,
  seedCourse,
  seedQuoteScenario,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test("the onboarding switch saves on change", async ({
  context,
  fake,
  page,
}) => {
  const { organization: scenario } = await seedQuoteScenario(fake);
  await context.addCookies([scenario.sessionCookie]);

  await page.goto("/dashboard/profile");
  await expect(page.getByRole("button", { name: "Save settings" })).toHaveCount(
    0,
  );

  const toggle = page.getByRole("switch", { name: "Enable onboarding" });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(page.getByText("Onboarding settings updated")).toBeVisible();
  await expect(toggle).not.toBeChecked();

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: scenario.admin.id },
  });
  expect(user.isOnboardingEnabled).toBe(false);
});

test("the seats page shows free seats, labelled row controls and a tucked-away upload", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const organizationId = scenario.organization.organization.id;
  await prisma.user.update({
    where: { id: scenario.organization.admin.id },
    data: { completedOnboardingTours: ["BILLING", "ORDER", "LEARNER", "SEAT"] },
  });
  const { course } = await seedCourse({
    organizationId,
    seats: 2,
    prices: [{ amount: 25_000, currency: "eur" }],
  });
  await context.addCookies([scenario.organization.sessionCookie]);

  await page.goto(`/dashboard/courses/${course.id}/seats`);

  await expect(page.getByText("2 of 2 seats free")).toBeVisible();
  await expect(page.getByLabel("Upload file")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Remove seat row" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Add learner" }).click();
  await expect(page.getByPlaceholder("Email address")).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: "Remove seat row" }),
  ).toHaveCount(2);

  await page.getByText("Upload a file instead").click();
  await expect(page.getByLabel("Upload file")).toBeVisible();
});
