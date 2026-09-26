/**
 * Sys-admin management of an organization's learners: the list, the course
 * filter, adding a learner and removing one again.
 */

import {
  disconnectTestDb,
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
  const seeded = await seedLearner({
    organizationId: organization.id,
    name: "Daan Vos",
  });

  const context = await browser.newContext({ baseURL: BASE_URL });
  await context.addCookies([sysAdmin.sessionCookie]);
  const page = await context.newPage();

  await page.goto(`/admin/organizations/${organization.id}/learners`);

  await expect(
    page.getByRole("heading", { level: 1, name: "Learners" }),
  ).toBeVisible();
  const seededRow = page.getByRole("row").filter({ hasText: seeded.email });
  await expect(seededRow).toContainText("Daan Vos");
  await expect(seededRow).toContainText("No seat yet");

  // --- add a learner --------------------------------------------------------

  const newName = "Mila Jansen";
  const newEmail = uniqueEmail();

  await page.getByRole("button", { name: "Add learner" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(newName);
  await dialog.getByLabel("Email address").fill(newEmail);
  await dialog.getByRole("button", { name: "Add learner" }).click();

  await expect(page.getByText("Learner added")).toBeVisible();
  const newRow = page.getByRole("row").filter({ hasText: newEmail });
  await expect(newRow).toContainText(newName);

  // --- filter by course -----------------------------------------------------

  const courseFilter = page.getByRole("button", { name: /Course/ });
  await expect(courseFilter).toContainText("All");
  await courseFilter.click();
  const noSeatOption = page.getByRole("option", {
    name: /^No seat yet\s*2$/,
  });
  await expect(noSeatOption).toBeVisible();
  await noSeatOption.click();

  await expect(courseFilter).toContainText("No seat yet");
  await expect(seededRow).toBeVisible();
  await expect(newRow).toBeVisible();

  await courseFilter.click();
  await page.getByRole("option", { name: /^All courses/ }).click();
  await expect(courseFilter).toContainText("All");

  // --- remove the new learner -----------------------------------------------

  await page.getByRole("button", { name: `Remove ${newName}` }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText(
    `Remove ${newName} from ${organization.name}?`,
  );
  await confirm.getByRole("button", { name: "Remove" }).click();

  await expect(page.getByText("Learner removed")).toBeVisible();
  await expect(newRow).toBeHidden();
  await expect(seededRow).toBeVisible();
});
