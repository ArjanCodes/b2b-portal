import type { Course, Seat } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCourses } from "@/features/courses/db";
import {
  getAvailableCoursesForLearner,
  releaseSeatsForLearnerDeletion,
  toLearnerSeatSummary,
  toLearnerTableRows,
} from "@/features/learners/core";
import { unassignSeat } from "@/features/seats/core";
import {
  getSeatsByOrganization,
  getSeatsForLearner,
} from "@/features/seats/db";
import { classifySeat } from "@/features/seats/term";

vi.mock("@/features/courses/db", () => ({ getCourses: vi.fn() }));
vi.mock("@/features/learners/db", () => ({ createLearner: vi.fn() }));
vi.mock("@/features/seats/core", () => ({
  assignSeatsToCourse: vi.fn(),
  unassignSeat: vi.fn(),
}));
vi.mock("@/features/seats/db", () => ({
  getSeatsByOrganization: vi.fn(),
  getSeatsForLearner: vi.fn(),
}));

const mockGetCourses = vi.mocked(getCourses);
const mockUnassignSeat = vi.mocked(unassignSeat);
const mockGetSeatsByOrganization = vi.mocked(getSeatsByOrganization);
const mockGetSeatsForLearner = vi.mocked(getSeatsForLearner);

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

beforeEach(() => {
  vi.clearAllMocks();
  mockGetCourses.mockResolvedValue([]);
});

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
  it("ignores expired seats: does not block deletion and does not unassign them", async () => {
    mockGetSeatsForLearner.mockResolvedValue([
      makeSeat({
        id: "expired",
        assignedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        expiresAt: new Date(Date.now() - 1000),
      }),
    ]);

    await releaseSeatsForLearnerDeletion("learner_1", "org_1");

    expect(mockUnassignSeat).not.toHaveBeenCalled();
  });

  it("unassigns only the non-expired seats when a learner has both", async () => {
    mockGetSeatsForLearner.mockResolvedValue([
      makeSeat({ id: "active" }),
      makeSeat({
        id: "expired",
        expiresAt: new Date(Date.now() - 1000),
      }),
    ]);
    mockUnassignSeat.mockResolvedValue({} as never);

    await releaseSeatsForLearnerDeletion("learner_1", "org_1");

    expect(mockUnassignSeat).toHaveBeenCalledTimes(1);
    expect(mockUnassignSeat).toHaveBeenCalledWith({
      organizationId: "org_1",
      courseId: "course_1",
      seatId: "active",
    });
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
    mockGetCourses.mockResolvedValue([
      makeCourse({ id: "course_1", name: "Course 1" }),
      makeCourse({ id: "course_2", name: "Course 2" }),
    ]);
    mockGetSeatsByOrganization.mockResolvedValue([
      makeSeat({
        id: "free_1",
        courseId: "course_1",
        learnerId: null,
        assignedAt: null,
      }),
      makeSeat({
        id: "active_1",
        courseId: "course_1",
        learnerId: "learner_1",
      }),
      makeSeat({
        id: "expired_1",
        courseId: "course_2",
        learnerId: "learner_1",
        expiresAt: new Date(Date.now() - 1000),
      }),
    ]);

    const available = await getAvailableCoursesForLearner("org_1", []);

    expect(available).toEqual([
      {
        id: "course_1",
        name: "Course 1",
        availableSeats: 1,
        learnerAlreadyHasSeat: false,
      },
    ]);
  });
});
