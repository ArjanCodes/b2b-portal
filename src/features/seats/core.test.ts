import type { Course, Learner, Seat } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCourseById } from "@/features/courses/db";
import { getLearnerById, upsertLearner } from "@/features/learners/db";
import {
  assignSeats,
  assignSeatsToCourse,
  claimAndGrantSeat,
  SeatAssignmentError,
  SeatUnassignmentError,
  unassignSeat,
} from "@/features/seats/core";
import {
  claimSeatById,
  getSeat,
  getSeatsForCourse,
  getSeatWithLearnerById,
  releasedSeatData,
  updateSeatById,
  updateSeatDetailById,
} from "@/features/seats/db";
import {
  grantStripeOffer,
  revokeStripeOffer,
} from "@/features/seats/offer-fulfillment";
import { classifySeat } from "@/features/seats/term";

vi.mock("@/features/courses/db", () => ({ getCourseById: vi.fn() }));
vi.mock("@/features/learners/db", () => ({
  getLearnerById: vi.fn(),
  upsertLearner: vi.fn(),
}));
vi.mock("@/features/seats/db", () => ({
  claimSeatById: vi.fn(),
  getSeat: vi.fn(),
  getSeatsForCourse: vi.fn(),
  getSeatWithLearnerById: vi.fn(),
  releasedSeatData: { learnerId: null, assignedAt: null, expiresAt: null },
  updateSeatById: vi.fn(),
  updateSeatDetailById: vi.fn(),
}));
vi.mock("@/features/seats/offer-fulfillment", () => ({
  grantStripeOffer: vi.fn(),
  revokeStripeOffer: vi.fn(),
}));

const mockGetCourseById = vi.mocked(getCourseById);
const mockGetLearnerById = vi.mocked(getLearnerById);
const mockUpsertLearner = vi.mocked(upsertLearner);
const mockClaimSeatById = vi.mocked(claimSeatById);
const mockGetSeat = vi.mocked(getSeat);
const mockGetSeatsForCourse = vi.mocked(getSeatsForCourse);
const mockGetSeatWithLearnerById = vi.mocked(getSeatWithLearnerById);
const mockUpdateSeatById = vi.mocked(updateSeatById);
const mockUpdateSeatDetailById = vi.mocked(updateSeatDetailById);
const mockGrantStripeOffer = vi.mocked(grantStripeOffer);
const mockRevokeStripeOffer = vi.mocked(revokeStripeOffer);

const course = {
  id: "course_1",
  stripeProductId: "prod_1",
} as Course;

function makeSeat(overrides: Partial<Seat> = {}) {
  return classifySeat({
    id: "seat_1",
    organizationId: "org_1",
    courseId: "course_1",
    learnerId: null,
    assignedAt: null,
    durationDays: null,
    expiresAt: null,
    ...overrides,
  } as Seat);
}

function makeLearner(overrides: Partial<Learner> = {}): Learner {
  return {
    id: "learner_1",
    name: "John Doe",
    email: "john@example.com",
    organizationId: "org_1",
    ...overrides,
  } as Learner;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("assignSeatsToCourse validation", () => {
  const baseArgs = {
    organizationId: "org_1",
    courseId: "course_1",
    learners: [{ name: "John Doe", email: "john@example.com" }],
  };

  it("throws course_not_found (404) when the course is missing", async () => {
    mockGetCourseById.mockResolvedValue(null);

    const error = await assignSeatsToCourse(baseArgs).catch((e) => e);
    expect(error).toBeInstanceOf(SeatAssignmentError);
    expect(error.reason).toBe("course_not_found");
    expect(error.status).toBe(404);
  });

  it("throws no_available_seats (400) when no seats are free", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeatsForCourse.mockResolvedValue([
      makeSeat({ learnerId: "other", assignedAt: new Date() }),
    ]);

    const error = await assignSeatsToCourse(baseArgs).catch((e) => e);
    expect(error).toBeInstanceOf(SeatAssignmentError);
    expect(error.reason).toBe("no_available_seats");
    expect(error.status).toBe(400);
  });

  it("throws all_already_assigned when the learner already holds a seat", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeatsForCourse.mockResolvedValue([
      makeSeat({ id: "free" }),
      makeSeat({ id: "taken", learnerId: "learner_1", assignedAt: new Date() }),
    ]);
    mockUpsertLearner.mockResolvedValue(makeLearner({ id: "learner_1" }));

    const error = await assignSeatsToCourse(baseArgs).catch((e) => e);
    expect(error).toBeInstanceOf(SeatAssignmentError);
    expect(error.reason).toBe("all_already_assigned");
  });

  it("does not block re-assigning a learner whose seat in this course has expired", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeatsForCourse.mockResolvedValue([
      makeSeat({ id: "free" }),
      makeSeat({
        id: "expired",
        learnerId: "learner_1",
        assignedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        expiresAt: new Date(Date.now() - 1000),
      }),
    ]);
    mockUpsertLearner.mockResolvedValue(makeLearner({ id: "learner_1" }));
    mockClaimSeatById.mockResolvedValue(true);
    mockGrantStripeOffer.mockResolvedValue({ success: true });
    mockGetSeatWithLearnerById.mockResolvedValue({
      id: "free",
      learner: { id: "learner_1", name: "John Doe", email: "john@example.com" },
      assignedAt: new Date(),
    });

    const { outcomes } = await assignSeatsToCourse(baseArgs);

    expect(outcomes).toEqual([
      {
        status: "assigned",
        seat: expect.objectContaining({ id: "free" }),
      },
    ]);
  });

  it("throws not_enough_seats when learners outnumber free seats", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeatsForCourse.mockResolvedValue([makeSeat({ id: "free" })]);
    mockUpsertLearner
      .mockResolvedValueOnce(makeLearner({ id: "learner_1" }))
      .mockResolvedValueOnce(makeLearner({ id: "learner_2" }));

    const error = await assignSeatsToCourse({
      ...baseArgs,
      learners: [
        { name: "John", email: "john@example.com" },
        { name: "Jane", email: "jane@example.com" },
      ],
    }).catch((e) => e);
    expect(error).toBeInstanceOf(SeatAssignmentError);
    expect(error.reason).toBe("not_enough_seats");
  });

  it("claims a seat before granting the offer on the happy path", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeatsForCourse.mockResolvedValue([makeSeat({ id: "free" })]);
    mockUpsertLearner.mockResolvedValue(makeLearner({ id: "learner_1" }));
    mockClaimSeatById.mockResolvedValue(true);
    mockGrantStripeOffer.mockResolvedValue({ success: true });
    mockGetSeatWithLearnerById.mockResolvedValue({
      id: "free",
      learner: { id: "learner_1", name: "John Doe", email: "john@example.com" },
      assignedAt: new Date(),
    });

    const { outcomes, learners } = await assignSeatsToCourse(baseArgs);

    expect(outcomes).toEqual([
      {
        status: "assigned",
        seat: expect.objectContaining({ id: "free" }),
      },
    ]);
    expect(learners).toHaveLength(1);
    expect(mockClaimSeatById.mock.invocationCallOrder[0]).toBeLessThan(
      mockGrantStripeOffer.mock.invocationCallOrder[0],
    );
  });

  it("throws no_available_seats when every claim is lost to another request", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeatsForCourse.mockResolvedValue([makeSeat({ id: "free" })]);
    mockUpsertLearner.mockResolvedValue(makeLearner({ id: "learner_1" }));
    mockClaimSeatById.mockResolvedValue(false);

    const error = await assignSeatsToCourse(baseArgs).catch((e) => e);
    expect(error).toBeInstanceOf(SeatAssignmentError);
    expect(error.reason).toBe("no_available_seats");
    expect(mockGrantStripeOffer).not.toHaveBeenCalled();
  });
});

describe("assignSeats", () => {
  it("releases the claimed seat and reports the learner as failed when the grant fails", async () => {
    mockClaimSeatById.mockResolvedValue(true);
    mockGrantStripeOffer.mockResolvedValue({ success: false });

    const outcomes = await assignSeats({
      learners: [makeLearner({ id: "learner_1" })],
      availableSeats: [makeSeat({ id: "seat_1" })],
      course,
    });

    expect(outcomes).toEqual([
      {
        status: "failed",
        learner: {
          id: "learner_1",
          name: "John Doe",
          email: "john@example.com",
        },
        reason: "grant_failed",
        message: expect.any(String),
      },
    ]);
    expect(mockUpdateSeatById).toHaveBeenCalledWith("seat_1", releasedSeatData);
  });

  it("keeps the learners whose grant succeeded when another one fails", async () => {
    mockClaimSeatById.mockResolvedValue(true);
    mockGrantStripeOffer
      .mockResolvedValueOnce({ success: true })
      .mockResolvedValueOnce({ success: false });
    mockGetSeatWithLearnerById.mockResolvedValue({
      id: "seat_1",
      learner: { id: "learner_1", name: "John Doe", email: "john@example.com" },
      assignedAt: new Date(),
    });

    const outcomes = await assignSeats({
      learners: [
        makeLearner({ id: "learner_1" }),
        makeLearner({ id: "learner_2", email: "jane@example.com" }),
      ],
      availableSeats: [makeSeat({ id: "seat_1" }), makeSeat({ id: "seat_2" })],
      course,
    });

    expect(outcomes.map((outcome) => outcome.status)).toEqual([
      "assigned",
      "failed",
    ]);
    // Only the failed learner's seat is released.
    expect(mockUpdateSeatById).toHaveBeenCalledTimes(1);
    expect(mockUpdateSeatById).toHaveBeenCalledWith("seat_2", releasedSeatData);
  });

  it("tries another seat without granting when one is claimed concurrently", async () => {
    mockClaimSeatById.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    mockGrantStripeOffer.mockResolvedValue({ success: true });
    mockGetSeatWithLearnerById.mockResolvedValue({
      id: "seat_2",
      learner: { id: "learner_1", name: "John Doe", email: "john@example.com" },
      assignedAt: new Date(),
    });

    const outcomes = await assignSeats({
      learners: [makeLearner({ id: "learner_1" })],
      availableSeats: [makeSeat({ id: "seat_1" }), makeSeat({ id: "seat_2" })],
      course,
    });

    expect(outcomes).toEqual([
      { status: "assigned", seat: expect.objectContaining({ id: "seat_2" }) },
    ]);
    expect(mockGrantStripeOffer).toHaveBeenCalledTimes(1);
    expect(mockUpdateSeatById).not.toHaveBeenCalled();
  });

  it("reports the learner as failed when every candidate seat is gone", async () => {
    mockClaimSeatById.mockResolvedValue(false);

    const outcomes = await assignSeats({
      learners: [makeLearner({ id: "learner_1" })],
      availableSeats: [makeSeat({ id: "seat_1" })],
      course,
    });

    expect(outcomes).toEqual([
      expect.objectContaining({
        status: "failed",
        reason: "seat_unavailable",
      }),
    ]);
    expect(mockGrantStripeOffer).not.toHaveBeenCalled();
    expect(mockUpdateSeatById).not.toHaveBeenCalled();
  });
});

describe("claimAndGrantSeat", () => {
  const learner = {
    id: "learner_1",
    name: "John Doe",
    email: "john@example.com",
  };

  it("reports seat_taken without granting when the claim is lost", async () => {
    mockClaimSeatById.mockResolvedValue(false);

    const result = await claimAndGrantSeat({
      seatId: "seat_1",
      learner,
      course,
    });

    expect(result).toBe("seat_taken");
    expect(mockGrantStripeOffer).not.toHaveBeenCalled();
    expect(mockUpdateSeatById).not.toHaveBeenCalled();
  });

  it("releases the claimed seat when the grant throws", async () => {
    mockClaimSeatById.mockResolvedValue(true);
    mockGrantStripeOffer.mockRejectedValue(new Error("kajabi down"));

    const result = await claimAndGrantSeat({
      seatId: "seat_1",
      learner,
      course,
    });

    expect(result).toBe("grant_failed");
    expect(mockUpdateSeatById).toHaveBeenCalledWith("seat_1", releasedSeatData);
  });

  it("claims before granting and keeps the seat on success", async () => {
    mockClaimSeatById.mockResolvedValue(true);
    mockGrantStripeOffer.mockResolvedValue({ success: true });

    const result = await claimAndGrantSeat({
      seatId: "seat_1",
      learner,
      course,
    });

    expect(result).toBe("granted");
    expect(mockClaimSeatById.mock.invocationCallOrder[0]).toBeLessThan(
      mockGrantStripeOffer.mock.invocationCallOrder[0],
    );
    expect(mockUpdateSeatById).not.toHaveBeenCalled();
  });
});

describe("unassignSeat", () => {
  const baseArgs = {
    organizationId: "org_1",
    courseId: "course_1",
    seatId: "seat_1",
  };

  it("throws course_not_found (404) when the course is missing", async () => {
    mockGetCourseById.mockResolvedValue(null);

    const error = await unassignSeat(baseArgs).catch((e) => e);
    expect(error).toBeInstanceOf(SeatUnassignmentError);
    expect(error.reason).toBe("course_not_found");
    expect(error.status).toBe(404);
  });

  it("throws seat_not_found (404) when the seat is missing", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeat.mockResolvedValue(null);

    const error = await unassignSeat(baseArgs).catch((e) => e);
    expect(error.reason).toBe("seat_not_found");
    expect(error.status).toBe(404);
  });

  it("throws not_assigned (400) when the seat has no learner", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeat.mockResolvedValue(
      makeSeat({ learnerId: null, assignedAt: null }),
    );

    const error = await unassignSeat(baseArgs).catch((e) => e);
    expect(error.reason).toBe("not_assigned");
    expect(error.status).toBe(400);
  });

  it("throws grace_period_expired (400) past the 24h window", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeat.mockResolvedValue(
      makeSeat({
        learnerId: "learner_1",
        assignedAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
      }),
    );

    const error = await unassignSeat(baseArgs).catch((e) => e);
    expect(error.reason).toBe("grace_period_expired");
    expect(error.status).toBe(400);
  });

  it("throws expired (400) when the seat has expired", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeat.mockResolvedValue(
      makeSeat({
        learnerId: "learner_1",
        assignedAt: new Date(),
        expiresAt: new Date(Date.now() - 1000),
      }),
    );

    const error = await unassignSeat(baseArgs).catch((e) => e);
    expect(error).toBeInstanceOf(SeatUnassignmentError);
    expect(error.reason).toBe("expired");
    expect(error.status).toBe(400);
  });

  it("throws learner_not_found (404) when the learner row is gone", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeat.mockResolvedValue(
      makeSeat({ learnerId: "learner_1", assignedAt: new Date() }),
    );
    mockGetLearnerById.mockResolvedValue(null);

    const error = await unassignSeat(baseArgs).catch((e) => e);
    expect(error.reason).toBe("learner_not_found");
    expect(error.status).toBe(404);
  });

  it("throws failed (500) when the seat update returns nothing", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeat.mockResolvedValue(
      makeSeat({ learnerId: "learner_1", assignedAt: new Date() }),
    );
    mockGetLearnerById.mockResolvedValue(makeLearner());
    mockRevokeStripeOffer.mockResolvedValue({ success: true });
    mockUpdateSeatDetailById.mockResolvedValue(null as never);

    const error = await unassignSeat(baseArgs).catch((e) => e);
    expect(error.reason).toBe("failed");
    expect(error.status).toBe(500);
  });

  it("revokes the Kajabi grant before freeing the seat on the happy path", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockGetSeat.mockResolvedValue(
      makeSeat({ learnerId: "learner_1", assignedAt: new Date() }),
    );
    mockGetLearnerById.mockResolvedValue(makeLearner());
    mockRevokeStripeOffer.mockResolvedValue({ success: true });
    const freedSeat = {
      id: "seat_1",
      metadata: {},
      learner: null,
      course: { id: "course_1", name: "Course 1" },
      assignedAt: null,
    };
    mockUpdateSeatDetailById.mockResolvedValue(freedSeat);

    const result = await unassignSeat(baseArgs);

    expect(result).toEqual(freedSeat);
    expect(mockRevokeStripeOffer.mock.invocationCallOrder[0]).toBeLessThan(
      mockUpdateSeatDetailById.mock.invocationCallOrder[0],
    );
    expect(mockUpdateSeatDetailById).toHaveBeenCalledWith(
      "seat_1",
      releasedSeatData,
    );
  });
});
