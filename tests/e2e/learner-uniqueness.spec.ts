import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import {
  disconnectTestDb,
  prisma,
  TEST_BILLING_ADDRESS,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

/**
 * Canary for the sandbox itself: a duplicate learner may only be rejected if
 * `prisma db push` actually created the `@@unique([email, organizationId])`
 * index on the in-memory database. If schema push silently did not run, the
 * second insert succeeds and this test fails.
 */

test.afterAll(disconnectTestDb);

test("rejects two learners sharing an email in one organization", async () => {
  const organization = await prisma.organization.create({
    data: {
      name: "Uniqueness Canary",
      appId: randomUUID(),
      billingAddress: TEST_BILLING_ADDRESS,
    },
  });

  const learner = {
    name: "Canary Learner",
    email: uniqueEmail(),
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
