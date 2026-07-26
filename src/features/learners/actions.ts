"use server";

import type { Course } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { getCourseById } from "@/features/courses/db";
import {
  categorizeLearnersByCourse,
  createAllLearners,
  releaseSeatsForLearnerDeletion,
} from "@/features/learners/core";
import {
  createLearner,
  deleteLearnerById,
  getLearnerByEmail,
  getLearnerById,
  getLearnersByEmail,
  updateLearnerById,
} from "@/features/learners/db";
import {
  assignSeatToLearnerSchema,
  bulkCreateLearnersSchema,
  createLearnerActionSchema,
  createLearnerSchema,
  deleteLearnerActionSchema,
  deleteLearnersSchema,
  unassignSeatFromLearnerSchema,
  updateLearnerDetailsSchema,
} from "@/features/learners/schema";
import { getOrganizationById } from "@/features/organizations/db";
import {
  claimSeatById,
  getSeatById,
  getSeatsForCourse,
  updateSeatById,
} from "@/features/seats/db";
import {
  grantStripeOffer,
  revokeStripeOffer,
} from "@/features/seats/offer-fulfillment";
import { auth } from "@/lib/authenticator";
import { parseUploadedFile } from "@/lib/helpers/file-parsers";
import { logger } from "@/lib/helpers/logger";
import {
  ActionError,
  activeOrganizationActionClient,
  organizationActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";

export const createLearnerAction = organizationActionClient
  .inputSchema(createLearnerActionSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { organization } = ctx;

    const { learners } = parsedInput;

    if (!organization.active) {
      // Remove courseIds from input
      learners.forEach((learner) => {
        learner.courseIds = [];
      });
    }

    // Check for existing learners and filter them out
    const existingLearners = await Promise.all(
      learners.map((learner) =>
        getLearnerByEmail(learner.email, ctx.user.organizationId),
      ),
    );
    const newLearnerData = learners.filter(
      (_, index) => !existingLearners[index],
    );

    if (newLearnerData.length === 0) {
      throw new ActionError("All learners already exist");
    }

    // Group learners by courseIds
    const learnersByCourse = categorizeLearnersByCourse(newLearnerData);

    // Create new learners (unassigned and with seat assignments)
    const newLearners = await createAllLearners(
      learnersByCourse,
      ctx.user.organizationId,
    );

    logger.info(
      `Created learner(s): ${newLearners
        .flat()
        .map((learner) => learner?.email)
        .join(", ")}`,
    );

    revalidatePath(`/dashboard`);

    return { data: newLearners };
  });

// Columns we read out of an uploaded learner file. `courseIds` is a delimited
// string in the cell (e.g. "id1,id2"); the action splits it into an array.
const LEARNER_FILE_COLUMNS = ["name", "email", "courseIds"];

export const bulkCreateLearnersAction = organizationActionClient
  .inputSchema(bulkCreateLearnersSchema)
  .action(async ({ parsedInput: { bulkUpload }, ctx }) => {
    const { organization } = ctx;

    logger.info(`Bulk creating learners`);

    const rows = await parseUploadedFile(bulkUpload, {
      selectedColumns: LEARNER_FILE_COLUMNS,
    });

    if (rows.length === 0) {
      throw new ActionError("No learners found in file");
    }

    // Normalize raw rows into learner input. `courseIds` arrives as a delimited
    // string; split it into an array (and drop it entirely for inactive orgs,
    // which can't assign seats). CSV emails bypass the Zod schemas, so
    // normalize them here.
    const learners = rows.map((row) => ({
      name: row.name,
      email: row.email.trim().toLowerCase(),
      courseIds: organization.active
        ? row.courseIds
            .split(",")
            .map((courseId) => courseId.trim())
            .filter(Boolean)
        : [],
    }));

    const existingLearners = await Promise.all(
      learners.map((learner) =>
        getLearnerByEmail(learner.email, ctx.user.organizationId),
      ),
    );

    const newLearnerData = learners.filter(
      (_, index) => !existingLearners[index],
    );

    if (newLearnerData.length === 0) {
      throw new ActionError("All learners already exist");
    }

    // Group learners by courseIds, then create them (unassigned and with seat
    // assignments) via the shared helper that `createLearnerAction` also uses.
    const learnersByCourse = categorizeLearnersByCourse(newLearnerData);
    const newLearners = await createAllLearners(
      learnersByCourse,
      ctx.user.organizationId,
    );

    logger.info(
      `Created learner(s): ${newLearners
        .flat()
        .map((learner) => learner?.email)
        .join(", ")}`,
    );

    revalidatePath(`/dashboard`);

    return {
      data: newLearners,
    };
  });

export const deleteLearnerAction = activeOrganizationActionClient
  .inputSchema(deleteLearnerActionSchema)
  .action(async ({ parsedInput: { learnerId }, ctx }) => {
    logger.info(`Deleting learner: ${learnerId}`);
    const learner = await getLearnerById(learnerId);

    if (!learner || learner.organizationId !== ctx.user.organizationId) {
      throw new ActionError("Learner not found");
    }

    await releaseSeatsForLearnerDeletion(learnerId, ctx.user.organizationId);

    await deleteLearnerById(learnerId);
    logger.info(`Deleted learner: ${learner.email}`);

    revalidatePath("/dashboard");

    return {
      data: learner,
    };
  });

export const updateLearnerDetailsAction = activeOrganizationActionClient
  .inputSchema(updateLearnerDetailsSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { learnerId, name, email } = parsedInput;

    const learner = await getLearnerById(learnerId);

    if (!learner || learner.organizationId !== ctx.user.organizationId) {
      throw new ActionError("Learner not found");
    }

    // Check if email is already in use by another learner
    if (email !== learner.email) {
      const existingLearner = await getLearnerByEmail(
        email,
        ctx.user.organizationId,
      );
      if (existingLearner && existingLearner.id !== learnerId) {
        throw new ActionError("Email is already in use by another learner");
      }
    }

    const updatedLearner = await updateLearnerById(learnerId, {
      name,
      email,
    });

    logger.info(`Updated learner: ${updatedLearner.email}`);

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/learners/${learnerId}`);

    return {
      data: updatedLearner,
    };
  });

export const assignSeatToLearnerAction = activeOrganizationActionClient
  .inputSchema(assignSeatToLearnerSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { learnerId, courseId } = parsedInput;

    const learner = await getLearnerById(learnerId);

    if (!learner || learner.organizationId !== ctx.user.organizationId) {
      throw new ActionError("Learner not found");
    }

    const course = await getCourseById(courseId);

    if (!course) {
      throw new ActionError("Course not found");
    }

    const courseSeats = await getSeatsForCourse(
      ctx.user.organizationId,
      courseId,
    );

    // Check if learner already has a seat for this course
    if (courseSeats.some((seat) => seat.learnerId === learnerId)) {
      throw new ActionError("Learner already has a seat for this course");
    }

    const unassignedSeat = courseSeats.find(
      (seat) => !seat.learnerId && !seat.assignedAt,
    );

    if (!unassignedSeat) {
      throw new ActionError("No available seats for this course");
    }

    // Claim the seat atomically — the DB guard prevents a concurrent request
    // from taking the same seat between our read and write.
    const claimed = await claimSeatById(unassignedSeat.id, learnerId);

    if (!claimed) {
      throw new ActionError("No available seats for this course");
    }

    logger.info(`Assigning seat for ${unassignedSeat.id} in Kajabi`);

    // A grant can fail by returning `success: false` *or* by throwing (an
    // unreachable Kajabi, a rejected token request, a missing Stripe product).
    // Both must release the seat claimed above, or a transient outage strands a
    // paid seat on a learner who never got access.
    const result = await grantStripeOffer({
      stripeProductId: course.stripeProductId,
      name: learner.name,
      email: learner.email,
    }).catch((error: unknown) => {
      logger.error(`Kajabi grant threw for learner ${learner.id}: ${error}`);
      return { success: false };
    });

    if (!result.success) {
      logger.error(
        `Failed to assign seat for ${learner.id} in Kajabi, rolling back seat assignment`,
      );
      // Rollback seat assignment
      await updateSeatById(unassignedSeat.id, {
        learnerId: null,
        assignedAt: null,
      });
      throw new ActionError(
        `Failed to assign seat for ${learner.id} in Kajabi`,
      );
    }

    const updatedSeat = await getSeatById(unassignedSeat.id);

    if (!updatedSeat) {
      throw new ActionError("Seat not found after assignment");
    }

    logger.info(`Seat for ${learner.id} assigned in Kajabi`);

    logger.info(
      `Assigned seat ${updatedSeat.id} to learner: ${learner.id} for course: ${course.name}`,
    );

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/learners/${learnerId}`);
    revalidatePath(`/dashboard/courses/${courseId}/seats`);

    return {
      data: updatedSeat,
    };
  });

export const unassignSeatFromLearnerAction = activeOrganizationActionClient
  .inputSchema(unassignSeatFromLearnerSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { seatId } = parsedInput;

    const seat = await getSeatById(seatId);

    if (!seat || seat.organizationId !== ctx.user.organizationId) {
      throw new ActionError("Seat not found");
    }

    if (!seat.learnerId) {
      throw new ActionError("Seat is not assigned to any learner");
    }

    const learner = await getLearnerById(seat.learnerId);

    logger.info(`Revoking seat for ${seat.id} in Kajabi`);

    if (!learner) {
      logger.error(`Learner not found for ${seat.learnerId}`);
      throw new ActionError(`Learner not found for ${seat.learnerId}`);
    }

    const course = (await getCourseById(seat.courseId)) as Course;

    await revokeStripeOffer({
      stripeProductId: course.stripeProductId,
      email: learner.email,
    });

    logger.info(`Seat for ${learner.id} revoked in Kajabi`);

    // Unassign the seat
    const updatedSeat = await updateSeatById(seatId, {
      learnerId: null,
      assignedAt: null,
    });

    logger.info(`Unassigned seat ${seatId} from learner: ${learner?.id}`);

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/learners/${seat.learnerId}`);
    revalidatePath(`/dashboard/courses/${seat.courseId}/seats`);

    return {
      data: updatedSeat,
    };
  });

// --- admin (was actions/admin/learners.ts) ---

export const adminCreateLearnerAction = sysAdminActionClient
  .inputSchema(createLearnerSchema)
  .action(async ({ parsedInput }) => {
    const { email, name, organizationId } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const existingLearners = await getLearnersByEmail(email);

    if (existingLearners.length > 0) {
      logger.error(`Learner already exists for ${email}`);
      throw new ActionError("A learner with this email already exists.");
    }

    const learner = await createLearner({
      email,
      name,
      organizationId,
    });

    logger.info(`Learner created ${learner.id}`);

    revalidatePath("/dashboard/learners");

    return { learner };
  });

export const adminDeleteLearnerAction = sysAdminActionClient
  .inputSchema(deleteLearnersSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, email } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const existingLearner = await getLearnerByEmail(email, organizationId);

    if (!existingLearner) {
      logger.error(`Learner not found for ${email}`);
      throw new ActionError("Learner not found");
    }

    const learnerId = existingLearner.id;
    logger.info(`Deleting learner ${learnerId}`);

    // Free any assigned seats (revoking Kajabi grants) before deleting, so the
    // admin path matches the dashboard delete and never orphans a seat.
    await releaseSeatsForLearnerDeletion(learnerId, organizationId);

    // Invalidate all user sessions
    await auth.invalidateUserSessions(learnerId);
    // Delete user
    const deletedLearner = await deleteLearnerById(learnerId);

    logger.info(`Learner deleted ${learnerId}`);

    revalidatePath("/dashboard");

    return { user: deletedLearner };
  });
