"use server";

import { config } from "@/config";
import {
  createSeats,
  deleteSeats,
  getSeatById,
  searchSeats,
  updateSeatById,
} from "@/features/seats/db";
import { grantStripeOffer, revokeStripeOffer } from "@/features/seats/kajabi";
import {
  assignSeatActionSchema,
  assignSeatSchema,
  bulkSeatAssignmentSchema,
  createEmptySeatsSchema,
  deleteSeatsSchema,
  revokeSeatSchema,
  unassignSeatActionSchema,
} from "@/features/seats/schema";
import { getCourseById } from "@/features/courses/db";
import {
  createLearner,
  getLearnerByEmail,
  getLearnerById,
} from "@/features/learners/db";
import { getOrganizationById } from "@/features/organizations/db";
import { serverSideFetch } from "@/lib/helpers/fetch";
import { parseCsv, parseXlsx } from "@/lib/helpers/file-parsers";
import { logger } from "@/lib/helpers/logger";
import {
  ActionError,
  activeOrganizationActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";
import { Seat } from "@prisma/client";
import { revalidatePath } from "next/cache";

// --- dashboard (was actions/seat/index.ts) ---

export const assignSeatAction = activeOrganizationActionClient
  .schema(assignSeatActionSchema)
  .action(async ({ parsedInput: { seats, courseId } }) => {
    const response = await serverSideFetch(
      `/api/v0/courses/${courseId}/seats`,
      {
        method: "POST",
        body: JSON.stringify(seats),
      },
    );

    if (!response.ok) {
      const { error } = (await response.json()) as {
        error?: string;
      };

      throw new ActionError(error || "Failed to assign seat(s)");
    }

    const assignedSeats = (await response.json()) as Seat[];

    revalidatePath(`/dashboard/courses/${courseId}/seats`);

    return {
      data: assignedSeats,
    };
  });

export const bulkSeatAssignmentAction = activeOrganizationActionClient
  .schema(bulkSeatAssignmentSchema)
  .action(async ({ parsedInput: { bulkUpload, courseId } }) => {
    const file = bulkUpload;

    // Check if file is csv or xlsx
    const isCSV = file.type === "text/csv";
    const isXLSX =
      file.type ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    let seats: Record<string, string>[] = [];

    if (isCSV) {
      seats = await parseCsv(file, {
        selectedColumns: ["name", "email"],
        delimiter: ",",
      });
    } else if (isXLSX) {
      seats = await parseXlsx(file, {
        selectedColumns: ["name", "email"],
      });
    } else {
      throw new ActionError("File type not supported");
    }

    if (seats.length === 0) {
      throw new ActionError("No seats found in file");
    }

    const response = await serverSideFetch(
      `/api/v0/courses/${courseId}/seats`,
      {
        method: "POST",
        body: JSON.stringify(seats),
      },
    );

    if (!response.ok) {
      const { error } = (await response.json()) as { error?: string };

      throw new ActionError(error || "Failed to assign seat(s)");
    }

    const newSeats = (await response.json()) as Seat[];

    revalidatePath(`/dashboard/courses/${courseId}/seats`);

    return {
      data: newSeats,
    };
  });

export const unassignSeatAction = activeOrganizationActionClient
  .schema(unassignSeatActionSchema)
  .action(async ({ parsedInput: { seatId, courseId } }) => {
    // Check if seat is assigned
    const seat = await getSeatById(seatId);

    if (!seat) {
      throw new ActionError("Seat not found");
    }

    if (!seat.assignedAt) {
      throw new ActionError("Seat is not assigned");
    }

    // Check if grace period has ended
    if (
      seat.assignedAt.getTime() +
        config.seats.gracePeriodHours * 60 * 60 * 1000 <
      Date.now()
    ) {
      throw new ActionError("Grace period has ended");
    }

    const response = await serverSideFetch(
      `/api/v0/courses/${courseId}/seats/${seatId}`,
      {
        method: "DELETE",
      },
    );

    if (!response.ok) {
      throw new ActionError("Failed to unassign seat");
    }

    revalidatePath(`/dashboard/courses/${courseId}/seats`);

    return {
      data: seatId,
    };
  });

// --- admin (was actions/admin/seats.ts) ---

export const createEmptySeatsAction = sysAdminActionClient
  .schema(createEmptySeatsSchema)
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
  .schema(deleteSeatsSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, seats } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const dbSeats = await searchSeats({
      id: {
        in: seats.map((seat) => seat.id),
      },
    });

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

    const deletedSeats = await deleteSeats({
      id: {
        in: seats.map((seat) => seat.id),
      },
    });

    if (deletedSeats.count === 0) {
      logger.error(`Seats not found for ${seats.map((seat) => seat.id)}`);
      throw new ActionError("Seats not found");
    }

    logger.info(`Seats deleted: ${dbSeats.map((seat) => seat.id).join(", ")}`);

    revalidatePath(`/admin/organizations/${organizationId}`);

    return { seats: deletedSeats };
  });

export const revokeSeatAction = sysAdminActionClient
  .schema(revokeSeatSchema)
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
  .schema(assignSeatSchema)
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

    await grantStripeOffer({
      stripeProductId: course.stripeProductId,
      name: learner.name,
      email: learner.email,
    });
    logger.info(`Seat for ${learner.id} assigned in Kajabi`);

    // Assign seat
    const assignedSeat = await updateSeatById(seatId, {
      learnerId: learner.id,
      assignedAt: new Date(),
    });

    logger.info(`Seat ${seatId} assigned to ${learner.id}`);

    return {
      assignedSeat,
    };
  });
