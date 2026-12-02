import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import * as seats from "@/features/seats/db";
import { db } from "../../../tests/helpers/unit";

const objectId = () => randomBytes(12).toString("hex");

const seed = () => ({ organizationId: objectId(), courseId: objectId() });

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

describe("deleteUnclaimedSeatsByIds", () => {
  it("keeps a seat that was claimed after the caller checked it", async () => {
    const { organizationId, courseId } = seed();
    await seats.createEmptySeats({
      organizationId,
      courseId,
      count: 2,
      durationDays: null,
    });
    const [claimed, free] = await seats.getSeatsForCourse(
      organizationId,
      courseId,
    );
    await seats.claimSeatById(claimed.id, objectId());

    const deleted = await seats.deleteUnclaimedSeatsByIds([
      claimed.id,
      free.id,
    ]);

    expect(deleted.count).toBe(1);
    expect(await db.seat.findUnique({ where: { id: claimed.id } })).not.toBe(
      null,
    );
    expect(await db.seat.findUnique({ where: { id: free.id } })).toBe(null);
  });
});
