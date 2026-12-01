import { describe, expect, it, vi } from "vitest";
import {
  adminDeleteLearnerAction,
  deleteLearnerAction,
} from "@/features/learners/actions";
import { upsertLearner } from "@/features/learners/db";
import { claimAndGrantSeat } from "@/features/seats/core";
import {
  db,
  kajabiOffersOf,
  seedEmptySeats,
  seedGrantableCourse,
  seedOrganization,
  signInAsMember,
  signInAsSysAdmin,
} from "../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../tests/helpers/next-headers"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

describe("adminDeleteLearnerAction", () => {
  it("frees the learner's seats and revokes their grants before deleting", async () => {
    await signInAsSysAdmin();
    const organization = await seedOrganization();
    const { course } = await seedGrantableCourse();
    const [{ id: seatId }] = await seedEmptySeats(
      organization.id,
      course.id,
      1,
    );
    const learner = await upsertLearner({
      name: "John Doe",
      email: "john@example.com",
      organizationId: organization.id,
    });
    expect(await claimAndGrantSeat({ seatId, learner, course })).toBe(
      "granted",
    );

    const result = await adminDeleteLearnerAction({
      organizationId: organization.id,
      email: learner.email,
    });

    expect(result.serverError).toBeUndefined();
    expect(
      await db.seat.findUniqueOrThrow({ where: { id: seatId } }),
    ).toMatchObject({ learnerId: null, assignedAt: null });
    expect(kajabiOffersOf(learner.email)).toEqual([]);
    expect(
      await db.learner.findUnique({ where: { id: learner.id } }),
    ).toBeNull();
  });
});

describe("deleteLearnerAction", () => {
  it("refuses a learner who holds a seat past the grace period, and keeps the learner, the seats and the grants", async () => {
    const { organization } = await signInAsMember();
    const { course, offerId } = await seedGrantableCourse();
    const [recent, old] = await seedEmptySeats(organization.id, course.id, 2);
    const learner = await upsertLearner({
      name: "John Doe",
      email: "john@example.com",
      organizationId: organization.id,
    });
    for (const seat of [recent, old]) {
      expect(
        await claimAndGrantSeat({ seatId: seat.id, learner, course }),
      ).toBe("granted");
    }
    await db.seat.update({
      where: { id: old.id },
      data: { assignedAt: new Date(Date.now() - 25 * 60 * 60 * 1000) },
    });

    const result = await deleteLearnerAction({ learnerId: learner.id });

    expect(result?.serverError).toBe(
      "Cannot delete learner: one or more of their seats can no longer be undone.",
    );
    expect(
      await db.learner.findUnique({ where: { id: learner.id } }),
    ).not.toBeNull();
    expect(await db.seat.count({ where: { learnerId: learner.id } })).toBe(2);
    expect(kajabiOffersOf(learner.email)).toEqual([offerId]);
  });
});
