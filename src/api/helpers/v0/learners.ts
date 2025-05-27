import { createLearner, searchLearners } from "@/lib/crud/learners";
import { logger } from "@/lib/logger";

export const getOrCreateLearners = async (
  input: { name: string; email: string }[],
  organizationId: string,
) => {
  const learners = (await searchLearners(
    {
      organizationId: organizationId,
      email: {
        in: input.map((seat) => seat.email),
      },
    },
    {
      select: {
        id: true,
        name: true,
        email: true,
        seats: {
          select: {
            id: true,
            course: {
              select: {
                id: true,
                name: true,
              },
            },
            assignedAt: true,
          },
        },
        metadata: true,
      },
    },
  )) as any;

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
