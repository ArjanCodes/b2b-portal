import { describe, expect, it } from "vitest";
import {
  LearnerCreateSchema,
  LearnerIdParamSchema,
  LearnerUpdateSchema,
} from "@/features/learners/schema";

const OBJECT_ID = "5f9f1b3b4f3c4b001f3c4b00";

describe("LearnerIdParamSchema", () => {
  it("accepts a valid 24-char hex id", () => {
    expect(LearnerIdParamSchema.safeParse({ id: OBJECT_ID }).success).toBe(
      true,
    );
  });

  it("rejects a non-hex or wrong-length id", () => {
    expect(LearnerIdParamSchema.safeParse({ id: "xyz" }).success).toBe(false);
    expect(LearnerIdParamSchema.safeParse({ id: "5f9f1b3b" }).success).toBe(
      false,
    );
  });
});

describe("LearnerCreateSchema", () => {
  it("accepts a valid learner", () => {
    expect(
      LearnerCreateSchema.safeParse({
        name: "John Doe",
        email: "john@example.com",
      }).success,
    ).toBe(true);
  });

  it("requires both name and email", () => {
    expect(LearnerCreateSchema.safeParse({ name: "John" }).success).toBe(false);
  });

  it("rejects an invalid email", () => {
    expect(
      LearnerCreateSchema.safeParse({ name: "John", email: "nope" }).success,
    ).toBe(false);
  });
});

describe("LearnerUpdateSchema", () => {
  it("accepts an empty body (all fields optional)", () => {
    expect(LearnerUpdateSchema.safeParse({}).success).toBe(true);
  });

  it("accepts a partial update with just a name", () => {
    expect(LearnerUpdateSchema.safeParse({ name: "Jane" }).success).toBe(true);
  });

  it("accepts a metadata record", () => {
    expect(
      LearnerUpdateSchema.safeParse({ metadata: { plan: "pro" } }).success,
    ).toBe(true);
  });

  it("still validates email when provided", () => {
    expect(LearnerUpdateSchema.safeParse({ email: "bad" }).success).toBe(false);
  });
});
