/**
 * The compensating rollback behind `provisionOrganization`
 * (`src/features/organizations/core`).
 *
 * Provisioning spans Stripe and MongoDB, which cannot share a transaction, so
 * every step pushes an undo and a failure unwinds them in reverse. The saga has
 * four steps, and each is observable from outside the app:
 *
 *   1. create the Stripe customer (undo: delete it), or adopt an existing one,
 *      which is deliberately *never* deleted;
 *   2. register the tax id on that customer;
 *   3. create the organization row (undo: delete it);
 *   4. create the admin user row.
 *
 * Both tests below break the saga at a different step and then check all three
 * stores: the database (no organization, no user), the fake Stripe server (the
 * customer deleted, or preserved), and what the surface told the operator.
 *
 * Provisioning has no HTTP entry point of its own: signup and the sys-admin
 * "create organization" flow are Next.js server actions, whose request shape is
 * a build-generated action id rather than a stable endpoint. So these specs
 * drive the two real forms through a page and keep every assertion at the
 * database and fake-server level, which is where the rollback is visible
 * anyway.
 */

import { randomUUID } from "node:crypto";
import {
  disconnectTestDb,
  prisma,
  seedOrganization,
  seedSysAdmin,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

const TAX_ID_ROUTE = "POST /v1/customers/:customer/tax_ids";
const CUSTOMER_ROUTE = "POST /v1/customers";
const DELETE_CUSTOMER_ROUTE = "DELETE /v1/customers/:id";

const PASSWORD = "Sandbox-Passw0rd!";

test.afterAll(disconnectTestDb);

test("unwinds every step when registering the tax id fails", async ({
  fake,
  page,
}) => {
  const id = randomUUID();
  const email = `founder-${id}@acme-rollback.test`;
  const organizationName = `Acme Rollback ${id}`;

  // Step 2 of the saga fails, after the customer exists but before any row is
  // written. Injected Stripe failures are not retried by the SDK.
  fake.failNext(TAX_ID_ROUTE, 1, 500);

  await page.goto("/auth/signup");

  await page.getByLabel("Full name").fill("Nina Novak");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);

  // Country options carry a flag image next to the name, so they are matched on
  // their exact text rather than on an accessible name.
  await page.getByRole("button", { name: "Country" }).click();
  await page.getByPlaceholder("Search country...").fill("Netherlands");
  await page
    .getByRole("option")
    .filter({ hasText: /^Netherlands$/ })
    .click();

  await page.getByPlaceholder("City").fill("Amsterdam");
  await page.getByPlaceholder("Postal code").fill("1011AB");
  await page.getByPlaceholder("Address line 1").fill("Dam 1");
  await page.getByLabel("Business name").fill(organizationName);
  // Without a VAT id the saga never reaches the tax id step at all.
  await page.getByLabel("VAT ID").fill("NL856597971B01");
  await page.keyboard.press("Tab");

  await page.getByRole("button", { name: "Sign up" }).click();

  // The visitor is told it failed, and is not signed in.
  await expect(
    page.getByText("Failed to update tax id. Please check the tax id and try"),
  ).toBeVisible();

  // The customer was created, then deleted again by the compensating step.
  expect(fake.requestCount(CUSTOMER_ROUTE)).toBe(1);
  expect(fake.requestCount(DELETE_CUSTOMER_ROUTE)).toBe(1);

  const deleteRequest = fake.lastRequest(DELETE_CUSTOMER_ROUTE);
  const customerId = deleteRequest?.path.split("/").at(-1) ?? "";

  expect(customerId).toMatch(/^cus_/);
  expect(fake.stripe.isCustomerDeleted(customerId)).toBe(true);

  // Neither row the saga would have written survives.
  expect(
    await prisma.organization.findFirst({ where: { name: organizationName } }),
  ).toBeNull();
  expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
  expect(
    await prisma.organization.findFirst({
      where: { stripeCustomerId: customerId },
    }),
  ).toBeNull();

  // And the failed attempt left no session behind.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/auth\/login$/);
});

test("keeps a pre-existing Stripe customer when provisioning is unwound", async ({
  context,
  fake,
  page,
}) => {
  const id = randomUUID();
  const organizationName = `Acme Existing ${id}`;

  // The saga adopts a customer instead of creating one on exactly one path: the
  // sys-admin "create organization" form, when a Stripe customer id is given.
  const existingCustomerId = fake.stripe.seedCustomer({
    id: `cus_existing${randomUUID().replace(/-/g, "")}`,
    email: `billing-${id}@acme-existing.test`,
    name: "Acme Existing",
  });

  // The admin user is created last, so an email that is already taken breaks
  // the saga after the organization row exists. `User.email` is unique.
  const taken = await seedOrganization();

  const sysAdmin = await seedSysAdmin();
  await context.addCookies([sysAdmin.sessionCookie]);

  await page.goto("/admin");
  await page.getByRole("button", { name: "Create organization" }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Organization name").fill(organizationName);
  await dialog.getByLabel("Billing email").fill(`billing-${id}@acme.test`);
  await dialog.getByLabel("Name", { exact: true }).fill("Nina Novak");
  await dialog.getByLabel("Email", { exact: true }).fill(taken.admin.email);
  await dialog.getByLabel("Stripe customer ID").fill(existingCustomerId);

  await page.getByRole("button", { name: "Submit" }).click();

  // A unique-constraint violation is not a `DomainError`, so next-safe-action
  // reports its generic server error rather than the form's own message.
  await expect(
    page.getByText("Something went wrong while executing the operation."),
  ).toBeVisible();
  // The dialog only closes on success.
  await expect(dialog).toBeVisible();

  // The customer the saga did not create is left untouched.
  expect(fake.requestCount(CUSTOMER_ROUTE)).toBe(0);
  expect(fake.requestCount(DELETE_CUSTOMER_ROUTE)).toBe(0);
  expect(fake.stripe.isCustomerDeleted(existingCustomerId)).toBe(false);
  expect(fake.stripe.getCustomer(existingCustomerId)?.name).toBe(
    "Acme Existing",
  );

  // The organization row it did create is gone, and the email it collided with
  // still belongs to the original organization.
  expect(
    await prisma.organization.findFirst({ where: { name: organizationName } }),
  ).toBeNull();
  expect(
    await prisma.organization.findFirst({
      where: { stripeCustomerId: existingCustomerId },
    }),
  ).toBeNull();

  const owner = await prisma.user.findUniqueOrThrow({
    where: { email: taken.admin.email },
  });
  expect(owner.organizationId).toBe(taken.organization.id);
});
