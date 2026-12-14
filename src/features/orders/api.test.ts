import type { Course, Organization } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "@/api";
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

const order = (body: Record<string, unknown>) =>
  app.request("/api/v0/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ courseId: course.id, quantity: 3, ...body }),
  });

const signInInGermany = (data: Partial<Organization> = {}) =>
  signInAsMember({
    stripeCustomerId: fake.stripe.seedCustomer({
      name: "Acme GmbH",
      address: { country: "DE" },
    }),
    ...data,
  });

const invoicesOf = (organization: Organization) =>
  fake.stripe.listInvoices(organization.stripeCustomerId ?? undefined);

describe("POST /orders", () => {
  it("previews an order with the volume discount and the customer's tax, and places nothing", async () => {
    const { organization } = await signInInGermany();

    const res = await order({ quantity: 25, dryRun: true });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      dryRun: true,
      courseId: course.id,
      currency: "eur",
      quantity: 25,
      unitPrice: 129_900,
      discount: { type: "volume", pct: 20, amount: 649_500 },
      subtotal: 2_598_000,
      tax: { type: "exclusive", pct: 19, amount: 493_620 },
      total: 3_091_620,
      invoice: null,
    });
    expect(invoicesOf(organization)).toEqual([]);
  });

  it("previews with a valid promotion code", async () => {
    fake.stripe.seedPromotionCode({ code: "SAVE40", percentOff: 40 });
    await signInInGermany();

    const res = await order({ promoCode: "SAVE40", dryRun: true });

    expect(await res.json()).toMatchObject({
      discount: { type: "promo", pct: 40, amount: 155_880 },
    });
  });

  it("places an order for review as a draft invoice without a payment link", async () => {
    const { organization } = await signInInGermany({
      invoiceFinalizationPolicy: "MANUAL",
    });

    const res = await order({ reference: "PO-2041" });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      dryRun: false,
      total: 463_743,
      invoice: { status: "draft", paymentUrl: null },
    });
    expect(body.invoice.total).toBe(body.total);
    expect(invoicesOf(organization)).toMatchObject([
      {
        id: body.invoice.id,
        currency: "eur",
        status: "draft",
        lines: [{ price: prices.eur, quantity: 3 }],
        custom_fields: [{ name: "Reference", value: "PO-2041" }],
      },
    ]);
    expect(
      await db.event.findMany({ where: { organizationId: organization.id } }),
    ).toMatchObject([{ type: "order_placed" }]);
  });

  it("sends the invoice and returns its payment link when invoices are finalized automatically", async () => {
    const { organization } = await signInInGermany({
      invoiceFinalizationPolicy: "AUTOMATIC",
    });

    const res = await order({});

    const body = await res.json();
    expect(body.invoice).toMatchObject({
      status: "open",
      number: expect.any(String),
      paymentUrl: expect.stringMatching(/^https:\/\//),
    });
    expect(body.invoice.total).toBe(body.total);
    expect(invoicesOf(organization)).toMatchObject([{ status: "open" }]);
  });

  it("refuses an invalid promotion code and places nothing", async () => {
    const { organization } = await signInInGermany();

    const res = await order({ promoCode: "NOPE" });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: "Invalid promotion code" });
    expect(invoicesOf(organization)).toEqual([]);
  });

  it("refuses an unknown course", async () => {
    await signInInGermany();

    const res = await order({ courseId: "5f9f1b3b4f3c4b001f3c4b00" });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: "Course not found" });
  });

  it("refuses a course not sold in the organization's currency", async () => {
    ({ course } = await seedPricedCourse(["eur"]));
    await signInInGermany({ currency: "usd" });

    const res = await order({ dryRun: true });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      message: "This course is not available in USD",
    });
  });

  it.each([0, 101])("refuses %i seats", async (quantity) => {
    await signInInGermany();

    const res = await order({ quantity });

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      fields: { quantity: expect.any(String) },
    });
  });

  it("refuses a caller without credentials and places nothing", async () => {
    await seedOrganization({ stripeCustomerId: fake.stripe.seedCustomer() });

    const res = await order({});

    expect(res.status).toBe(401);
    expect(fake.stripe.listInvoices()).toEqual([]);
  });
});
