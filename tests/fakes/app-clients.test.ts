import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { FakeServices } from "./fake-services";

/**
 * Proves the two env overrides are all it takes to redirect the real
 * integration clients at the fake. Both clients are imported dynamically after
 * the server is listening, because the Stripe client reads its base URL when
 * the module is first evaluated.
 */

let fake: FakeServices;
let stripe: typeof import("@/lib/integrations/stripe").default;
let kajabi: typeof import("@/lib/integrations/kajabi");

beforeAll(async () => {
  fake = await new FakeServices().start();

  process.env.STRIPE_SECRET_KEY = "sk_test_fake";
  process.env.STRIPE_API_BASE_URL = fake.stripeUrl;
  process.env.KAJABI_API_BASE_URL = fake.kajabiUrl;
  process.env.KAJABI_CLIENT_ID = "fake-client-id";
  process.env.KAJABI_CLIENT_SECRET = "fake-client-secret";
  process.env.KAJABI_SITE_ID = "site_1";

  stripe = (await import("@/lib/integrations/stripe")).default;
  kajabi = await import("@/lib/integrations/kajabi");
});

afterAll(async () => {
  await fake.stop();
});

beforeEach(() => {
  fake.reset();
});

describe("stripe client", () => {
  it("talks to the fake when STRIPE_API_BASE_URL is set", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });

    expect(fake.stripe.getCustomer(customer.id)?.name).toBe("Acme BV");
    expect(fake.requestCount("POST /v1/customers")).toBe(1);
  });
});

describe("kajabi client", () => {
  it("resolves an offer with its products", async () => {
    const productId = fake.kajabi.seedProduct({ title: "Module 1" });
    const offerId = fake.kajabi.seedOffer({
      title: "Design Mastery",
      priceInCents: 49900,
      productIds: [productId],
    });

    const offer = await kajabi.getOffer(offerId);

    expect(offer.title).toBe("Design Mastery");
    expect(offer.priceInCents).toBe(49900);
    expect(offer.products.map((product) => product.title)).toEqual([
      "Module 1",
    ]);
  });

  it("finds an existing contact instead of creating a duplicate", async () => {
    fake.kajabi.seedContact({ email: "learner@acme.test", name: "Learner" });

    const contactId = await kajabi.findOrCreateContact(
      "Learner",
      "learner@acme.test",
    );

    expect(fake.kajabi.getContact(contactId)?.email).toBe("learner@acme.test");
    expect(fake.requestCount("POST /kajabi/v1/contacts")).toBe(0);
  });

  it("creates a contact and grants it an offer", async () => {
    const offerId = fake.kajabi.seedOffer({ title: "Design Mastery" });

    const contactId = await kajabi.findOrCreateContact(
      "New Learner",
      "new@acme.test",
    );
    const granted = await kajabi.grantOffer(contactId, offerId);

    expect(granted).toEqual({ success: true });
    expect(fake.kajabi.offersForContact(contactId)).toEqual([offerId]);
    expect(
      fake.requestCount("POST /kajabi/v1/contacts/:id/relationships/offers"),
    ).toBe(1);

    const revoked = await kajabi.revokeOffer(contactId, offerId);
    expect(revoked).toEqual({ success: true });
    expect(fake.kajabi.offersForContact(contactId)).toEqual([]);
  });

  it("reports failure when an injected fault hits the grant", async () => {
    const offerId = fake.kajabi.seedOffer();
    const contactId = fake.kajabi.seedContact({ email: "learner@acme.test" });
    fake.failNext("POST /kajabi/v1/contacts/:id/relationships/offers", 1, 500);

    expect(await kajabi.grantOffer(contactId, offerId)).toEqual({
      success: false,
    });
    // The fault is spent, so the retry succeeds without any test intervention.
    expect(await kajabi.grantOffer(contactId, offerId)).toEqual({
      success: true,
    });
  });

  it("lists courses across the JSON:API pagination loop", async () => {
    const offerId = fake.kajabi.seedOffer({ title: "Design Mastery" });
    fake.kajabi.seedCourse({ title: "Software Design", offerIds: [offerId] });

    const courses = await kajabi.listCourses();

    expect(courses).toHaveLength(1);
    expect(courses[0].title).toBe("Software Design");
    expect(courses[0].offerIds).toEqual([offerId]);
  });
});
