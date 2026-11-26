import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as kajabi from "@/lib/integrations/kajabi";
import { sendMail } from "@/lib/integrations/scaleway";
import { sendTeamsCard } from "@/lib/integrations/teams";
import { FakeServices } from "./fake-services";
import { TEAMS_ROUTES } from "./routes";

/**
 * Proves the three env overrides are all it takes to redirect the real
 * integration clients at the fake.
 *
 * Kajabi resolves its base URL per call and Scaleway resolves its on first use,
 * so a plain static import is enough for both. The Stripe SDK fixes its origin
 * when the module builds its instance, so that one alone is imported
 * dynamically, after the server is listening and the variable is set.
 */

let fake: FakeServices;
let stripe: typeof import("@/lib/integrations/stripe").default;

beforeAll(async () => {
  fake = await new FakeServices().start();

  process.env.STRIPE_SECRET_KEY = "sk_test_fake";
  process.env.STRIPE_API_BASE_URL = fake.stripeUrl;
  process.env.KAJABI_API_BASE_URL = fake.kajabiUrl;
  process.env.KAJABI_CLIENT_ID = "fake-client-id";
  process.env.KAJABI_CLIENT_SECRET = "fake-client-secret";
  process.env.KAJABI_SITE_ID = "site_1";
  process.env.SCALEWAY_API_BASE_URL = fake.scalewayUrl;
  process.env.SCALEWAY_ACCESS_KEY = "SCWXXXXXXXXXXXXXXXXX";
  process.env.SCALEWAY_SECRET_KEY = "00000000-0000-4000-8000-000000000000";
  process.env.SCALEWAY_PROJECT_ID = "00000000-0000-4000-8000-000000000001";
  process.env.SCALEWAY_ORGANIZATION_ID = "00000000-0000-4000-8000-000000000002";
  process.env.TEAMS_WEBHOOK_URL = fake.teamsUrl;

  stripe = (await import("@/lib/integrations/stripe")).default;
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

    await kajabi.revokeOffer(contactId, offerId);
    expect(fake.kajabi.offersForContact(contactId)).toEqual([]);
  });

  it("rejects when an injected fault hits the revoke", async () => {
    const offerId = fake.kajabi.seedOffer();
    const contactId = fake.kajabi.seedContact({ email: "learner@acme.test" });
    await kajabi.grantOffer(contactId, offerId);
    fake.failNext(
      "DELETE /kajabi/v1/contacts/:id/relationships/offers",
      1,
      500,
    );

    await expect(kajabi.revokeOffer(contactId, offerId)).rejects.toThrow(
      /Failed to revoke offer/,
    );
    expect(fake.kajabi.offersForContact(contactId)).toEqual([offerId]);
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

describe("scaleway client", () => {
  it("records a mail on the fake when SCALEWAY_API_BASE_URL is set", async () => {
    await sendMail({
      to: "learner@acme.test",
      subject: "Your enrolment",
      html: "<p>Welcome aboard</p>",
      cc: ["ops@acme.test"],
    });

    const email = fake.scaleway.lastEmail();

    expect(fake.scaleway.emailCount).toBe(1);
    expect(email?.to).toEqual(["learner@acme.test"]);
    expect(email?.cc).toEqual(["ops@acme.test"]);
    expect(email?.subject).toBe("Your enrolment");
  });
});

describe("teams client", () => {
  it("records an Adaptive Card on the fake when TEAMS_WEBHOOK_URL is set", async () => {
    await sendTeamsCard({
      color: "accent",
      title: "Quote requested",
      summary: "Acme BV requested a quote for 10 seats of Pro Course.",
      facts: [
        { title: "Organization", value: "Acme BV" },
        { title: "Course", value: "Pro Course" },
        { title: "Seats", value: "10" },
      ],
      buttons: [
        {
          label: "View quote",
          url: "https://dashboard.stripe.com/acct_test/quotes/qt_1",
        },
      ],
    });

    const card = fake.teams.lastCard();

    expect(fake.teams.cardCount).toBe(1);
    expect(card).toMatchObject({
      version: "1.5",
      style: "accent",
      texts: [
        "ⓘ",
        "Quote requested",
        "Acme BV requested a quote for 10 seats of Pro Course.",
      ],
      facts: [
        { title: "Organization", value: "Acme BV" },
        { title: "Course", value: "Pro Course" },
        { title: "Seats", value: "10" },
      ],
      actions: [
        {
          title: "View quote",
          url: "https://dashboard.stripe.com/acct_test/quotes/qt_1",
          style: null,
        },
      ],
    });
  });

  it("swallows an injected fault on the Teams webhook route", async () => {
    fake.failNext(TEAMS_ROUTES.webhook, 1, 503);

    await expect(
      sendTeamsCard({
        color: "good",
        title: "New order",
        summary: "Should swallow 503",
      }),
    ).resolves.toBeUndefined();

    expect(fake.teams.cards()).toEqual([]);
    expect(fake.lastRequest(TEAMS_ROUTES.webhook)).toMatchObject({
      status: 503,
      injectedFailure: true,
    });
  });
});
