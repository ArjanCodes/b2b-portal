import db from "@/lib/db";
import { logger } from "@/lib/logger";
import { Prisma } from "@prisma/client";

export const getOrCreateLearners = async (
  input: { name: string; email: string }[],
  organizationId: string,
) => {
  const learners = await db.learner.findMany({
    where: {
      organizationId: organizationId,
      email: {
        in: input.map((seat) => seat.email),
      },
    },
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
  });

  if (learners.length < input.length) {
    // Create learners that do not exist
    logger.info(`Not all learners exist for ${organizationId}, creating them`);
    const newLearners = input.filter(
      (seat) => !learners.some((learner) => learner.email === seat.email),
    );

    for (const learner of newLearners) {
      const newLearner = await db.learner.create({
        data: {
          organizationId: organizationId,
          email: learner.email,
          name: learner.name,
        },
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
      });
      logger.info(`Created learner ${newLearner.id} for ${organizationId}`);
      learners.push(newLearner);
    }
  }

  return learners;
};

// Metadata helpers
export const validateMetadata = (
  metadata: unknown,
): Record<string, unknown> => {
  if (!metadata) {
    return {};
  }
  if (
    typeof metadata === "object" &&
    metadata !== null &&
    !Array.isArray(metadata)
  ) {
    return metadata as Record<string, unknown>;
  }
  if (typeof metadata === "string") {
    try {
      const parsed = JSON.parse(metadata);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      logger.warning("Could not parse metadata:", metadata);
      return {};
    }
  }
  return {};
};

export const updateLearner = async (
  id: string,
  data: Prisma.XOR<
    Prisma.LearnerUpdateInput,
    Prisma.LearnerUncheckedUpdateInput
  >,
) => {
  // Get current learner
  const learner = await db.learner.findUnique({
    where: { id: id },
  });

  if (!learner) {
    throw new Error(`Learner with id ${id} not found`);
  }

  let updatedMetadata: Record<string, unknown> = {};
  if (data.metadata) {
    // Parse current metadata
    const currentMetadata = validateMetadata(learner.metadata);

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
  return await db.learner.update({
    where: { id: id },
    data: {
      name: data.name ?? learner.name,
      email: data.email ?? learner.email,
      metadata: updatedMetadata as Prisma.InputJsonValue,
    },
    select: {
      id: true,
      name: true,
      email: true,
      metadata: true,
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
    },
  });
};
