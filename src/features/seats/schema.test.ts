import { describe, expect, it } from "vitest";
import {
  SeatAssignBodySchema,
  SeatItemParamsSchema,
  SeatListParamsSchema,
  SeatUpdateSchema,
} from "@/features/seats/schema";

const OBJECT_ID = "5f9f1b3b4f3c4b001f3c4b00";

describe("SeatAssignBodySchema", () => {
  it("accepts a single learner object", () => {
    const result = SeatAssignBodySchema.safeParse({
      name: "John Doe",
      email: "john@example.com",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a non-empty array of learners", () => {
    const result = SeatAssignBodySchema.safeParse([
      { name: "John", email: "john@example.com" },
      { name: "Jane", email: "jane@example.com" },
    ]);
    expect(result.success).toBe(true);
  });

  it("rejects an empty array", () => {
    const result = SeatAssignBodySchema.safeParse([]);
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(
      result.error.issues.some((i) => /at least one seat/i.test(i.message)),
    ).toBe(true);
  });

  it("rejects duplicate email addresses in an array", () => {
    const result = SeatAssignBodySchema.safeParse([
      { name: "John", email: "dupe@example.com" },
      { name: "Jane", email: "dupe@example.com" },
    ]);
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(
      result.error.issues.some((i) => /duplicate email/i.test(i.message)),
    ).toBe(true);
  });

  it("rejects an invalid email", () => {
    const result = SeatAssignBodySchema.safeParse({
      name: "John",
      email: "not-an-email",
    });
    expect(result.success).toBe(false);
  });
});

describe("seat param schemas", () => {
  it("accepts a valid 24-char hex course id", () => {
    expect(SeatListParamsSchema.safeParse({ id: OBJECT_ID }).success).toBe(
      true,
    );
  });

  it("rejects a malformed course id", () => {
    expect(SeatListParamsSchema.safeParse({ id: "abc" }).success).toBe(false);
  });

  it("requires both id and seatId on the item params", () => {
    expect(
      SeatItemParamsSchema.safeParse({ id: OBJECT_ID, seatId: OBJECT_ID })
        .success,
    ).toBe(true);
    expect(SeatItemParamsSchema.safeParse({ id: OBJECT_ID }).success).toBe(
      false,
    );
  });
});

describe("SeatUpdateSchema", () => {
  it("accepts an empty body (metadata optional)", () => {
    expect(SeatUpdateSchema.safeParse({}).success).toBe(true);
  });

  it("accepts a metadata record", () => {
    expect(
      SeatUpdateSchema.safeParse({ metadata: { team: "alpha" } }).success,
    ).toBe(true);
  });
});
