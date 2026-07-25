import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { HTTPException } from "hono/http-exception";
import { ErrorSchema, ValidationErrorSchema } from "@/api/errors";
import type { Env } from "@/api/types";
import { getCourseForApi, getCoursesForApi } from "@/features/courses/db";
import { CourseIdParamSchema, CourseSchema } from "@/features/courses/schema";
import { seatsRouter } from "@/features/seats/api";

const listRoute = createRoute({
  method: "get",
  path: "/",
  tags: ["Courses"],
  summary: "Get courses",
  description: "Retrieves a list of available courses.",
  security: [{}],
  responses: {
    200: {
      description: "A list of courses",
      content: { "application/json": { schema: CourseSchema.array() } },
    },
  },
});

const getOneRoute = createRoute({
  method: "get",
  path: "/{id}",
  tags: ["Courses"],
  summary: "Get a single course",
  description: "Retrieves a single course by its id.",
  security: [{}],
  request: { params: CourseIdParamSchema },
  responses: {
    200: {
      description: "A single course",
      content: { "application/json": { schema: CourseSchema } },
    },
    400: {
      description: "Invalid course id",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    404: {
      description: "Course not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const courseRouter = new OpenAPIHono<Env>()
  .openapi(listRoute, async (c) => {
    const courses = await getCoursesForApi();
    return c.json(courses ?? [], 200);
  })
  .openapi(getOneRoute, async (c) => {
    const { id } = c.req.valid("param");

    const course = await getCourseForApi(id);

    if (!course) {
      throw new HTTPException(404, {
        message: `Course with id ${id} not found`,
      });
    }

    return c.json(course, 200);
  })
  .route("/:id/seats", seatsRouter);

export { courseRouter };
