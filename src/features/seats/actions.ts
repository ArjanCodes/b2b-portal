"use server";

import { revalidatePath } from "next/cache";
import { getCourseById } from "@/features/courses/db";
import {
  createLearner,
  getLearnerByEmail,
  getLearnerById,
} from "@/features/learners/db";
import { getOrganizationById } from "@/features/organizations/db";
import {
  assignSeatsToCourse,
  type SeatAssignmentOutcome,
  unassignSeat,
} from "@/features/seats/core";
import {
  claimSeatById,
  createSeats,
  deleteSeatsByIds,
  getSeatById,
  getSeatsByIds,
  updateSeatById,
} from "@/features/seats/db";
import {
  grantStripeOffer,
  revokeStripeOffer,
} from "@/features/seats/offer-fulfillment";
import {
  assignSeatActionSchema,
  assignSeatSchema,
  bulkSeatAssignmentSchema,
  createEmptySeatsSchema,
  deleteSeatsSchema,
  revokeSeatSchema,
  unassignSeatActionSchema,
} from "@/features/seats/schema";
import { parseUploadedFile } from "@/lib/helpers/file-parsers";
import { logger } from "@/lib/helpers/logger";
import {
  ActionError,
  activeOrganizationActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";

// --- dashboard (was actions/seat/index.ts) ---

/**
 * The dashboard shows one verdict per submission, so a batch in which nothing
 * could be assigned has to read as a failure even though the assignment itself
 * reports its result per learner.
 */
function assertAnyAssigned(outcomes: SeatAssignmentOutcome[]) {
  if (outcomes.some((outcome) => outcome.status === "assigned")) {
    return;
  }

  const failure = outcomes.find((outcome) => outcome.status === "failed");

  throw new ActionError(failure?.message ?? "Failed to assign seats");
}

export const assignSeatAction = activeOrganizationActionClient
  .inputSchema(assignSeatActionSchema)
  .action(async ({ parsedInput: { seats, courseId }, ctx }) => {
    const { outcomes } = await assignSeatsToCourse({
      organizationId: ctx.organization.id,
      courseId,
      learners: seats,
    });

    assertAnyAssigned(outcomes);

    revalidatePath(`/dashboard/courses/${courseId}/seats`);

    return {
      data: outcomes,
    };
  });

export const bulkSeatAssignmentAction = activeOrganizationActionClient
  .inputSchema(bulkSeatAssignmentSchema)
  .action(async ({ parsedInput: { bulkUpload, courseId }, ctx }) => {
    const rows = await parseUploadedFile(bulkUpload, {
      selectedColumns: ["name", "email"],
    });

    if (rows.length === 0) {
      throw new ActionError("No seats found in file");
    }

    // Project to the exact shape `assignSeatsToCourse` expects (mirrors the
    // learner bulk-create flow) so no cast is needed. CSV emails bypass the
    // Zod schemas, so normalize them here.
    const learners = rows.map((row) => ({
      name: row.name,
      email: row.email.trim().toLowerCase(),
    }));

    const { outcomes } = await assignSeatsToCourse({
      organizationId: ctx.organization.id,
      courseId,
      learners,
    });

    assertAnyAssigned(outcomes);

    revalidatePath(`/dashboard/courses/${courseId}/seats`);

    return {
      data: outcomes,
    };
  });

export const unassignSeatAction = activeOrganizationActionClient
  .inputSchema(unassignSeatActionSchema)
  .action(async ({ parsedInput: { seatId, courseId }, ctx }) => {
    await unassignSeat({
      organizationId: ctx.organization.id,
      courseId,
      seatId,
    });

    revalidatePath(`/dashboard/courses/${courseId}/seats`);

    return {
      data: seatId,
    };
  });

// --- admin (was actions/admin/seats.ts) ---

export const createEmptySeatsAction = sysAdminActionClient
  .inputSchema(createEmptySeatsSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, courseId, seats } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const course = await getCourseById(courseId);

    if (!course) {
      logger.error(`Course not found for ${courseId}`);
      throw new ActionError("Course not found");
    }

    // Create empty seats
    const emptySeats = await createSeats(
      Array.from({ length: seats }).map(() => ({
        organizationId,
        courseId,
        learnerId: null,
        assignedAt: null,
      })),
    );

    logger.info(
      `Created ${emptySeats.count} empty seats for ${organizationId}`,
    );

    revalidatePath(`/admin/organizations/${organizationId}`);

    return { seats: emptySeats };
  });

export const deleteSeatsAction = sysAdminActionClient
  .inputSchema(deleteSeatsSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, seats } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const dbSeats = await getSeatsByIds(seats.map((seat) => seat.id));

    if (dbSeats.length === 0) {
      logger.error(`Seats not found for ${seats.map((seat) => seat.id)}`);
      throw new ActionError("Seats not found");
    }

    const assignedSeats = dbSeats.filter((seat) => seat.assignedAt);

    // If there are assigned seats, revoke the product in Kajabi
    if (assignedSeats.length > 0) {
      logger.info(`Revoking seats for ${assignedSeats.map((seat) => seat.id)}`);

      await Promise.all(
        assignedSeats.map(async (seat) => {
          const course = await getCourseById(seat.courseId);

          if (!course) {
            logger.error(`Course not found for ${seat.courseId}`);
            throw new ActionError("Course not found");
          }

          if (!seat.learnerId) {
            logger.error(`Seat not assigned for ${seat.id}`);
            throw new ActionError("Seat not assigned");
          }

          const learner = await getLearnerById(seat.learnerId);

          if (!learner) {
            logger.error(`Learner not found for ${seat.learnerId}`);
            throw new ActionError(`Learner not found for ${seat.learnerId}`);
          }

          await revokeStripeOffer({
            stripeProductId: course.stripeProductId,
            email: learner.email,
          });

          logger.info(`Seat for ${learner.id} revoked in Kajabi`);
        }),
      );
    }

    const deletedSeats = await deleteSeatsByIds(seats.map((seat) => seat.id));

    if (deletedSeats.count === 0) {
      logger.error(`Seats not found for ${seats.map((seat) => seat.id)}`);
      throw new ActionError("Seats not found");
    }

    logger.info(`Seats deleted: ${dbSeats.map((seat) => seat.id).join(", ")}`);

    revalidatePath(`/admin/organizations/${organizationId}`);

    return { seats: deletedSeats };
  });

export const revokeSeatAction = sysAdminActionClient
  .inputSchema(revokeSeatSchema)
  .action(async ({ parsedInput }) => {
    const { seatId } = parsedInput;

    const seat = await getSeatById(seatId);

    if (!seat) {
      logger.error(`Seat not found for ${seatId}`);
      throw new ActionError("Seat not found");
    }

    if (!seat.learnerId) {
      throw new ActionError("Seat is not assigned to any learner");
    }

    const learner = await getLearnerById(seat.learnerId);

    if (!learner) {
      logger.error(`Learner not found for ${seat.learnerId}`);
      throw new ActionError(`Learner not found for ${seat.learnerId}`);
    }

    const course = await getCourseById(seat.courseId);

    if (!course) {
      logger.error(`Course not found for ${seat.courseId}`);
      throw new ActionError("Course not found");
    }

    await revokeStripeOffer({
      stripeProductId: course.stripeProductId,
      email: learner.email,
    });

    logger.info(`Seat for ${learner.id} revoked in Kajabi`);

    const updatedSeat = await updateSeatById(seatId, {
      learnerId: null,
      assignedAt: null,
    });

    logger.info(`Revoked seat ${seatId} from learner: ${learner.id}`);

    revalidatePath(`/admin/organizations/${seat.organizationId}`);

    return { seat: updatedSeat };
  });

export const adminAssignSeatAction = sysAdminActionClient
  .inputSchema(assignSeatSchema)
  .action(async ({ parsedInput }) => {
    const { seatId, name, email, courseId } = parsedInput;

    const course = await getCourseById(courseId);

    if (!course) {
      logger.error(`Course not found for ${courseId}`);
      throw new ActionError("Course not found");
    }

    const seat = await getSeatById(seatId);

    if (!seat) {
      logger.error(`Seat not found for ${seatId}`);
      throw new ActionError("Seat not found");
    }

    if (seat.assignedAt && seat.learnerId) {
      logger.error(`Seat already assigned for ${seatId}`);
      throw new ActionError("Seat already assigned");
    }

    let learner = await getLearnerByEmail(email, seat.organizationId);

    if (!learner) {
      learner = await createLearner({
        organizationId: seat.organizationId,
        email,
        name,
      });
      logger.info(`Created learner ${learner.id} for ${email}`);
    }

    // Claim the seat atomically before any external work, exactly as the
    // regular assignment path does: the check above only sees the seat as it
    // was read, so without the DB guard two concurrent assignments both grant
    // the offer and both write the same seat.
    const claimed = await claimSeatById(seatId, learner.id);

    if (!claimed) {
      logger.error(`Seat already assigned for ${seatId}`);
      throw new ActionError("Seat already assigned");
    }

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
      // Release the seat we claimed so a failed grant doesn't strand it.
      await updateSeatById(seatId, { learnerId: null, assignedAt: null });
      logger.error(
        `Failed to assign seat ${seatId} in Kajabi; released the seat`,
      );
      throw new ActionError("Failed to assign seat");
    }

    logger.info(`Seat for ${learner.id} assigned in Kajabi`);

    const assignedSeat = await getSeatById(seatId);

    logger.info(`Seat ${seatId} assigned to ${learner.id}`);

    return {
      assignedSeat,
    };
  });
