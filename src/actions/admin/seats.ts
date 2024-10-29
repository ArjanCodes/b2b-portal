"use server";

import { environment } from "@/config";
import { getCourseById } from "@/lib/crud/courses";
import { getOrganizationById } from "@/lib/crud/organizations";
import {
  createSeats,
  deleteSeats,
  getSeatById,
  searchSeats,
  updateSeatById,
} from "@/lib/crud/seats";
import { grantProduct, KajabiProduct, revokeProduct } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import {
  assignSeatSchema,
  createEmptySeatsSchema,
  deleteSeatsSchema,
} from "@/validations/admin/seats";
import { revalidatePath } from "next/cache";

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
        name: "",
        email: "",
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

    // If there are assigned seats, revoke the product in Kajabi
    if (environment === "production") {
      const assignedSeats = dbSeats.filter((seat) => seat.assignedAt);

      if (assignedSeats.length === 0) {
        logger.error(
          `No assigned seats found for ${seats.map((seat) => seat.id)}`,
        );
        throw new ActionError("No assigned seats found");
      }

      await Promise.all(
        assignedSeats.map(async (seat) => {
          const course = await getCourseById(seat.courseId);

          if (!course) {
            logger.error(`Course not found for ${seat.courseId}`);
            throw new ActionError("Course not found");
          }

          if (!seat.email || !seat.name) {
            logger.error(`Seat not assigned for ${seat.id}`);
            throw new ActionError("Seat not assigned");
          }

          await revokeProduct(
            course?.name as KajabiProduct,
            seat.name?.split(" ")[0],
            seat.name?.split(" ")[1],
            seat.email,
          );

          logger.info(`Seat for ${seat.email} revoked in Kajabi`);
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

export const assignSeatAction = sysAdminActionClient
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

    if (seat.assignedAt) {
      logger.error(`Seat already assigned for ${seatId}`);
      throw new ActionError("Seat already assigned");
    }

    // First assign the seat in Kajabi
    if (environment === "production") {
      if (!seat.email || !seat.name) {
        logger.error(`Seat not assigned for ${seatId}`);
        throw new ActionError("Seat not assigned");
      }

      const firstName = seat.name?.split(" ")[0];
      const lastName = seat.name?.split(" ")[1];

      await grantProduct(
        course.name as KajabiProduct,
        firstName,
        lastName,
        seat.email,
      );

      logger.info(`Seat for ${seat.email} assigned in Kajabi`);
    }

    // Assign seat
    const assignedSeat = await updateSeatById(seatId, {
      name,
      email,
      assignedAt: new Date(),
    });

    logger.info(`Seat ${seatId} assigned to ${email}`);

    return {
      assignedSeat,
    };
  });
