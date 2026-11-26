/**
 * The sys-admin seats page of one organization: assigning an empty seat from
 * its row action, the kind-exclusive bulk selection bar, and revoking the seat
 * again from its row action.
 */

import {
  disconnectTestDb,
  seedGrantableCourse,
  seedOrganization,
  seedSysAdmin,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";
import { BASE_URL } from "../setup/sandbox";

test.slow();

test.beforeEach(({ fake }) => {
  fake.kajabi.setTokenExpiresIn(60);
});

test.afterAll(disconnectTestDb);

test("assigns, bulk selects, and revokes seats of an organization", async ({
  browser,
  fake,
}) => {
  const sysAdmin = await seedSysAdmin();
  const organization = await seedOrganization({ approved: true });
  const { course } = await seedGrantableCourse(fake, {
    organizationId: organization.organization.id,
    seats: 2,
  });

  const context = await browser.newContext({ baseURL: BASE_URL });
  await context.addCookies([sysAdmin.sessionCookie]);
  const page = await context.newPage();

  await page.goto(`/admin/organizations/${organization.organization.id}/seats`);

  await expect(page.getByRole("heading", { name: "Seats" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Unassigned 2" }),
  ).toBeVisible();

  const learnerName = "Daan Vos";
  const learnerEmail = uniqueEmail();

  await page
    .getByRole("button", { name: `Assign seat for ${course.name}` })
    .first()
    .click();

  const assignDialog = page.getByRole("dialog");
  await assignDialog.getByLabel("Name").fill(learnerName);
  await assignDialog.getByLabel("Email address").fill(learnerEmail);
  await assignDialog.getByRole("button", { name: "Assign seat" }).click();

  await expect(page.getByText("Seat assigned successfully")).toBeVisible();

  const assignedRow = page.getByRole("row").filter({ hasText: learnerEmail });
  await expect(assignedRow.getByText(learnerName)).toBeVisible();
  await expect(
    assignedRow.getByRole("button", { name: `Revoke seat of ${learnerName}` }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Unassigned 1" }),
  ).toBeVisible();

  await page
    .getByRole("checkbox", {
      name: `Select seat for ${course.name}`,
      exact: true,
    })
    .check();

  await expect(page.getByText("1 selected")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Assign 1 seat" }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", {
      name: `Select seat for ${course.name} held by ${learnerName}`,
    }),
  ).toBeDisabled();

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByText("1 selected")).toBeHidden();

  await assignedRow
    .getByRole("button", { name: `Revoke seat of ${learnerName}` })
    .click();

  const revokeDialog = page.getByRole("alertdialog");
  await expect(revokeDialog.getByText("Revoke seat")).toBeVisible();
  await revokeDialog.getByRole("button", { name: "Revoke" }).click();

  await expect(page.getByText("Seat revoked")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Unassigned 2" }),
  ).toBeVisible();

  await context.close();
});

test("deletes empty seats one by one and in bulk", async ({
  browser,
  fake,
}) => {
  const sysAdmin = await seedSysAdmin();
  const organization = await seedOrganization({ approved: true });
  const { course } = await seedGrantableCourse(fake, {
    organizationId: organization.organization.id,
    seats: 4,
  });

  const context = await browser.newContext({ baseURL: BASE_URL });
  await context.addCookies([sysAdmin.sessionCookie]);
  const page = await context.newPage();

  await page.goto(`/admin/organizations/${organization.organization.id}/seats`);

  await expect(
    page.getByRole("button", { name: "Unassigned 4" }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: `Delete seat for ${course.name}` })
    .first()
    .click();

  const deleteDialog = page.getByRole("alertdialog");
  await expect(deleteDialog.getByText("Delete seat")).toBeVisible();
  await deleteDialog.getByRole("button", { name: "Delete" }).click();

  await expect(page.getByText("Seat deleted")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Unassigned 3" }),
  ).toBeVisible();

  const checkboxes = page.getByRole("checkbox", {
    name: `Select seat for ${course.name}`,
    exact: true,
  });
  await checkboxes.nth(0).check();
  await checkboxes.nth(1).check();

  await expect(page.getByText("2 selected")).toBeVisible();
  await page.getByRole("button", { name: "Delete 2 seats" }).click();

  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();

  await expect(page.getByText("2 seats deleted")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Unassigned 1" }),
  ).toBeVisible();
  await expect(page.getByText("2 selected")).toBeHidden();

  await context.close();
});
