/**
 * The sys admin Users page of one organization: the seeded admin is listed,
 * a new user is invited from the header action and shows up as a pending
 * invitation with a resend action, and removing it drops the row again.
 */

import { randomUUID } from "node:crypto";
import {
  disconnectTestDb,
  seedOrganization,
  seedSysAdmin,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";
import { BASE_URL } from "../setup/sandbox";

test.afterAll(disconnectTestDb);

test("adds, lists and removes an organization user", async ({ browser }) => {
  test.slow();

  const sysAdmin = await seedSysAdmin();
  const { organization, admin } = await seedOrganization({
    name: `Acme Users ${randomUUID()}`,
    adminName: "Nina Novak",
  });

  const context = await browser.newContext({ baseURL: BASE_URL });
  await context.addCookies([sysAdmin.sessionCookie]);
  const page = await context.newPage();

  await page.goto(`/admin/organizations/${organization.id}/users`);

  await expect(
    page.getByRole("heading", { level: 1, name: "Users" }),
  ).toBeVisible();

  const rows = page.locator("[data-admin-card]").getByRole("listitem");
  const adminRow = rows.filter({ hasText: admin.email });
  await expect(adminRow).toContainText("Nina Novak");
  await expect(adminRow).toContainText("Active");
  await expect(
    adminRow.getByRole("button", { name: "Impersonate Nina Novak" }),
  ).toBeVisible();

  const email = uniqueEmail();

  await page.getByRole("button", { name: "Add user" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Daan Vos");
  await dialog.getByLabel("Email address").fill(email);
  await dialog.getByRole("button", { name: "Add user" }).click();

  await expect(page.getByText(`Invite sent to ${email}`)).toBeVisible();

  const invitedRow = rows.filter({ hasText: email });
  await expect(invitedRow).toContainText("Invited");
  await expect(
    invitedRow.getByRole("button", { name: `Resend invite to ${email}` }),
  ).toBeVisible();
  await expect(
    invitedRow.getByRole("button", { name: /^Impersonate/ }),
  ).toHaveCount(0);

  await invitedRow.getByRole("button", { name: "Remove Daan Vos" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Remove" })
    .click();

  await expect(page.getByText("User removed")).toBeVisible();
  await expect(invitedRow).toHaveCount(0);

  await context.close();
});
