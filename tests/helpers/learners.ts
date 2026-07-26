/**
 * Learner seeding. Learners are organization-scoped and unique on
 * `(email, organizationId)`, so the default email is generated per call.
 */

import { randomUUID } from "node:crypto";
import type { Learner } from "@prisma/client";
import { prisma } from "./db";

export type SeedLearnerOptions = {
  organizationId: string;
  /** Defaults to `Test Learner`. */
  name?: string;
  /** Defaults to a unique `<uuid>@example.com`. */
  email?: string;
};

/** Seeds one learner for an organization. */
export const seedLearner = (options: SeedLearnerOptions): Promise<Learner> =>
  prisma.learner.create({
    data: {
      organizationId: options.organizationId,
      name: options.name ?? "Test Learner",
      email: options.email ?? `${randomUUID()}@example.com`,
    },
  });
