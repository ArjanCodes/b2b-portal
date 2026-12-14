import type { Course, Organization } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "@/api";
import { hashApiKey } from "../../../tests/helpers/api-key";
import {
  db,
  fake,
  seedOrganization,
  seedPricedCourse,
  signInAsMember,
} from "../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../tests/helpers/next-headers"));

let course: Course;
let prices: Awaited<ReturnType<typeof seedPricedCourse>>["prices"];

beforeEach(async () => {
  ({ course, prices } = await seedPricedCourse());
});

const DAY = 86_400;
const now = () => Math.floor(Date.now() / 1000);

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

const seedOtherCustomersQuote = () =>
  fake.stripe.seedQuote({
    customerId: fake.stripe.seedCustomer(),
    status: "open",
    lines: [{ priceId: prices.eur, quantity: 1 }],
  });

const listQuotes = (headers: Record<string, string> = {}) =>
  app.request("/api/v0/quotes", { headers });
const getQuote = (id: string) => app.request(`/api/v0/quotes/${id}`);
const acceptQuote = (id: string) =>
  app.request(`/api/v0/quotes/${id}/accept`, { method: "POST" });

describe("GET /quotes", () => {
  it("lists the organization's quotes with their status and expiry, and no other's", async () => {
    const { organization } = await signInAsMember();
    const open = seedQuoteFor(organization, {
      metadata: { reference: "PO-2041" },
      expiresAt: 1_900_000_000,
    });
    const expired = seedQuoteFor(organization, { expiresAt: now() - DAY });
    const accepted = seedQuoteFor(organization, { status: "accepted" });
    seedOtherCustomersQuote();

    const res = await listQuotes();

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(
      Object.fromEntries(
        body.map((q: { id: string; status: string }) => [q.id, q.status]),
      ),
    ).toEqual({ [open]: "open", [expired]: "expired", [accepted]: "accepted" });
    expect(body.find((q: { id: string }) => q.id === open)).toEqual({
      id: open,
      number: expect.any(String),
      status: "open",
      currency: "eur",
      total: 3 * 129_900,
      reference: "PO-2041",
      createdAt: expect.any(String),
      expiresAt: "2030-03-17T17:46:40.000Z",
      invoiceId: null,
    });
  });

  it("lists the quotes of the organization the API key belongs to", async () => {
    const apiKey = "secret_key_for_acme";
    const organization = await seedOrganization({
      stripeCustomerId: fake.stripe.seedCustomer(),
      apiKey: await hashApiKey(apiKey),
    });
    const quoteId = seedQuoteFor(organization);
    seedOtherCustomersQuote();

    const res = await listQuotes({
      "X-APP-ID": organization.appId,
      "X-API-KEY": apiKey,
    });

    expect(res.status).toBe(200);
    expect((await res.json()).map((q: { id: string }) => q.id)).toEqual([
      quoteId,
    ]);
  });

  it("lists nothing for an organization without a Stripe customer", async () => {
    await signInAsMember({ stripeCustomerId: null });

    const res = await listQuotes();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });

  it("refuses a caller without credentials", async () => {
    const res = await listQuotes();

    expect(res.status).toBe(401);
  });
});

describe("GET /quotes/{id}", () => {
  it("shows a quote's lines with their course, and its totals", async () => {
    const { organization } = await signInAsMember();
    const quoteId = seedQuoteFor(organization);

    const res = await getQuote(quoteId);

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      id: quoteId,
      status: "open",
      currency: "eur",
      subtotal: 3 * 129_900,
      discount: 0,
      tax: 0,
      total: 3 * 129_900,
      lines: [
        {
          courseId: course.id,
          description: course.name,
          quantity: 3,
          amount: 3 * 129_900,
        },
      ],
    });
  });

  it("does not find another organization's quote", async () => {
    await signInAsMember();

    const res = await getQuote(seedOtherCustomersQuote());

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ message: "Quote not found" });
  });

  it("does not find an unknown quote", async () => {
    await signInAsMember();

    const res = await getQuote("qt_unknown");

    expect(res.status).toBe(404);
  });

  it("refuses an id that is not a quote id", async () => {
    await signInAsMember();

    const res = await getQuote("in_123");

    expect(res.status).toBe(400);
  });
});

describe("POST /quotes/{id}/accept", () => {
  it("accepts an open quote and returns its sent invoice", async () => {
    const { organization } = await signInAsMember({
      invoiceFinalizationPolicy: "AUTOMATIC",
    });
    const quoteId = seedQuoteFor(organization, {
      metadata: { reference: "PO-9" },
    });

    const res = await acceptQuote(quoteId);

    expect(res.status).toBe(200);
    const invoice = await res.json();
    expect(invoice).toMatchObject({
      status: "open",
      number: expect.any(String),
      currency: "eur",
      total: 3 * 129_900,
      reference: "PO-9",
      paymentUrl: expect.stringMatching(/^https:\/\//),
    });
    expect(fake.stripe.getQuote(quoteId)).toMatchObject({
      status: "accepted",
      invoice: invoice.id,
    });
    expect(
      await db.event.findMany({ where: { organizationId: organization.id } }),
    ).toMatchObject([{ type: "quote_accepted", payload: { quoteId } }]);

    const quote = await (await getQuote(quoteId)).json();
    expect(quote).toMatchObject({ status: "accepted", invoiceId: invoice.id });
  });

  it("leaves the invoice a draft for review when invoices are finalized by hand", async () => {
    const { organization } = await signInAsMember({
      invoiceFinalizationPolicy: "MANUAL",
    });

    const res = await acceptQuote(seedQuoteFor(organization));

    expect(await res.json()).toMatchObject({
      status: "draft",
      number: null,
      paymentUrl: null,
    });
  });

  it.each([
    ["an expired", { expiresAt: now() - DAY }],
    ["an accepted", { status: "accepted" }],
    ["a canceled", { status: "canceled" }],
  ] as const)("refuses %s quote and creates no invoice", async (_, seed) => {
    const { organization } = await signInAsMember();
    const quoteId = seedQuoteFor(organization, seed);

    const res = await acceptQuote(quoteId);

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      message: "This quote is no longer open",
    });
    expect(fake.stripe.listInvoices()).toEqual([]);
  });

  it("does not find another organization's quote, and leaves it open", async () => {
    await signInAsMember();
    const quoteId = seedOtherCustomersQuote();

    const res = await acceptQuote(quoteId);

    expect(res.status).toBe(404);
    expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
    expect(fake.stripe.listInvoices()).toEqual([]);
  });

  it("refuses a caller without credentials and accepts nothing", async () => {
    const organization = await seedOrganization({
      stripeCustomerId: fake.stripe.seedCustomer(),
    });
    const quoteId = seedQuoteFor(organization);

    const res = await acceptQuote(quoteId);

    expect(res.status).toBe(401);
    expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
  });
});
