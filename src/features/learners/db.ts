import { Prisma } from "@prisma/client";
import { classifySeats } from "@/features/seats/term";
import db from "@/lib/db";

export const learnerApiSelect = Prisma.validator<Prisma.LearnerSelect>()({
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
});

export const getLearnersByOrganization = async (organizationId: string) => {
  return db.learner.findMany({
    where: { organizationId },
  });
};

export const countLearnersByOrganization = async (organizationId: string) => {
  return db.learner.count({
    where: { organizationId },
  });
};

export const getLearnerById = async (id: string) => {
  return db.learner.findUnique({
    where: { id },
  });
};

export const getLearnersByIds = async (ids: string[]) => {
  return db.learner.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, email: true },
  });
};

export const getOrganizationLearnersByIds = async (
  organizationId: string,
  ids: string[],
) => {
  return db.learner.findMany({
    where: { organizationId, id: { in: ids } },
    select: { id: true, name: true, email: true },
  });
};

export const getLearnersByEmails = async (
  emails: string[],
  organizationId: string,
) => {
  return db.learner.findMany({
    where: { organizationId, email: { in: emails } },
    select: { email: true },
  });
};

export const getLearnerByEmail = async (
  email: string,
  organizationId: string,
) => {
  return db.learner.findUnique({
    where: { email_organizationId: { email, organizationId } },
  });
};

export const getLearnersForApi = async (organizationId: string) => {
  return db.learner.findMany({
    where: { organizationId },
    select: learnerApiSelect,
  });
};

export const getLearnerForApi = async (id: string, organizationId: string) => {
  return db.learner.findFirst({
    where: { id, organizationId },
    select: learnerApiSelect,
  });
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
      createdAt: true,
      seats: {
        include: {
          course: { select: { id: true, name: true } },
        },
      },
    },
  });

  const now = new Date();

  return learners.map((learner) => ({
    ...learner,
    seats: classifySeats(learner.seats, now),
  }));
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
          course: { select: { id: true, name: true } },
        },
        where: {
          assignedAt: {
            not: null,
          },
        },
      },
    },
  });

  if (!learner) {
    return null;
  }

  return {
    ...learner,
    seats: classifySeats(learner.seats),
  };
};

export const createLearner = async (data: {
  name: string;
  email: string;
  organizationId: string;
}) => {
  return db.learner.create({
    data,
  });
};

export const createLearnerForApi = async (data: {
  name: string;
  email: string;
  organizationId: string;
}) => {
  return db.learner.create({
    data,
    select: learnerApiSelect,
  });
};

export const updateLearnerById = async (
  id: string,
  data: Prisma.XOR<
    Prisma.LearnerUpdateInput,
    Prisma.LearnerUncheckedUpdateInput
  >,
) => {
  return db.learner.update({
    where: { id },
    data,
  });
};

export const updateLearnerForApi = async (
  id: string,
  data: Prisma.XOR<
    Prisma.LearnerUpdateInput,
    Prisma.LearnerUncheckedUpdateInput
  >,
) => {
  return db.learner.update({
    where: { id },
    data,
    select: learnerApiSelect,
  });
};

export const upsertLearner = async ({
  name,
  email,
  organizationId,
}: {
  name: string;
  email: string;
  organizationId: string;
}) => {
  return db.learner.upsert({
    where: {
      email_organizationId: { email, organizationId },
    },
    create: { name, email, organizationId },
    update: { name },
  });
};

export const deleteLearnerById = async (id: string) => {
  return db.learner.delete({
    where: { id },
  });
};
