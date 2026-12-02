import { z } from "@hono/zod-openapi";
import { HTTPException } from "hono/http-exception";
import { describe, expect, it } from "vitest";
import { errorToResponse, formatValidationError } from "@/api/errors";
import {
  SeatAssignmentError,
  SeatUnassignmentError,
} from "@/features/seats/core";
import { DomainError } from "@/lib/errors";
import { emailSchema } from "@/lib/schema";

describe("formatValidationError", () => {
  it("builds a field map keyed by the dotted issue path", () => {
    const schema = z.object({
      name: z.string(),
      email: emailSchema,
    });
    const result = schema.safeParse({ name: 123, email: "nope" });
    expect(result.success).toBe(false);
    if (result.success) return;

    const body = formatValidationError(result.error, "json");
    expect(body.message).toBe("Invalid request body");
    expect(body.fields?.name).toBeDefined();
    expect(body.fields?.email).toBeDefined();
  });

  it("joins nested paths with a dot", () => {
    const schema = z.object({
      profile: z.object({ age: z.number() }),
    });
    const result = schema.safeParse({ profile: { age: "old" } });
    if (result.success) throw new Error("expected failure");

    const body = formatValidationError(result.error, "json");
    expect(body.fields?.["profile.age"]).toBeDefined();
  });

  it.each(["param", "query", "header", "cookie"] as const)(
    "uses the parameter message for the %s target",
    (target) => {
      const schema = z.object({ id: z.string() });
      const result = schema.safeParse({ id: 1 });
      if (result.success) throw new Error("expected failure");

      const body = formatValidationError(result.error, target);
      expect(body.message).toBe("Invalid request parameters");
    },
  );

  it("defaults to the body message when no target is given", () => {
    const schema = z.object({ id: z.string() });
    const result = schema.safeParse({ id: 1 });
    if (result.success) throw new Error("expected failure");

    expect(formatValidationError(result.error).message).toBe(
      "Invalid request body",
    );
  });
});

describe("errorToResponse", () => {
  it("maps a SeatAssignmentError via its status getter", () => {
    const notFound = new SeatAssignmentError("nope", "course_not_found");
    expect(errorToResponse(notFound)).toEqual({
      status: 404,
      body: { message: "nope" },
    });

    const badRequest = new SeatAssignmentError("nope", "no_available_seats");
    expect(errorToResponse(badRequest).status).toBe(400);
  });

  it.each([
    ["course_not_found", 404],
    ["seat_not_found", 404],
    ["learner_not_found", 404],
    ["not_assigned", 400],
    ["grace_period_expired", 400],
    ["failed", 500],
  ] as const)(
    "maps SeatUnassignmentError reason %s to status %i",
    (reason, status) => {
      const err = new SeatUnassignmentError("boom", reason);
      expect(errorToResponse(err).status).toBe(status);
    },
  );

  it("falls back to 400 for a DomainError without a numeric status", () => {
    const err = new DomainError("plain domain error");
    expect(errorToResponse(err)).toEqual({
      status: 400,
      body: { message: "plain domain error" },
    });
  });

  it("honors an HTTPException's own status", () => {
    const err = new HTTPException(404, { message: "missing" });
    expect(errorToResponse(err)).toEqual({
      status: 404,
      body: { message: "missing" },
    });
  });

  it("collapses an unexpected error to a generic 500", () => {
    expect(errorToResponse(new Error("kaboom"))).toEqual({
      status: 500,
      body: { message: "Internal Server Error" },
    });
  });
});
