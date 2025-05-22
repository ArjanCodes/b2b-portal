import { factory } from "@/api/factory";
import { getOrCreateLearners } from "@/api/helpers/v0/learners";
import { searchLearners } from "@/lib/crud/learners";
import { zValidator as validator } from "@hono/zod-validator";
import { z } from "zod";

export const listHandler = factory.createHandlers(async (c) => {
  console.log("Learners list handler");
  const learners = await searchLearners({
    organizationId: c.get("organization").id,
  });

  return c.json(learners ?? []);
});

export const createHandler = factory.createHandlers(
  validator(
    "json",
    z.object({
      name: z.string(),
      email: z
        .string()
        .email({ message: "Please provide a valid email address" }),
      courseIds: z.array(z.string()).optional(),
    }),
  ),
  async (c) => {
    const { name, email, courseIds } = c.req.valid("json");
    const learners = await getOrCreateLearners(
      [
        {
          name,
          email,
        },
      ],
      c.get("organization").id,
    );

    return c.json(learners ?? []);
  },
);
