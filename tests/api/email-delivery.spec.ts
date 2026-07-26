import { randomUUID } from "node:crypto";
import type { FakeServices } from "../fakes/fake-services";
import {
  deliverStripeWebhook,
  disconnectTestDb,
  prisma,
  seedCourse,
  seedOrganization,
  stripeInvoiceEvent,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

/**
 * Outgoing mail, as observable behavior.
 *
 * `sendMail` swallows every failure by design, so until the fake Scaleway
 * server existed a mail the app never managed to send looked exactly like a
 * mail it sent: nothing changed anywhere. `fake.scaleway` closes that gap by
 * recording the `createEmail` calls the app makes, which turns "the admin is
 * notified" and "the invitee is mailed" into assertions rather than hopes.
 *
 * The route the fake serves is the one the Scaleway SDK builds,
 * `POST /transactional-email/v1alpha1/regions/:region/emails`, so arming a
 * fault on it exercises the swallow path with a real HTTP failure.
 */

const EMAIL_ROUTE = "POST /transactional-email/v1alpha1/regions/:region/emails";

test.afterAll(disconnectTestDb);

/**
 * An organization, a course and a Stripe invoice for `quantity` seats of that
 * course, with every id lined up across the database and the fake Stripe
 * server. Mirrors the seeding in `webhook-fulfillment.spec.ts`, which is what
 * makes the fulfillment actually reach the notification.
 */
async function seedFulfillableInvoice(
  fake: FakeServices,
  options: { quantity: number },
) {
  const stripeCustomerId = `cus_test_${randomUUID().replace(/-/g, "")}`;
  const seeded = await seedOrganization({
    seatAccessPolicy: "INVOICE_FINALIZED",
    stripeCustomerId,
  });
  const { course } = await seedCourse();

  fake.stripe.seedCustomer({ id: stripeCustomerId });
  const { priceId } = fake.stripe.seedProduct({ id: course.stripeProductId });
  const invoiceId = fake.stripe.seedInvoice(stripeCustomerId, [
    { priceId, quantity: options.quantity },
  ]);

  const event = stripeInvoiceEvent({
    type: "invoice.finalized",
    invoiceId,
    customerId: stripeCustomerId,
    lines: [
      {
        priceId,
        productId: course.stripeProductId,
        quantity: options.quantity,
      },
    ],
  });

  return {
    organization: seeded.organization,
    admin: seeded.admin,
    course,
    invoiceId,
    event,
  };
}

test("fulfilling an invoice mails the admin once, and not again on redelivery", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, { quantity: 3 });

  // Byte-for-byte the same delivery twice: same event id, same signature.
  const timestamp = Math.floor(Date.now() / 1000);

  const first = await deliverStripeWebhook(request, seeded.event, {
    timestamp,
  });
  expect(first.status()).toBe(200);

  const seats = await prisma.seat.findMany({
    where: {
      organizationId: seeded.organization.id,
      courseId: seeded.course.id,
    },
  });
  expect(seats).toHaveLength(3);

  const mails = fake.scaleway.emails();
  expect(mails).toHaveLength(1);

  const mail = mails[0];
  expect(mail.to).toEqual([seeded.admin.email]);
  expect(mail.subject).toBe("Seats available for your course");
  // The mail names the course by linking to its seat assignment page, which is
  // the only place the course appears in the rendered body.
  expect(mail.html).toContain(`/dashboard/courses/${seeded.course.id}/seats`);
  expect(mail.cc).toEqual(["business@arjancodes.com"]);
  expect(mail.from.email).toBe("business@arjancodes.com");
  expect(mail.region).toBe("fr-par");

  // The fulfillment ledger makes the redelivery a no-op, so no second mail.
  const second = await deliverStripeWebhook(request, seeded.event, {
    timestamp,
  });
  expect(second.status()).toBe(200);

  expect(fake.scaleway.emails()).toHaveLength(1);
  expect(fake.requestCount(EMAIL_ROUTE)).toBe(1);
});

test("inviting a member mails the invitee exactly once", async ({
  context,
  fake,
  page,
}) => {
  const organization = await seedOrganization();
  const inviteeEmail = `${randomUUID()}@example.com`;

  await context.addCookies([organization.sessionCookie]);

  await page.goto("/dashboard/organization/members");
  await page.getByRole("link", { name: "Add member" }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Jane Colleague");
  await dialog.getByLabel("Email").fill(inviteeEmail);
  await dialog.getByRole("button", { name: "Submit" }).click();

  await expect(page.getByText("Member invited successfully")).toBeVisible();

  const mails = fake.scaleway.emailsTo(inviteeEmail);
  expect(mails).toHaveLength(1);
  expect(mails[0].subject).toBe("Invitation to join organization");
  expect(mails[0].to).toEqual([inviteeEmail]);
  expect(mails[0].cc).toEqual([]);

  // The mail carries the code the invitee needs, which is what makes it worth
  // sending at all.
  const invitation = await prisma.invitation.findFirst({
    where: {
      email: inviteeEmail,
      organizationId: organization.organization.id,
    },
  });
  expect(invitation).not.toBeNull();
  expect(mails[0].html).toContain(invitation?.code);

  expect(fake.scaleway.emails()).toHaveLength(1);
});

test("a failing mail send is swallowed but visible in the fake's traffic", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, { quantity: 2 });

  fake.failNext(EMAIL_ROUTE, 1, 503);

  const response = await deliverStripeWebhook(request, seeded.event);

  // The webhook still succeeds: seats are the contract, the notification is
  // best effort and `sendMail` swallows its errors.
  expect(response.status()).toBe(200);
  expect(
    await prisma.seat.findMany({
      where: {
        organizationId: seeded.organization.id,
        courseId: seeded.course.id,
      },
    }),
  ).toHaveLength(2);

  // Nothing was accepted, but the attempt is on the record.
  expect(fake.scaleway.emails()).toEqual([]);

  const attempt = fake.lastRequest(EMAIL_ROUTE);
  expect(attempt?.status).toBe(503);
  expect(attempt?.injectedFailure).toBe(true);
  expect(fake.requestCount(EMAIL_ROUTE)).toBe(1);
});
