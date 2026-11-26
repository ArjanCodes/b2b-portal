import { describe, expect, it, vi } from "vitest";
import { adminDeleteLearnerAction } from "@/features/learners/actions";
import { upsertLearner } from "@/features/learners/db";
import { claimAndGrantSeat } from "@/features/seats/core";
import {
  db,
  kajabiOffersOf,
  seedEmptySeats,
  seedGrantableCourse,
  seedOrganization,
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
