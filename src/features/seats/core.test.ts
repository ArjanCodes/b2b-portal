import type { Course, Learner, Seat } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCourseById } from "@/features/courses/db";
import { getLearnerById, upsertLearner } from "@/features/learners/db";
import {
  assignSeats,
  assignSeatsToCourse,
  SeatAssignmentError,
  SeatUnassignmentError,
  unassignSeat,
} from "@/features/seats/core";
import {
  claimSeatById,
  getSeat,
  getSeatById,
  searchSeats,
  updateSeatById,
} from "@/features/seats/db";
import {
  grantStripeOffer,
  revokeStripeOffer,
} from "@/features/seats/offer-fulfillment";

vi.mock("@/features/courses/db", () => ({ getCourseById: vi.fn() }));
vi.mock("@/features/learners/db", () => ({
  getLearnerById: vi.fn(),
  upsertLearner: vi.fn(),
}));
vi.mock("@/features/seats/db", () => ({
  claimSeatById: vi.fn(),
  getSeat: vi.fn(),
  getSeatById: vi.fn(),
  searchSeats: vi.fn(),
  updateSeatById: vi.fn(),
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
const mockGetSeatById = vi.mocked(getSeatById);
const mockSearchSeats = vi.mocked(searchSeats);
const mockUpdateSeatById = vi.mocked(updateSeatById);
const mockGrantStripeOffer = vi.mocked(grantStripeOffer);
const mockRevokeStripeOffer = vi.mocked(revokeStripeOffer);

const course = {
  id: "course_1",
  stripeProductId: "prod_1",
} as Course;

function makeSeat(overrides: Partial<Seat> = {}): Seat {
  return {
    id: "seat_1",
    organizationId: "org_1",
    courseId: "course_1",
    learnerId: null,
    assignedAt: null,
    ...overrides,
  } as Seat;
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
    mockSearchSeats.mockResolvedValue([
      makeSeat({ learnerId: "other", assignedAt: new Date() }),
    ]);

    const error = await assignSeatsToCourse(baseArgs).catch((e) => e);
    expect(error).toBeInstanceOf(SeatAssignmentError);
    expect(error.reason).toBe("no_available_seats");
    expect(error.status).toBe(400);
  });

  it("throws all_already_assigned when the learner already holds a seat", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockSearchSeats.mockResolvedValue([
      makeSeat({ id: "free" }),
      makeSeat({ id: "taken", learnerId: "learner_1", assignedAt: new Date() }),
    ]);
    mockUpsertLearner.mockResolvedValue(makeLearner({ id: "learner_1" }));

    const error = await assignSeatsToCourse(baseArgs).catch((e) => e);
    expect(error).toBeInstanceOf(SeatAssignmentError);
    expect(error.reason).toBe("all_already_assigned");
  });

  it("throws not_enough_seats when learners outnumber free seats", async () => {
    mockGetCourseById.mockResolvedValue(course);
    mockSearchSeats.mockResolvedValue([makeSeat({ id: "free" })]);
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
    mockSearchSeats.mockResolvedValue([makeSeat({ id: "free" })]);
    mockUpsertLearner.mockResolvedValue(makeLearner({ id: "learner_1" }));
    mockClaimSeatById.mockResolvedValue(true);
    mockGrantStripeOffer.mockResolvedValue({ success: true });
    mockGetSeatById.mockResolvedValue(makeSeat({ id: "free" }));

    const { seats, learners } = await assignSeatsToCourse(baseArgs);

    expect(seats).toHaveLength(1);
    expect(learners).toHaveLength(1);
    expect(mockClaimSeatById.mock.invocationCallOrder[0]).toBeLessThan(
      mockGrantStripeOffer.mock.invocationCallOrder[0],
    );
  });
});

describe("assignSeats", () => {
  it("releases the claimed seat and throws when the grant fails", async () => {
    mockClaimSeatById.mockResolvedValue(true);
    mockGrantStripeOffer.mockResolvedValue({ success: false });

    await expect(
      assignSeats({
        seatsToBeAssigned: ["learner_1"],
        availableSeats: [makeSeat({ id: "seat_1" })],
        learners: [makeLearner({ id: "learner_1" })],
        course,
      }),
    ).rejects.toThrow(/Failed to grant Stripe offer/);

    expect(mockUpdateSeatById).toHaveBeenCalledWith("seat_1", {
      learnerId: null,
      assignedAt: null,
    });
  });

  it("skips the learner without granting when the seat is claimed concurrently", async () => {
    mockClaimSeatById.mockResolvedValue(false);

    const result = await assignSeats({
      seatsToBeAssigned: ["learner_1"],
      availableSeats: [makeSeat({ id: "seat_1" })],
      learners: [makeLearner({ id: "learner_1" })],
      course,
    });

    expect(result).toEqual([null]);
    expect(mockGrantStripeOffer).not.toHaveBeenCalled();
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
    mockUpdateSeatById.mockResolvedValue(null as never);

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
    mockUpdateSeatById.mockResolvedValue(makeSeat({ id: "seat_1" }));

    const result = await unassignSeat(baseArgs);

    expect(result).toEqual(makeSeat({ id: "seat_1" }));
    expect(mockRevokeStripeOffer.mock.invocationCallOrder[0]).toBeLessThan(
      mockUpdateSeatById.mock.invocationCallOrder[0],
    );
  });
});
