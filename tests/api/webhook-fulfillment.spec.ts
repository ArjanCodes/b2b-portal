// The app swallows Scaleway errors, so the observable once-per-fulfillment
// marker is the `fulfilled: "true"` write onto the invoice: counting those
// writes counts notification cycles.

import { randomUUID } from "node:crypto";
import { STRIPE_ROUTES } from "../fakes/routes";
import {
  courseIdOf,
  deliverStripeWebhook,
  disconnectTestDb,
  mintStripeCustomerId,
  prisma,
  seatsFor,
  seedCourse,
  seedFulfillableInvoice,
  stripeCustomerUpdatedEvent,
  stripeInvoiceEvent,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test("finalized invoice fulfills seats for an invoice-finalized organization", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "INVOICE_FINALIZED",
    lines: [{ quantity: 3 }],
  });
  const courseId = courseIdOf(seeded.lines[0]);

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

  const seats = await seatsFor(seeded.organization.id, courseId);
  expect(seats).toHaveLength(3);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(seeded.invoiceId);
    expect(seat.learnerId).toBeNull();
    expect(seat.assignedAt).toBeNull();
  }

  expect(fake.requestCount(STRIPE_ROUTES.updateInvoice)).toBe(1);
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
    lines: [{ quantity: 2 }],
  });
  const courseId = courseIdOf(seeded.lines[0]);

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

  const seats = await seatsFor(seeded.organization.id, courseId);
  expect(seats).toHaveLength(2);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(seeded.invoiceId);
    expect(seat.learnerId).toBeNull();
  }

  expect(fake.requestCount(STRIPE_ROUTES.updateInvoice)).toBe(1);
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
    lines: [{ quantity: 4 }],
  });
  const courseId = courseIdOf(seeded.lines[0]);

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

  expect(await seatsFor(seeded.organization.id, courseId)).toEqual([]);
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
  const unknownCustomerId = mintStripeCustomerId();

  const response = await deliverStripeWebhook(
    request,
    stripeCustomerUpdatedEvent(unknownCustomerId, {
      name: `Ghost Org ${randomUUID()}`,
      email: uniqueEmail(),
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
    lines: [{ quantity: 5 }],
  });
  const courseId = courseIdOf(seeded.lines[0]);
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

  expect(await seatsFor(seeded.organization.id, courseId)).toEqual([]);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({});
  expect(fake.requests()).toEqual([]);
});

test("the same event delivered twice fulfills the invoice once", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "INVOICE_FINALIZED",
    lines: [{ quantity: 3 }],
  });
  const courseId = courseIdOf(seeded.lines[0]);

  const event = stripeInvoiceEvent({
    type: "invoice.finalized",
    invoiceId: seeded.invoiceId,
    customerId: seeded.stripeCustomerId,
    lines: seeded.lines,
  });
  const timestamp = Math.floor(Date.now() / 1000);

  const first = await deliverStripeWebhook(request, event, { timestamp });
  expect(first.status()).toBe(200);
  expect(await seatsFor(seeded.organization.id, courseId)).toHaveLength(3);

  const trafficAfterFirst = fake.requests().length;

  const second = await deliverStripeWebhook(request, event, { timestamp });
  expect(second.status()).toBe(200);

  expect(await seatsFor(seeded.organization.id, courseId)).toHaveLength(3);

  expect(fake.requestCount(STRIPE_ROUTES.updateInvoice)).toBe(1);
  expect(fake.requests().length).toBe(trafficAfterFirst);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({
    fulfilled: "true",
  });
});

test("finalized and paid events for one invoice fulfill it once", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "INVOICE_FINALIZED",
    lines: [{ quantity: 2 }],
  });
  const courseId = courseIdOf(seeded.lines[0]);

  const invoiceEvent = (type: "invoice.finalized" | "invoice.paid") =>
    stripeInvoiceEvent({
      type,
      invoiceId: seeded.invoiceId,
      customerId: seeded.stripeCustomerId,
      lines: seeded.lines,
    });

  // A real invoice emits both events, in whatever order they arrive, and Stripe
  // may repeat either of them. Only the finalized event qualifies here.
  const paidFirst = await deliverStripeWebhook(
    request,
    invoiceEvent("invoice.paid"),
  );
  expect(paidFirst.status()).toBe(200);
  expect(await seatsFor(seeded.organization.id, courseId)).toEqual([]);

  const finalized = await deliverStripeWebhook(
    request,
    invoiceEvent("invoice.finalized"),
  );
  expect(finalized.status()).toBe(200);
  expect(await seatsFor(seeded.organization.id, courseId)).toHaveLength(2);

  const paidAgain = await deliverStripeWebhook(
    request,
    invoiceEvent("invoice.paid"),
  );
  expect(paidAgain.status()).toBe(200);

  // A second, independently signed finalized event: the redelivery Stripe sends
  // when it never recorded the first response.
  const finalizedAgain = await deliverStripeWebhook(
    request,
    invoiceEvent("invoice.finalized"),
  );
  expect(finalizedAgain.status()).toBe(200);

  expect(await seatsFor(seeded.organization.id, courseId)).toHaveLength(2);
  expect(fake.requestCount(STRIPE_ROUTES.updateInvoice)).toBe(1);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({
    fulfilled: "true",
  });
});

test("a line that fails leaves the invoice unfulfilled and resumes on retry", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "INVOICE_FINALIZED",
    lines: [{ quantity: 2 }, { quantity: 1, course: false }],
  });
  const firstCourseId = courseIdOf(seeded.lines[0]);

  const event = stripeInvoiceEvent({
    type: "invoice.finalized",
    invoiceId: seeded.invoiceId,
    customerId: seeded.stripeCustomerId,
    lines: seeded.lines,
  });

  const failed = await deliverStripeWebhook(request, event);
  // 4xx, so Stripe retries: the invoice is genuinely unfinished.
  expect(failed.status()).toBe(400);
  expect(await failed.text()).toContain("Course not found");

  expect(await seatsFor(seeded.organization.id, firstCourseId)).toHaveLength(2);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({});
  expect(fake.requestCount(STRIPE_ROUTES.updateInvoice)).toBe(0);

  const { course: secondCourse } = await seedCourse({
    stripeProductId: seeded.lines[1].productId,
  });

  const retried = await deliverStripeWebhook(request, event);
  expect(retried.status()).toBe(200);

  expect(await seatsFor(seeded.organization.id, firstCourseId)).toHaveLength(2);
  expect(await seatsFor(seeded.organization.id, secondCourse.id)).toHaveLength(
    1,
  );
  expect(
    await prisma.seat.count({
      where: { organizationId: seeded.organization.id },
    }),
  ).toBe(3);
  expect(fake.requestCount(STRIPE_ROUTES.updateInvoice)).toBe(1);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({
    fulfilled: "true",
  });
});

const HOUR = 60 * 60 * 1000;

test("a line claimed by a live delivery answers 400, and a retry takes the claim over once its lease expires", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "PAYMENT_RECEIVED",
    lines: [{ quantity: 2 }],
  });
  const courseId = courseIdOf(seeded.lines[0]);
  const key = {
    organizationId: seeded.organization.id,
    stripeInvoiceId: seeded.invoiceId,
    lineKey: "il_test_0",
  };
  const claim = await prisma.invoiceLineFulfillment.create({
    data: { ...key, claimedAt: new Date(), fulfilledAt: null },
  });
  const event = stripeInvoiceEvent({
    type: "invoice.paid",
    invoiceId: seeded.invoiceId,
    customerId: seeded.stripeCustomerId,
    lines: seeded.lines,
  });

  const held = await deliverStripeWebhook(request, event);
  expect(held.status()).toBe(400);
  expect(await held.text()).toContain("another delivery");
  expect(await seatsFor(seeded.organization.id, courseId)).toEqual([]);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({});

  await prisma.invoiceLineFulfillment.update({
    where: { id: claim.id },
    data: { claimedAt: new Date(Date.now() - HOUR) },
  });

  const retried = await deliverStripeWebhook(request, event);
  expect(retried.status()).toBe(200);
  expect(await seatsFor(seeded.organization.id, courseId)).toHaveLength(2);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({
    fulfilled: "true",
  });

  const again = await deliverStripeWebhook(request, event);
  expect(again.status()).toBe(200);
  expect(await seatsFor(seeded.organization.id, courseId)).toHaveLength(2);
  expect(fake.requestCount(STRIPE_ROUTES.updateInvoice)).toBe(1);
});

test("a stuck claim from before the lease existed leases from its creation time", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "PAYMENT_RECEIVED",
    lines: [{ quantity: 3 }],
  });
  const courseId = courseIdOf(seeded.lines[0]);
  const key = {
    organizationId: seeded.organization.id,
    stripeInvoiceId: seeded.invoiceId,
    lineKey: "il_test_0",
  };
  const claim = await prisma.invoiceLineFulfillment.create({
    data: { ...key, fulfilledAt: null },
  });
  expect(
    await prisma.invoiceLineFulfillment.count({
      where: { id: claim.id, claimedAt: { isSet: false } },
    }),
  ).toBe(1);
  expect(
    await prisma.invoiceLineFulfillment.count({
      where: { id: claim.id, claimedAt: null },
    }),
  ).toBe(0);
  const event = stripeInvoiceEvent({
    type: "invoice.paid",
    invoiceId: seeded.invoiceId,
    customerId: seeded.stripeCustomerId,
    lines: seeded.lines,
  });

  const fresh = await deliverStripeWebhook(request, event);
  expect(fresh.status()).toBe(400);
  expect(await seatsFor(seeded.organization.id, courseId)).toEqual([]);

  await prisma.invoiceLineFulfillment.update({
    where: { id: claim.id },
    data: { createdAt: new Date(Date.now() - HOUR) },
  });

  const stuck = await deliverStripeWebhook(request, event);
  expect(stuck.status()).toBe(200);
  expect(await seatsFor(seeded.organization.id, courseId)).toHaveLength(3);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({
    fulfilled: "true",
  });
});

test("a fulfilled line is never taken over, however old", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "PAYMENT_RECEIVED",
    lines: [{ quantity: 1 }],
  });
  const courseId = courseIdOf(seeded.lines[0]);
  const event = stripeInvoiceEvent({
    type: "invoice.paid",
    invoiceId: seeded.invoiceId,
    customerId: seeded.stripeCustomerId,
    lines: seeded.lines,
  });

  expect((await deliverStripeWebhook(request, event)).status()).toBe(200);
  await prisma.invoiceLineFulfillment.updateMany({
    where: {
      organizationId: seeded.organization.id,
      stripeInvoiceId: seeded.invoiceId,
    },
    data: {
      claimedAt: new Date(Date.now() - HOUR),
      createdAt: new Date(Date.now() - HOUR),
    },
  });

  expect((await deliverStripeWebhook(request, event)).status()).toBe(200);
  expect(await seatsFor(seeded.organization.id, courseId)).toHaveLength(1);
});

test("concurrent deliveries of one event mint the seats once", async ({
  fake,
  request,
}) => {
  const seeded = await seedFulfillableInvoice(fake, {
    seatAccessPolicy: "PAYMENT_RECEIVED",
    lines: [{ quantity: 2 }, { quantity: 1 }],
  });
  const event = stripeInvoiceEvent({
    type: "invoice.paid",
    invoiceId: seeded.invoiceId,
    customerId: seeded.stripeCustomerId,
    lines: seeded.lines,
  });

  const responses = await Promise.all(
    Array.from({ length: 4 }, () => deliverStripeWebhook(request, event)),
  );
  for (const response of responses) {
    expect([200, 400]).toContain(response.status());
  }

  const retried = await deliverStripeWebhook(request, event);
  expect(retried.status()).toBe(200);
  expect(
    await seatsFor(seeded.organization.id, courseIdOf(seeded.lines[0])),
  ).toHaveLength(2);
  expect(
    await seatsFor(seeded.organization.id, courseIdOf(seeded.lines[1])),
  ).toHaveLength(1);
  expect(fake.requestCount(STRIPE_ROUTES.updateInvoice)).toBe(1);
});
