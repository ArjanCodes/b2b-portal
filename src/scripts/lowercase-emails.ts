import db from "@/lib/db";
import { logger } from "@/lib/helpers/logger";

/**
 * One-off migration: lowercase all stored email addresses so they match the
 * normalized (lowercased) lookups introduced with the case-insensitive login
 * fix. Rows whose lowercased email would collide with an existing row are
 * skipped and logged for manual resolution.
 */
export const lowercaseEmails = async (dryRun: boolean = true) => {
  if (dryRun) {
    logger.info("Dry run enabled. No updates will be made.");
  }

  // Users: email is globally unique.
  const users = await db.user.findMany({
    select: { id: true, email: true },
  });
  const userEmails = new Set(users.map((user) => user.email));

  for (const user of users) {
    const lowered = user.email.toLowerCase();
    if (lowered === user.email) continue;

    if (userEmails.has(lowered)) {
      logger.warning(
        `Skipping user ${user.id}: lowercasing ${user.email} collides with an existing user`,
      );
      continue;
    }

    logger.info(`User ${user.id}: ${user.email} -> ${lowered}`);
    if (!dryRun) {
      await db.user.update({
        where: { id: user.id },
        data: { email: lowered },
      });
    }
  }

  // Learners: email is unique per organization.
  const learners = await db.learner.findMany({
    select: { id: true, email: true, organizationId: true },
  });
  const learnerKeys = new Set(
    learners.map((learner) => `${learner.organizationId}:${learner.email}`),
  );

  for (const learner of learners) {
    const lowered = learner.email.toLowerCase();
    if (lowered === learner.email) continue;

    if (learnerKeys.has(`${learner.organizationId}:${lowered}`)) {
      logger.warning(
        `Skipping learner ${learner.id}: lowercasing ${learner.email} collides within organization ${learner.organizationId}`,
      );
      continue;
    }

    logger.info(`Learner ${learner.id}: ${learner.email} -> ${lowered}`);
    if (!dryRun) {
      await db.learner.update({
        where: { id: learner.id },
        data: { email: lowered },
      });
    }
  }

  // Invitations and organization billing emails have no unique constraint on
  // email, so they can be lowercased unconditionally.
  const invitations = await db.invitation.findMany({
    select: { id: true, email: true },
  });

  for (const invitation of invitations) {
    const lowered = invitation.email.toLowerCase();
    if (lowered === invitation.email) continue;

    logger.info(
      `Invitation ${invitation.id}: ${invitation.email} -> ${lowered}`,
    );
    if (!dryRun) {
      await db.invitation.update({
        where: { id: invitation.id },
        data: { email: lowered },
      });
    }
  }

  const organizations = await db.organization.findMany({
    select: { id: true, billingEmail: true },
  });

  for (const organization of organizations) {
    const lowered = organization.billingEmail?.toLowerCase();
    if (!lowered || lowered === organization.billingEmail) continue;

    logger.info(
      `Organization ${organization.id}: ${organization.billingEmail} -> ${lowered}`,
    );
    if (!dryRun) {
      await db.organization.update({
        where: { id: organization.id },
        data: { billingEmail: lowered },
      });
    }
  }

  logger.info("Done.");
};
