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
 * Seat fulfillment under redelivery, the part of the money path Stripe controls.
 *
 * Stripe guarantees at-least-once delivery, not exactly-once: the same event can
 * arrive twice, the finalized and paid events for one invoice arrive in whatever
 * order the network allows, and any delivery the app answers with a `4xx` comes
 * back again later. None of that may buy an organization a second set of seats,
 * and a delivery that fails half way through a multi-line invoice must leave the
 * invoice unfinished so the retry can complete it.
 *
 * The assertions are the same observable surface as `webhook-fulfillment.spec.ts`:
 * the HTTP status, the `Seat` rows, and the traffic the fake Stripe server saw.
 * The `fulfilled: "true"` write back onto the invoice is the once-per-fulfillment
 * marker, and it accompanies the seats-available notification, so counting those
 * writes counts notification cycles too.
 */

test.afterAll(disconnectTestDb);

/** One invoice line: a course, its Stripe product and price, and a quantity. */
type SeededLine = {
  courseId: string | null;
  priceId: string;
  productId: string;
  quantity: number;
};

/**
 * An organization and a Stripe invoice whose lines the fake and the database
 * agree on. A line with `course: false` gets a product the fake serves but no
 * `Course` row, which is how a line fails to fulfill.
 */
async function seedInvoice(
  fake: FakeServices,
  options: {
    seatAccessPolicy: "INVOICE_FINALIZED" | "PAYMENT_RECEIVED";
    lines: { quantity: number; course?: boolean }[];
  },
) {
  const stripeCustomerId = `cus_test_${randomUUID().replace(/-/g, "")}`;
  const seeded = await seedOrganization({
    seatAccessPolicy: options.seatAccessPolicy,
    stripeCustomerId,
  });
  fake.stripe.seedCustomer({ id: stripeCustomerId });

  const lines: SeededLine[] = [];
  for (const line of options.lines) {
    const productId = `prod_test_${randomUUID().replace(/-/g, "")}`;
    const courseId =
      line.course === false
        ? null
        : (await seedCourse({ stripeProductId: productId })).course.id;
    const { priceId } = fake.stripe.seedProduct({ id: productId });
    lines.push({ courseId, priceId, productId, quantity: line.quantity });
  }

  const invoiceId = fake.stripe.seedInvoice(
    stripeCustomerId,
    lines.map((line) => ({ priceId: line.priceId, quantity: line.quantity })),
  );

  return {
    organization: seeded.organization,
    stripeCustomerId,
    invoiceId,
    lines,
  };
}

/** The seats an organization holds for a course. */
function seatsFor(organizationId: string, courseId: string) {
  return prisma.seat.findMany({ where: { organizationId, courseId } });
}

test("the same event delivered twice fulfills the invoice once", async ({
  fake,
  request,
}) => {
  const seeded = await seedInvoice(fake, {
    seatAccessPolicy: "INVOICE_FINALIZED",
    lines: [{ quantity: 3 }],
  });
  const courseId = seeded.lines[0].courseId as string;

  // Byte-for-byte the same delivery: same event id, same body, same signature.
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
  // Acknowledged, because the event was handled: there is nothing to retry.
  expect(second.status()).toBe(200);

  const seats = await seatsFor(seeded.organization.id, courseId);
  expect(seats).toHaveLength(3);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(seeded.invoiceId);
    expect(seat.learnerId).toBeNull();
  }

  // The redelivery did no work at all: no second marker write, so no second
  // notification cycle, and no traffic to Stripe of any kind.
  expect(fake.requestCount("POST /v1/invoices/:id")).toBe(1);
  expect(fake.requests().length).toBe(trafficAfterFirst);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({
    fulfilled: "true",
  });
});

test("finalized and paid events for one invoice fulfill it once", async ({
  fake,
  request,
}) => {
  const seeded = await seedInvoice(fake, {
    seatAccessPolicy: "INVOICE_FINALIZED",
    lines: [{ quantity: 2 }],
  });
  const courseId = seeded.lines[0].courseId as string;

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
  expect(fake.requestCount("POST /v1/invoices/:id")).toBe(1);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({
    fulfilled: "true",
  });
});

test("a line that fails leaves the invoice unfulfilled and resumes on retry", async ({
  fake,
  request,
}) => {
  const seeded = await seedInvoice(fake, {
    seatAccessPolicy: "INVOICE_FINALIZED",
    // The second line sells a product no course maps to yet.
    lines: [{ quantity: 2 }, { quantity: 1, course: false }],
  });
  const firstCourseId = seeded.lines[0].courseId as string;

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
  // Nothing is fulfilled until every line is, so the invoice stays unmarked and
  // no notification cycle has run.
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({});
  expect(fake.requestCount("POST /v1/invoices/:id")).toBe(0);

  // The missing course appears, and Stripe redelivers the same event.
  const { course: secondCourse } = await seedCourse({
    stripeProductId: seeded.lines[1].productId,
  });

  const retried = await deliverStripeWebhook(request, event);
  expect(retried.status()).toBe(200);

  // The retry completed the second line without repeating the first.
  expect(await seatsFor(seeded.organization.id, firstCourseId)).toHaveLength(2);
  expect(await seatsFor(seeded.organization.id, secondCourse.id)).toHaveLength(
    1,
  );
  expect(
    await prisma.seat.count({
      where: { organizationId: seeded.organization.id },
    }),
  ).toBe(3);
  expect(fake.requestCount("POST /v1/invoices/:id")).toBe(1);
  expect(fake.stripe.getInvoice(seeded.invoiceId)?.metadata).toEqual({
    fulfilled: "true",
  });
});
