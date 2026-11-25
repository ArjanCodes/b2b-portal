import type { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { learnersRouter } from "@/features/learners/api";
import { getLearnerForApi, updateLearnerForApi } from "@/features/learners/db";

vi.mock("@/api/middleware/v0/auth", () => ({
  authMiddleware: async (
    c: { set: (key: string, value: unknown) => void },
    next: () => Promise<void>,
  ) => {
    c.set("organization", { id: "org_1", status: "ACTIVE" });
    await next();
  },
}));

vi.mock("@/features/learners/db", () => ({
  createLearnerForApi: vi.fn(),
  deleteLearnerById: vi.fn(),
  getLearnerByEmail: vi.fn(),
  getLearnerForApi: vi.fn(),
  getLearnersForApi: vi.fn(),
  updateLearnerForApi: vi.fn(),
}));

const mockGetLearnerForApi = vi.mocked(getLearnerForApi);
const mockUpdateLearnerForApi = vi.mocked(updateLearnerForApi);

const LEARNER_ID = "5f9f1b3b4f3c4b001f3c4b00";

const existingLearner = {
  id: LEARNER_ID,
  name: "Ada Lovelace",
  email: "ada@example.com",
  metadata: { team: "research", level: "senior" },
  seats: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetLearnerForApi.mockResolvedValue(existingLearner);
  mockUpdateLearnerForApi.mockImplementation(async (_id, data) => ({
    ...existingLearner,
    name: typeof data.name === "string" ? data.name : existingLearner.name,
    email: typeof data.email === "string" ? data.email : existingLearner.email,
    metadata:
      data.metadata === undefined
        ? existingLearner.metadata
        : (data.metadata as Prisma.JsonValue),
  }));
});

describe("PUT /learners/:id metadata preservation", () => {
  it("leaves metadata undefined on a partial update that omits metadata", async () => {
    const res = await learnersRouter.request(`/${LEARNER_ID}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Ada Byron" }),
    });

    expect(res.status).toBe(200);
    expect(mockUpdateLearnerForApi).toHaveBeenCalledWith(LEARNER_ID, {
      name: "Ada Byron",
      email: "ada@example.com",
      metadata: undefined,
    });
  });

  it("merges metadata when the update explicitly sends metadata", async () => {
    const res = await learnersRouter.request(`/${LEARNER_ID}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ metadata: { team: "platform" } }),
    });

    expect(res.status).toBe(200);
    expect(mockUpdateLearnerForApi).toHaveBeenCalledWith(LEARNER_ID, {
      name: "Ada Lovelace",
      email: "ada@example.com",
      metadata: { team: "platform", level: "senior" },
    });
  });
});
