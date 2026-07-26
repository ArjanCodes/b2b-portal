/**
 * Outgoing mail, as observable behavior.
 *
 * `sendMail` swallows every failure by design, so until the fake Scaleway
 * server existed a mail the app never managed to send looked exactly like a
 * mail it sent: nothing changed anywhere. `fake.scaleway` closes that gap by
 * recording the `createEmail` calls the app makes, which turns "the admin is
 * notified" and "the invitee is mailed" into assertions rather than hopes.
 *
 * The route the fake serves is the one the Scaleway SDK builds, so arming a
 * fault on it exercises the swallow path with a real HTTP failure.
 */

import { SCALEWAY_ROUTES } from "../fakes/routes";
import {
  courseIdOf,
  deliverStripeWebhook,
  disconnectTestDb,
  inviteThroughModal,
  prisma,
  type SeededFulfillableInvoice,
  type StripeEventPayload,
  seatsFor,
  seedFulfillableInvoice,
  seedOrganization,
  signIn,
  stripeInvoiceEvent,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

/** The finalized event that fulfills a seeded invoice, and mails the admin. */
function fulfillmentEvent(
  seeded: SeededFulfillableInvoice,
): StripeEventPayload {
  return stripeInvoiceEvent({
    type: "invoice.finalized",
    invoiceId: seeded.invoiceId,
    customerId: seeded.stripeCustomerId,
    lines: seeded.lines,
  });
}

test("fulfilling an invoice mails the admin once, and not again on redelivery", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    lines: [{ quantity: 3 }],
  });
  const event = fulfillmentEvent(seeded);

  // Byte-for-byte the same delivery twice: same event id, same signature.
  const timestamp = Math.floor(Date.now() / 1000);

  const first = await deliverStripeWebhook(request, event, { timestamp });
  expect(first.status()).toBe(200);

  const mails = fake.scaleway.emails();
  expect(mails).toHaveLength(1);

  const mail = mails[0];
  expect(mail.to).toEqual([seeded.admin.email]);
  expect(mail.subject).toBe("Seats available for your course");
  // The mail names the course by linking to its seat assignment page, which is
  // the only place the course appears in the rendered body.
  expect(mail.html).toContain(
    `/dashboard/courses/${courseIdOf(seeded.lines[0])}/seats`,
  );
  expect(mail.cc).toEqual(["business@arjancodes.com"]);
  expect(mail.from.email).toBe("business@arjancodes.com");
  expect(mail.region).toBe("fr-par");

  // The fulfillment ledger makes the redelivery a no-op, so no second mail.
  const second = await deliverStripeWebhook(request, event, { timestamp });
  expect(second.status()).toBe(200);

  expect(fake.scaleway.emails()).toHaveLength(1);
  expect(fake.requestCount(SCALEWAY_ROUTES.sendEmail)).toBe(1);
});

test("inviting a member mails the invitee exactly once", async ({
  context,
  fake,
  page,
}) => {
  const organization = await seedOrganization();
  const inviteeEmail = uniqueEmail();

  await signIn(context, organization);
  await inviteThroughModal(page, {
    name: "Jane Colleague",
    email: inviteeEmail,
  });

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
  const seeded = await seedFulfillableInvoice(fake, {
    lines: [{ quantity: 2 }],
  });

  fake.failNext(SCALEWAY_ROUTES.sendEmail, 1, 503);

  const response = await deliverStripeWebhook(
    request,
    fulfillmentEvent(seeded),
  );

  // The webhook still succeeds: seats are the contract, the notification is
  // best effort and `sendMail` swallows its errors.
  expect(response.status()).toBe(200);
  expect(
    await seatsFor(seeded.organization.id, courseIdOf(seeded.lines[0])),
  ).toHaveLength(2);

  // Nothing was accepted, but the attempt is on the record.
  expect(fake.scaleway.emails()).toEqual([]);

  const attempt = fake.lastRequest(SCALEWAY_ROUTES.sendEmail);
  expect(attempt?.status).toBe(503);
  expect(attempt?.injectedFailure).toBe(true);
  expect(fake.requestCount(SCALEWAY_ROUTES.sendEmail)).toBe(1);
});
