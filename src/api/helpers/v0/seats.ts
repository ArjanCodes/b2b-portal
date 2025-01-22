import { environment } from "@/config";
import { createLearner, searchLearners } from "@/lib/crud/learners";
import { getSeatById, updateSeatsById } from "@/lib/crud/seats";
import { grantStripeOffer } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import { Course, Learner, Seat } from "@prisma/client";
export const getOrCreateLearners = async (
  input: { name: string; email: string }[],
  organizationId: string,
) => {
  const learners = await searchLearners({
    organizationId: organizationId,
    email: {
      in: input.map((seat) => seat.email),
    },
  });

  if (learners.length < input.length) {
    // Create learners that do not exist
    logger.info(`Not all learners exist for ${organizationId}, creating them`);
    const newLearners = input.filter(
      (seat) => !learners.some((learner) => learner.email === seat.email),
    );

    for (const learner of newLearners) {
      const newLearner = await createLearner({
        organizationId: organizationId,
        email: learner.email,
        name: learner.name,
      });
      logger.info(`Created learner ${newLearner.id} for ${organizationId}`);
      learners.push(newLearner);
    }
  }

  return learners;
};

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

      if (environment !== "development") {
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
