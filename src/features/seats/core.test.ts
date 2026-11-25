import type { Course, Learner, Organization, Seat } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { upsertLearner } from "@/features/learners/db";
import {
  assignSeats,
  assignSeatsToCourse,
  claimAndGrantSeat,
  SeatAssignmentError,
  SeatUnassignmentError,
  unassignSeat,
} from "@/features/seats/core";
import { claimSeatById, updateSeatDetailById } from "@/features/seats/db";
import { KAJABI_ROUTES, STRIPE_ROUTES } from "../../../tests/fakes/routes";
import {
  db,
  fake,
  kajabiOffersOf,
  seedEmptySeats,
  seedGrantableCourse,
  seedOrganization,
} from "../../../tests/helpers/unit";

vi.mock("@/features/seats/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/seats/db")>();
  return {
    ...actual,
    updateSeatDetailById: vi.fn(actual.updateSeatDetailById),
  };
});

const HOUR = 60 * 60 * 1000;

let organization: Organization;
let course: Course;
let offerId: string;

const seedLearner = (email = "john@example.com", name = "John Doe") =>
  upsertLearner({ name, email, organizationId: organization.id });

const seat = (id: string) => db.seat.findUniqueOrThrow({ where: { id } });

const holdSeat = (id: string, learner: Learner, assignedAt = new Date()) =>
  db.seat.update({
    where: { id },
    data: { learnerId: learner.id, assignedAt },
  });

const free = { learnerId: null, assignedAt: null, expiresAt: null };

beforeEach(async () => {
  organization = await seedOrganization();
  ({ course, offerId } = await seedGrantableCourse());
});

describe("assignSeatsToCourse", () => {
  const assign = (
    learners = [{ name: "John Doe", email: "john@example.com" }],
  ) =>
    assignSeatsToCourse({
      organizationId: organization.id,
      courseId: course.id,
      learners,
    });

  const errorOf = (promise: Promise<unknown>) =>
    promise.then(
      () => null,
      (error: unknown) => error as SeatAssignmentError,
    );

  it("throws course_not_found (404) when the course is missing", async () => {
    const error = await errorOf(
      assignSeatsToCourse({
        organizationId: organization.id,
        courseId: "000000000000000000000000",
        learners: [{ name: "John Doe", email: "john@example.com" }],
      }),
    );

    expect(error).toBeInstanceOf(SeatAssignmentError);
    expect(error).toMatchObject({ reason: "course_not_found", status: 404 });
  });

  it("throws no_available_seats (400) when no seats are free", async () => {
    const [taken] = await seedEmptySeats(organization.id, course.id, 1);
    await holdSeat(taken.id, await seedLearner("other@example.com"));

    const error = await errorOf(assign());

    expect(error).toMatchObject({ reason: "no_available_seats", status: 400 });
    expect(kajabiOffersOf("john@example.com")).toEqual([]);
  });

  it("throws all_already_assigned when the learner already holds a seat", async () => {
    const [taken] = await seedEmptySeats(organization.id, course.id, 2);
    await holdSeat(taken.id, await seedLearner());

    const error = await errorOf(assign());

    expect(error).toMatchObject({ reason: "all_already_assigned" });
    expect(await db.seat.count({ where: { learnerId: { not: null } } })).toBe(
      1,
    );
  });

  it("re-assigns a learner whose seat in this course has expired", async () => {
    const [expired, freeSeat] = await seedEmptySeats(
      organization.id,
      course.id,
      2,
    );
    const learner = await seedLearner();
    await db.seat.update({
      where: { id: expired.id },
      data: {
        learnerId: learner.id,
        assignedAt: new Date(Date.now() - 240 * HOUR),
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    const { outcomes } = await assign();

    expect(outcomes).toEqual([
      {
        status: "assigned",
        seat: expect.objectContaining({ id: freeSeat.id }),
      },
    ]);
    expect((await seat(freeSeat.id)).learnerId).toBe(learner.id);
  });

  it("throws not_enough_seats when learners outnumber free seats", async () => {
    await seedEmptySeats(organization.id, course.id, 1);

    const error = await errorOf(
      assign([
        { name: "John", email: "john@example.com" },
        { name: "Jane", email: "jane@example.com" },
      ]),
    );

    expect(error).toMatchObject({ reason: "not_enough_seats" });
    expect(await db.seat.count({ where: { learnerId: { not: null } } })).toBe(
      0,
    );
  });

  it("assigns the free seat and grants the course in Kajabi", async () => {
    const [freeSeat] = await seedEmptySeats(organization.id, course.id, 1, 365);

    const { outcomes, learners } = await assign();

    expect(outcomes).toEqual([
      {
        status: "assigned",
        seat: expect.objectContaining({ id: freeSeat.id }),
      },
    ]);
    const stored = await seat(freeSeat.id);
    expect(stored.learnerId).toBe(learners[0].id);
    expect(stored.assignedAt).not.toBeNull();
    expect(stored.expiresAt?.getTime()).toBe(
      (stored.assignedAt?.getTime() ?? 0) + 365 * 24 * HOUR,
    );
    expect(kajabiOffersOf("john@example.com")).toEqual([offerId]);
  });

  it("gives the last seat to exactly one of two racing requests", async () => {
    const [last] = await seedEmptySeats(organization.id, course.id, 1);

    const results = await Promise.allSettled([
      assign([{ name: "John", email: "john@example.com" }]),
      assign([{ name: "Jane", email: "jane@example.com" }]),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.flatMap((r) =>
      r.status === "rejected" ? [r.reason] : [],
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toEqual([
      expect.objectContaining({ reason: "no_available_seats" }),
    ]);
    const winner = await db.learner.findUniqueOrThrow({
      where: { id: (await seat(last.id)).learnerId ?? "" },
    });
    expect(kajabiOffersOf(winner.email)).toEqual([offerId]);
    expect(
      kajabiOffersOf(
        winner.email === "john@example.com"
          ? "jane@example.com"
          : "john@example.com",
      ),
    ).toEqual([]);
  });
});

describe("assignSeats", () => {
  let seats: Seat[];

  beforeEach(async () => {
    seats = await seedEmptySeats(organization.id, course.id, 2);
  });

  it("releases the claimed seat and reports the learner as failed when the grant fails", async () => {
    const learner = await seedLearner();
    fake.failNext(KAJABI_ROUTES.grantOffer);

    const outcomes = await assignSeats({
      learners: [learner],
      availableSeats: [seats[0]],
      course,
    });

    expect(outcomes).toEqual([
      {
        status: "failed",
        learner: {
          id: learner.id,
          name: "John Doe",
          email: "john@example.com",
        },
        reason: "grant_failed",
        message: expect.any(String),
      },
    ]);
    expect(await seat(seats[0].id)).toMatchObject(free);
  });

  it("keeps the learners whose grant succeeded when another one fails", async () => {
    const john = await seedLearner();
    const jane = await seedLearner("jane@example.com", "Jane");
    fake.failNth(KAJABI_ROUTES.grantOffer, 2);

    const outcomes = await assignSeats({
      learners: [john, jane],
      availableSeats: seats,
      course,
    });

    expect(outcomes.map((outcome) => outcome.status)).toEqual([
      "assigned",
      "failed",
    ]);
    expect((await seat(seats[0].id)).learnerId).toBe(john.id);
    expect(await seat(seats[1].id)).toMatchObject(free);
    expect(kajabiOffersOf(john.email)).toEqual([offerId]);
    expect(kajabiOffersOf(jane.email)).toEqual([]);
  });

  it("tries another seat when the first was taken since it was read", async () => {
    const other = await seedLearner("other@example.com");
    await holdSeat(seats[0].id, other);
    const learner = await seedLearner();

    const outcomes = await assignSeats({
      learners: [learner],
      availableSeats: seats,
      course,
    });

    expect(outcomes).toEqual([
      {
        status: "assigned",
        seat: expect.objectContaining({ id: seats[1].id }),
      },
    ]);
    expect((await seat(seats[0].id)).learnerId).toBe(other.id);
    expect((await seat(seats[1].id)).learnerId).toBe(learner.id);
  });

  it("reports the learner as failed when every candidate seat is gone", async () => {
    const other = await seedLearner("other@example.com");
    await holdSeat(seats[0].id, other);
    const learner = await seedLearner();

    const outcomes = await assignSeats({
      learners: [learner],
      availableSeats: [seats[0]],
      course,
    });

    expect(outcomes).toEqual([
      expect.objectContaining({ status: "failed", reason: "seat_unavailable" }),
    ]);
    expect((await seat(seats[0].id)).learnerId).toBe(other.id);
    expect(kajabiOffersOf(learner.email)).toEqual([]);
  });
});

describe("claimAndGrantSeat", () => {
  let seatId: string;
  let learner: Learner;

  beforeEach(async () => {
    [{ id: seatId }] = await seedEmptySeats(organization.id, course.id, 1);
    learner = await seedLearner();
  });

  it("reports seat_taken and keeps the holder when the seat is already claimed", async () => {
    const holder = await seedLearner("holder@example.com");
    expect(await claimSeatById(seatId, holder.id)).toBe(true);

    const result = await claimAndGrantSeat({ seatId, learner, course });

    expect(result).toBe("seat_taken");
    expect((await seat(seatId)).learnerId).toBe(holder.id);
    expect(kajabiOffersOf(learner.email)).toEqual([]);
  });

  it("releases the claimed seat when the grant throws", async () => {
    const { course: noOffer } = await seedGrantableCourse({ offer_id: "" });
    const [{ id }] = await seedEmptySeats(organization.id, noOffer.id, 1);

    const result = await claimAndGrantSeat({
      seatId: id,
      learner,
      course: noOffer,
    });

    expect(result).toBe("grant_failed");
    expect(await seat(id)).toMatchObject(free);
  });

  it("keeps the seat and grants the course on success", async () => {
    const result = await claimAndGrantSeat({ seatId, learner, course });

    expect(result).toBe("granted");
    expect((await seat(seatId)).learnerId).toBe(learner.id);
    expect(kajabiOffersOf(learner.email)).toEqual([offerId]);
  });
});

describe("unassignSeat", () => {
  let seatId: string;
  let learner: Learner;

  beforeEach(async () => {
    [{ id: seatId }] = await seedEmptySeats(organization.id, course.id, 1);
    learner = await seedLearner();
  });

  const unassign = (args: Partial<Parameters<typeof unassignSeat>[0]> = {}) =>
    unassignSeat({
      organizationId: organization.id,
      courseId: course.id,
      seatId,
      ...args,
    }).catch((error: unknown) => error as SeatUnassignmentError);

  it("throws course_not_found (404) when the course is missing", async () => {
    const error = await unassign({ courseId: "000000000000000000000000" });

    expect(error).toBeInstanceOf(SeatUnassignmentError);
    expect(error).toMatchObject({ reason: "course_not_found", status: 404 });
  });

  it("throws seat_not_found (404) when the seat is missing", async () => {
    const error = await unassign({ seatId: "000000000000000000000000" });

    expect(error).toMatchObject({ reason: "seat_not_found", status: 404 });
  });

  it("throws seat_not_found (404) for another organization's seat", async () => {
    await holdSeat(seatId, learner);
    const other = await seedOrganization();

    const error = await unassign({ organizationId: other.id });

    expect(error).toMatchObject({ reason: "seat_not_found", status: 404 });
    expect((await seat(seatId)).learnerId).toBe(learner.id);
  });

  it("throws not_assigned (400) when the seat has no learner", async () => {
    const error = await unassign();

    expect(error).toMatchObject({ reason: "not_assigned", status: 400 });
  });

  it("throws grace_period_expired (400) past the 24h window and keeps the seat", async () => {
    await holdSeat(seatId, learner, new Date(Date.now() - 25 * HOUR));

    const error = await unassign();

    expect(error).toMatchObject({
      reason: "grace_period_expired",
      status: 400,
    });
    expect((await seat(seatId)).learnerId).toBe(learner.id);
  });

  it("throws expired (400) when the seat has expired", async () => {
    await db.seat.update({
      where: { id: seatId },
      data: {
        learnerId: learner.id,
        assignedAt: new Date(),
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    const error = await unassign();

    expect(error).toBeInstanceOf(SeatUnassignmentError);
    expect(error).toMatchObject({ reason: "expired", status: 400 });
  });

  it("throws learner_not_found (404) when the learner row is gone", async () => {
    await holdSeat(seatId, learner);
    await db.$runCommandRaw({
      delete: "learners",
      deletes: [{ q: { email: learner.email }, limit: 0 }],
    });

    const error = await unassign();

    expect(error).toMatchObject({ reason: "learner_not_found", status: 404 });
  });

  it("throws failed (500) when the seat update returns nothing", async () => {
    await holdSeat(seatId, learner);
    vi.mocked(updateSeatDetailById).mockResolvedValueOnce(null as never);

    const error = await unassign();

    expect(error).toMatchObject({ reason: "failed", status: 500 });
  });

  it("revokes the Kajabi grant and frees the seat inside the grace period", async () => {
    expect(await claimAndGrantSeat({ seatId, learner, course })).toBe(
      "granted",
    );

    const result = await unassign();

    expect(result).toMatchObject({
      id: seatId,
      learner: null,
      assignedAt: null,
    });
    expect(await seat(seatId)).toMatchObject(free);
    expect(kajabiOffersOf(learner.email)).toEqual([]);
  });

  it("clears the expiry of a released term seat", async () => {
    const { course: term } = await seedGrantableCourse();
    const [{ id }] = await seedEmptySeats(organization.id, term.id, 1, 365);
    expect(await claimAndGrantSeat({ seatId: id, learner, course: term })).toBe(
      "granted",
    );
    expect((await seat(id)).expiresAt).not.toBeNull();

    await unassign({ seatId: id, courseId: term.id });

    expect(await seat(id)).toMatchObject(free);
  });

  it("keeps the seat and the Kajabi grant when the offer lookup fails", async () => {
    expect(await claimAndGrantSeat({ seatId, learner, course })).toBe(
      "granted",
    );
    fake.failNext(STRIPE_ROUTES.getProduct, 1, 500);

    const error = await unassign();

    expect(error).not.toBeInstanceOf(SeatUnassignmentError);
    expect(error).toBeInstanceOf(Error);
    expect((await seat(seatId)).learnerId).toBe(learner.id);
    expect(kajabiOffersOf(learner.email)).toEqual([offerId]);
  });
});
