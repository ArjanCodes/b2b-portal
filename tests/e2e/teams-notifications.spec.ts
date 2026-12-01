import type { InvoiceFinalizationPolicy } from "@prisma/client";
import { escapeMarkdown } from "@/lib/integrations/teams";
import type { FakeServices } from "../fakes/fake-services";
import { TEAMS_ROUTES } from "../fakes/routes";
import type { RecordedTeamsCard } from "../fakes/teams-fake";
import {
  deliverStripeWebhook,
  disconnectTestDb,
  mintStripeCustomerId,
  prisma,
  seatsFor,
  seedOrganization,
  seedStripeCourse,
  stripeInvoiceEvent,
  TEST_STRIPE_ADDRESS,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

const UNIT_PRICE_CENTS = 25_000;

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
