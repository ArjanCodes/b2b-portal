import { describe, expect, it, vi } from "vitest";
import { learnersRouter } from "@/features/learners/api";
import { db, signInAsMember } from "../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../tests/helpers/next-headers"));

const seedLearner = async () => {
  const { organization } = await signInAsMember();
  return db.learner.create({
    data: {
      organizationId: organization.id,
      name: "Ada Lovelace",
      email: "ada@example.com",
      metadata: { team: "research", level: "senior" },
    },
  });
};

const put = (id: string, body: unknown) =>
  learnersRouter.request(`/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const stored = (id: string) => db.learner.findUniqueOrThrow({ where: { id } });

describe("PUT /learners/:id", () => {
  it("keeps the stored metadata on an update that omits it", async () => {
    const learner = await seedLearner();

    const res = await put(learner.id, { name: "Ada Byron" });

    expect(res.status).toBe(200);
    expect(await stored(learner.id)).toMatchObject({
      name: "Ada Byron",
      email: "ada@example.com",
      metadata: { team: "research", level: "senior" },
    });
  });

  it("merges sent metadata into the stored metadata", async () => {
    const learner = await seedLearner();

    const res = await put(learner.id, { metadata: { team: "platform" } });

    expect(res.status).toBe(200);
    expect(await stored(learner.id)).toMatchObject({
      name: "Ada Lovelace",
      metadata: { team: "platform", level: "senior" },
    });
  });
});
