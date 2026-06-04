"use server";

import { getCourseById } from "@/features/courses/db";
import {
  createLearner,
  deleteLearnerById,
  getLearnerByEmail,
  getLearnerById,
  searchLearners,
  updateLearnerById,
} from "@/features/learners/db";
import { getSeatById, searchSeats, updateSeatById } from "@/features/seats/db";
import { auth } from "@/lib/authenticator";
import { getOrganizationById } from "@/features/organizations/db";
import { serverSideFetch } from "@/lib/helpers/fetch";
import { parseCsv, parseXlsx } from "@/lib/helpers/file-parsers";
import {
  categorizeLearnersByCourse,
  createAllLearners,
} from "@/features/learners/core";
import { grantStripeOffer, revokeStripeOffer } from "@/features/seats/kajabi";
import { logger } from "@/lib/helpers/logger";
import {
  ActionError,
  activeOrganizationActionClient,
  authActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";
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
import { Course } from "@prisma/client";
import { revalidatePath } from "next/cache";

export const createLearnerAction = authActionClient
  .schema(createLearnerActionSchema)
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

export const bulkCreateLearnersAction = authActionClient
  .schema(bulkCreateLearnersSchema)
  .action(async ({ parsedInput: { bulkUpload }, ctx }) => {
    const { organization } = ctx;

    logger.info(`Bulk creating learners`);

    const file = bulkUpload;

    // Check if file is csv or xlsx
    const isCSV = file.type === "text/csv";
    const isXLSX =
      file.type ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    let learners: any[] = [];

    if (isCSV) {
      learners = await parseCsv(file, {
        selectedColumns: ["name", "email", "courseIds"],
        delimiter: ",",
      });
    } else if (isXLSX) {
      learners = await parseXlsx(file, {
        selectedColumns: ["name", "email", "courseIds"],
      });
    } else {
      throw new ActionError("File type not supported");
    }

    if (learners.length === 0) {
      throw new ActionError("No learners found in file");
    }

    if (!organization.active) {
      // Remove courseIds from input
      learners.forEach((learner) => {
        learner.courseIds = [];
      });
    }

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

    // Create new learners
    const newLearners = await Promise.all(
      Object.entries(learnersByCourse).map(async ([courseId, learners]) => {
        if (courseId === "noCourse") {
          return await Promise.all(
            learners.map(async ({ name, email }) => {
              return await createLearner({
                name,
                email,
                organizationId: ctx.user.organizationId,
              });
            }),
          );
        }

        const response = await serverSideFetch(
          `/api/v0/courses/${courseId}/seats`,
          {
            method: "POST",
            body: JSON.stringify(
              learners.map((learner) => ({
                name: learner.name,
                email: learner.email,
              })),
            ),
          },
        );

        if (!response.ok) {
          const { error } = await response.json();
          logger.error(
            `Failed to assign seat for learners in course: ${courseId}`,
          );
          throw new ActionError(
            error || "Failed to assign seat for learners in course",
          );
        }

        return await Promise.all(
          learners.map(async ({ email }) => {
            return await getLearnerByEmail(email, ctx.user.organizationId);
          }),
        );
      }),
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
  .schema(deleteLearnerActionSchema)
  .action(async ({ parsedInput: { learnerId }, ctx }) => {
    logger.info(`Deleting learner: ${learnerId}`);
    const learner = await getLearnerById(learnerId);

    if (!learner || learner.organizationId !== ctx.user.organizationId) {
      throw new ActionError("Learner not found");
    }

    const seats = await searchSeats({
      learnerId,
      organizationId: ctx.user.organizationId,
    });

    if (seats.length > 0) {
      throw new ActionError("Cannot delete learner with assigned seats");
    }

    await deleteLearnerById(learnerId);
    logger.info(`Deleted learner: ${learner.email}`);

    revalidatePath("/dashboard");

    return {
      data: learner,
    };
  });

export const updateLearnerDetailsAction = activeOrganizationActionClient
  .schema(updateLearnerDetailsSchema)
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
  .schema(assignSeatToLearnerSchema)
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

    // Check if learner already has a seat for this course
    const existingSeats = await searchSeats({
      learnerId,
      courseId,
      organizationId: ctx.user.organizationId,
    });

    if (existingSeats.length > 0) {
      throw new ActionError("Learner already has a seat for this course");
    }

    // Find available seat for this course and organization
    const availableSeats = await searchSeats({
      courseId,
      organizationId: ctx.user.organizationId,
    });

    const unassignedSeat = availableSeats.find(
      (seat) => !seat.learnerId && !seat.assignedAt,
    );

    if (!unassignedSeat) {
      throw new ActionError("No available seats for this course");
    }

    // Assign the seat to the learner
    const updatedSeat = await updateSeatById(unassignedSeat.id, {
      learnerId,
      assignedAt: new Date(),
    });

    logger.info(`Assigning seat for ${updatedSeat.id} in Kajabi`);

    const result = await grantStripeOffer({
      stripeProductId: course.stripeProductId,
      name: learner.name,
      email: learner.email,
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
  .schema(unassignSeatFromLearnerSchema)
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
  .schema(createLearnerSchema)
  .action(async ({ parsedInput }) => {
    const { email, name, organizationId } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const existingLearners = await searchLearners({
      email,
    });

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
  .schema(deleteLearnersSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, email } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const existingLearners = await searchLearners(
      {
        email,
        organizationId,
      },
      { take: 1 },
    );

    if (existingLearners.length === 0) {
      logger.error(`Learner not found for ${email}`);
      throw new ActionError("Learner not found");
    }

    if (existingLearners.length > 0) {
      logger.info(`Deleting learner ${existingLearners[0].id}`);
      const learnerId = existingLearners[0].id;

      // Invalidate all user sessions
      await auth.invalidateUserSessions(learnerId);
      // Delete user
      const deletedLearner = await deleteLearnerById(learnerId);

      logger.info(`Learner deleted ${learnerId}`);

      revalidatePath("/dashboard");

      return { user: deletedLearner };
    }

    revalidatePath("/dashboard");
    return {};
  });
