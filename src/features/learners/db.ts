import type { Prisma } from "@prisma/client";
import db from "@/lib/db";

export const searchLearners = async (
  where: Prisma.LearnerWhereInput,
  options?: {
    select?: Prisma.LearnerSelect;
    take?: Prisma.LearnerCountArgs["take"];
    skip?: Prisma.LearnerCountArgs["skip"];
    orderBy?: Prisma.LearnerCountArgs["orderBy"];
  },
) => {
  const learners = await db.learner.findMany({
    where,
    ...options,
  });

  return learners;
};

export const getLearnerById = async (
  id: string,
  options?: { select?: Prisma.LearnerSelect },
) => {
  const learner = await db.learner.findUnique({
    where: { id },
    ...options,
  });

  return learner;
};

export const getLearner = async <T extends Prisma.LearnerFindFirstArgs>(
  args: Prisma.SelectSubset<T, Prisma.LearnerFindFirstArgs>,
) => {
  const learner = await db.learner.findFirst(args);

  return learner;
};
export const getLearnerByEmail = async (
  email: string,
  organizationId: string,
) => {
  const learner = await db.learner.findUnique({
    where: { email_organizationId: { email, organizationId } },
  });

  return learner;
};

export const getLearnersWithSeats = async (organizationId: string) => {
  const learners = await db.learner.findMany({
    where: {
      organizationId,
    },
    select: {
      id: true,
      name: true,
      email: true,
      seats: {
        include: {
          course: true,
        },
      },
    },
  });

  return learners;
};

export const getLearnerWithAssignedSeats = async (
  id: string,
  organizationId: string,
) => {
  const learner = await db.learner.findUnique({
    where: {
      id,
      organizationId,
    },
    select: {
      id: true,
      name: true,
      email: true,
      seats: {
        include: {
          course: true,
        },
        where: {
          assignedAt: {
            not: null,
          },
        },
      },
    },
  });

  return learner;
};

export const updateLearnerById = async (
  id: string,
  data: Prisma.XOR<
    Prisma.LearnerUpdateInput,
    Prisma.LearnerUncheckedUpdateInput
  >,
  options?: { select?: Prisma.LearnerSelect },
) => {
  const learner = await db.learner.update({
    where: { id },
    data,
    ...options,
  });

  return learner;
};

export const upsertLearner = async (args: Prisma.LearnerUpsertArgs) => {
  const learner = await db.learner.upsert(args);

  return learner;
};

export const updateLearnersById = async (
  ids: string[],
  data: Prisma.LearnerUpdateInput,
) => {
  const learners = await db.learner.updateMany({
    where: {
      id: {
        in: ids,
      },
    },
    data,
  });

  return learners;
};

export const createLearner = async (
  data: Prisma.XOR<
    Prisma.LearnerCreateInput,
    Prisma.LearnerUncheckedCreateInput
  >,
  options?: { select?: Prisma.LearnerSelect },
) => {
  const learner = await db.learner.create({
    data,
    ...options,
  });

  return learner;
};

export const createLearners = async (data: Prisma.LearnerCreateManyInput[]) => {
  const learners = await db.learner.createMany({
    data,
  });

  return learners;
};

export const deleteLearnerById = async (id: string) => {
  const learner = await db.learner.delete({
    where: { id },
  });

  return learner;
};

export const deleteLearners = async (where: Prisma.LearnerWhereInput) => {
  const learners = await db.learner.deleteMany({
    where,
  });

  return learners;
};
