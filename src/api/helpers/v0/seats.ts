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
        await grantStripeOffer(course, learner);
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
