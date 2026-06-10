import { z } from "@hono/zod-openapi";

export const updateCoursesSchema = z.object({
  courses: z.array(
    z.object({
      id: z.string(),
      visible: z.boolean(),
    }),
  ),
});

// --- public v0 API (drives both request validation and the OpenAPI doc) ---

const OBJECT_ID = /^[0-9a-f]{24}$/;

/**
 * The `id` path parameter shared by every course-scoped route. The `param`
 * metadata is what makes it render in the generated document; the regex keeps
 * the runtime validation identical to the old hand-written validators.
 */
export const CourseIdParamSchema = z.object({
  id: z
    .string()
    .regex(OBJECT_ID)
    .openapi({
      param: { name: "id", in: "path" },
      example: "5f9f1b3b4f3c4b001f3c4b00",
    }),
});

const PriceSchema = z.object({
  amount: z.number().int().openapi({ example: 31500 }),
  // Stored lowercase in the DB (`Currency` enum); the old hand-written spec
  // advertised "USD"/"EUR", which never matched the actual payload.
  currency: z.enum(["usd", "eur"]).openapi({ example: "usd" }),
});

/**
 * The `Course` response component. Strict: its keys mirror the handler's Prisma
 * `select` exactly, so changing the select without updating this schema is a
 * compile error. `description` is nullable because the column is (`String?`).
 */
export const CourseSchema = z
  .object({
    id: z.string().openapi({ example: "5f9f1b3b4f3c4b001f3c4b00" }),
    name: z.string().openapi({ example: "Course Name" }),
    description: z
      .string()
      .nullable()
      .openapi({ example: "Course Description" }),
    prices: z.array(PriceSchema),
  })
  .openapi("Course");
