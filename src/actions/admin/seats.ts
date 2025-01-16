"use server";

import { environment } from "@/config";
import { getCourseById } from "@/lib/crud/courses";
import {
  createLearner,
  getLearnerByEmail,
  getLearnerById,
} from "@/lib/crud/learners";
import { getOrganizationById } from "@/lib/crud/organizations";
import {
  createSeats,
  deleteSeats,
  getSeatById,
  searchSeats,
  updateSeatById,
} from "@/lib/crud/seats";
import { grantOffer, revokeOffer } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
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

    // If there are assigned seats, revoke the product in Kajabi
    if (environment !== "development") {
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

          if (!seat.learnerId) {
            logger.error(`Seat not assigned for ${seat.id}`);
            throw new ActionError("Seat not assigned");
          }

          const learner = await getLearnerById(seat.learnerId);

          if (!learner) {
            logger.error(`Learner not found for ${seat.learnerId}`);
            throw new ActionError(`Learner not found for ${seat.learnerId}`);
          }

          const stripeProduct = await stripe.products.retrieve(
            course.stripeProductId,
          );

          if (!stripeProduct) {
            logger.error(
              `Stripe product not found for ${course.stripeProductId}`,
            );
            throw new ActionError(
              `Stripe product not found for ${course.stripeProductId}`,
            );
          }

          const { activation_id, offer_id } = stripeProduct.metadata;

          if (!activation_id || !offer_id) {
            logger.error(
              `Activation or offer not found for ${course.stripeProductId}`,
            );
            throw new ActionError(
              `Activation or offer not found for ${course.stripeProductId}`,
            );
          }

          await revokeOffer(offer_id, activation_id, {
            name: learner.name,
            email: learner.email,
          });

          logger.info(`Seat for ${learner.email} revoked in Kajabi`);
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

    if (seat.assignedAt && seat.learnerId) {
      logger.error(`Seat already assigned for ${seatId}`);
      throw new ActionError("Seat already assigned");
    }

    let learner = await getLearnerByEmail(email);

    if (!learner) {
      learner = await createLearner({
        organizationId: seat.organizationId,
        email,
        name,
      });
      logger.info(`Created learner ${learner.id} for ${email}`);
    }

    // First assign the seat in Kajabi
    if (environment !== "development") {
      const stripeProduct = await stripe.products.retrieve(
        course.stripeProductId,
      );

      if (!stripeProduct) {
        logger.error(`Stripe product not found for ${course.stripeProductId}`);
        throw new ActionError(
          `Stripe product not found for ${course.stripeProductId}`,
        );
      }

      const { activation_id, offer_id } = stripeProduct.metadata;

      if (!activation_id || !offer_id) {
        logger.error(
          `Activation or offer not found for ${course.stripeProductId}`,
        );
        throw new ActionError(
          `Activation or offer not found for ${course.stripeProductId}`,
        );
      }

      await grantOffer(offer_id, activation_id, {
        name: learner.name,
        email: learner.email,
      });

      logger.info(`Seat for ${learner.email} assigned in Kajabi`);
    }

    // Assign seat
    const assignedSeat = await updateSeatById(seatId, {
      learnerId: learner.id,
      assignedAt: new Date(),
    });

    logger.info(`Seat ${seatId} assigned to ${email}`);

    return {
      assignedSeat,
    };
  });
