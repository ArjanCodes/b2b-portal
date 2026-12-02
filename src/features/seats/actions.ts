"use server";

import { revalidatePath } from "next/cache";
import { getCourseById } from "@/features/courses/db";
import { retrieveProduct } from "@/features/courses/stripe";
import {
  createLearner,
  getLearnerByEmail,
  getLearnerById,
} from "@/features/learners/db";
import { getOrganizationById } from "@/features/organizations/db";
import {
  assignSeatsToCourse,
  claimAndGrantSeat,
  type SeatAssignmentOutcome,
} from "@/features/seats/core";
import {
  createEmptySeats,
  deleteUnclaimedSeatsByIds,
  getSeatById,
  getSeatsByIds,
  releasedSeatData,
  updateSeatById,
} from "@/features/seats/db";
import { revokeStripeOffer } from "@/features/seats/offer-fulfillment";
import {
  assignSeatActionSchema,
  assignSeatSchema,
  bulkSeatAssignmentSchema,
  createEmptySeatsSchema,
  deleteSeatsSchema,
  revokeSeatSchema,
  revokeSeatsSchema,
  unassignSeatActionSchema,
} from "@/features/seats/schema";
import { parseDurationDays } from "@/features/seats/term";
import { undoSeatAssignment } from "@/features/seats/undo-assignment";
import { parseUploadedFile } from "@/lib/helpers/file-parsers";
import { logger } from "@/lib/helpers/logger";
import {
  ActionError,
  activeOrganizationActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";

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

    const learners = rows.map((row) => ({
      name: row.name,
      email: row.email,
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
    await undoSeatAssignment({
      organizationId: ctx.organization.id,
      courseId,
      seatId,
    });

    revalidatePath(`/dashboard/courses/${courseId}/seats`);

    return {
      data: seatId,
    };
  });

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

    const product = await retrieveProduct(course.stripeProductId);
    const durationDays = parseDurationDays(product.metadata);

    const emptySeats = await createEmptySeats({
      organizationId,
      courseId,
      count: seats,
      durationDays,
    });

    logger.info(
      `Created ${emptySeats.count} empty seats for ${organizationId}`,
    );

    revalidateOrganizationSeats(organizationId);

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

    if (dbSeats.some((seat) => seat.state !== "available")) {
      throw new ActionError("Only unassigned seats can be deleted");
    }

    const deletedSeats = await deleteUnclaimedSeatsByIds(
      seats.map((seat) => seat.id),
    );

    revalidateOrganizationSeats(organizationId);

    if (deletedSeats.count < dbSeats.length) {
      logger.warning(
        `Deleted ${deletedSeats.count} of ${dbSeats.length} seats; the rest were assigned meanwhile`,
      );
      throw new ActionError(
        "Some seats were assigned while you deleted them. They were kept.",
      );
    }

    logger.info(`Seats deleted: ${dbSeats.map((seat) => seat.id).join(", ")}`);

    return { seats: deletedSeats };
  });

async function revokeSeat(seatId: string) {
  const seat = await getSeatById(seatId);

  if (!seat) {
    logger.error(`Seat not found for ${seatId}`);
    throw new ActionError("Seat not found");
  }

  switch (seat.state) {
    case "available":
      throw new ActionError("Seat is not assigned to any learner");
    case "expired":
      throw new ActionError("Cannot revoke an expired seat");
    case "assigned":
      break;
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

  const updatedSeat = await updateSeatById(seatId, releasedSeatData);

  logger.info(`Revoked seat ${seatId} from learner: ${learner.id}`);

  return updatedSeat;
}

function revalidateOrganizationSeats(organizationId: string) {
  revalidatePath(`/admin/organizations/${organizationId}`);
  revalidatePath(`/admin/organizations/${organizationId}/seats`);
}

export const revokeSeatAction = sysAdminActionClient
  .inputSchema(revokeSeatSchema)
  .action(async ({ parsedInput }) => {
    const updatedSeat = await revokeSeat(parsedInput.seatId);

    revalidateOrganizationSeats(updatedSeat.organizationId);

    return { seat: updatedSeat };
  });

export const revokeSeatsAction = sysAdminActionClient
  .inputSchema(revokeSeatsSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, seats } = parsedInput;

    const revokedSeats = [];

    try {
      for (const seat of seats) {
        revokedSeats.push(await revokeSeat(seat.id));
      }
    } finally {
      revalidateOrganizationSeats(organizationId);
    }

    return { seats: revokedSeats };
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

    if (seat.state !== "available") {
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

    const result = await claimAndGrantSeat({ seatId, learner, course });

    if (result === "seat_taken") {
      logger.error(`Seat already assigned for ${seatId}`);
      throw new ActionError("Seat already assigned");
    }

    if (result === "grant_failed") {
      throw new ActionError("Failed to assign seat");
    }

    logger.info(`Seat for ${learner.id} assigned in Kajabi`);

    const assignedSeat = await getSeatById(seatId);

    logger.info(`Seat ${seatId} assigned to ${learner.id}`);

    revalidateOrganizationSeats(seat.organizationId);

    return {
      assignedSeat,
    };
  });
