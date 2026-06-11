import type { Prisma } from "@prisma/client";
import db from "@/lib/db";

export const searchLearners = async <
  T extends Omit<Prisma.LearnerFindManyArgs, "where"> = object,
>(
  where: Prisma.LearnerWhereInput,
  options?: Prisma.SelectSubset<T, Omit<Prisma.LearnerFindManyArgs, "where">>,
) => {
  const learners = await db.learner.findMany({
    where,
    ...(options as Prisma.LearnerFindManyArgs),
  });

  return learners as Prisma.LearnerGetPayload<T>[];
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

export const updateLearnerById = async <
  T extends Omit<Prisma.LearnerUpdateArgs, "where" | "data"> = object,
>(
  id: string,
  data: Prisma.XOR<
    Prisma.LearnerUpdateInput,
    Prisma.LearnerUncheckedUpdateInput
  >,
  options?: Prisma.SelectSubset<
    T,
    Omit<Prisma.LearnerUpdateArgs, "where" | "data">
  >,
) => {
  const learner = await db.learner.update({
    where: { id },
    data,
    ...(options as Omit<Prisma.LearnerUpdateArgs, "where" | "data">),
  });

  return learner as Prisma.LearnerGetPayload<T>;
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

export const createLearner = async <
  T extends Omit<Prisma.LearnerCreateArgs, "data"> = object,
>(
  data: Prisma.XOR<
    Prisma.LearnerCreateInput,
    Prisma.LearnerUncheckedCreateInput
  >,
  options?: Prisma.SelectSubset<T, Omit<Prisma.LearnerCreateArgs, "data">>,
) => {
  const learner = await db.learner.create({
    data,
    ...(options as Omit<Prisma.LearnerCreateArgs, "data">),
  });

  return learner as Prisma.LearnerGetPayload<T>;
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
