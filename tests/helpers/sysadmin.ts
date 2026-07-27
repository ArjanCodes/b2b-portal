/**
 * Seeding a sys admin.
 *
 * Sys admins are ordinary users with `isSysAdmin` set (there is no separate
 * role): `src/lib/auth/rsc` gates `/admin` on that flag alone, and
 * `sysAdminActionClient` gates every admin action on it. They still belong to an
 * organization, so this builds on `seedOrganization` and only flips the flag,
 * handing back the same session cookie and credentials.
 */

import { prisma } from "./db";
import {
  type SeededOrganization,
  type SeedOrganizationOptions,
  seedOrganization,
} from "./organizations";

/**
 * Seeds an organization whose admin user is a sys admin, with an active
 * session ready for the `/admin` surface.
 *
 * ```ts
 * const sysAdmin = await seedSysAdmin();
 * await context.addCookies([sysAdmin.sessionCookie]);
 * await page.goto("/admin");
 * ```
 */
export async function seedSysAdmin(
  options: SeedOrganizationOptions = {},
): Promise<SeededOrganization> {
  const seeded = await seedOrganization(options);

  const admin = await prisma.user.update({
    where: { id: seeded.admin.id },
    data: { isSysAdmin: true },
  });

  return { ...seeded, admin };
}
