import { environment } from "@/config";
import { getSeatById, updateSeatsById } from "@/lib/crud/seats";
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
    seatsToBeAssigned.map(async (id) => {
      const availableSeat = availableSeats.pop();
      if (!availableSeat) return null;

      const learner = learners.find((learner) => learner.id === id);
      if (!learner) return null;

      if (environment === "production") {
        await grantStripeOffer(course, learner);
      }

      await updateSeatsById([availableSeat.id], {
        learnerId: id,
        assignedAt: new Date(),
      });

      const seat = await getSeatById(availableSeat.id);
      logger.info(`Assigned seat ${seat!.id} to learner ${id}`);

      return {
        id: seat!.id,
        learner: {
          id: id,
          name: learner.name,
          email: learner.email,
        },
        assignedAt: seat!.assignedAt,
      };
    }),
  );
}
