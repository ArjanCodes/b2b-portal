import { randomUUID } from "node:crypto";
import type { SeatAccessPolicy } from "@prisma/client";
import type { FakeServices } from "../fakes/fake-services";
import {
  deliverStripeWebhook,
  disconnectTestDb,
  prisma,
  seedCourse,
  seedOrganization,
  stripeCustomerUpdatedEvent,
  stripeInvoiceEvent,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

/**
 * Seat fulfillment, the asynchronous half of the money path.
 *
 * Stripe tells the app that an invoice was finalized or paid; the app turns
 * that into empty seats for the invoiced course. Which of the two events counts
 * is the organization's `seatAccessPolicy`, and that difference is contractual:
 * an organization that gates on payment must not get seats when the invoice is
 * merely finalized.
 *
 * Every assertion here is on observable behavior: the webhook response, the
 * `Seat` rows, and the traffic the fake Stripe server recorded. The
 * seats-available notification is an email sent through Scaleway, which the
 * sandbox does not fake and which the app deliberately swallows errors from, so
 * the observable once-per-fulfillment marker is the `fulfilled: "true"` write
 * back onto the invoice that accompanies it.
 */

test.afterAll(disconnectTestDb);

/**
 * An organization, a course and a Stripe invoice for `quantity` seats of that
 * course, with every id lined up across the database and the fake Stripe
 * server: the organization's `stripeCustomerId` is a customer the fake knows,
 * and the course's `stripeProductId` is a product the fake knows, because the
 * handler resolves both by id.
 */
async function seedFulfillableInvoice(
  fake: FakeServices,
  options: { seatAccessPolicy: SeatAccessPolicy; quantity: number },
) {
  const stripeCustomerId = `cus_test_${randomUUID().replace(/-/g, "")}`;
  const seeded = await seedOrganization({
    seatAccessPolicy: options.seatAccessPolicy,
    stripeCustomerId,
  });
  const { course } = await seedCourse();

  fake.stripe.seedCustomer({ id: stripeCustomerId });
  const { priceId } = fake.stripe.seedProduct({ id: course.stripeProductId });
  const invoiceId = fake.stripe.seedInvoice(stripeCustomerId, [
    { priceId, quantity: options.quantity },
  ]);

  return {
    organization: seeded.organization,
    course,
    stripeCustomerId,
    priceId,
    productId: course.stripeProductId,
    invoiceId,
    lines: [
      {
        priceId,
        productId: course.stripeProductId,
        quantity: options.quantity,
      },
    ],
  };
}

/** The seats an organization holds for a course, in creation order. */
function seatsFor(organizationId: string, courseId: string) {
  return prisma.seat.findMany({ where: { organizationId, courseId } });
}

test("finalized invoice fulfills seats for an invoice-finalized organization", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "INVOICE_FINALIZED",
    quantity: 3,
  });

  const response = await deliverStripeWebhook(
    request,
    stripeInvoiceEvent({
      type: "invoice.finalized",
      invoiceId: seeded.invoiceId,
      customerId: seeded.stripeCustomerId,
      lines: seeded.lines,
    }),
  );

  expect(response.status()).toBe(200);

  const seats = await seatsFor(seeded.organization.id, seeded.course.id);
  expect(seats).toHaveLength(3);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(seeded.invoiceId);
    expect(seat.learnerId).toBeNull();
    expect(seat.assignedAt).toBeNull();
  }

  // Exactly one fulfillment, so exactly one seats-available notification.
  expect(fake.requestCount("POST /v1/invoices/:id")).toBe(1);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({
    fulfilled: "true",
  });
});

test("paid invoice fulfills seats for a payment-received organization", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "PAYMENT_RECEIVED",
    quantity: 2,
  });

  const response = await deliverStripeWebhook(
    request,
    stripeInvoiceEvent({
      type: "invoice.paid",
      invoiceId: seeded.invoiceId,
      customerId: seeded.stripeCustomerId,
      lines: seeded.lines,
    }),
  );

  expect(response.status()).toBe(200);

  const seats = await seatsFor(seeded.organization.id, seeded.course.id);
  expect(seats).toHaveLength(2);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(seeded.invoiceId);
    expect(seat.learnerId).toBeNull();
  }

  expect(fake.requestCount("POST /v1/invoices/:id")).toBe(1);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({
    fulfilled: "true",
  });
});

test("finalized invoice leaves a payment-received organization untouched", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "PAYMENT_RECEIVED",
    quantity: 4,
  });

  const response = await deliverStripeWebhook(
    request,
    stripeInvoiceEvent({
      type: "invoice.finalized",
      invoiceId: seeded.invoiceId,
      customerId: seeded.stripeCustomerId,
      lines: seeded.lines,
    }),
  );

  // Accepted, because there is nothing for Stripe to retry: the event simply
  // does not fulfill for this organization.
  expect(response.status()).toBe(200);

  expect(await seatsFor(seeded.organization.id, seeded.course.id)).toEqual([]);
  expect(
    await prisma.seat.count({
      where: { organizationId: seeded.organization.id },
    }),
  ).toBe(0);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({});
  expect(fake.requests()).toEqual([]);
});

test("event for an unknown Stripe customer is accepted and creates nothing", async ({
  fake,
  request,
}) => {
  const unknownCustomerId = `cus_test_${randomUUID().replace(/-/g, "")}`;

  const response = await deliverStripeWebhook(
    request,
    stripeCustomerUpdatedEvent(unknownCustomerId, {
      name: `Ghost Org ${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
    }),
  );

  // 200, not 4xx: the event can never be resolved, so Stripe must stop
  // retrying it rather than redeliver forever.
  expect(response.status()).toBe(200);

  expect(
    await prisma.organization.findFirst({
      where: { stripeCustomerId: unknownCustomerId },
    }),
  ).toBeNull();
  expect(fake.requests()).toEqual([]);
});

test("delivery with a bad or missing signature is rejected and changes nothing", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "INVOICE_FINALIZED",
    quantity: 5,
  });
  const event = stripeInvoiceEvent({
    type: "invoice.finalized",
    invoiceId: seeded.invoiceId,
    customerId: seeded.stripeCustomerId,
    lines: seeded.lines,
  });

  const unsigned = await deliverStripeWebhook(request, event, { header: null });
  expect(unsigned.status()).toBe(400);
  expect(await unsigned.text()).toContain("No signature");

  const forged = await deliverStripeWebhook(request, event, {
    signature: "0".repeat(64),
  });
  expect(forged.status()).toBe(400);
  expect(await forged.text()).toContain("Invalid signature");

  expect(await seatsFor(seeded.organization.id, seeded.course.id)).toEqual([]);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({});
  expect(fake.requests()).toEqual([]);
});
