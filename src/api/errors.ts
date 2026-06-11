import { z } from "@hono/zod-openapi";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { DomainError } from "@/lib/errors";

/**
 * The `Error` component: every non-validation failure renders to this shape.
 * Kept byte-identical to the old hand-written `spec.ts` component so the
 * generated document stays comparable.
 */
export const ErrorSchema = z
  .object({
    message: z.string().openapi({
      description: "Error message describing what went wrong",
    }),
  })
  .openapi("Error");

/**
 * The `ValidationError` component: the shape produced by the global
 * `defaultHook` for any failed request validation. `fields` is a free-form
 * map of `path` → human message.
 */
export const ValidationErrorSchema = z
  .object({
    message: z.string().openapi({
      description: "General validation error message",
      example: "Invalid request body",
    }),
    fields: z
      .record(z.string(), z.string())
      .optional()
      .openapi({
        description: "Field-specific validation errors",
        example: {
          email: "Please provide a valid email address",
          name: "Name is required and must be at least 2 characters",
          metadata: "Invalid metadata format",
        },
      }),
  })
  .openapi("ValidationError");

export type ValidationErrorBody = z.infer<typeof ValidationErrorSchema>;

/**
 * The shared `401` response every authenticated route declares. The auth
 * middleware short-circuits before a handler runs, so the response never flows
 * through a route handler — but it is part of the documented surface, so each
 * authed route lists it. Kept as a single constant so the shape stays uniform.
 */
export const unauthorizedResponse = {
  description: "Unauthorized - User is not authenticated",
  content: { "application/json": { schema: ErrorSchema } },
} as const;

/**
 * Turns a Zod validation failure into the public `{ message, fields }` shape.
 * Pure and target-aware: a bad path param reads as a parameter error, a bad
 * body as a body error. This is the single formatter the global `defaultHook`
 * delegates to, replacing the `issues.reduce` block that was copy-pasted into
 * every handler's inline validator.
 */
export function formatValidationError(
  error: z.ZodError,
  target?: string,
): ValidationErrorBody {
  const fields = error.issues.reduce<Record<string, string>>((acc, issue) => {
    acc[issue.path.join(".")] = issue.message;
    return acc;
  }, {});

  const isParameterTarget =
    target === "param" ||
    target === "query" ||
    target === "header" ||
    target === "cookie";

  return {
    message: isParameterTarget
      ? "Invalid request parameters"
      : "Invalid request body",
    fields,
  };
}

/**
 * Maps a thrown error to its HTTP status and `{ message }` body. Centralizes
 * what used to be per-handler try/catch ladders:
 *   - `DomainError` subclasses are *expected* and safe to surface; if they
 *     carry a numeric `status` (the seat-assignment errors do) it is honored,
 *     otherwise they fall back to 400.
 *   - `HTTPException` carries its own status (handlers throw it for
 *     not-found / conflict cases).
 *   - anything else is unexpected and collapses to a generic 500 so internals
 *     never leak.
 */
export function errorToResponse(err: unknown): {
  status: ContentfulStatusCode;
  body: { message: string };
} {
  if (err instanceof DomainError) {
    const status = hasNumericStatus(err) ? err.status : 400;
    return { status, body: { message: err.message } };
  }

  if (err instanceof HTTPException) {
    return { status: err.status, body: { message: err.message } };
  }

  return { status: 500, body: { message: "Internal Server Error" } };
}

function hasNumericStatus(
  err: DomainError,
): err is DomainError & { status: ContentfulStatusCode } {
  return typeof (err as { status?: unknown }).status === "number";
}
