import db from "@/lib/db";
import { logger } from "@/lib/helpers/logger";

export const populateBillingEmails = async (dryRun: boolean = true) => {
  logger.info("Starting to populate billing emails for existing organizations");

  try {
    // Get all organizations that don't have a billingEmail (empty)
    const organizationsWithoutBillingEmail = await db.organization.findMany({
      where: {
        billingEmail: undefined,
      },
    });

    logger.info(
      `Found ${organizationsWithoutBillingEmail.length} organizations without billing email`,
    );

    if (dryRun) {
      logger.info("Dry run enabled. No updates will be made.");
      return {
        updated: 0,
        skipped: 0,
        total: organizationsWithoutBillingEmail.length,
      };
    }

    let updatedCount = 0;
    let skippedCount = 0;

    for (const organization of organizationsWithoutBillingEmail) {
      try {
        // Find the first admin user for this organization
        const adminUser = await db.user.findFirst({
          where: {
            organizationId: organization.id,
            role: "ADMIN",
          },
          // Order by creation date to get the earliest admin
          orderBy: {
            createdAt: "asc",
          },
        });

        if (!adminUser) {
          logger.warning(
            `No admin user found for organization ${organization.id} (${organization.name})`,
          );
          skippedCount++;
          continue;
        }

        // Update the organization with the admin's email as billing email
        await db.organization.update({
          where: {
            id: organization.id,
          },
          data: {
            billingEmail: adminUser.email,
          },
        });

        logger.info(
          `Updated organization ${organization.id} (${organization.name}) with billing email: ${adminUser.email}`,
        );
        updatedCount++;
      } catch (error) {
        logger.error(
          `Error updating organization ${organization.id} (${organization.name}):`,
          error,
        );
      }
    }

    logger.info(
      `Completed populating billing emails. Updated: ${updatedCount}, Skipped: ${skippedCount}`,
    );

    return {
      updated: updatedCount,
      skipped: skippedCount,
      total: organizationsWithoutBillingEmail.length,
    };
  } catch (error) {
    logger.error("Error in populateBillingEmails script:", error);
    throw error;
  }
};
