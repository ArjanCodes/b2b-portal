import type { Course, Seat } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCourses } from "@/features/courses/db";
import {
  releaseSeatsForLearnerDeletion,
  toLearnerTableRows,
} from "@/features/learners/core";
import { unassignSeat } from "@/features/seats/core";
import { getSeatsForLearner } from "@/features/seats/db";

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
const mockGetSeatsForLearner = vi.mocked(getSeatsForLearner);

function makeSeat(overrides: Partial<Seat> = {}): Seat {
  return {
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
  };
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
