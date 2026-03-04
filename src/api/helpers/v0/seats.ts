import { environment } from "@/config";
import db from "@/lib/db";
import { grantStripeOffer } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import { Course, Learner, Seat } from "@prisma/client";

export async function assignSeats({
  seatsToBeAssigned,
  availableSeats,
  learners,
  course,
}: {
  seatsToBeAssigned: string[];
  availableSeats: Seat[];
  learners: Learner[];
  course: Course;
}) {
  return Promise.all(
    seatsToBeAssigned.map(async (learnerId) => {
      const availableSeat = availableSeats.pop();
      if (!availableSeat) return null;

      const learner = learners.find((learner) => learner.id === learnerId);
      if (!learner) return null;

      if (environment === "production") {
        logger.info(
          `Granting Stripe offer for course ${course.id} to learner ${learner.id}`,
        );
        const result = await grantStripeOffer({ stripeProductId: course.stripeProductId, name: learner.name, email: learner.email });

        if (!result.success) {
          logger.error(
            `Failed to grant Stripe offer for course ${course.id} to learner ${learner.id}`,
          );
          throw new Error(
            `Failed to grant Stripe offer for course ${course.id} to learner ${learner.id}`,
          );
        }

        logger.info(
          `Successfully granted Stripe offer for course ${course.id} to learner ${learner.id}`,
        );
      }

      const seat = await db.seat.update({
        where: { id: availableSeat.id },
        data: {
          learnerId,
          assignedAt: new Date(),
        },
        select: {
          id: true,
          learner: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          assignedAt: true,
        },
      });

      logger.info(`Assigned seat ${seat.id} to learner ${learnerId}`);

      return seat;
    }),
  );
}

export const validateMetadata = (metadata: any): Record<string, any> => {
  if (!metadata) {
    return {};
  }
  if (typeof metadata === "object" && metadata !== null) {
    return metadata;
  }
  try {
    return JSON.parse(metadata);
  } catch {
    logger.warning("Could not parse metadata:", metadata);
    return {};
  }
};

export const updateSeatMetadata = async (
  id: string,
  data: {
    metadata?: Record<string, any>;
  },
) => {
  // Get current learner
  const seat = await db.seat.findUnique({
    where: { id },
  });

  if (!seat) {
    throw new Error(`Seat with id ${id} not found`);
  }

  let updatedMetadata: Record<string, any> = {};
  if (data.metadata) {
    // Parse current metadata
    const currentMetadata = validateMetadata(seat.metadata);

    // Update metadata: unset keys with value null, update the rest
    updatedMetadata = { ...currentMetadata };
    for (const [key, value] of Object.entries(data.metadata)) {
      if (value === null || value === undefined) {
        delete updatedMetadata[key];
      } else {
        updatedMetadata[key] = value;
      }
    }
  }

  // Update learner with new metadata
  return await db.seat.update({
    where: { id },
    data: { metadata: updatedMetadata },
    select: {
      id: true,
      metadata: true,
      learner: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      course: {
        select: {
          id: true,
          name: true,
        },
      },
      assignedAt: true,
    },
  });
};
