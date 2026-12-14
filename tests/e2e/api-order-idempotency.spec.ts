import {
  disconnectTestDb,
  mintStripeCustomerId,
  seedOrganization,
  seedStripeCourse,
  TEST_STRIPE_ADDRESS,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test("a retried API order with the same idempotency key places one invoice", async ({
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
  const { course } = await seedStripeCourse(fake, {
    prices: [{ amount: 25_000, currency: "eur" }],
  });
  const placeOrder = () =>
    request.post("/api/v0/orders", {
      headers: { ...seeded.apiHeaders, "Idempotency-Key": "po-2041-attempt" },
      data: { courseId: course.id, quantity: 2, reference: "PO-2041" },
    });

  // Two at once, as after a timeout, then one more once both have answered.
  const concurrent = await Promise.all([placeOrder(), placeOrder()]);
  const retry = await placeOrder();

  expect(retry.status()).toBe(200);
  const { invoice } = await retry.json();
  for (const res of concurrent) {
    if (res.status() === 200) {
      expect((await res.json()).invoice.id).toBe(invoice.id);
    } else {
      expect(res.status()).toBe(409);
    }
  }
  expect(
    fake.stripe.listInvoices(seeded.stripeCustomerId).map(({ id }) => id),
  ).toEqual([invoice.id]);
});
