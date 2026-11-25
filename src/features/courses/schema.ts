import { z } from "@hono/zod-openapi";

export const updateCoursesSchema = z.object({
  courses: z.array(
    z.object({
      id: z.string(),
      visible: z.boolean(),
    }),
  ),
});

const OBJECT_ID = /^[0-9a-f]{24}$/;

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
  currency: z.enum(["usd", "eur"]).openapi({ example: "usd" }),
});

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
