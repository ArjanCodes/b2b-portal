import { z } from "@hono/zod-openapi";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { DomainError } from "@/lib/errors";

export const ErrorSchema = z
  .object({
    message: z.string().openapi({
      description: "Error message describing what went wrong",
    }),
  })
  .openapi("Error");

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

export const unauthorizedResponse = {
  description: "Unauthorized - User is not authenticated",
  content: { "application/json": { schema: ErrorSchema } },
} as const;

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
