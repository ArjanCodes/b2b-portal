import { Organization } from "@prisma/client";
import { Hono } from "hono";
import { getOne, list } from "./index.handlers";
import { seatsRouter } from "./seats";

type Variables = {
  organization: Organization;
};

const courseRouter = new Hono<{
  Variables: Variables;
}>();

courseRouter.get("/", list);

courseRouter.get("/:id", getOne);

courseRouter.route("/:id", seatsRouter);

export { courseRouter };
