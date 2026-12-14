import {
  deliverStripeWebhook,
  disconnectTestDb,
  mintStripeCustomerId,
  prisma,
  seatsFor,
  seedLearner,
  seedOrganization,
  seedStripeCourse,
  stripeInvoiceEvent,
  TEST_STRIPE_ADDRESS,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test("an API order's learners get its seats when the invoice is finalized", async ({
  fake,
  request,
}) => {
  const seeded = await seedOrganization({
    stripeCustomerId: mintStripeCustomerId(),
  });
  fake.stripe.seedCustomer({
    id: seeded.stripeCustomerId,
    name: seeded.organization.name,
    address: TEST_STRIPE_ADDRESS,
  });
  const offerId = fake.kajabi.seedOffer();
  const { course, priceIdIn } = await seedStripeCourse(fake, {
    prices: [{ amount: 25_000, currency: "eur" }],
    metadata: { offer_id: offerId },
  });
  const organizationId = seeded.organization.id;
  const ann = await seedLearner({ organizationId, name: "Ann" });
  const bob = await seedLearner({ organizationId, name: "Bob" });

  const res = await request.post("/api/v0/orders", {
    headers: seeded.apiHeaders,
    data: { courseId: course.id, quantity: 3, learnerIds: [ann.id, bob.id] },
  });

  expect(res.status()).toBe(200);
  const order = await res.json();
  expect(order).toMatchObject({
    learnerIds: [ann.id, bob.id],
    warnings: [{ code: "seats_wait_for_finalization" }],
    invoice: { status: "draft" },
  });

  const event = stripeInvoiceEvent({
    type: "invoice.finalized",
    invoiceId: order.invoice.id,
    customerId: seeded.stripeCustomerId,
    lines: [
      {
        priceId: priceIdIn("eur"),
        productId: course.stripeProductId,
        quantity: 3,
      },
    ],
  });
  // Stripe may deliver the same event twice; nobody gets a second seat.
  for (let delivery = 0; delivery < 2; delivery++) {
    expect((await deliverStripeWebhook(request, event)).status()).toBe(200);
  }

  const seats = await seatsFor(organizationId, course.id);
  expect(seats).toHaveLength(3);
  expect(seats.map((seat) => seat.learnerId).sort()).toEqual(
    [ann.id, bob.id, null].sort(),
  );
  for (const learner of [ann, bob]) {
    const contact = fake.kajabi.findContactByEmail(learner.email);
    expect(contact && fake.kajabi.offersForContact(contact.id)).toEqual([
      offerId,
    ]);
  }
  expect(
    await prisma.seat.count({ where: { learnerId: { in: [ann.id, bob.id] } } }),
  ).toBe(2);
});
