/**
 * Seeding an extra user into an organization that already exists, for specs
 * that need someone other than the organization's admin (a plain `USER`, a
 * second admin). Signup only ever creates the first admin, and invitations go
 * through email, so this writes the rows an accepted invitation would.
 */

import { randomUUID } from "node:crypto";
import type { Role, User } from "@prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "./db";
import {
  DEFAULT_ADMIN_PASSWORD,
  type SeededSession,
  seedSession,
} from "./organizations";

export type SeedUserOptions = {
  organizationId: string;
  /** Defaults to `USER`. */
  role?: Role;
  /** Defaults to a unique `<uuid>@example.com`. Lowercased, as signup does. */
  email?: string;
  /** Defaults to `Test User`. */
  name?: string;
  /** Defaults to `DEFAULT_ADMIN_PASSWORD`. */
  password?: string;
};

export type SeededUser = SeededSession & {
  user: User;
  password: string;
};

/** Seeds a verified user in an organization, with an active session. */
export async function seedUser(options: SeedUserOptions): Promise<SeededUser> {
  const {
    organizationId,
    role = "USER",
    email = `${randomUUID()}@example.com`,
    name = "Test User",
    password = DEFAULT_ADMIN_PASSWORD,
  } = options;

  const user = await prisma.user.create({
    data: {
      name,
      email: email.toLowerCase(),
      emailVerified: true,
      role,
      passwordHash: await hashPassword(password),
      organizationId,
    },
  });

  return { user, password, ...(await seedSession(user.id)) };
}
