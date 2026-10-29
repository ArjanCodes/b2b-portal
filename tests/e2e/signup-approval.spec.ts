/**
 * The front door: self-serve signup, the pending-approval gate, sys-admin
 * review from the admin Inbox, approval, and the dashboard unlocking.
 *
 * Signup provisions across two stores that cannot share a transaction (Stripe
 * and MongoDB), so the journey is also the only browser-level proof that the
 * happy path really lands a Stripe customer, a tax id, an organization and an
 * admin user together. Everything asserted here is either visible on screen,
 * a row in the database, or state on the fake Stripe server.
 */

import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { STRIPE_ROUTES } from "../fakes/routes";
import {
  DEFAULT_ADMIN_PASSWORD,
  disconnectTestDb,
  fillSignupForm,
  prisma,
  readEmailVerificationCode,
  SIGNUP_COUNTRY,
  type SignupDetails,
  seedCourse,
  seedSysAdmin,
  selectCountry,
  TEST_VAT_ID,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";
import { BASE_URL } from "../setup/sandbox";

const UNITED_STATES = { name: "United States", alpha2: "US" };
const GERMANY = { name: "Germany", alpha2: "DE" };

function currencyPill(page: Page): Locator {
  return page.getByRole("radiogroup", { name: "Billing currency" });
}

function uniqueSignup(): SignupDetails {
  const id = randomUUID();

  return {
    name: "Nina Novak",
    email: `founder-${id}@acme-signup.test`,
    organizationName: `Acme Signup ${id}`,
    taxId: TEST_VAT_ID,
  };
}

test.afterAll(disconnectTestDb);

test("rejects a consumer email domain with the business-email message", async ({
  page,
}) => {
  await page.goto("/auth/signup");

  await page.getByLabel("Full name").fill("Nina Novak");
  await page.getByLabel("Email").fill("nina.novak@gmail.com");
  await page.getByLabel("Password").fill(DEFAULT_ADMIN_PASSWORD);

  await expect(
    page.getByText("Provide your business email address"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign up" })).toBeDisabled();
});

test("a signup billed in the United States gets a USD organization", async ({
  fake,
  page,
}) => {
  const details: SignupDetails = {
    ...uniqueSignup(),
    taxId: undefined,
    country: UNITED_STATES,
  };

  await page.goto("/auth/signup");
  await fillSignupForm(page, details);
  await expect(
    currencyPill(page).getByRole("radio", { name: /USD/ }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Sign up" }).click();

  await expect(page.getByText("Your account is under review")).toBeVisible();

  const organization = await prisma.organization.findFirstOrThrow({
    where: { name: details.organizationName },
  });
  expect(organization.currency).toBe("usd");
  expect(organization.billingAddress.country).toBe("US");
  expect(
    fake.stripe.getCustomer(organization.stripeCustomerId ?? "")?.address
      ?.country,
  ).toBe("US");
});

test("a Dutch signup defaults to EUR, even after the country changes from the United States", async ({
  page,
}) => {
  const details: SignupDetails = { ...uniqueSignup(), country: UNITED_STATES };

  await page.goto("/auth/signup");
  await fillSignupForm(page, { ...details, taxId: undefined });
  await expect(
    currencyPill(page).getByRole("radio", { name: /USD/ }),
  ).toBeChecked();

  await selectCountry(page, SIGNUP_COUNTRY, UNITED_STATES.name);
  await expect(
    currencyPill(page).getByRole("radio", { name: /EUR/ }),
  ).toBeChecked();

  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByText("Your account is under review")).toBeVisible();

  const organization = await prisma.organization.findFirstOrThrow({
    where: { name: details.organizationName },
  });
  expect(organization.currency).toBe("eur");
  expect(organization.billingAddress.country).toBe("NL");
});

test("a currency the customer picks survives a later country change", async ({
  page,
}) => {
  const details: SignupDetails = { ...uniqueSignup(), taxId: undefined };

  await page.goto("/auth/signup");
  await fillSignupForm(page, details);
  await expect(
    currencyPill(page).getByRole("radio", { name: /EUR/ }),
  ).toBeChecked();

  await currencyPill(page).getByRole("radio", { name: /USD/ }).click();
  await selectCountry(page, GERMANY, SIGNUP_COUNTRY.name);
  await expect(
    currencyPill(page).getByRole("radio", { name: /USD/ }),
  ).toBeChecked();

  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByText("Your account is under review")).toBeVisible();

  const organization = await prisma.organization.findFirstOrThrow({
    where: { name: details.organizationName },
  });
  expect(organization.currency).toBe("usd");
  expect(organization.billingAddress.country).toBe("DE");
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
  expect(fake.requestCount(STRIPE_ROUTES.createCustomer)).toBe(1);

  const organization = await prisma.organization.findFirstOrThrow({
    where: { name: details.organizationName },
  });

  expect(organization.status).toBe("PENDING");
  expect(organization.currency).toBe("eur");

  const { stripeCustomerId } = organization;

  if (!stripeCustomerId) {
    throw new Error("Signup stored no Stripe customer id on the organization");
  }

  const customer = fake.stripe.getCustomer(stripeCustomerId);
  expect(customer?.email).toBe(details.email);
  expect(customer?.address?.country).toBe(SIGNUP_COUNTRY.alpha2);

  const taxIds = fake.stripe.listTaxIds(stripeCustomerId);
  expect(taxIds.map((taxId) => taxId.value)).toEqual([TEST_VAT_ID]);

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

  // The organizations table lists the signup too, but the review starts in the
  // Inbox. The database is shared across specs, so other pending organizations
  // may be waiting as well: the count is asserted loosely, the row exactly.
  await adminPage.goto("/admin/organizations");
  await adminPage
    .getByPlaceholder("Filter by name or admin email")
    .fill(details.organizationName);

  // The status badge is capitalized with CSS, so the text itself is lower case.
  await expect(
    adminPage.getByRole("row", { name: details.organizationName }),
  ).toContainText("pending");

  await adminPage.goto("/admin");
  await expect(
    adminPage.getByRole("link", { name: /^Inbox \d+$/ }),
  ).toBeVisible();
  await expect(
    adminPage.getByRole("heading", { name: /^Awaiting review \(\d+\)$/ }),
  ).toBeVisible();

  const inboxRow = adminPage.getByRole("link", {
    name: new RegExp(details.organizationName),
  });
  await expect(inboxRow).toContainText(details.email);
  await inboxRow.click();

  await expect(adminPage).toHaveURL(
    new RegExp(`/admin/organizations/${organization.id}$`),
  );
  await expect(
    adminPage.getByRole("heading", {
      name: details.organizationName,
      level: 1,
    }),
  ).toBeVisible();

  await expect(adminPage.getByText("pending", { exact: true })).toBeVisible();
  await adminPage.getByRole("button", { name: "Activate account" }).click();

  const activateDialog = adminPage.getByRole("alertdialog");
  await expect(activateDialog).toContainText(details.email);
  await activateDialog.getByRole("button", { name: "Activate" }).click();

  await expect(adminPage.getByText("Organization activated")).toBeVisible();

  // Once activated, the organization leaves the Inbox.
  await adminPage.goto("/admin");
  await expect(adminPage.getByRole("heading", { name: "Inbox" })).toBeVisible();
  await expect(
    adminPage.getByRole("link", {
      name: new RegExp(details.organizationName),
    }),
  ).toBeHidden();

  await expect
    .poll(async () => {
      const row = await prisma.organization.findUniqueOrThrow({
        where: { id: organization.id },
      });
      return row.status;
    })
    .toBe("ACTIVE");

  const activationEmails = fake.scaleway
    .emailsTo(details.email)
    .filter(
      (email) =>
        email.subject ===
        "Your ArjanCodes Business Portal account is now active",
    );
  expect(activationEmails).toHaveLength(1);
  const [activationEmail] = activationEmails;
  expect(activationEmail.headers["Reply-To"]).toBe("support@arjancodes.com");
  expect(activationEmail.from.email).toBe("business@arjancodes.com");
  expect(activationEmail.cc).toEqual(["business@arjancodes.com"]);
  expect(activationEmail.html).toContain("/dashboard/courses");
  expect(activationEmail.html).toContain("Nina");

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
