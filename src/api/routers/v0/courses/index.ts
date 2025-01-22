import { Organization } from "@prisma/client";
import { Hono } from "hono";
import { getOneHandler, listHandler } from "./index.handlers";
import { seatsRouter } from "./seats";

type Variables = {
  organization: Organization;
};

const courseRouter = new Hono<{
  Variables: Variables;
}>();

courseRouter.get("/", ...listHandler);
courseRouter.get("/:id", ...getOneHandler);
courseRouter.route("/:id", seatsRouter);

export { courseRouter };
