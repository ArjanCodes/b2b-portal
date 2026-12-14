import { describe, expect, it, vi } from "vitest";
import { courseRouter } from "@/features/courses/api";
import { upsertLearner } from "@/features/learners/db";
import { claimAndGrantSeat } from "@/features/seats/core";
import {
  countLearnerReads,
  seedEmptySeats,
  seedGrantableCourse,
  signInAsMember,
} from "../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../tests/helpers/next-headers"));

describe("GET /courses/:id/seats", () => {
  it("lists each seat with its learner, and free seats without one", async () => {
    const { organization } = await signInAsMember();
    const { course } = await seedGrantableCourse();
    const [first, second, free] = await seedEmptySeats(
      organization.id,
      course.id,
      3,
    );
    const ada = await upsertLearner({
      name: "Ada Lovelace",
      email: "ada@example.com",
      organizationId: organization.id,
    });
    const bob = await upsertLearner({
      name: "Bob Babbage",
      email: "bob@example.com",
      organizationId: organization.id,
    });
    await claimAndGrantSeat({ seatId: first.id, learner: ada, course });
    await claimAndGrantSeat({ seatId: second.id, learner: bob, course });

    const res = await courseRouter.request(`/${course.id}/seats`);

    expect(res.status).toBe(200);
    const seats = (await res.json()) as {
      id: string;
      learner: { id: string; name: string; email: string } | null;
      assignedAt: string | null;
    }[];
    const byId = new Map(seats.map((seat) => [seat.id, seat]));
    expect(byId.get(first.id)?.learner).toEqual({
      id: ada.id,
      name: "Ada Lovelace",
      email: "ada@example.com",
    });
    expect(byId.get(second.id)?.learner).toEqual({
      id: bob.id,
      name: "Bob Babbage",
      email: "bob@example.com",
    });
    expect(byId.get(first.id)?.assignedAt).toEqual(expect.any(String));
    expect(byId.get(free.id)).toEqual({
      id: free.id,
      learner: null,
      assignedAt: null,
    });
  });

  it("reads the learners of all the seats in one query", async () => {
    const { organization } = await signInAsMember();
    const { course } = await seedGrantableCourse();
    const seats = await seedEmptySeats(organization.id, course.id, 4);
    for (const [index, seat] of seats.entries()) {
      const learner = await upsertLearner({
        name: `Learner ${index}`,
        email: `learner${index}@example.com`,
        organizationId: organization.id,
      });
      await claimAndGrantSeat({ seatId: seat.id, learner, course });
    }

    const reads = await countLearnerReads(async () => {
      const res = await courseRouter.request(`/${course.id}/seats`);
      expect(res.status).toBe(200);
    });

    expect(reads).toBe(1);
  });
});
