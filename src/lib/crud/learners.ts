import { Prisma } from "@prisma/client";
import db from "../db";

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
    select: options?.select,
    take: options?.take,
    skip: options?.skip,
    orderBy: options?.orderBy,
  });

  return learners;
};

export const getLearnerById = async (id: string) => {
  const learner = await db.learner.findUnique({
    where: { id },
  });

  return learner;
};

export const updateLearnerById = async (
  id: string,
  data: Prisma.XOR<
    Prisma.LearnerUpdateInput,
    Prisma.LearnerUncheckedUpdateInput
  >,
) => {
  const learner = await db.learner.update({
    where: { id },
    data,
  });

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

export const createLearner = async (data: Prisma.LearnerCreateInput) => {
  const learner = await db.learner.create({
    data,
  });

  return learner;
};

export const createLearners = async (data: Prisma.LearnerCreateManyInput[]) => {
  const learners = await db.learner.createMany({
    data,
  });

  return learners;
};

export const deleteLearners = async (where: Prisma.LearnerWhereInput) => {
  const learners = await db.learner.deleteMany({
    where,
  });

  return learners;
};
