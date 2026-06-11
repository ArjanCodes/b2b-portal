import { describe, expect, it } from "vitest";
import { CourseIdParamSchema, CourseSchema } from "@/features/courses/schema";

const OBJECT_ID = "5f9f1b3b4f3c4b001f3c4b00";

describe("CourseIdParamSchema", () => {
  it("accepts a valid 24-char hex id", () => {
    expect(CourseIdParamSchema.safeParse({ id: OBJECT_ID }).success).toBe(true);
  });

  it("rejects a malformed id", () => {
    expect(CourseIdParamSchema.safeParse({ id: "not-an-id" }).success).toBe(
      false,
    );
  });
});

describe("CourseSchema", () => {
  it("accepts a course with a null description and lowercase currency", () => {
    const result = CourseSchema.safeParse({
      id: OBJECT_ID,
      name: "Course Name",
      description: null,
      prices: [{ amount: 31500, currency: "usd" }],
    });
    expect(result.success).toBe(true);
  });

  it("rejects an uppercase currency (stored lowercase in the DB)", () => {
    const result = CourseSchema.safeParse({
      id: OBJECT_ID,
      name: "Course Name",
      description: "desc",
      prices: [{ amount: 31500, currency: "USD" }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a non-integer price amount", () => {
    const result = CourseSchema.safeParse({
      id: OBJECT_ID,
      name: "Course Name",
      description: null,
      prices: [{ amount: 100.5, currency: "eur" }],
    });
    expect(result.success).toBe(false);
  });
});
