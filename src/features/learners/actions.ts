"use server";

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
import { claimAndGrantSeat } from "@/features/seats/core";
import { getSeatById, getSeatsForCourse } from "@/features/seats/db";
import { partitionSeats } from "@/features/seats/term";
import { undoSeatAssignment } from "@/features/seats/undo-assignment";
import { isActiveOrg } from "@/lib/auth/policy";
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

    if (!isActiveOrg(organization)) {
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

    const learnersByCourse = categorizeLearnersByCourse(newLearnerData);

    const { learners: newLearners, outcomes } = await createAllLearners(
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

    return { data: newLearners, outcomes };
  });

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

    const learners = rows.map((row) => ({
      name: row.name,
      email: row.email,
      courseIds: isActiveOrg(organization)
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

    const learnersByCourse = categorizeLearnersByCourse(newLearnerData);
    const { learners: newLearners, outcomes } = await createAllLearners(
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
      outcomes,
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

    const { available, assigned } = partitionSeats(
      await getSeatsForCourse(ctx.user.organizationId, courseId),
    );

    if (assigned.some((seat) => seat.learnerId === learnerId)) {
      throw new ActionError("Learner already has a seat for this course");
    }

    const unassignedSeat = available[0];

    if (!unassignedSeat) {
      throw new ActionError("No available seats for this course");
    }

    const result = await claimAndGrantSeat({
      seatId: unassignedSeat.id,
      learner,
      course,
    });

    if (result === "seat_taken") {
      throw new ActionError("No available seats for this course");
    }

    if (result === "grant_failed") {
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
  .action(async ({ parsedInput: { seatId }, ctx }) => {
    const seat = await getSeatById(seatId);

    if (!seat || seat.organizationId !== ctx.organization.id) {
      throw new ActionError("Seat not found");
    }

    const updatedSeat = await undoSeatAssignment({
      organizationId: ctx.organization.id,
      courseId: seat.courseId,
      seatId,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/learners/${seat.learnerId}`);
    revalidatePath(`/dashboard/courses/${seat.courseId}/seats`);

    return {
      data: updatedSeat,
    };
  });

export const adminCreateLearnerAction = sysAdminActionClient
  .inputSchema(createLearnerSchema)
  .action(async ({ parsedInput }) => {
    const { email, name, organizationId } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const existingLearner = await getLearnerByEmail(email, organizationId);

    if (existingLearner) {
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
    revalidatePath(`/admin/organizations/${organizationId}/learners`);
    revalidatePath(`/admin/organizations/${organizationId}/seats`);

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

    await releaseSeatsForLearnerDeletion(learnerId, organizationId);

    await auth.invalidateUserSessions(learnerId);
    const deletedLearner = await deleteLearnerById(learnerId);

    logger.info(`Learner deleted ${learnerId}`);

    revalidatePath("/dashboard");
    revalidatePath(`/admin/organizations/${organizationId}/learners`);
    revalidatePath(`/admin/organizations/${organizationId}/seats`);

    return { user: deletedLearner };
  });
