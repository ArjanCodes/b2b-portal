import db from "@/lib/db";
import { logger } from "@/lib/helpers/logger";

type LegacyOrganization = {
  _id: { $oid: string };
  name: string;
  active?: boolean;
};

export const migrateOrganizationStatus = async (dryRun: boolean = true) => {
  logger.info("Starting to migrate organization active flags to a status");

  try {
    // Legacy active field was removed from the Prisma schema; query raw MongoDB documents.
    const organizations = (await db.organization.findRaw({
      filter: {},
    })) as unknown as LegacyOrganization[];

    const toActive = organizations.filter((org) => org.active === true);
    const toPending = organizations.filter((org) => org.active !== true);

    logger.info(
      `Found ${organizations.length} organizations: ${toActive.length} become ACTIVE, ${toPending.length} become PENDING`,
    );

    for (const org of toPending) {
      logger.info(
        `Organization ${org._id.$oid} (${org.name}) becomes PENDING; review whether it should be DISABLED`,
      );
    }

    if (dryRun) {
      logger.info("Dry run enabled. No updates will be made.");
      return {
        active: toActive.length,
        pending: toPending.length,
        total: organizations.length,
      };
    }

    await db.$runCommandRaw({
      update: "organizations",
      updates: [
        {
          q: { active: true },
          u: { $set: { status: "ACTIVE" }, $unset: { active: "" } },
          multi: true,
        },
        {
          q: { active: { $ne: true } },
          u: { $set: { status: "PENDING" }, $unset: { active: "" } },
          multi: true,
        },
      ],
    });

    logger.info(
      `Completed migrating organization status. ACTIVE: ${toActive.length}, PENDING: ${toPending.length}`,
    );

    return {
      active: toActive.length,
      pending: toPending.length,
      total: organizations.length,
    };
  } catch (error) {
    logger.error("Error in migrateOrganizationStatus script:", error);
    throw error;
  }
};
