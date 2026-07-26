import { randomUUID } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { expect, test } from "../helpers/fixtures";
import { DATABASE_URL } from "../setup/sandbox";

/**
 * Canary for the sandbox itself: a duplicate learner may only be rejected if
 * `prisma db push` actually created the `@@unique([email, organizationId])`
 * index on the in-memory database. If schema push silently did not run, the
 * second insert succeeds and this test fails.
 */

const prisma = new PrismaClient({ datasourceUrl: DATABASE_URL });

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("rejects two learners sharing an email in one organization", async () => {
  const organization = await prisma.organization.create({
    data: {
      name: "Uniqueness Canary",
      appId: randomUUID(),
      billingAddress: {
        line1: "1 Test Street",
        city: "Amsterdam",
        postalCode: "1011AB",
        country: "NL",
      },
    },
  });

  const learner = {
    name: "Canary Learner",
    email: `${randomUUID()}@example.com`,
    organizationId: organization.id,
  };

  await prisma.learner.create({ data: learner });

  const error = await prisma.learner
    .create({ data: learner })
    .then(() => undefined)
    .catch((cause: unknown) => cause);

  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    throw new Error(
      `Expected a unique-constraint violation, received: ${String(error)}`,
    );
  }

  expect(error.code).toBe("P2002");
});
