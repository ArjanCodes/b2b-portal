import { randomUUID } from "node:crypto";
import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";
import type { InvoiceFinalizationPolicy } from "@prisma/client";
import { escapeMarkdown } from "@/lib/integrations/teams";
import type { FakeServices } from "../fakes/fake-services";
import { TEAMS_ROUTES } from "../fakes/routes";
import type { RecordedTeamsCard } from "../fakes/teams-fake";
import {
  DEFAULT_ADMIN_PASSWORD,
  deliverStripeWebhook,
  disconnectTestDb,
  fillSignupForm,
  mintStripeCustomerId,
  prisma,
  seatsFor,
  seedOrganization,
  seedQuoteScenario,
  seedStripeCourse,
  stripeInvoiceEvent,
  TEST_STRIPE_ADDRESS,
  TEST_VAT_ID,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

const UNIT_PRICE_CENTS = 25_000;

const ADMIN_ORGANIZATION_URL =
  /^https?:\/\/[^/]+\/admin\/organizations\/[a-f0-9]{24}$/;

function expectNoEmail(card: RecordedTeamsCard | undefined) {
  expect(card).toBeDefined();
  expect(JSON.stringify(card?.content)).not.toContain("@");
}

async function seedOrderableScenario(
  fake: FakeServices,
  options: { invoiceFinalizationPolicy?: InvoiceFinalizationPolicy } = {},
) {
  const stripeCustomerId = mintStripeCustomerId();
  const seeded = await seedOrganization({
    stripeCustomerId,
    seatAccessPolicy: "INVOICE_FINALIZED",
    currency: "eur",
  });

  if (options.invoiceFinalizationPolicy) {
    await prisma.organization.update({
      where: { id: seeded.organization.id },
      data: { invoiceFinalizationPolicy: options.invoiceFinalizationPolicy },
    });
  }

  await prisma.user.update({
    where: { id: seeded.admin.id },
    data: { completedOnboardingTours: ["ORDER", "SEAT"] },
  });

  const { course, priceIdIn } = await seedStripeCourse(fake, {
    prices: [{ amount: UNIT_PRICE_CENTS, currency: "eur" }],
  });

  fake.stripe.seedCustomer({
    id: stripeCustomerId,
    name: seeded.organization.name,
    email: seeded.organization.billingEmail,
    address: { ...TEST_STRIPE_ADDRESS, country: "NL" },
  });

  return {
    ...seeded,
    course,
    priceId: priceIdIn("eur"),
    productId: course.stripeProductId,
    orderUrl: `/dashboard/courses/${course.id}/order`,
  };
}

test("placing an order posts one Teams card and fulfilling the invoice posts no further card", async ({
  context,
  fake,
  page,
}) => {
  const seeded = await seedOrderableScenario(fake, {
    invoiceFinalizationPolicy: "MANUAL",
  });

  await context.addCookies([seeded.sessionCookie]);
  await page.goto(seeded.orderUrl);
  await page.getByRole("button", { name: "5", exact: true }).click();
  await page.getByRole("button", { name: "Place order" }).click();

  await expect(page.getByText("Order created successfully")).toBeVisible();

  const [invoice] = fake.stripe.listInvoices(seeded.stripeCustomerId);
  expect(invoice).toBeDefined();

  const cards = fake.teams.cards();
  expect(cards).toHaveLength(1);
  expect(cards[0]).toMatchObject({
    version: "1.5",
    style: "warning",
    texts: [
      "⚠",
      "Order needs approval",
      `${escapeMarkdown(seeded.organization.name)} ordered 5 seats of ${escapeMarkdown(seeded.course.name)}. The invoice waits for you to finalize it.`,
    ],
    facts: [
      {
        title: "Organization",
        value: escapeMarkdown(seeded.organization.name),
      },
      { title: "Product", value: escapeMarkdown(seeded.course.name) },
      { title: "Seats", value: "5" },
      { title: "Total", value: "€1,361.25" },
    ],
    actions: [
      {
        title: "Finalize invoice",
        url: `https://dashboard.stripe.com/acct_sandbox/invoices/${invoice.id}`,
        style: "positive",
      },
    ],
  });
  expectNoEmail(cards[0]);

  const event = stripeInvoiceEvent({
    type: "invoice.finalized",
    invoiceId: invoice.id,
    customerId: seeded.stripeCustomerId,
    lines: [
      { priceId: seeded.priceId, productId: seeded.productId, quantity: 5 },
    ],
  });
  const timestamp = Math.floor(Date.now() / 1000);

  const first = await deliverStripeWebhook(page.request, event, { timestamp });
  expect(first.status()).toBe(200);
  const second = await deliverStripeWebhook(page.request, event, { timestamp });
  expect(second.status()).toBe(200);

  expect(await seatsFor(seeded.organization.id, seeded.course.id)).toHaveLength(
    5,
  );
  expect(fake.teams.cards()).toHaveLength(1);
  expect(fake.requestCount(TEAMS_ROUTES.webhook)).toBe(1);
});

test("placing an order for an automatic-finalization organization posts a View invoice card", async ({
  context,
  fake,
  page,
}) => {
  const seeded = await seedOrderableScenario(fake, {
    invoiceFinalizationPolicy: "AUTOMATIC",
  });

  await context.addCookies([seeded.sessionCookie]);
  await page.goto(seeded.orderUrl);
  await page.getByRole("button", { name: "Place order" }).click();

  await expect(page.getByText("Order created successfully")).toBeVisible();

  const [invoice] = fake.stripe.listInvoices(seeded.stripeCustomerId);
  expect(invoice).toBeDefined();

  expect(fake.teams.cards()).toHaveLength(1);
  expect(fake.teams.lastCard()).toMatchObject({
    version: "1.5",
    style: "good",
    texts: [
      "✓",
      "New order",
      `${escapeMarkdown(seeded.organization.name)} ordered 2 seats of ${escapeMarkdown(seeded.course.name)}.`,
    ],
    facts: [
      {
        title: "Organization",
        value: escapeMarkdown(seeded.organization.name),
      },
      { title: "Product", value: escapeMarkdown(seeded.course.name) },
      { title: "Seats", value: "2" },
      { title: "Total", value: "€605.00" },
    ],
    actions: [
      {
        title: "View invoice",
        url: `https://dashboard.stripe.com/acct_sandbox/invoices/${invoice.id}`,
        style: null,
      },
    ],
  });
  expectNoEmail(fake.teams.lastCard());
});

test("a failing Teams webhook is swallowed and leaves order placement and fulfillment intact", async ({
  context,
  fake,
  page,
}) => {
  const seeded = await seedOrderableScenario(fake, {
    invoiceFinalizationPolicy: "MANUAL",
  });

  fake.failNext(TEAMS_ROUTES.webhook, 1, 503);

  await context.addCookies([seeded.sessionCookie]);
  await page.goto(seeded.orderUrl);
  await page.getByRole("button", { name: "Place order" }).click();

  await expect(page.getByText("Order created successfully")).toBeVisible();

  const [invoice] = fake.stripe.listInvoices(seeded.stripeCustomerId);
  expect(invoice).toBeDefined();

  expect(fake.teams.cards()).toEqual([]);
  expect(fake.lastRequest(TEAMS_ROUTES.webhook)).toMatchObject({
    status: 503,
    injectedFailure: true,
  });
  expect(fake.requestCount(TEAMS_ROUTES.webhook)).toBe(1);

  const response = await deliverStripeWebhook(
    page.request,
    stripeInvoiceEvent({
      type: "invoice.finalized",
      invoiceId: invoice.id,
      customerId: seeded.stripeCustomerId,
      lines: [
        { priceId: seeded.priceId, productId: seeded.productId, quantity: 2 },
      ],
    }),
  );
  expect(response.status()).toBe(200);
  expect(await seatsFor(seeded.organization.id, seeded.course.id)).toHaveLength(
    2,
  );
});

test("signing up posts an account-created Teams card", async ({
  fake,
  page,
}) => {
  const id = randomUUID();
  const details = {
    name: "Nina Novak",
    email: `teams-signup-${id}@acme-signup.test`,
    organizationName: `Teams Signup Org ${id}`,
    taxId: TEST_VAT_ID,
  };

  await page.goto("/auth/signup");
  await fillSignupForm(page, details);
  await page.getByRole("button", { name: "Sign up" }).click();

  await expect(page.getByText("Your account is under review")).toBeVisible();

  expect(fake.teams.cards()).toHaveLength(1);
  expect(fake.teams.lastCard()).toMatchObject({
    version: "1.5",
    style: "warning",
    texts: [
      "⚠",
      "New account waits for approval",
      `${escapeMarkdown(details.organizationName)} created an account.`,
    ],
    facts: [
      {
        title: "Organization",
        value: escapeMarkdown(details.organizationName),
      },
    ],
    actions: [
      {
        title: "Review organization",
        url: expect.stringMatching(ADMIN_ORGANIZATION_URL),
        style: null,
      },
    ],
  });
  expectNoEmail(fake.teams.lastCard());
  expect(JSON.stringify(fake.teams.lastCard())).not.toContain(details.name);
});

test("activating an account by setting a first password posts an account-activated Teams card", async ({
  fake,
  page,
}) => {
  const seeded = await seedOrganization();
  const token = `activate-${randomUUID()}`;
  const tokenHash = encodeHexLowerCase(sha256(new TextEncoder().encode(token)));

  await prisma.passwordResetToken.create({
    data: {
      userId: seeded.admin.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });

  await page.goto(`/auth/reset-password/${token}`);
  await page
    .getByLabel("Password", { exact: true })
    .fill(DEFAULT_ADMIN_PASSWORD);
  await page
    .getByLabel("Confirm password", { exact: true })
    .fill(DEFAULT_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Reset password" }).click();

  await expect(
    page.getByText("Successfully changed your password. Logging you in."),
  ).toBeVisible();

  expect(fake.teams.cards()).toHaveLength(1);
  expect(fake.teams.lastCard()).toMatchObject({
    version: "1.5",
    style: "good",
    texts: [
      "✓",
      "Account activated",
      `A user of ${escapeMarkdown(seeded.organization.name)} activated their account.`,
    ],
    facts: [
      {
        title: "Organization",
        value: escapeMarkdown(seeded.organization.name),
      },
    ],
    actions: [
      {
        title: "Open organization",
        url: expect.stringMatching(
          new RegExp(`/admin/organizations/${seeded.organization.id}$`),
        ),
        style: null,
      },
    ],
  });
  expectNoEmail(fake.teams.lastCard());
});

test("creating a customer quote posts one quote-requested Teams card", async ({
  context,
  fake,
  page,
}) => {
  const { organization, customerId, course } = await seedQuoteScenario(fake);
  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { completedOnboardingTours: ["ORDER", "SEAT"] },
  });

  await context.addCookies([organization.sessionCookie]);
  await page.goto(`/dashboard/courses/${course.id}/order`);
  await page.getByPlaceholder("Quantity").fill("10");
  await page.getByRole("button", { name: "Get a quote" }).click();

  await expect(page).toHaveURL("/dashboard/organization/quotes");
  const [quote] = fake.stripe.listQuotes(customerId);
  expect(quote).toBeDefined();

  expect(fake.teams.cards()).toHaveLength(1);
  expect(fake.teams.lastCard()).toMatchObject({
    version: "1.5",
    style: "accent",
    texts: [
      "ⓘ",
      "Quote requested",
      `${escapeMarkdown(organization.organization.name)} requested a quote for 10 seats of ${escapeMarkdown(course.name)}.`,
    ],
    facts: [
      {
        title: "Organization",
        value: escapeMarkdown(organization.organization.name),
      },
      { title: "Course", value: escapeMarkdown(course.name) },
      { title: "Seats", value: "10" },
    ],
    actions: [
      {
        title: "View quote",
        url: `https://dashboard.stripe.com/acct_sandbox/quotes/${quote.id}`,
        style: null,
      },
    ],
  });
  expectNoEmail(fake.teams.lastCard());
});
