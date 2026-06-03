import { updateSeatById } from "@/features/seats/db";
import { grantStripeOffer } from "@/features/seats/kajabi";
import { logger } from "@/lib/helpers/logger";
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

      logger.info(
        `Granting Stripe offer for course ${course.id} to learner ${learner.id}`,
      );
      const result = await grantStripeOffer({
        stripeProductId: course.stripeProductId,
        name: learner.name,
        email: learner.email,
      });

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

      const seat = await updateSeatById(
        availableSeat.id,
        {
          learnerId,
          assignedAt: new Date(),
        },
        {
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
        },
      );

      logger.info(`Assigned seat ${seat.id} to learner ${learnerId}`);

      return seat;
    }),
  );
}
