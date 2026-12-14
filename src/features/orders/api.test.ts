import type { Course, Organization } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "@/api";
import { fulfillInvoiceSeats } from "@/features/billing/core";
import { retrieveInvoice } from "@/features/billing/stripe";
import { upsertLearner } from "@/features/learners/db";
import {
  db,
  fake,
  kajabiOffersOf,
  seedEmptySeats,
  seedGrantableCourse,
  seedOrganization,
  seedPricedCourse,
  seedUser,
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
      learnerIds: [],
      warnings: [
        {
          code: "seats_wait_for_finalization",
          message:
            "The seats are created once the invoice is finalized after review.",
        },
      ],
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

describe("POST /orders with learners", () => {
  let organization: Organization;

  const seedLearner = (name: string, organizationId = organization.id) =>
    upsertLearner({
      name,
      email: `${name.toLowerCase()}@example.com`,
      organizationId,
    });

  const signIn = async (data: Partial<Organization> = {}) => {
    ({ organization } = await signInInGermany(data));
  };

  it("assigns the learners once the invoice's seats are created", async () => {
    const grantable = await seedGrantableCourse();
    course = grantable.course;
    await signIn({ invoiceFinalizationPolicy: "AUTOMATIC" });
    await seedUser({ organizationId: organization.id, role: "ADMIN" });
    const [ann, bob] = [await seedLearner("Ann"), await seedLearner("Bob")];

    const res = await order({ learnerIds: [ann.id, bob.id] });

    const body = await res.json();
    expect(body).toMatchObject({
      learnerIds: [ann.id, bob.id],
      warnings: [],
      invoice: { status: "open" },
    });

    await fulfillInvoiceSeats(
      await retrieveInvoice(body.invoice.id),
      organization,
    );

    expect(
      (
        await db.seat.findMany({
          where: { stripeInvoiceId: body.invoice.id },
          orderBy: { id: "asc" },
        })
      ).map((seat) => seat.learnerId),
    ).toEqual([ann.id, bob.id, null]);
    expect(kajabiOffersOf(bob.email)).toEqual([grantable.offerId]);
  });

  it.each([
    [
      "for review",
      { invoiceFinalizationPolicy: "MANUAL" },
      "seats_wait_for_finalization",
      "The seats are created, and the learners assigned, once the invoice is finalized after review.",
    ],
    [
      "for payment",
      {
        invoiceFinalizationPolicy: "AUTOMATIC",
        seatAccessPolicy: "PAYMENT_RECEIVED",
      },
      "seats_wait_for_payment",
      "The seats are created, and the learners assigned, once the invoice is paid.",
    ],
  ] as const)(
    "warns that the assignments wait %s, in a dry run too",
    async (_, policies, code, message) => {
      await signIn(policies);
      const ann = await seedLearner("Ann");

      for (const dryRun of [true, false]) {
        const res = await order({ learnerIds: [ann.id], dryRun });

        expect(await res.json()).toMatchObject({
          learnerIds: [ann.id],
          warnings: [{ code, message }],
        });
      }
    },
  );

  it.each([
    [
      "more learners than seats",
      async () => [
        (await seedLearner("Ann")).id,
        (await seedLearner("Bob")).id,
        (await seedLearner("Cid")).id,
        (await seedLearner("Dee")).id,
      ],
      "4 learners given for 3 seats",
    ],
    [
      "an unknown learner",
      async () => ["5f9f1b3b4f3c4b001f3c4b01"],
      "Unknown learners: 5f9f1b3b4f3c4b001f3c4b01",
    ],
    [
      "another organization's learner",
      async () => {
        const other = await seedOrganization();
        const learner = await seedLearner("Eve", other.id);
        return [learner.id];
      },
      "Unknown learners:",
    ],
    [
      "a learner who already holds a seat for the course",
      async () => {
        const ann = await seedLearner("Ann");
        const [seat] = await seedEmptySeats(organization.id, course.id, 1);
        await db.seat.update({
          where: { id: seat.id },
          data: { learnerId: ann.id, assignedAt: new Date() },
        });
        return [ann.id];
      },
      "Learners already holding a seat for this course:",
    ],
  ])("refuses %s and places nothing", async (_, learnerIds, message) => {
    await signIn();

    const res = await order({ learnerIds: await learnerIds() });

    expect(res.status).toBe(400);
    expect((await res.json()).message).toContain(message);
    expect(invoicesOf(organization)).toEqual([]);
  });

  it("refuses a learner given twice", async () => {
    await signIn();
    const ann = await seedLearner("Ann");

    const res = await order({ learnerIds: [ann.id, ann.id] });

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      fields: { learnerIds: "A learner can be given only once" },
    });
  });
});

describe("GET /orders", () => {
  const listInvoices = (query = "") => app.request(`/api/v0/orders${query}`);

  const seedInvoiceAt = (customerId: string, created: number) => {
    const id = fake.stripe.seedInvoice(
      customerId,
      [{ priceId: prices.eur, quantity: 1 }],
      { status: "open" },
    );
    const invoice = fake.stripe.getInvoice(id);
    if (invoice) invoice.created = created;
    return id;
  };

  it("lists the organization's newest invoices first, up to the limit", async () => {
    const { organization } = await signInInGermany();
    const customerId = organization.stripeCustomerId ?? "";
    const oldest = seedInvoiceAt(customerId, 1_700_000_000);
    const newest = seedInvoiceAt(customerId, 1_700_000_200);
    const middle = seedInvoiceAt(customerId, 1_700_000_100);
    seedInvoiceAt(fake.stripe.seedCustomer(), 1_700_000_300);

    const all = await listInvoices();
    const limited = await listInvoices("?limit=2");

    expect(all.status).toBe(200);
    expect((await all.json()).map((i: { id: string }) => i.id)).toEqual([
      newest,
      middle,
      oldest,
    ]);
    const body = await limited.json();
    expect(body.map((i: { id: string }) => i.id)).toEqual([newest, middle]);
    expect(body[0]).toMatchObject({
      status: "open",
      currency: "eur",
      createdAt: "2023-11-14T22:16:40.000Z",
      paymentUrl: expect.stringMatching(/^https:\/\//),
    });
  });

  it("lists nothing for an organization without a Stripe customer", async () => {
    await signInAsMember({ stripeCustomerId: null });

    const res = await listInvoices();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });

  it.each(["0", "101", "many"])("refuses a limit of %s", async (limit) => {
    await signInInGermany();

    const res = await listInvoices(`?limit=${limit}`);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      fields: { limit: expect.any(String) },
    });
  });

  it("refuses a caller without credentials", async () => {
    const res = await listInvoices();

    expect(res.status).toBe(401);
  });
});

describe("GET /orders/{id}", () => {
  const getInvoice = (id: string) => app.request(`/api/v0/orders/${id}`);

  it("shows a placed order's status, lines, totals, payment link and seats", async () => {
    const grantable = await seedGrantableCourse();
    course = grantable.course;
    const { organization } = await signInInGermany({
      invoiceFinalizationPolicy: "AUTOMATIC",
    });
    await seedUser({ organizationId: organization.id, role: "ADMIN" });
    const ann = await upsertLearner({
      name: "Ann",
      email: "ann@example.com",
      organizationId: organization.id,
    });
    const placed = await (
      await order({ quantity: 2, reference: "PO-2041", learnerIds: [ann.id] })
    ).json();
    await fulfillInvoiceSeats(
      await retrieveInvoice(placed.invoice.id),
      organization,
    );

    const res = await getInvoice(placed.invoice.id);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      id: placed.invoice.id,
      number: placed.invoice.number,
      status: "open",
      currency: "eur",
      reference: "PO-2041",
      subtotal: placed.unitPrice * 2,
      discount: placed.discount.amount,
      tax: placed.tax.amount,
      total: placed.total,
      amountDue: placed.total,
      amountPaid: 0,
      paymentUrl: placed.invoice.paymentUrl,
      pdfUrl: expect.stringMatching(/^https:\/\//),
      lines: [
        {
          courseId: course.id,
          quantity: 2,
          amount: placed.unitPrice * 2,
        },
      ],
    });
    expect(body.seats).toEqual([
      expect.objectContaining({ courseId: course.id, learnerId: ann.id }),
      expect.objectContaining({ courseId: course.id, learnerId: null }),
    ]);
  });

  it("shows a draft without a number, payment link or seats", async () => {
    await signInInGermany({ invoiceFinalizationPolicy: "MANUAL" });
    const placed = await (await order({})).json();

    const res = await getInvoice(placed.invoice.id);

    expect(await res.json()).toMatchObject({
      status: "draft",
      number: null,
      paymentUrl: null,
      pdfUrl: null,
      seats: [],
    });
  });

  it("does not find another organization's invoice", async () => {
    const other = fake.stripe.seedInvoice(
      fake.stripe.seedCustomer(),
      [{ priceId: prices.eur, quantity: 1 }],
      { status: "open" },
    );
    await signInInGermany();

    const res = await getInvoice(other);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ message: "Invoice not found" });
  });

  it("does not find an unknown invoice", async () => {
    await signInInGermany();

    const res = await getInvoice("in_unknown");

    expect(res.status).toBe(404);
  });

  it("refuses an id that is not an invoice id", async () => {
    await signInInGermany();

    const res = await getInvoice("cus_123");

    expect(res.status).toBe(400);
  });
});
