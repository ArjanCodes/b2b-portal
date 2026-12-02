import type { Organization } from "@prisma/client";
import { DEFAULT_SERVER_ERROR_MESSAGE } from "next-safe-action";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "@/config";
import { loadInboxCount, resetInboxCountMemo } from "@/features/inbox/load";
import {
  acceptCustomerQuoteAction,
  acceptQuoteAction,
  cancelQuoteAction,
  createCustomerQuoteAction,
  createQuoteAction,
  declineCustomerQuoteAction,
} from "@/features/quotes/actions";
import { ORGANIZATION_NOT_ACTIVE_MESSAGE } from "@/lib/auth/policy";
import { logger } from "@/lib/helpers/logger";
import { STRIPE_ROUTES } from "../../../tests/fakes/routes";
import {
  db,
  fake,
  seedOrganization,
  seedPricedCourse,
  seedUser,
  signInAsMember,
  signInAsSysAdmin,
} from "../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../tests/helpers/next-headers"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

afterEach(() => {
  vi.unstubAllEnvs();
});

const retrieveGate = vi.hoisted(() => {
  let parties = 0;
  let waiting: (() => void)[] = [];

  return {
    holdUntil(count: number) {
      parties = count;
      waiting = [];
    },
    pass: () =>
      new Promise<void>((resolve) => {
        if (parties === 0) return resolve();
        waiting.push(resolve);
        if (waiting.length < parties) return;
        parties = 0;
        for (const release of waiting) release();
      }),
  };
});

const userLookup = vi.hoisted(() => ({ failNext: false }));

vi.mock("@/features/auth/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/auth/db")>();

  return {
    ...actual,
    getUsersByOrganization: async (organizationId: string) => {
      if (userLookup.failNext) {
        userLookup.failNext = false;
        throw new Error("Database unavailable");
      }
      return actual.getUsersByOrganization(organizationId);
    },
  };
});

vi.mock("@/features/quotes/stripe", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/quotes/stripe")>();

  return {
    ...actual,
    retrieveQuote: async (quoteId: string) => {
      const quote = await actual.retrieveQuote(quoteId);
      await retrieveGate.pass();
      return quote;
    },
  };
});

let prices: Awaited<ReturnType<typeof seedPricedCourse>>["prices"];
let productId: string;

const seedCustomerOrganization = (
  data: Parameters<typeof seedOrganization>[0] = {},
) =>
  seedOrganization({
    stripeCustomerId: fake.stripe.seedCustomer({ name: "Acme Corp" }),
    ...data,
  });

const quotesOf = (organization: Organization) =>
  fake.stripe.listQuotes(organization.stripeCustomerId ?? undefined);

const stripeWrites = () =>
  fake.requests().filter((request) => request.method !== "GET");

beforeEach(async () => {
  vi.stubEnv("TEAMS_WEBHOOK_URL", fake.teamsUrl);
  resetInboxCountMemo();
  ({ prices, productId } = await seedPricedCourse());
});

describe("createQuoteAction", () => {
  let organization: Organization;
  let input: {
    organizationId: string;
    stripeProductId: string;
    quantity: number;
    expiresInDays: number;
  };

  beforeEach(async () => {
    await signInAsSysAdmin();
    organization = await seedCustomerOrganization();
    input = {
      organizationId: organization.id,
      stripeProductId: productId,
      quantity: 3,
      expiresInDays: 30,
    };
  });

  const couponPercentOf = (quote: { coupon: string | null }) =>
    quote.coupon ? fake.stripe.getCoupon(quote.coupon)?.percent_off : null;

  it("creates and finalizes a quote with the EUR price for a EUR organization", async () => {
    const result = await createQuoteAction({ ...input, reference: "PO-42" });

    expect(result?.serverError).toBeUndefined();
    expect(quotesOf(organization)).toMatchObject([
      {
        id: result?.data?.quoteId,
        status: "open",
        currency: "eur",
        description: "PO-42",
        metadata: { reference: "PO-42" },
        lines: [{ price: prices.eur, quantity: 3 }],
        coupon: null,
      },
    ]);
  });

  it("quotes the USD price for a USD organization", async () => {
    await db.organization.update({
      where: { id: organization.id },
      data: { currency: "usd" },
    });

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBeUndefined();
    expect(quotesOf(organization)).toMatchObject([
      { currency: "usd", lines: [{ price: prices.usd, quantity: 3 }] },
    ]);
  });

  it("refuses a course without a price in the organization's currency before any Stripe call", async () => {
    await db.organization.update({
      where: { id: organization.id },
      data: { currency: "usd" },
    });
    await db.course.updateMany({
      data: {
        prices: [
          { stripePriceId: prices.eur, amount: 129_900, currency: "eur" },
        ],
      },
    });
    fake.stripe.seedPromotionCode({ code: "SAVE25", percentOff: 25 });
    const before = fake.requests().length;

    const result = await createQuoteAction({ ...input, promoCode: "SAVE25" });

    expect(result?.serverError).toBe("This course has no price in USD");
    expect(fake.requests()).toHaveLength(before);
  });

  it("resolves the promo code server-side into the quote's coupon", async () => {
    fake.stripe.seedPromotionCode({ code: "SAVE25", percentOff: 25 });

    await createQuoteAction({ ...input, promoCode: "SAVE25" });

    expect(couponPercentOf(quotesOf(organization)[0])).toBe(25);
  });

  it.each([
    [25, 15, 25],
    [10, 30, 30],
  ])(
    "keeps the higher of promo %i%% and one-time %i%%",
    async (promo, discountPct, expected) => {
      fake.stripe.seedPromotionCode({ code: "SAVE", percentOff: promo });

      await createQuoteAction({ ...input, promoCode: "SAVE", discountPct });

      expect(couponPercentOf(quotesOf(organization)[0])).toBe(expected);
    },
  );

  it("rejects a one-time discount above 100%", async () => {
    const result = await createQuoteAction({ ...input, discountPct: 101 });

    expect(result?.validationErrors).toBeDefined();
    expect(quotesOf(organization)).toEqual([]);
  });

  it("fails when the organization does not exist", async () => {
    await db.organization.delete({ where: { id: organization.id } });

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBe("Organization not found");
    expect(fake.stripe.listQuotes()).toEqual([]);
  });

  it("fails when the organization has no Stripe customer", async () => {
    await db.organization.update({
      where: { id: organization.id },
      data: { stripeCustomerId: null },
    });

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBe("Stripe customer ID not found");
    expect(fake.stripe.listQuotes()).toEqual([]);
  });

  it("fails when the course is archived", async () => {
    await db.course.updateMany({ data: { archived: true } });

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBe("Course is not available for quotes");
    expect(quotesOf(organization)).toEqual([]);
  });

  it("fails when no course matches the product", async () => {
    const result = await createQuoteAction({
      ...input,
      stripeProductId: "prod_unknown",
    });

    expect(result?.serverError).toBe("Course is not available for quotes");
    expect(quotesOf(organization)).toEqual([]);
  });

  it("cancels the draft and reports the finalize error when finalize fails", async () => {
    fake.failNext(STRIPE_ROUTES.finalizeQuote, 1, 400, "Finalize rejected");

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBe("Finalize rejected");
    expect(quotesOf(organization)).toMatchObject([{ status: "canceled" }]);
  });

  it("reports the finalize error and logs when cancelling the draft also fails", async () => {
    const error = vi.spyOn(logger, "error");
    fake.failNext(STRIPE_ROUTES.finalizeQuote, 1, 400, "Finalize rejected");
    fake.failNext(STRIPE_ROUTES.cancelQuote, 1, 400, "Cancel rejected");

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBe("Finalize rejected");
    expect(quotesOf(organization)).toMatchObject([{ status: "draft" }]);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("Cancel rejected"),
    );
    error.mockRestore();
  });

  it("emails only the organization's admins, with the main address in CC", async () => {
    const admin = await seedUser({
      organizationId: organization.id,
      role: "ADMIN",
    });
    await seedUser({ organizationId: organization.id, role: "USER" });
    await db.invitation.create({
      data: {
        email: "invited-admin@example.com",
        role: "ADMIN",
        organizationId: organization.id,
        code: "invite-code",
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
    const other = await seedCustomerOrganization();
    await seedUser({ organizationId: other.id, role: "ADMIN" });

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBeUndefined();
    expect(fake.scaleway.emails().map(({ to, cc }) => ({ to, cc }))).toEqual([
      { to: [admin.email], cc: [config.email.main] },
    ]);
  });

  it("still returns the quote when the email step throws", async () => {
    await seedUser({ organizationId: organization.id, role: "ADMIN" });
    userLookup.failNext = true;
    const error = vi.spyOn(logger, "error");

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBeUndefined();
    expect(quotesOf(organization)).toMatchObject([
      { id: result?.data?.quoteId, status: "open" },
    ]);
    expect(fake.scaleway.emails()).toEqual([]);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("Database unavailable"),
    );
    error.mockRestore();
  });

  it("refuses a customer admin and creates no quote", async () => {
    await signInAsMember();

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBe("Unauthorized");
    expect(fake.stripe.listQuotes()).toEqual([]);
  });
});

describe("acceptQuoteAction", () => {
  const seedOpenQuote = (organization: Organization) =>
    fake.stripe.seedQuote({
      customerId: organization.stripeCustomerId ?? "",
      status: "open",
      lines: [{ priceId: prices.eur, quantity: 3 }],
    });

  it("accepts the quote and finalizes and sends the generated invoice for an automatic organization", async () => {
    await signInAsSysAdmin();
    const organization = await seedCustomerOrganization({
      invoiceFinalizationPolicy: "AUTOMATIC",
    });
    const quoteId = seedOpenQuote(organization);

    const result = await acceptQuoteAction({
      organizationId: organization.id,
      quoteId,
    });

    expect(result?.serverError).toBeUndefined();
    const quote = fake.stripe.getQuote(quoteId);
    expect(quote?.status).toBe("accepted");
    expect(fake.stripe.getInvoice(quote?.invoice ?? "")).toMatchObject({
      status: "open",
      auto_advance: true,
      lines: [{ price: prices.eur, quantity: 3 }],
    });
    expect(
      fake.stripe.getInvoice(quote?.invoice ?? "")?.sent_at,
    ).not.toBeNull();
  });

  it("gives the generated invoice the description, reference and payment methods of a direct order", async () => {
    await signInAsSysAdmin();
    const organization = await seedCustomerOrganization({
      invoiceFinalizationPolicy: "MANUAL",
    });
    const quoteId = fake.stripe.seedQuote({
      customerId: organization.stripeCustomerId ?? "",
      status: "open",
      lines: [{ priceId: prices.eur, quantity: 3 }],
      metadata: { reference: "PO-1" },
    });

    await acceptQuoteAction({ organizationId: organization.id, quoteId });

    const quote = fake.stripe.getQuote(quoteId);
    expect(fake.stripe.getInvoice(quote?.invoice ?? "")).toMatchObject({
      description: "3 x Test Course",
      custom_fields: [{ name: "Reference", value: "PO-1" }],
      payment_method_types: expect.arrayContaining(["sepa_debit"]),
    });
  });

  it("records quote_accepted with the acting sysadmin", async () => {
    const sysAdmin = await signInAsSysAdmin();
    const organization = await seedCustomerOrganization({ name: "Acme Corp" });
    const quoteId = seedOpenQuote(organization);

    await acceptQuoteAction({ organizationId: organization.id, quoteId });

    const quote = fake.stripe.getQuote(quoteId);
    expect(
      await db.event.findMany({ where: { organizationId: organization.id } }),
    ).toMatchObject([
      {
        type: "quote_accepted",
        actorUserId: sysAdmin.id,
        payload: {
          organizationName: "Acme Corp",
          quoteId,
          quoteNumber: quote?.number,
          currency: "eur",
        },
      },
    ]);
  });

  it("records one quote_accepted when the same quote is accepted twice", async () => {
    const sysAdmin = await signInAsSysAdmin();
    const organization = await seedCustomerOrganization({
      invoiceFinalizationPolicy: "MANUAL",
    });
    const quoteId = seedOpenQuote(organization);

    await acceptQuoteAction({ organizationId: organization.id, quoteId });
    const quote = fake.stripe.getQuote(quoteId);
    if (quote) quote.status = "open";
    await acceptQuoteAction({ organizationId: organization.id, quoteId });

    expect(
      await db.event.findMany({ where: { organizationId: organization.id } }),
    ).toMatchObject([{ type: "quote_accepted", actorUserId: sysAdmin.id }]);
  });

  it("records one quote_accepted when a customer and a sysadmin both accept the same quote", async () => {
    const { organization } = await signInAsMember({
      stripeCustomerId: fake.stripe.seedCustomer({ name: "Acme Corp" }),
      invoiceFinalizationPolicy: "MANUAL",
    });
    const quoteId = seedOpenQuote(organization);

    await acceptCustomerQuoteAction({ quoteId });
    const quote = fake.stripe.getQuote(quoteId);
    if (quote) quote.status = "open";
    await signInAsSysAdmin();
    await acceptQuoteAction({ organizationId: organization.id, quoteId });

    expect(
      await db.event.count({ where: { organizationId: organization.id } }),
    ).toBe(1);
  });

  it("records no quote_accepted when Stripe rejects the accept", async () => {
    await signInAsSysAdmin();
    const organization = await seedCustomerOrganization();
    const quoteId = seedOpenQuote(organization);
    fake.failNext(STRIPE_ROUTES.acceptQuote, 1, 400, "Accept rejected");

    const result = await acceptQuoteAction({
      organizationId: organization.id,
      quoteId,
    });

    expect(result?.serverError).toBeDefined();
    expect(await db.event.count()).toBe(0);
  });

  it("leaves the generated invoice in draft for a manual organization", async () => {
    await signInAsSysAdmin();
    const organization = await seedCustomerOrganization({
      invoiceFinalizationPolicy: "MANUAL",
    });
    const quoteId = seedOpenQuote(organization);

    await acceptQuoteAction({ organizationId: organization.id, quoteId });

    const quote = fake.stripe.getQuote(quoteId);
    expect(fake.stripe.getInvoice(quote?.invoice ?? "")?.status).toBe("draft");
  });

  it("refuses a quote of another customer and leaves it open", async () => {
    await signInAsSysAdmin();
    const organization = await seedCustomerOrganization();
    const other = await seedCustomerOrganization();
    const quoteId = seedOpenQuote(other);

    const result = await acceptQuoteAction({
      organizationId: organization.id,
      quoteId,
    });

    expect(result?.serverError).toBe("Quote not found");
    expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
    expect(fake.stripe.listInvoices()).toEqual([]);
    expect(stripeWrites()).toEqual([]);
  });

  it("fails when the organization does not exist and leaves the quote open", async () => {
    await signInAsSysAdmin();
    const organization = await seedCustomerOrganization();
    const quoteId = seedOpenQuote(organization);
    await db.organization.delete({ where: { id: organization.id } });

    const result = await acceptQuoteAction({
      organizationId: organization.id,
      quoteId,
    });

    expect(result?.serverError).toBe("Organization not found");
    expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
  });

  it("refuses a customer admin of the quoted organization and leaves the quote open", async () => {
    const { organization } = await signInAsMember();
    const quoteId = seedOpenQuote(organization);

    const result = await acceptQuoteAction({
      organizationId: organization.id,
      quoteId,
    });

    expect(result?.serverError).toBe("Unauthorized");
    expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
    expect(fake.stripe.listInvoices()).toEqual([]);
  });
});

describe("cancelQuoteAction", () => {
  it("refuses a quote of another customer and leaves it open", async () => {
    await signInAsSysAdmin();
    const organization = await seedCustomerOrganization();
    const other = await seedCustomerOrganization();
    const quoteId = fake.stripe.seedQuote({
      customerId: other.stripeCustomerId ?? "",
      status: "open",
      lines: [{ priceId: prices.eur, quantity: 3 }],
    });

    const result = await cancelQuoteAction({
      organizationId: organization.id,
      quoteId,
    });

    expect(result?.serverError).toBe("Quote not found");
    expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
    expect(stripeWrites()).toEqual([]);
  });

  it("cancels the quote", async () => {
    await signInAsSysAdmin();
    const organization = await seedCustomerOrganization();
    const quoteId = fake.stripe.seedQuote({
      customerId: organization.stripeCustomerId ?? "",
      status: "open",
      lines: [{ priceId: prices.eur, quantity: 3 }],
    });

    const result = await cancelQuoteAction({
      organizationId: organization.id,
      quoteId,
    });

    expect(result?.serverError).toBeUndefined();
    expect(fake.stripe.getQuote(quoteId)?.status).toBe("canceled");
  });

  it("refuses a customer admin and leaves the quote open", async () => {
    const { organization } = await signInAsMember();
    const quoteId = fake.stripe.seedQuote({
      customerId: organization.stripeCustomerId ?? "",
      status: "open",
    });

    const result = await cancelQuoteAction({
      organizationId: organization.id,
      quoteId,
    });

    expect(result?.serverError).toBe("Unauthorized");
    expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
  });
});

describe.each([
  ["acceptQuoteAction", acceptQuoteAction],
  ["cancelQuoteAction", cancelQuoteAction],
] as const)("%s", (_name, action) => {
  it("refuses an empty quote id before any Stripe call", async () => {
    await signInAsSysAdmin();
    const organization = await seedCustomerOrganization();
    const before = fake.requests().length;

    const result = await action({
      organizationId: organization.id,
      quoteId: "",
    });

    expect(result?.validationErrors).toBeDefined();
    expect(fake.requests()).toHaveLength(before);
  });
});

describe("createCustomerQuoteAction", () => {
  const input = () => ({
    stripeProductId: productId,
    quantity: 10,
    reference: "PO-7",
  });

  it("creates and finalizes a quote for the caller's organization", async () => {
    const { organization } = await signInAsMember();

    const result = await createCustomerQuoteAction(input());

    expect(result?.serverError).toBeUndefined();
    expect(quotesOf(organization)).toMatchObject([
      {
        id: result?.data?.quoteId,
        status: "open",
        currency: "eur",
        metadata: { reference: "PO-7" },
        lines: [{ price: prices.eur, quantity: 10 }],
      },
    ]);
    expect(fake.scaleway.emails()).toEqual([]);
  });

  it("resolves the promo code server-side into the quote's coupon", async () => {
    fake.stripe.seedPromotionCode({ code: "SAVE25", percentOff: 25 });
    const { organization } = await signInAsMember();

    await createCustomerQuoteAction({ ...input(), promoCode: "SAVE25" });

    const [quote] = quotesOf(organization);
    expect(
      quote.coupon ? fake.stripe.getCoupon(quote.coupon)?.percent_off : null,
    ).toBe(25);
  });

  it("records a quote_requested event and posts one Teams card", async () => {
    const { organization } = await signInAsMember();

    const result = await createCustomerQuoteAction(input());
    const quoteId = result?.data?.quoteId;

    expect(
      await db.event.findMany({ where: { organizationId: organization.id } }),
    ).toMatchObject([
      {
        type: "quote_requested",
        payload: {
          type: "quote_requested",
          organizationName: "Acme Corp",
          courseName: "Test Course",
          quantity: 10,
          quoteId,
        },
      },
    ]);
    expect(fake.teams.cards()).toMatchObject([
      {
        texts: expect.arrayContaining(["Quote requested"]),
        actions: [
          {
            title: "View quote",
            url: expect.stringContaining(`/quotes/${quoteId}`),
          },
        ],
      },
    ]);
  });

  it("refreshes the admin Inbox count so the new open quote shows up", async () => {
    await signInAsMember();
    const before = await loadInboxCount();

    await createCustomerQuoteAction(input());

    expect(await loadInboxCount()).toBe(before + 1);
  });

  it("refuses an archived course", async () => {
    await db.course.updateMany({ data: { archived: true } });
    await signInAsMember();

    const result = await createCustomerQuoteAction(input());

    expect(result?.serverError).toBe("Course not found");
    expect(fake.stripe.listQuotes()).toEqual([]);
  });

  it("cancels the draft, hides the Stripe error and sends no Teams message when finalize fails", async () => {
    const { organization } = await signInAsMember();
    fake.failNext(STRIPE_ROUTES.finalizeQuote, 1, 400, "Finalize rejected");

    const result = await createCustomerQuoteAction(input());

    expect(result?.serverError).toBe(DEFAULT_SERVER_ERROR_MESSAGE);
    expect(quotesOf(organization)).toMatchObject([{ status: "canceled" }]);
    expect(fake.scaleway.emails()).toEqual([]);
    expect(fake.teams.cards()).toEqual([]);
  });

  it("fails when the organization has no Stripe customer", async () => {
    await signInAsMember({ stripeCustomerId: null });

    const result = await createCustomerQuoteAction(input());

    expect(result?.serverError).toBe("Stripe customer ID not found");
    expect(fake.stripe.listQuotes()).toEqual([]);
    expect(fake.scaleway.emails()).toEqual([]);
    expect(fake.teams.cards()).toEqual([]);
  });

  it("quotes the USD price for a USD organization", async () => {
    const { organization } = await signInAsMember({ currency: "usd" });

    const result = await createCustomerQuoteAction(input());

    expect(result?.serverError).toBeUndefined();
    expect(quotesOf(organization)).toMatchObject([
      { currency: "usd", lines: [{ price: prices.usd, quantity: 10 }] },
    ]);
  });

  it("refuses a course without a price in the organization's currency", async () => {
    await db.course.updateMany({
      data: {
        prices: [
          { stripePriceId: prices.eur, amount: 129_900, currency: "eur" },
        ],
      },
    });
    await signInAsMember({ currency: "usd" });

    const result = await createCustomerQuoteAction(input());

    expect(result?.serverError).toBe("This course is not available in USD");
    expect(fake.stripe.listQuotes()).toEqual([]);
    expect(fake.scaleway.emails()).toEqual([]);
    expect(fake.teams.cards()).toEqual([]);
  });

  it.each(["PENDING", "DISABLED"] as const)(
    "refuses a %s organization and creates no quote",
    async (status) => {
      await signInAsMember({ status });

      const result = await createCustomerQuoteAction(input());

      expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
      expect(fake.stripe.listQuotes()).toEqual([]);
      expect(fake.teams.cards()).toEqual([]);
    },
  );
});

describe("customer quote decisions", () => {
  const seedQuoteFor = (
    organization: Organization,
    seed: Partial<Parameters<typeof fake.stripe.seedQuote>[0]> = {},
  ) =>
    fake.stripe.seedQuote({
      customerId: organization.stripeCustomerId ?? "",
      status: "open",
      lines: [{ priceId: prices.eur, quantity: 3 }],
      ...seed,
    });

  describe.each([
    ["acceptCustomerQuoteAction", acceptCustomerQuoteAction],
    ["declineCustomerQuoteAction", declineCustomerQuoteAction],
  ] as const)("%s refuses", (_name, action) => {
    it("another organization's quote and leaves it open", async () => {
      await signInAsMember();
      const other = await seedCustomerOrganization();
      const quoteId = seedQuoteFor(other);

      const result = await action({ quoteId });

      expect(result?.serverError).toBe("Quote not found");
      expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
      expect(stripeWrites()).toEqual([]);
      expect(fake.stripe.listInvoices()).toEqual([]);
    });

    it("a quote that does not exist", async () => {
      await signInAsMember();

      const result = await action({ quoteId: "qt_missing" });

      expect(result?.serverError).toBe("Quote not found");
      expect(stripeWrites()).toEqual([]);
    });

    it.each(["draft", "accepted", "canceled"] as const)(
      "a %s quote",
      async (status) => {
        const { organization } = await signInAsMember();
        const quoteId = seedQuoteFor(organization, { status });

        const result = await action({ quoteId });

        expect(result?.serverError).toBe("This quote is no longer open");
        expect(fake.stripe.getQuote(quoteId)?.status).toBe(status);
        expect(stripeWrites()).toEqual([]);
        expect(fake.stripe.listInvoices()).toEqual([]);
      },
    );

    it("an expired quote", async () => {
      const { organization } = await signInAsMember();
      const quoteId = seedQuoteFor(organization, {
        expiresAt: Math.floor(Date.now() / 1000) - 86_400,
      });

      const result = await action({ quoteId });

      expect(result?.serverError).toBe("This quote is no longer open");
      expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
      expect(stripeWrites()).toEqual([]);
      expect(fake.stripe.listInvoices()).toEqual([]);
    });

    it("an organization without a Stripe customer", async () => {
      await signInAsMember({ stripeCustomerId: null });
      const before = fake.requests().length;

      const result = await action({ quoteId: "qt_1" });

      expect(result?.serverError).toBe("Quote not found");
      expect(fake.requests()).toHaveLength(before);
    });
  });

  it("accept goes through the sysadmin accept path", async () => {
    const { organization } = await signInAsMember({
      invoiceFinalizationPolicy: "AUTOMATIC",
    });
    const quoteId = seedQuoteFor(organization, {
      metadata: { reference: "PO-9" },
    });

    const result = await acceptCustomerQuoteAction({ quoteId });

    expect(result?.serverError).toBeUndefined();
    const quote = fake.stripe.getQuote(quoteId);
    expect(quote?.status).toBe("accepted");
    expect(fake.stripe.getInvoice(quote?.invoice ?? "")).toMatchObject({
      status: "open",
      description: "3 x Test Course",
      custom_fields: [{ name: "Reference", value: "PO-9" }],
    });
  });

  it("accept records quote_accepted with no actor", async () => {
    const { organization } = await signInAsMember();
    const quoteId = seedQuoteFor(organization);

    await acceptCustomerQuoteAction({ quoteId });

    expect(
      await db.event.findMany({ where: { organizationId: organization.id } }),
    ).toMatchObject([
      {
        type: "quote_accepted",
        actorUserId: null,
        payload: { quoteId, currency: "eur" },
      },
    ]);
  });

  it("decline records no quote_accepted event", async () => {
    const { organization } = await signInAsMember();
    const quoteId = seedQuoteFor(organization);

    await declineCustomerQuoteAction({ quoteId });

    expect(await db.event.count({ where: { type: "quote_accepted" } })).toBe(0);
  });

  it("decline cancels the quote and creates no invoice", async () => {
    const { organization } = await signInAsMember();
    const quoteId = seedQuoteFor(organization);

    const result = await declineCustomerQuoteAction({ quoteId });

    expect(result?.serverError).toBeUndefined();
    expect(fake.stripe.getQuote(quoteId)?.status).toBe("canceled");
    expect(fake.stripe.listInvoices()).toEqual([]);
  });

  it.each([
    ["accept", acceptCustomerQuoteAction],
    ["decline", declineCustomerQuoteAction],
  ] as const)(
    "%s removes the quote from the admin Inbox count",
    async (_name, action) => {
      const { organization } = await signInAsMember({
        invoiceFinalizationPolicy: "AUTOMATIC",
      });
      const quoteId = seedQuoteFor(organization);
      const before = await loadInboxCount();

      await action({ quoteId });

      expect(await loadInboxCount()).toBe(before - 1);
    },
  );

  it.each([
    [
      "accept and decline",
      acceptCustomerQuoteAction,
      declineCustomerQuoteAction,
    ],
    ["two accepts", acceptCustomerQuoteAction, acceptCustomerQuoteAction],
    ["two declines", declineCustomerQuoteAction, declineCustomerQuoteAction],
  ] as const)(
    "%s at once: one wins and the other is told the quote is no longer open",
    async (_name, first, second) => {
      const { organization } = await signInAsMember({
        invoiceFinalizationPolicy: "AUTOMATIC",
      });
      const quoteId = seedQuoteFor(organization);
      retrieveGate.holdUntil(2);

      const results = await Promise.all([
        first({ quoteId }),
        second({ quoteId }),
      ]);

      expect(
        results.map((result) => result?.serverError ?? "ok").sort(),
      ).toEqual(["This quote is no longer open", "ok"]);
      expect(fake.stripe.listInvoices().length).toBeLessThanOrEqual(1);
    },
  );
});
