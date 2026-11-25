import type { Course, Learner, Organization, Seat } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import {
  getAvailableCoursesForLearner,
  releaseSeatsForLearnerDeletion,
  toLearnerSeatSummary,
  toLearnerTableRows,
} from "@/features/learners/core";
import { upsertLearner } from "@/features/learners/db";
import { claimAndGrantSeat } from "@/features/seats/core";
import { classifySeat } from "@/features/seats/term";
import { DomainError } from "@/lib/errors";
import {
  db,
  kajabiOffersOf,
  seedEmptySeats,
  seedGrantableCourse,
  seedOrganization,
} from "../../../tests/helpers/unit";

const HOUR = 60 * 60 * 1000;

function makeSeat(overrides: Partial<Seat> = {}) {
  return classifySeat({
    id: "seat_1",
    organizationId: "org_1",
    courseId: "course_1",
    learnerId: "learner_1",
    assignedAt: new Date(),
    durationDays: null,
    expiresAt: null,
    stripeInvoiceId: null,
    metadata: null,
    ...overrides,
  });
}

function makeCourse(overrides: Partial<Course> = {}): Course {
  return {
    id: "course_1",
    slug: "course-1",
    stripeProductId: "prod_1",
    name: "Course 1",
    description: null,
    imageUrl: null,
    metadata: null,
    archived: false,
    prices: [],
    ...overrides,
  };
}

describe("toLearnerTableRows", () => {
  it("excludes courses from expired seats", () => {
    const createdAt = new Date("2026-01-01");
    const learners: Parameters<typeof toLearnerTableRows>[0] = [
      {
        id: "learner_1",
        name: "John Doe",
        email: "john@example.com",
        createdAt,
        seats: [
          {
            ...makeSeat({ id: "active" }),
            course: makeCourse({ id: "course_1", name: "Active Course" }),
          },
          {
            ...makeSeat({
              id: "expired",
              expiresAt: new Date(Date.now() - 1000),
            }),
            course: makeCourse({ id: "course_2", name: "Expired Course" }),
          },
        ],
      },
    ];

    const rows = toLearnerTableRows(learners);

    expect(rows).toEqual([
      {
        id: "learner_1",
        name: "John Doe",
        email: "john@example.com",
        createdAt,
        courses: ["Active Course"],
      },
    ]);
  });
});

describe("releaseSeatsForLearnerDeletion", () => {
  let organization: Organization;
  let course: Course;
  let offerId: string;
  let learner: Learner;

  beforeEach(async () => {
    organization = await seedOrganization();
    ({ course, offerId } = await seedGrantableCourse());
    learner = await upsertLearner({
      name: "John Doe",
      email: "john@example.com",
      organizationId: organization.id,
    });
  });

  const grantSeat = async (seat: Seat) => {
    expect(await claimAndGrantSeat({ seatId: seat.id, learner, course })).toBe(
      "granted",
    );
  };

  const age = (seat: Seat, data: Partial<Seat>) =>
    db.seat.update({ where: { id: seat.id }, data });

  const learnerSeats = () =>
    db.seat.findMany({
      where: { learnerId: learner.id },
      orderBy: { id: "asc" },
    });

  it("releases a seat inside the grace period and revokes its Kajabi grant", async () => {
    const [seat] = await seedEmptySeats(organization.id, course.id, 1);
    await grantSeat(seat);

    await releaseSeatsForLearnerDeletion(learner.id, organization.id);

    expect(await learnerSeats()).toEqual([]);
    expect(kajabiOffersOf(learner.email)).toEqual([]);
  });

  it("refuses when a seat is past the grace period and changes no seat", async () => {
    const [recent, old] = await seedEmptySeats(organization.id, course.id, 2);
    await grantSeat(recent);
    await grantSeat(old);
    await age(old, { assignedAt: new Date(Date.now() - 25 * HOUR) });
    const before = await learnerSeats();

    await expect(
      releaseSeatsForLearnerDeletion(learner.id, organization.id),
    ).rejects.toThrow(DomainError);

    expect(await learnerSeats()).toEqual(before);
    expect(kajabiOffersOf(learner.email)).toEqual([offerId]);
  });

  it("ignores expired seats: does not block deletion and does not release them", async () => {
    const [expired] = await seedEmptySeats(organization.id, course.id, 1);
    await grantSeat(expired);
    await age(expired, {
      assignedAt: new Date(Date.now() - 30 * 24 * HOUR),
      expiresAt: new Date(Date.now() - 1000),
    });

    await releaseSeatsForLearnerDeletion(learner.id, organization.id);

    expect(await learnerSeats()).toMatchObject([{ id: expired.id }]);
  });

  it("releases only the non-expired seats when a learner has both", async () => {
    const [active, expired] = await seedEmptySeats(
      organization.id,
      course.id,
      2,
    );
    await grantSeat(active);
    await grantSeat(expired);
    await age(expired, { expiresAt: new Date(Date.now() - 1000) });

    await releaseSeatsForLearnerDeletion(learner.id, organization.id);

    expect(await learnerSeats()).toMatchObject([{ id: expired.id }]);
  });
});

describe("toLearnerSeatSummary", () => {
  it("reports no active assigned seats when every seat has expired while keeping expired seats visible", () => {
    const expiredAt = new Date(Date.now() - 1000);
    const assignedAt = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000);
    const summary = toLearnerSeatSummary([
      classifySeat({
        ...makeSeat({
          id: "expired_1",
          assignedAt,
          durationDays: 365,
          expiresAt: expiredAt,
        }),
        course: makeCourse({ id: "course_1", name: "Expired Course" }),
      }),
    ]);

    expect(summary.hasAssignedSeats).toBe(false);
    expect(summary.activeCourseIds).toEqual([]);
    expect(summary.currentSeats).toEqual([
      {
        id: "expired_1",
        course: { id: "course_1", name: "Expired Course" },
        assignedAt,
        durationDays: 365,
        expiresAt: expiredAt,
      },
    ]);
  });

  it("reports active assigned seats when at least one seat has not expired", () => {
    const summary = toLearnerSeatSummary([
      classifySeat({
        ...makeSeat({
          id: "active_1",
          courseId: "course_1",
        }),
        course: makeCourse({ id: "course_1", name: "Active Course" }),
      }),
      classifySeat({
        ...makeSeat({
          id: "expired_1",
          courseId: "course_2",
          expiresAt: new Date(Date.now() - 1000),
        }),
        course: makeCourse({ id: "course_2", name: "Expired Course" }),
      }),
    ]);

    expect(summary.hasAssignedSeats).toBe(true);
    expect(summary.activeCourseIds).toEqual(["course_1"]);
    expect(summary.currentSeats).toHaveLength(2);
  });
});

describe("getAvailableCoursesForLearner", () => {
  it("counts only available seats and excludes assigned and expired seats", async () => {
    const organization = await seedOrganization();
    const { course: first } = await seedGrantableCourse();
    const { course: second } = await seedGrantableCourse();
    await db.course.update({
      where: { id: second.id },
      data: { name: "Course 2" },
    });
    const learner = await upsertLearner({
      name: "John Doe",
      email: "john@example.com",
      organizationId: organization.id,
    });
    const [, active] = await seedEmptySeats(organization.id, first.id, 2);
    const [expired] = await seedEmptySeats(organization.id, second.id, 1);
    await db.seat.update({
      where: { id: active.id },
      data: { learnerId: learner.id, assignedAt: new Date() },
    });
    await db.seat.update({
      where: { id: expired.id },
      data: {
        learnerId: learner.id,
        assignedAt: new Date(Date.now() - 48 * HOUR),
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    const available = await getAvailableCoursesForLearner(organization.id, []);

    expect(available).toEqual([
      {
        id: first.id,
        name: first.name,
        availableSeats: 1,
        learnerAlreadyHasSeat: false,
      },
    ]);
  });
});
