import {
  assignSeat,
  disconnectTestDb,
  seedCourse,
  seedLearner,
  seedOrganization,
  seedSysAdmin,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";
import { BASE_URL } from "../setup/sandbox";

test.afterAll(disconnectTestDb);

test("adds, filters, and removes learners of an organization", async ({
  browser,
}) => {
  const { organization } = await seedOrganization({ approved: true });
  const sysAdmin = await seedSysAdmin();
  const unseated = await seedLearner({
    organizationId: organization.id,
    name: "Daan Vos",
  });
  const seated = await seedLearner({
    organizationId: organization.id,
    name: "Sanne Bakker",
  });
  const { course, seats } = await seedCourse({
    organizationId: organization.id,
    seats: 1,
  });
  await assignSeat(seats[0].id, seated.id);

  const context = await browser.newContext({ baseURL: BASE_URL });
  await context.addCookies([sysAdmin.sessionCookie]);
  const page = await context.newPage();

  await page.goto(`/admin/organizations/${organization.id}/learners`);

  await expect(
    page.getByRole("heading", { level: 1, name: "Learners" }),
  ).toBeVisible();
  const unseatedRow = page.getByRole("row").filter({ hasText: unseated.email });
  const seatedRow = page.getByRole("row").filter({ hasText: seated.email });
  await expect(unseatedRow).toContainText("Daan Vos");
  await expect(unseatedRow).toContainText("No seat yet");
  await expect(seatedRow).toContainText("Sanne Bakker");
  await expect(seatedRow).toContainText(course.name);

  const newName = "Mila Jansen";
  const newEmail = uniqueEmail();
  const newRow = page.getByRole("row").filter({ hasText: newEmail });

  await page.getByRole("button", { name: "Add learner" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(newName);
  await dialog.getByLabel("Email address").fill(newEmail);
  await dialog.getByRole("button", { name: "Add learner" }).click();

  await expect(page.getByText("Learner added")).toBeVisible();
  await expect(newRow).toContainText(newName);

  await page.reload();
  await expect(newRow).toContainText(newName);
  await expect(unseatedRow).toBeVisible();
  await expect(seatedRow).toBeVisible();

  const courseFilter = page.getByRole("button", { name: /Course/ });
  await expect(courseFilter).toContainText("All");

  await courseFilter.click();
  await page.getByRole("option", { name: /^No seat yet\s*2$/ }).click();
  await expect(courseFilter).toContainText("No seat yet");
  await expect(unseatedRow).toBeVisible();
  await expect(newRow).toBeVisible();
  await expect(seatedRow).toBeHidden();

  await courseFilter.click();
  await page
    .getByRole("option", {
      name: new RegExp(`^${escapeRegExp(course.name)}\\s*1$`),
    })
    .click();
  await expect(courseFilter).toContainText(course.name);
  await expect(seatedRow).toBeVisible();
  await expect(unseatedRow).toBeHidden();
  await expect(newRow).toBeHidden();

  await courseFilter.click();
  await page.getByRole("option", { name: /^All courses\s*3$/ }).click();
  await expect(courseFilter).toContainText("All");
  await expect(unseatedRow).toBeVisible();
  await expect(seatedRow).toBeVisible();
  await expect(newRow).toBeVisible();

  await page.getByRole("button", { name: `Remove ${newName}` }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText(
    `Remove ${newName} from ${organization.name}?`,
  );
  await confirm.getByRole("button", { name: "Remove" }).click();

  await expect(page.getByText("Learner removed")).toBeVisible();
  await expect(newRow).toBeHidden();
  await expect(unseatedRow).toBeVisible();

  await page.reload();
  await expect(unseatedRow).toBeVisible();
  await expect(seatedRow).toBeVisible();
  await expect(newRow).toHaveCount(0);
});

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
