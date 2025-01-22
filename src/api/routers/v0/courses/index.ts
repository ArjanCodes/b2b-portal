import { factory } from "@/api/factory";
import { getOneHandler, listHandler } from "./index.handlers";
import { seatsRouter } from "./seats";

const courseRouter = factory.createApp();

courseRouter.get("/", ...listHandler);
courseRouter.get("/:id", ...getOneHandler);
courseRouter.route("/:id/seats", seatsRouter);

export { courseRouter };
