import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import * as seats from "@/features/seats/db";
import { db } from "../../../tests/helpers/unit";

const objectId = () => randomBytes(12).toString("hex");

const seed = () => ({ organizationId: objectId(), courseId: objectId() });

describe("Prisma on MongoDB null semantics", () => {
  it("does not match an omitted field with a null filter", async () => {
    const { organizationId, courseId } = seed();
    await db.seat.create({ data: { organizationId, courseId } });

    const matched = await db.seat.count({
      where: { organizationId, learnerId: null, assignedAt: null },
    });

    expect(matched).toBe(0);
  });

  it("matches an explicit null with lte", async () => {
    const { organizationId, courseId } = seed();
    await db.seat.create({
      data: { organizationId, courseId, expiresAt: null },
    });

    const lte = await db.seat.count({
      where: { organizationId, expiresAt: { lte: new Date() } },
    });
    const lt = await db.seat.count({
      where: { organizationId, expiresAt: { lt: new Date() } },
    });
    const gte = await db.seat.count({
      where: { organizationId, expiresAt: { gte: new Date(0) } },
    });
    const gt = await db.seat.count({
      where: { organizationId, expiresAt: { gt: new Date(0) } },
    });

    expect({ lte, lt, gte, gt }).toEqual({ lte: 1, lt: 1, gte: 0, gt: 0 });
  });
});

describe("createEmptySeats", () => {
  it("creates seats that claimSeatById can claim", async () => {
    const { organizationId, courseId } = seed();
    await seats.createEmptySeats({
      organizationId,
      courseId,
      count: 2,
      durationDays: null,
    });
    const [first] = await seats.getSeatsForCourse(organizationId, courseId);

    expect(await seats.claimSeatById(first.id, objectId())).toBe(true);
    expect(await seats.claimSeatById(first.id, objectId())).toBe(false);
  });
});

describe("countSeatsByOrganization", () => {
  it("does not count lifetime or future seats as expired", async () => {
    const { organizationId, courseId } = seed();
    await seats.createEmptySeats({
      organizationId,
      courseId,
      count: 1,
      durationDays: null,
    });
    await seats.createEmptySeats({
      organizationId,
      courseId,
      count: 1,
      durationDays: 30,
    });
    await seats.createEmptySeats({
      organizationId,
      courseId,
      count: 1,
      durationDays: 1,
    });
    for (const seat of await seats.getSeatsForCourse(
      organizationId,
      courseId,
    )) {
      await seats.claimSeatById(seat.id, objectId());
    }
    const [shortSeat] = await db.seat.findMany({
      where: { organizationId, durationDays: 1 },
    });
    await db.seat.update({
      where: { id: shortSeat.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    expect(await seats.countSeatsByOrganization(organizationId)).toEqual({
      total: 3,
      assigned: 2,
      expired: 1,
      unassigned: 0,
    });
  });
});
