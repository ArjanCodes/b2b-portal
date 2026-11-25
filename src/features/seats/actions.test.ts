import type { Course, OrganizationStatus, Seat } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  adminAssignSeatAction,
  assignSeatAction,
  bulkSeatAssignmentAction,
  createEmptySeatsAction,
  deleteSeatsAction,
  revokeSeatAction,
  revokeSeatsAction,
  unassignSeatAction,
} from "@/features/seats/actions";
import { ORGANIZATION_NOT_ACTIVE_MESSAGE } from "@/lib/auth/policy";
import {
  db,
  fake,
  seedGrantableCourse,
  signInAsMember,
} from "../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../tests/helpers/next-headers"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

let course: Course;
let freeSeat: Seat;
let assignedSeat: Seat;
let organizationId: string;

const signInWith = async (status: OrganizationStatus) => {
  ({
    organization: { id: organizationId },
  } = await signInAsMember({ status }));
  const learner = await db.learner.create({
    data: { name: "Grace", email: "grace@example.com", organizationId },
  });
  freeSeat = await db.seat.create({
    data: {
      organizationId,
      courseId: course.id,
      learnerId: null,
      assignedAt: null,
      expiresAt: null,
    },
  });
  assignedSeat = await db.seat.create({
    data: {
      organizationId,
      courseId: course.id,
      learnerId: learner.id,
      assignedAt: new Date(),
      expiresAt: null,
    },
  });
};

const snapshot = async () => ({
  seats: await db.seat.findMany({ orderBy: { id: "asc" } }),
  learners: await db.learner.findMany({ orderBy: { id: "asc" } }),
});

const kajabiWrites = () =>
  fake.requests().filter((request) => request.method !== "GET");

beforeEach(async () => {
  ({ course } = await seedGrantableCourse());
});

describe("seat actions refuse callers without access and change nothing", () => {
  const dashboardActions = [
    [
      "assignSeatAction",
      () =>
        assignSeatAction({
          courseId: course.id,
          seats: [{ name: "Ada Lovelace", email: "ada@example.com" }],
        }),
    ],
    [
      "bulkSeatAssignmentAction",
      () => {
        const form = new FormData();
        form.append("courseId", course.id);
        form.append(
          "bulkUpload",
          new File(["name,email\nAda,ada@example.com\n"], "learners.csv", {
            type: "text/csv",
          }),
        );
        return bulkSeatAssignmentAction(form);
      },
    ],
    [
      "unassignSeatAction",
      () =>
        unassignSeatAction({ courseId: course.id, seatId: assignedSeat.id }),
    ],
  ] as const;

  const adminActions = [
    [
      "createEmptySeatsAction",
      () =>
        createEmptySeatsAction({
          organizationId,
          courseId: course.id,
          seats: 5,
        }),
    ],
    [
      "deleteSeatsAction",
      () =>
        deleteSeatsAction({
          organizationId,
          seats: [{ id: freeSeat.id, courseId: course.id }],
        }),
    ],
    ["revokeSeatAction", () => revokeSeatAction({ seatId: assignedSeat.id })],
    [
      "revokeSeatsAction",
      () =>
        revokeSeatsAction({
          organizationId,
          seats: [{ id: assignedSeat.id, courseId: course.id }],
        }),
    ],
    [
      "adminAssignSeatAction",
      () =>
        adminAssignSeatAction({
          seatId: freeSeat.id,
          courseId: course.id,
          name: "Ada Lovelace",
          email: "ada@example.com",
        }),
    ],
  ] as const;

  const statuses: OrganizationStatus[] = ["PENDING", "DISABLED"];

  it.each(
    dashboardActions.flatMap(([name, run]) =>
      statuses.map((status) => [name, status, run] as const),
    ),
  )("%s blocks a %s organization", async (_name, status, run) => {
    await signInWith(status);
    const before = await snapshot();

    const result = await run();

    expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
    expect(await snapshot()).toEqual(before);
    expect(kajabiWrites()).toEqual([]);
  });

  it.each(adminActions)("%s refuses a customer admin", async (_name, run) => {
    await signInWith("ACTIVE");
    const before = await snapshot();

    const result = await run();

    expect(result?.serverError).toBe("Unauthorized");
    expect(await snapshot()).toEqual(before);
    expect(kajabiWrites()).toEqual([]);
  });
});
