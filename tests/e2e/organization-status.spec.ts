/**
 * Sys-admin control over an organization's lifecycle after activation: the
 * Disable / Enable organization items in the overview More menu (each behind
 * a confirmation dialog), and the dashboard lock they drive.
 *
 * The whole journey runs against one organization and one activation email,
 * so disabling and re-enabling it must not send any mail of its own, and
 * must not duplicate the activation email that was already sent.
 */

import { randomUUID } from "node:crypto";
import {
  disconnectTestDb,
  mintStripeCustomerId,
  prisma,
  seedCourse,
  seedOrganization,
  seedSysAdmin,
  TEST_STRIPE_ADDRESS,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";
import { BASE_URL } from "../setup/sandbox";

test.afterAll(disconnectTestDb);

test("activates, disables, and re-enables an organization", async ({
  browser,
  fake,
}) => {
  // Two browser contexts and a dozen full page loads; the default budget is
  // too tight for this journey.
  test.slow();

  const id = randomUUID();
  const adminEmail = "nina@acme-status.test";
  const { course } = await seedCourse({
    prices: [{ amount: 25_000, currency: "eur" }],
  });
  const stripeCustomerId = mintStripeCustomerId();
  const orgAdmin = await seedOrganization({
    approved: false,
    name: `Acme Status ${id}`,
    adminEmail,
    adminName: "Nina Novak",
    stripeCustomerId,
  });
  const sysAdmin = await seedSysAdmin();

  fake.stripe.seedCustomer({
    id: stripeCustomerId,
    name: orgAdmin.organization.name,
    email: orgAdmin.organization.billingEmail,
    address: TEST_STRIPE_ADDRESS,
  });
  fake.stripe.seedProduct({
    id: course.stripeProductId,
    name: course.name,
    currency: "eur",
    unitAmount: 25_000,
  });

  const adminContext = await browser.newContext({ baseURL: BASE_URL });
  await adminContext.addCookies([sysAdmin.sessionCookie]);
  const adminPage = await adminContext.newPage();

  const orgContext = await browser.newContext({ baseURL: BASE_URL });
  await orgContext.addCookies([orgAdmin.sessionCookie]);
  const orgPage = await orgContext.newPage();

  // --- 1. sys admin activates the organization ----------------------------

  await adminPage.goto(`/admin/organizations/${orgAdmin.organization.id}`);
  await adminPage.getByRole("button", { name: "Activate account" }).click();

  const activateDialog = adminPage.getByRole("alertdialog");
  await activateDialog.getByRole("button", { name: "Activate" }).click();

  await expect(adminPage.getByText("Organization activated")).toBeVisible();

  await expect
    .poll(async () => {
      const row = await prisma.organization.findUniqueOrThrow({
        where: { id: orgAdmin.organization.id },
      });
      return row.status;
    })
    .toBe("ACTIVE");

  const activationEmails = () =>
    fake.scaleway
      .emailsTo(adminEmail)
      .filter(
        (email) =>
          email.subject ===
          "Your ArjanCodes Business Portal account is now active",
      );
  expect(activationEmails()).toHaveLength(1);

  // --- 2. sys admin disables the organization ------------------------------

  await adminPage.getByRole("button", { name: "More" }).click();
  await adminPage
    .getByRole("menuitem", { name: "Disable organization" })
    .click();
  await adminPage
    .getByRole("alertdialog")
    .getByRole("button", { name: "Disable" })
    .click();
  await expect(adminPage.getByText("Organization disabled")).toBeVisible();

  await expect
    .poll(async () => {
      const row = await prisma.organization.findUniqueOrThrow({
        where: { id: orgAdmin.organization.id },
      });
      return row.status;
    })
    .toBe("DISABLED");

  await adminPage.getByRole("button", { name: "More" }).click();
  await expect(
    adminPage.getByRole("menuitem", { name: "Enable organization" }),
  ).toBeVisible();
  await expect(
    adminPage.getByRole("menuitem", { name: "Disable organization" }),
  ).toBeHidden();
  await adminPage.keyboard.press("Escape");

  // --- 3. the org admin's dashboard is locked with the disabled banner ----

  await orgPage.goto("/dashboard");
  await expect(
    orgPage.getByRole("heading", { name: "Your account is disabled" }),
  ).toBeVisible();
  await expect(
    orgPage.getByRole("heading", {
      name: "Your account is set up and under review",
    }),
  ).toBeHidden();

  await orgPage.goto("/dashboard/courses");
  await expect(orgPage.locator(`#purchase_${course.id}`)).toHaveCSS(
    "pointer-events",
    "none",
  );

  await orgPage.goto(`/dashboard/courses/${course.id}/order`);
  await expect(orgPage).toHaveURL(/\/dashboard$/);

  // --- 4. sys admin re-enables the organization ----------------------------

  await adminPage.getByRole("button", { name: "More" }).click();
  await adminPage
    .getByRole("menuitem", { name: "Enable organization" })
    .click();
  await adminPage
    .getByRole("alertdialog")
    .getByRole("button", { name: "Enable" })
    .click();
  await expect(adminPage.getByText("Organization enabled")).toBeVisible();

  await expect
    .poll(async () => {
      const row = await prisma.organization.findUniqueOrThrow({
        where: { id: orgAdmin.organization.id },
      });
      return row.status;
    })
    .toBe("ACTIVE");

  await adminPage.getByRole("button", { name: "More" }).click();
  await expect(
    adminPage.getByRole("menuitem", { name: "Disable organization" }),
  ).toBeVisible();
  await adminPage.keyboard.press("Escape");

  // --- 5. the org admin's dashboard unlocks --------------------------------

  await orgPage.reload();
  await expect(
    orgPage.getByRole("heading", { name: "Your account is disabled" }),
  ).toBeHidden();
  await expect(
    orgPage.getByRole("heading", {
      name: "Your account is set up and under review",
    }),
  ).toBeHidden();

  await orgPage.goto("/dashboard/courses");
  await expect(orgPage.locator(`#purchase_${course.id}`)).toHaveCSS(
    "pointer-events",
    "auto",
  );

  await orgPage.goto(`/dashboard/courses/${course.id}/order`);
  await expect(orgPage).toHaveURL(
    new RegExp(`/dashboard/courses/${course.id}/order$`),
  );

  // --- 6. disabling and re-enabling sent no mail of their own --------------

  expect(activationEmails()).toHaveLength(1);
});
