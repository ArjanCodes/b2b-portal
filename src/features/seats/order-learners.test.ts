import type { Course, Learner, Organization } from "@prisma/client";
import type Stripe from "stripe";
import { beforeEach, describe, expect, it } from "vitest";
import { fulfillInvoiceSeats } from "@/features/billing/core";
import { retrieveInvoice } from "@/features/billing/stripe";
import { upsertLearner } from "@/features/learners/db";
import { recordOrderLearners } from "@/features/seats/order-learners";
import { KAJABI_ROUTES } from "../../../tests/fakes/routes";
import {
  db,
  fake,
  kajabiOffersOf,
  seedGrantableCourse,
  seedOrganization,
  seedUser,
} from "../../../tests/helpers/unit";

let organization: Organization;
let course: Course;
let offerId: string;
let invoice: Stripe.Invoice;
let ann: Learner;
let bob: Learner;

const seedLearner = (name: string) =>
  upsertLearner({
    name,
    email: `${name.toLowerCase()}@example.com`,
    organizationId: organization.id,
  });

const seatsOfInvoice = () =>
  db.seat.findMany({
    where: { stripeInvoiceId: invoice.id },
    orderBy: { id: "asc" },
  });

const holders = async () =>
  (await seatsOfInvoice()).map((seat) => seat.learnerId);

beforeEach(async () => {
  organization = await seedOrganization({
    stripeCustomerId: fake.stripe.seedCustomer({ name: "Acme Corp" }),
  });
  await seedUser({ organizationId: organization.id, role: "ADMIN" });
  let prices: Record<string, string>;
  ({ course, prices, offerId } = await seedGrantableCourse());
  invoice = await retrieveInvoice(
    fake.stripe.seedInvoice(
      organization.stripeCustomerId ?? "",
      [{ priceId: prices.eur, quantity: 3 }],
      { status: "paid" },
    ),
  );
  ann = await seedLearner("Ann");
  bob = await seedLearner("Bob");
  await recordOrderLearners({
    organizationId: organization.id,
    stripeInvoiceId: invoice.id,
    courseId: course.id,
    learnerIds: [ann.id, bob.id],
  });
});

describe("fulfilling an invoice whose order named learners", () => {
  it("assigns them the new seats and grants them the course", async () => {
    await fulfillInvoiceSeats(invoice, organization);

    expect(await holders()).toEqual([ann.id, bob.id, null]);
    expect(kajabiOffersOf(ann.email)).toEqual([offerId]);
    expect(kajabiOffersOf(bob.email)).toEqual([offerId]);
  });

  it("assigns nobody twice when the invoice is fulfilled again", async () => {
    await fulfillInvoiceSeats(invoice, organization);
    await fulfillInvoiceSeats(invoice, organization);

    expect(await holders()).toEqual([ann.id, bob.id, null]);
    expect(await db.seat.count({ where: { learnerId: ann.id } })).toBe(1);
  });

  it("fails the delivery when a grant fails, and grants it on the redelivery", async () => {
    fake.failNth(KAJABI_ROUTES.grantOffer, 2);

    await expect(fulfillInvoiceSeats(invoice, organization)).rejects.toThrow(
      "Could not grant",
    );
    expect(await holders()).toEqual([ann.id, bob.id, null]);
    expect(kajabiOffersOf(bob.email)).toEqual([]);

    await fulfillInvoiceSeats(invoice, organization);

    expect(await holders()).toEqual([ann.id, bob.id, null]);
    expect(kajabiOffersOf(bob.email)).toEqual([offerId]);
  });

  it("gives a learner no other seat when theirs went to someone else", async () => {
    await fulfillInvoiceSeats(invoice, organization);
    const [first] = await seatsOfInvoice();
    const carl = await seedLearner("Carl");
    await db.seat.update({
      where: { id: first.id },
      data: { learnerId: carl.id },
    });

    await fulfillInvoiceSeats(invoice, organization);

    expect(await holders()).toEqual([carl.id, bob.id, null]);
  });

  it("leaves out a learner deleted since the order", async () => {
    await db.learner.delete({ where: { id: ann.id } });

    await fulfillInvoiceSeats(invoice, organization);

    expect(await holders()).toEqual([null, bob.id, null]);
  });
});
