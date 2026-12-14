import { randomBytes } from "node:crypto";
import { type Currency, Prisma } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, vi } from "vitest";
import { createEmptySeats } from "@/features/seats/db";
import { auth } from "@/lib/authenticator";
import db from "@/lib/db";
import { cookieJar } from "./next-headers";
import { fake } from "./unit-fake";

export { db, fake };

type CollectionList = { cursor: { firstBatch: { name: string }[] } };

export async function resetDatabase() {
  const { cursor } = (await db.$runCommandRaw({
    listCollections: 1,
    nameOnly: true,
  })) as unknown as CollectionList;

  await Promise.all(
    cursor.firstBatch.map(({ name }) =>
      db.$runCommandRaw({ delete: name, deletes: [{ q: {}, limit: 0 }] }),
    ),
  );
  cookieJar.clear();
}

async function createUniqueIndexes() {
  for (const model of Prisma.dmmf.datamodel.models) {
    const column = (name: string) =>
      model.fields.find((field) => field.name === name)?.dbName ?? name;
    const unique = [
      ...model.fields.filter((f) => f.isUnique).map((f) => [f.name]),
      ...model.uniqueFields,
    ];

    if (unique.length === 0) continue;

    await db.$runCommandRaw({
      createIndexes: model.dbName ?? model.name,
      indexes: unique.map((fields) => ({
        key: Object.fromEntries(fields.map((f) => [column(f), 1])),
        name: fields.join("_"),
        unique: true,
      })),
    });
  }
}

beforeAll(createUniqueIndexes);

beforeEach(resetDatabase);

afterAll(async () => {
  try {
    await db.$runCommandRaw({ dropDatabase: 1 });
  } finally {
    await db.$disconnect();
  }
});

const uniqueSuffix = () => randomBytes(4).toString("hex");

export async function seedOrganization(
  data: Partial<Prisma.OrganizationUncheckedCreateInput> = {},
) {
  return db.organization.create({
    data: {
      name: "Acme Corp",
      appId: `app_${uniqueSuffix()}`,
      status: "ACTIVE",
      billingAddress: {
        line1: "Main Street 1",
        city: "Amsterdam",
        postalCode: "1000 AA",
        country: "NL",
      },
      ...data,
    },
  });
}

export async function seedUser(
  data: Partial<Prisma.UserUncheckedCreateInput> & { organizationId: string },
) {
  return db.user.create({
    data: {
      email: `user-${uniqueSuffix()}@example.com`,
      emailVerified: true,
      name: "Test User",
      passwordHash: "unused",
      ...data,
    },
  });
}

export async function seedCourse(
  data: Partial<Prisma.CourseUncheckedCreateInput> & {
    stripeProductId: string;
  },
) {
  return db.course.create({
    data: { slug: data.stripeProductId, name: "Test Course", ...data },
  });
}

export async function signInAs(
  user: { id: string },
  session: { impersonatedBy?: string } = {},
) {
  const { id } = await db.session.create({
    data: {
      userId: user.id,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      twoFactorVerified: true,
      ...session,
    },
  });
  cookieJar.set(auth.sessionCookieName, id);
}

const AMOUNTS: Record<Currency, number> = { eur: 129_900, usd: 139_900 };

export async function seedPricedCourse(
  currencies: Currency[] = ["eur", "usd"],
  data: Partial<Prisma.CourseUncheckedCreateInput> = {},
  metadata: Record<string, string> = {},
) {
  const { productId, priceId, extraPriceIds } = fake.stripe.seedProduct({
    name: "Test Course",
    currency: "eur",
    unitAmount: AMOUNTS.eur,
    prices: [{ currency: "usd", unitAmount: AMOUNTS.usd }],
    metadata,
  });
  const prices: Record<Currency, string> = {
    eur: priceId,
    usd: extraPriceIds[0],
  };
  const course = await seedCourse({
    stripeProductId: productId,
    prices: currencies.map((currency) => ({
      stripePriceId: prices[currency],
      amount: AMOUNTS[currency],
      currency,
    })),
    ...data,
  });

  return { course, productId, prices };
}

export async function signInAsMember(
  data: Partial<Prisma.OrganizationUncheckedCreateInput> = {},
) {
  const organization = await seedOrganization({
    stripeCustomerId: fake.stripe.seedCustomer({ name: "Acme Corp" }),
    ...data,
  });
  const user = await seedUser({ organizationId: organization.id });
  await signInAs(user);

  return { organization, user };
}

export async function signInAsSysAdmin() {
  const organization = await seedOrganization({ name: "ArjanCodes" });
  const user = await seedUser({
    organizationId: organization.id,
    isSysAdmin: true,
  });
  await signInAs(user);

  return user;
}

export async function seedGrantableCourse(
  metadata: Record<string, string> = {},
) {
  const offerId = fake.kajabi.seedOffer({ title: "Test Course" });
  const seeded = await seedPricedCourse(
    ["eur", "usd"],
    {},
    {
      offer_id: offerId,
      ...metadata,
    },
  );

  return { ...seeded, offerId };
}

export async function seedEmptySeats(
  organizationId: string,
  courseId: string,
  count: number,
  durationDays: number | null = null,
) {
  await createEmptySeats({ organizationId, courseId, count, durationDays });

  return db.seat.findMany({
    where: { organizationId, courseId },
    orderBy: { id: "asc" },
  });
}

export function kajabiOffersOf(email: string) {
  const contact = fake.kajabi.findContactByEmail(email);

  return contact ? fake.kajabi.offersForContact(contact.id) : [];
}

const readMethods = [
  "findMany",
  "findFirst",
  "findFirstOrThrow",
  "findUnique",
  "findUniqueOrThrow",
] as const;

/**
 * Runs `action` and returns how many times it read learners from the
 * database, so a test can tell one lookup for all rows from one per row.
 */
export async function countLearnerReads(action: () => Promise<unknown>) {
  const spies = readMethods.map((method) => vi.spyOn(db.learner, method));
  try {
    await action();
    return spies.reduce((sum, spy) => sum + spy.mock.calls.length, 0);
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
}
