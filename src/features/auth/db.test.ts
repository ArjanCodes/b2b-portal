import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteUserWithSessions } from "@/features/auth/db";

const calls: string[] = [];

vi.mock("@/lib/db", () => ({
  default: {
    session: {
      deleteMany: vi.fn(async () => {
        calls.push("session.deleteMany");
        return { count: 2 };
      }),
    },
    user: {
      delete: vi.fn(async () => {
        calls.push("user.delete");
        return { id: "user-1" };
      }),
    },
  },
}));

describe("deleteUserWithSessions", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("deletes the user's sessions together with the user", async () => {
    const { default: db } = await import("@/lib/db");

    await deleteUserWithSessions("user-1");

    expect(db.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
    });
    expect(db.user.delete).toHaveBeenCalledWith({ where: { id: "user-1" } });
    expect(calls).toEqual(["session.deleteMany", "user.delete"]);
  });
});
