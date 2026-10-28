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

type Scenario = (fake: FakeServices) => Promise<Record<string, Persona>>;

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
): Promise<Record<string, Persona>> => {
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
    slug: "software-designer-mindset",
    prices: prices.designer,
  });
  await seedSandboxCourse(fake, organizationId, {
    seats: 3,
    name: "Software Architecture",
    slug: "software-architecture",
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

  const pending = withCustomer(
    fake,
    await seedPendingOrganization({
      name: "Newco",
      adminEmail: "pending@newco.test",
      adminName: "Paula Pending",
    }),
  );

  return {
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
  const personas = await seedBase(fake, {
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
    ...personas,
    globex: persona("owner@globex.test", globex.password, globex, "/dashboard"),
  };
};

export const scenarios: Record<string, Scenario> = {
  default: seedDefault,
  currency: seedCurrency,
};
