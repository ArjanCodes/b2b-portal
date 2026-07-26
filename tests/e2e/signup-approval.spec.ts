/**
 * The front door: self-serve signup, the pending-approval gate, sys-admin
 * approval, and the dashboard unlocking.
 *
 * Signup provisions across two stores that cannot share a transaction (Stripe
 * and MongoDB), so the journey is also the only browser-level proof that the
 * happy path really lands a Stripe customer, a tax id, an organization and an
 * admin user together. Everything asserted here is either visible on screen,
 * a row in the database, or state on the fake Stripe server.
 */

import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import {
  disconnectTestDb,
  prisma,
  readEmailVerificationCode,
  seedCourse,
  seedSysAdmin,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";
import { BASE_URL } from "../setup/sandbox";

/** Signup posts the billing country straight to Stripe, so it must be real. */
const COUNTRY = { name: "Netherlands", alpha2: "NL" };

/** An EU country enables the VAT field, which is what registers a Stripe tax id. */
const VAT_ID = "NL856597971B01";

const PASSWORD = "Sandbox-Passw0rd!";

type SignupDetails = {
  name: string;
  email: string;
  organizationName: string;
  taxId?: string;
};

function uniqueSignup(): SignupDetails {
  const id = randomUUID();

  return {
    name: "Nina Novak",
    email: `founder-${id}@acme-signup.test`,
    organizationName: `Acme Signup ${id}`,
    taxId: VAT_ID,
  };
}

/**
 * The billing country lives in a popover-backed command list, not a `<select>`.
 * Each option renders a flag image alongside the name, so options are matched on
 * their exact text rather than on an accessible name.
 */
async function selectCountry(page: Page, name: string) {
  await page.getByRole("button", { name: "Country" }).click();
  await page.getByPlaceholder("Search country...").fill(name);
  await page
    .getByRole("option")
    .filter({ hasText: new RegExp(`^${name}$`) })
    .click();
  await expect(page.getByRole("button", { name })).toBeVisible();
}

/**
 * Fills every field of the real signup form. The submit button stays disabled
 * until the form is both dirty and valid, and the form validates on blur, so
 * the last field is tabbed out of before the caller submits.
 */
async function fillSignupForm(page: Page, details: SignupDetails) {
  await page.getByLabel("Full name").fill(details.name);
  await page.getByLabel("Email").fill(details.email);
  await page.getByLabel("Password").fill(PASSWORD);

  await selectCountry(page, COUNTRY.name);
  await page.getByPlaceholder("City").fill("Amsterdam");
  await page.getByPlaceholder("Postal code").fill("1011AB");
  await page.getByPlaceholder("Address line 1").fill("Dam 1");

  await page.getByLabel("Business name").fill(details.organizationName);

  if (details.taxId) {
    await page.getByLabel("VAT ID").fill(details.taxId);
  }

  await page.keyboard.press("Tab");
}

test.afterAll(disconnectTestDb);

test("rejects a consumer email domain with the business-email message", async ({
  page,
}) => {
  await page.goto("/auth/signup");

  await page.getByLabel("Full name").fill("Nina Novak");
  await page.getByLabel("Email").fill("nina.novak@gmail.com");
  await page.getByLabel("Password").fill(PASSWORD);

  await expect(
    page.getByText("Provide your business email address"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign up" })).toBeDisabled();
});

test("signs up, waits for approval, and unlocks once a sys admin approves", async ({
  browser,
  fake,
  page,
}) => {
  const details = uniqueSignup();
  const { course } = await seedCourse({
    prices: [{ amount: 25_000, currency: "eur" }],
  });

  // --- 1. the visitor signs up -------------------------------------------

  await page.goto("/auth/signup");
  await fillSignupForm(page, details);
  await page.getByRole("button", { name: "Sign up" }).click();

  await expect(page.getByText("Your account is under review")).toBeVisible();

  // Provisioning really talked to Stripe: one customer, carrying the address
  // and the VAT id from the form.
  expect(fake.requestCount("POST /v1/customers")).toBe(1);

  const organization = await prisma.organization.findFirstOrThrow({
    where: { name: details.organizationName },
  });

  expect(organization.active).toBe(false);

  const { stripeCustomerId } = organization;

  if (!stripeCustomerId) {
    throw new Error("Signup stored no Stripe customer id on the organization");
  }

  const customer = fake.stripe.getCustomer(stripeCustomerId);
  expect(customer?.email).toBe(details.email);
  expect(customer?.address?.country).toBe(COUNTRY.alpha2);

  const taxIds = fake.stripe.listTaxIds(stripeCustomerId);
  expect(taxIds.map((taxId) => taxId.value)).toEqual([VAT_ID]);

  const admin = await prisma.user.findUniqueOrThrow({
    where: { email: details.email },
  });
  expect(admin.organizationId).toBe(organization.id);

  // --- 2. the account lands unapproved ------------------------------------

  // Signup already started a session, but the email is still unverified, so the
  // dashboard sends the new admin through verification first.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/auth\/email-verification$/);

  const code = await readEmailVerificationCode(admin.id);
  await page.getByLabel("One-Time Password").fill(code);

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole("heading", {
      name: "Your account is set up and under review",
    }),
  ).toBeVisible();

  // Ordering is gated: the purchase link is inert, and the order page itself
  // bounces back to the dashboard.
  await page.goto("/dashboard/courses");
  const purchaseLink = page.locator(`#purchase_${course.id}`);
  await expect(purchaseLink).toBeVisible();
  await expect(purchaseLink).toHaveCSS("pointer-events", "none");

  await page.goto(`/dashboard/courses/${course.id}/order`);
  await expect(page).toHaveURL(/\/dashboard$/);

  // Seat management is gated the same way, back to the course list.
  await page.goto(`/dashboard/courses/${course.id}/seats`);
  await expect(page).toHaveURL(/\/dashboard\/courses$/);

  // --- 3. a sys admin reviews and approves --------------------------------

  const sysAdmin = await seedSysAdmin();
  const adminContext = await browser.newContext({ baseURL: BASE_URL });
  await adminContext.addCookies([sysAdmin.sessionCookie]);
  const adminPage = await adminContext.newPage();

  await adminPage.goto("/admin");
  await adminPage
    .getByPlaceholder("Filter by name, admin email...")
    .fill(details.organizationName);

  // The status badge is capitalized with CSS, so the text itself is lower case.
  const row = adminPage.getByRole("row", { name: details.organizationName });
  await expect(row).toContainText("pending");
  await row.click();

  await expect(adminPage).toHaveURL(
    new RegExp(`/admin/organizations/${organization.id}$`),
  );
  await expect(
    adminPage.getByRole("heading", { name: "Organization details" }),
  ).toBeVisible();
  await expect(adminPage.getByLabel("Organization name")).toHaveValue(
    details.organizationName,
  );

  const activeSwitch = adminPage.getByRole("switch");
  await expect(activeSwitch).not.toBeChecked();
  await activeSwitch.click();
  await expect(activeSwitch).toBeChecked();

  await adminPage.getByRole("button", { name: "Save" }).click();

  await expect(
    adminPage.getByText("Organization updated successfully"),
  ).toBeVisible();

  await expect
    .poll(async () => {
      const row = await prisma.organization.findUniqueOrThrow({
        where: { id: organization.id },
      });
      return row.active;
    })
    .toBe(true);

  await adminContext.close();

  // --- 4. the organization admin's dashboard unlocks ----------------------

  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", {
      name: "Your account is set up and under review",
    }),
  ).toBeHidden();

  await page.goto("/dashboard/courses");
  await expect(page.locator(`#purchase_${course.id}`)).toHaveCSS(
    "pointer-events",
    "auto",
  );

  await page.goto(`/dashboard/courses/${course.id}/order`);
  await expect(page).toHaveURL(
    new RegExp(`/dashboard/courses/${course.id}/order$`),
  );
  await expect(
    page.getByRole("heading", { name: course.name }).first(),
  ).toBeVisible();
});
