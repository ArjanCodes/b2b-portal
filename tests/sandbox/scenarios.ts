import type { EventType, Prisma } from "@prisma/client";
import type { FakeServices } from "../fakes/fake-services";
import { type SeedPrice, seedStripeCourse } from "../helpers/courses";
import { prisma } from "../helpers/db";
import { seedLearner } from "../helpers/learners";
import {
  type SeededOrganization,
  type SeededSession,
  seedOrganization,
  seedOrganizationCustomer,
  seedPendingOrganization,
} from "../helpers/organizations";
import { assignSeat } from "../helpers/seats";
import { seedSysAdmin } from "../helpers/sysadmin";
import { seedUser } from "../helpers/users";

export type Persona = {
  email: string;
  password: string;
  cookie: { name: string; value: string };
  landing: string;
};

type Seeded = {
  personas: Record<string, Persona>;
  seeded: Record<string, string>;
};

type Scenario = (fake: FakeServices) => Promise<Seeded>;

const persona = (
  email: string,
  password: string,
  { sessionCookie }: SeededSession,
  landing: string,
): Persona => ({
  email,
  password,
  cookie: { name: sessionCookie.name, value: sessionCookie.value },
  landing,
});

const withCustomer = (
  fake: FakeServices,
  seeded: SeededOrganization,
): SeededOrganization => {
  seedOrganizationCustomer(fake, seeded);
  return seeded;
};

const COURSE_COVER = "/bg-auth.jpg";

type SandboxCourse = {
  name: string;
  slug: string;
  seats: number;
  prices: [SeedPrice, ...SeedPrice[]];
};

const seedSandboxCourse = (
  fake: FakeServices,
  organizationId: string,
  course: SandboxCourse,
) =>
  seedStripeCourse(fake, {
    organizationId,
    ...course,
    imageUrl: COURSE_COVER,
    metadata: { offer_id: fake.kajabi.seedOffer() },
  });

type BaseCoursePrices = {
  designer: [SeedPrice, ...SeedPrice[]];
  architecture: [SeedPrice, ...SeedPrice[]];
};

const DESIGNER_EUR_PRICE: SeedPrice = { amount: 129_900, currency: "eur" };
const ARCHITECTURE_EUR_PRICE: SeedPrice = { amount: 99_900, currency: "eur" };

const EUR_PRICES: BaseCoursePrices = {
  designer: [DESIGNER_EUR_PRICE],
  architecture: [ARCHITECTURE_EUR_PRICE],
};

const seedBase = async (
  fake: FakeServices,
  prices: BaseCoursePrices,
): Promise<Seeded> => {
  const sysadmin = withCustomer(
    fake,
    await seedSysAdmin({
      name: "Sandbox Admin",
      adminEmail: "sysadmin@sandbox.test",
      adminName: "Sam Sysadmin",
    }),
  );

  const owner = withCustomer(
    fake,
    await seedOrganization({
      name: "Acme Learning",
      adminEmail: "owner@acme.test",
      adminName: "Olivia Owner",
    }),
  );
  const organizationId = owner.organization.id;

  const member = await seedUser({
    organizationId,
    email: "member@acme.test",
    name: "Mark Member",
  });

  const designer = await seedSandboxCourse(fake, organizationId, {
    seats: 5,
    name: "The Software Designer Mindset",
    slug: "tsdm",
    prices: prices.designer,
  });
  const architecture = await seedSandboxCourse(fake, organizationId, {
    seats: 3,
    name: "The Software Architect Mindset",
    slug: "tsam",
    prices: prices.architecture,
  });

  const learners = await Promise.all([
    seedLearner({
      organizationId,
      name: "Lara Lovelace",
      email: "lara@acme.test",
    }),
    seedLearner({ organizationId, name: "Leo Turing", email: "leo@acme.test" }),
  ]);
  await Promise.all(
    learners.map((learner, index) =>
      assignSeat(designer.seats[index].id, learner.id),
    ),
  );

  const currency = owner.organization.currency;
  const designerLine = { priceId: designer.priceIdIn(currency), quantity: 5 };
  const architectureLine = {
    priceId: architecture.priceIdIn(currency),
    quantity: 3,
  };
  const paidInvoiceId = fake.stripe.seedInvoice(
    owner.stripeCustomerId,
    [designerLine],
    { status: "paid" },
  );
  fake.stripe.seedInvoice(owner.stripeCustomerId, [architectureLine]);
  const quoteId = fake.stripe.seedQuote({
    customerId: owner.stripeCustomerId,
    lines: [{ ...architectureLine, quantity: 10 }],
    status: "open",
  });
  const invoiceNumber = fake.stripe.getInvoice(paidInvoiceId)?.number ?? null;
  const designerPrice = designer.course.prices.find(
    (price) => price.currency === currency,
  );
  const invoiceTotal = (designerPrice?.amount ?? 0) * designerLine.quantity;
  const organizationName = owner.organization.name;
  const events: Prisma.InputJsonObject[] = [
    { type: "account_created", organizationName },
    { type: "organization_approved", organizationName },
    {
      type: "order_placed",
      organizationName,
      invoiceId: paidInvoiceId,
      productName: designer.course.name,
      quantity: designerLine.quantity,
      invoiceTotal,
      currency,
      invoiceFinalizationPolicy: owner.organization.invoiceFinalizationPolicy,
    },
    {
      type: "invoice_finalized",
      organizationName,
      invoiceId: paidInvoiceId,
      invoiceNumber,
      invoiceTotal,
      currency,
    },
    {
      type: "quote_requested",
      organizationName,
      courseName: architecture.course.name,
      quantity: 10,
      quoteId,
    },
  ];
  for (const [index, payload] of events.entries()) {
    await prisma.event.create({
      data: {
        type: payload.type as EventType,
        organizationId,
        payload,
        createdAt: new Date(Date.now() - (events.length - index) * 3_600_000),
      },
    });
  }

  const pending = withCustomer(
    fake,
    await seedPendingOrganization({
      name: "Newco",
      adminEmail: "pending@newco.test",
      adminName: "Paula Pending",
    }),
  );

  const personas = {
    sysadmin: persona(
      "sysadmin@sandbox.test",
      sysadmin.password,
      sysadmin,
      "/admin",
    ),
    owner: persona("owner@acme.test", owner.password, owner, "/dashboard"),
    member: persona("member@acme.test", member.password, member, "/dashboard"),
    pending: persona(
      "pending@newco.test",
      pending.password,
      pending,
      "/dashboard",
    ),
  };
  return {
    personas,
    seeded: {
      organizationId,
      designerCourseId: designer.course.id,
      architectureCourseId: architecture.course.id,
      laraLearnerId: learners[0].id,
      leoLearnerId: learners[1].id,
      quoteId,
      paidInvoiceId,
    },
  };
};

const seedDefault: Scenario = (fake) => seedBase(fake, EUR_PRICES);

const GLOBEX_BILLING_ADDRESS = {
  line1: "1 Campus Drive",
  city: "Springfield",
  state: "IL",
  postalCode: "62701",
  country: "US",
};

const seedCurrency: Scenario = async (fake) => {
  const base = await seedBase(fake, {
    ...EUR_PRICES,
    designer: [DESIGNER_EUR_PRICE, { amount: 149_900, currency: "usd" }],
  });

  const globex = await seedOrganization({
    name: "Globex University",
    adminEmail: "owner@globex.test",
    adminName: "Grace Globex",
    currency: "usd",
  });
  await prisma.organization.update({
    where: { id: globex.organization.id },
    data: { billingAddress: GLOBEX_BILLING_ADDRESS },
  });
  fake.stripe.seedCustomer({
    id: globex.stripeCustomerId,
    name: globex.organization.name,
    email: globex.organization.billingEmail,
    address: {
      line1: GLOBEX_BILLING_ADDRESS.line1,
      city: GLOBEX_BILLING_ADDRESS.city,
      state: GLOBEX_BILLING_ADDRESS.state,
      postal_code: GLOBEX_BILLING_ADDRESS.postalCode,
      country: GLOBEX_BILLING_ADDRESS.country,
    },
  });

  return {
    personas: {
      ...base.personas,
      globex: persona(
        "owner@globex.test",
        globex.password,
        globex,
        "/dashboard",
      ),
    },
    seeded: { ...base.seeded, globexOrganizationId: globex.organization.id },
  };
};

export const scenarios: Record<string, Scenario> = {
  default: seedDefault,
  currency: seedCurrency,
};
